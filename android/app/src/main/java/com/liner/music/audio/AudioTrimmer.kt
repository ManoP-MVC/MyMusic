package com.liner.music.audio

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.liner.music.data.TrackEntity
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object AudioTrimmer {
    private const val TRIM_FOLDER = "MyMusic Trims"

    suspend fun trimTrack(
        context: Context,
        track: TrackEntity,
        startMs: Long,
        endMs: Long,
        outputTitle: String,
        applyFade: Boolean
    ): Result<Uri> = withContext(Dispatchers.IO) {
        runCatching {
            val safeStartMs = startMs.coerceAtLeast(0L)
            val safeEndMs = endMs.coerceAtLeast(safeStartMs + 500L)
            val sourceUri = Uri.parse(track.contentUri)
            val baseName = sanitizeFileName(outputTitle.ifBlank { "${track.title}_trim" })

            val probe = MediaExtractor()
            val mimeType: String
            try {
                probe.setDataSource(context, sourceUri, null)
                val audioIdx = findAudioTrackIndex(probe)
                    ?: error("No audio stream found in this file.")
                val format = probe.getTrackFormat(audioIdx)
                mimeType = format.getString(MediaFormat.KEY_MIME) ?: ""
            } finally {
                probe.release()
            }

            // Fast lossless remux for M4A/AAC when fade isn't requested
            if (!applyFade && mimeType == MediaFormat.MIMETYPE_AUDIO_AAC) {
                trimLosslessAacToM4a(context, sourceUri, safeStartMs, safeEndMs, baseName, track)
            } else {
                // Universal native decoder -> 16-bit PCM WAV (works for MP3, FLAC, OGG, AAC, etc.)
                trimDecodeToWav(context, sourceUri, safeStartMs, safeEndMs, baseName, track, applyFade)
            }
        }
    }

    private fun trimLosslessAacToM4a(
        context: Context,
        sourceUri: Uri,
        startMs: Long,
        endMs: Long,
        baseName: String,
        track: TrackEntity
    ): Uri {
        val (outUri, pfd, legacyFile) = createOutputAudio(
            context = context,
            displayName = "$baseName.m4a",
            mimeType = "audio/mp4",
            title = baseName,
            artist = track.artist,
            album = track.album,
            durationMs = endMs - startMs
        )

        val extractor = MediaExtractor()
        var muxer: MediaMuxer? = null
        var success = false
        try {
            extractor.setDataSource(context, sourceUri, null)
            val audioIdx = findAudioTrackIndex(extractor) ?: error("No audio track found.")
            extractor.selectTrack(audioIdx)
            val format = extractor.getTrackFormat(audioIdx)
            val startUs = startMs * 1_000L
            val endUs = endMs * 1_000L

            muxer = MediaMuxer(pfd.fileDescriptor, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            val dstTrack = muxer.addTrack(format)
            muxer.start()

            extractor.seekTo(startUs, MediaExtractor.SEEK_TO_CLOSEST_SYNC)
            val bufferSize = if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
                format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE).coerceAtLeast(256 * 1024)
            } else {
                256 * 1024
            }
            val buffer = ByteBuffer.allocate(bufferSize)
            val info = MediaCodec.BufferInfo()
            var basePtsUs = -1L
            var done = false

            while (!done) {
                info.offset = 0
                info.size = extractor.readSampleData(buffer, 0)
                if (info.size < 0) {
                    done = true
                } else {
                    val sampleTime = extractor.sampleTime
                    if (sampleTime > endUs) {
                        done = true
                    } else {
                        if (sampleTime >= startUs) {
                            if (basePtsUs < 0L) basePtsUs = sampleTime
                            info.presentationTimeUs = (sampleTime - basePtsUs).coerceAtLeast(0L)
                            val isSync = (extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC) != 0
                            info.flags = if (isSync) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                            muxer.writeSampleData(dstTrack, buffer, info)
                        }
                        if (!extractor.advance()) done = true
                    }
                }
            }
            success = true
            return outUri
        } finally {
            runCatching { muxer?.stop() }
            runCatching { muxer?.release() }
            runCatching { extractor.release() }
            runCatching { pfd.close() }
            finalizeOutput(context, outUri, legacyFile, success)
        }
    }

    private fun trimDecodeToWav(
        context: Context,
        sourceUri: Uri,
        startMs: Long,
        endMs: Long,
        baseName: String,
        track: TrackEntity,
        applyFade: Boolean
    ): Uri {
        val (outUri, pfd, legacyFile) = createOutputAudio(
            context = context,
            displayName = "$baseName.wav",
            mimeType = "audio/wav",
            title = baseName,
            artist = track.artist,
            album = track.album,
            durationMs = endMs - startMs
        )

        val extractor = MediaExtractor()
        var codec: MediaCodec? = null
        var fos: FileOutputStream? = null
        var success = false
        try {
            extractor.setDataSource(context, sourceUri, null)
            val audioIdx = findAudioTrackIndex(extractor) ?: error("No audio track found.")
            extractor.selectTrack(audioIdx)
            val format = extractor.getTrackFormat(audioIdx)
            val mime = format.getString(MediaFormat.KEY_MIME) ?: error("Unsupported audio codec.")

            var sampleRate = if (format.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            } else 44_100
            var channelCount = if (format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                format.getInteger(MediaFormat.KEY_CHANNEL_COUNT).coerceIn(1, 2)
            } else 2

            codec = MediaCodec.createDecoderByType(mime)
            codec.configure(format, null, null, 0)
            codec.start()

            val startUs = startMs * 1_000L
            val endUs = endMs * 1_000L
            extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)

            fos = FileOutputStream(pfd.fileDescriptor)
            val channel = fos.channel
            // Placeholder 44-byte WAV header
            fos.write(ByteArray(44))

            val bufferInfo = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            var totalBytesWritten = 0L

            val expectedFrames = ((endMs - startMs) * sampleRate / 1000L).coerceAtLeast(1L)
            val fadeFrames = if (applyFade) {
                minOf(expectedFrames / 4L, (sampleRate * 0.5).toLong())
            } else 0L
            var framesWritten = 0L

            while (!outputDone) {
                if (!inputDone) {
                    val inIdx = codec.dequeueInputBuffer(10_000L)
                    if (inIdx >= 0) {
                        val inBuf = codec.getInputBuffer(inIdx)
                        if (inBuf != null) {
                            val readSize = extractor.readSampleData(inBuf, 0)
                            val sampleTime = extractor.sampleTime
                            if (readSize < 0 || sampleTime > endUs + 500_000L) {
                                codec.queueInputBuffer(
                                    inIdx,
                                    0,
                                    0,
                                    0L,
                                    MediaCodec.BUFFER_FLAG_END_OF_STREAM
                                )
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(inIdx, 0, readSize, sampleTime, 0)
                                extractor.advance()
                            }
                        }
                    }
                }

                val outIdx = codec.dequeueOutputBuffer(bufferInfo, 10_000L)
                if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    val outFmt = codec.outputFormat
                    if (outFmt.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                        sampleRate = outFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                    }
                    if (outFmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                        channelCount = outFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT).coerceIn(1, 2)
                    }
                } else if (outIdx >= 0) {
                    val outBuf = codec.getOutputBuffer(outIdx)
                    val ptsUs = bufferInfo.presentationTimeUs
                    if (outBuf != null && bufferInfo.size > 0 && ptsUs >= startUs && ptsUs <= endUs) {
                        val chunk = ByteArray(bufferInfo.size)
                        outBuf.position(bufferInfo.offset)
                        outBuf.limit(bufferInfo.offset + bufferInfo.size)
                        outBuf.get(chunk)

                        val frameBytes = channelCount * 2
                        val chunkFrames = chunk.size / frameBytes
                        if (fadeFrames > 0L && chunkFrames > 0) {
                            val bb = ByteBuffer.wrap(chunk).order(ByteOrder.LITTLE_ENDIAN)
                            for (f in 0 until chunkFrames) {
                                val gIdx = framesWritten + f
                                val gain = when {
                                    gIdx < fadeFrames -> gIdx.toFloat() / fadeFrames.toFloat()
                                    gIdx > expectedFrames - fadeFrames ->
                                        ((expectedFrames - gIdx).toFloat() / fadeFrames.toFloat()).coerceAtLeast(0f)
                                    else -> 1f
                                }
                                if (gain < 0.999f) {
                                    for (c in 0 until channelCount) {
                                        val bytePos = f * frameBytes + c * 2
                                        val s = bb.getShort(bytePos)
                                        val scaled = (s * gain).toInt().coerceIn(-32768, 32767).toShort()
                                        bb.putShort(bytePos, scaled)
                                    }
                                }
                            }
                        }

                        fos.write(chunk)
                        totalBytesWritten += chunk.size
                        framesWritten += chunkFrames
                    }

                    codec.releaseOutputBuffer(outIdx, false)
                    if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0 || ptsUs > endUs) {
                        outputDone = true
                    }
                }
            }

            fos.flush()
            // Patch real WAV header at offset 0
            val header = buildWavHeader(totalBytesWritten, sampleRate, channelCount, 16)
            channel.position(0)
            channel.write(ByteBuffer.wrap(header))
            success = totalBytesWritten > 0L
            if (!success) error("No audio samples were decoded for the selected range.")
            return outUri
        } finally {
            runCatching { fos?.close() }
            runCatching { codec?.stop() }
            runCatching { codec?.release() }
            runCatching { extractor.release() }
            runCatching { pfd.close() }
            finalizeOutput(context, outUri, legacyFile, success)
        }
    }

    private fun buildWavHeader(
        dataLen: Long,
        sampleRate: Int,
        channels: Int,
        bitsPerSample: Int
    ): ByteArray {
        val byteRate = sampleRate * channels * bitsPerSample / 8
        val blockAlign = (channels * bitsPerSample / 8).toShort()
        val totalSize = dataLen + 36L
        return ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII))
            putInt(totalSize.toInt())
            put("WAVE".toByteArray(Charsets.US_ASCII))
            put("fmt ".toByteArray(Charsets.US_ASCII))
            putInt(16)
            putShort(1) // PCM
            putShort(channels.toShort())
            putInt(sampleRate)
            putInt(byteRate)
            putShort(blockAlign)
            putShort(bitsPerSample.toShort())
            put("data".toByteArray(Charsets.US_ASCII))
            putInt(dataLen.toInt())
        }.array()
    }

    private data class OutputTarget(
        val uri: Uri,
        val pfd: android.os.ParcelFileDescriptor,
        val legacyFile: File?
    )

    private fun createOutputAudio(
        context: Context,
        displayName: String,
        mimeType: String,
        title: String,
        artist: String,
        album: String,
        durationMs: Long
    ): OutputTarget {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Audio.Media.DISPLAY_NAME, displayName)
                put(MediaStore.Audio.Media.TITLE, title)
                put(MediaStore.Audio.Media.ARTIST, artist)
                put(MediaStore.Audio.Media.ALBUM, album)
                put(MediaStore.Audio.Media.MIME_TYPE, mimeType)
                put(MediaStore.Audio.Media.DURATION, durationMs)
                put(MediaStore.Audio.Media.IS_MUSIC, 1)
                put(MediaStore.Audio.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MUSIC}/$TRIM_FOLDER")
                put(MediaStore.Audio.Media.IS_PENDING, 1)
            }
            val resolver = context.contentResolver
            val uri = resolver.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values)
                ?: error("Could not create output audio file in MediaStore.")
            val pfd = resolver.openFileDescriptor(uri, "rw")
                ?: error("Could not open output file descriptor.")
            return OutputTarget(uri, pfd, null)
        } else {
            @Suppress("DEPRECATION")
            val musicDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC)
            val folder = File(musicDir, TRIM_FOLDER).apply { mkdirs() }
            val outFile = File(folder, displayName)
            val pfd = android.os.ParcelFileDescriptor.open(
                outFile,
                android.os.ParcelFileDescriptor.MODE_CREATE or
                    android.os.ParcelFileDescriptor.MODE_TRUNCATE or
                    android.os.ParcelFileDescriptor.MODE_READ_WRITE
            )
            return OutputTarget(Uri.fromFile(outFile), pfd, outFile)
        }
    }

    private fun finalizeOutput(
        context: Context,
        uri: Uri,
        legacyFile: File?,
        success: Boolean
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = context.contentResolver
            if (success) {
                val values = ContentValues().apply {
                    put(MediaStore.Audio.Media.IS_PENDING, 0)
                }
                runCatching { resolver.update(uri, values, null, null) }
            } else {
                runCatching { resolver.delete(uri, null, null) }
            }
        } else if (legacyFile != null) {
            if (success) {
                MediaScannerConnection.scanFile(
                    context,
                    arrayOf(legacyFile.absolutePath),
                    null,
                    null
                )
            } else {
                runCatching { legacyFile.delete() }
            }
        }
    }

    private fun findAudioTrackIndex(extractor: MediaExtractor): Int? {
        for (i in 0 until extractor.trackCount) {
            val fmt = extractor.getTrackFormat(i)
            val mime = fmt.getString(MediaFormat.KEY_MIME) ?: ""
            if (mime.startsWith("audio/")) return i
        }
        return null
    }

    private fun sanitizeFileName(raw: String): String {
        return raw.replace(Regex("""[\\/:*?"<>|]"""), "_").trim().take(80).ifEmpty { "MyMusic_Trim" }
    }
}
