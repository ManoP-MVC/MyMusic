package com.liner.music.data

import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Fast, zero-copy MediaStore scanner.
 * Indexes local audio metadata & discovers matching sidecar `.lrc` lyric files
 * without copying any audio bytes into app storage.
 */
class MediaStoreScanner(
    private val context: Context,
    private val dao: LinerDao
) {
    private val albumArtBaseUri = Uri.parse("content://media/external/audio/albumart")

    suspend fun scanAndSync(): Int = withContext(Dispatchers.IO) {
        val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        } else {
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        }

        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.DATA,
            MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.DATE_ADDED
        )

        // Filter out short UI sounds/notifications
        val selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0 AND ${MediaStore.Audio.Media.DURATION} >= 10000"
        val discovered = ArrayList<TrackEntity>(256)
        val discoveredIds = HashSet<Long>(256)

        context.contentResolver.query(
            collection,
            projection,
            selection,
            null,
            "${MediaStore.Audio.Media.TITLE} ASC"
        )?.use { cursor ->
            val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
            val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
            val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
            val albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID)
            val durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
            val dataCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA)
            val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE)
            val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
            val dateAddedCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED)

            while (cursor.moveToNext()) {
                val id = cursor.getLong(idCol)
                val contentUri = ContentUris.withAppendedId(collection, id).toString()
                val albumId = cursor.getLong(albumIdCol)
                val albumArtUri = ContentUris.withAppendedId(albumArtBaseUri, albumId).toString()
                val path = cursor.getString(dataCol)

                val track = TrackEntity(
                    id = id,
                    contentUri = contentUri,
                    title = cursor.getString(titleCol)?.takeIf { it.isNotBlank() } ?: "Untitled",
                    artist = cursor.getString(artistCol)
                        ?.takeIf { it.isNotBlank() && it != "<unknown>" } ?: "Unknown Artist",
                    album = cursor.getString(albumCol)
                        ?.takeIf { it.isNotBlank() && it != "<unknown>" } ?: "Local Library",
                    albumArtUri = albumArtUri,
                    durationMs = cursor.getLong(durationCol),
                    filePath = path,
                    mimeType = cursor.getString(mimeCol) ?: "audio/mpeg",
                    fileSizeBytes = cursor.getLong(sizeCol),
                    addedAt = cursor.getLong(dateAddedCol) * 1000L
                )

                discovered.add(track)
                discoveredIds.add(id)
            }
        }

        // Preserve user favorites/playCounts for existing tracks
        val existingIds = dao.getAllTrackIds().toHashSet()
        dao.insertTracksIgnoreExisting(discovered)

        // Prune deleted files from Room
        val staleIds = existingIds.filter { it !in discoveredIds }
        if (staleIds.isNotEmpty()) {
            dao.deleteTracksByIds(staleIds)
        }

        // Auto-import matching sidecar `.lrc` files beside audio tracks if lyrics aren't stored yet
        for (track in discovered) {
            val audioPath = track.filePath ?: continue
            if (dao.hasLyrics(track.id) > 0) continue
            val dotIdx = audioPath.lastIndexOf('.')
            if (dotIdx <= 0) continue
            val lrcFile = File(audioPath.substring(0, dotIdx) + ".lrc")
            if (lrcFile.exists() && lrcFile.canRead() && lrcFile.length() < 256_000) {
                val text = runCatching { lrcFile.readText(Charsets.UTF_8) }.getOrNull()
                if (!text.isNullOrBlank()) {
                    dao.upsertLyrics(LyricEntity(trackId = track.id, rawText = text))
                }
            }
        }

        discovered.size
    }
}
