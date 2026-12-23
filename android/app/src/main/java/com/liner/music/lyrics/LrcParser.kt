package com.liner.music.lyrics

import androidx.compose.runtime.Immutable

@Immutable
data class LyricLine(
    val timeMs: Long?, // null for plain unsynced lyrics
    val text: String
)

@Immutable
data class ParsedLyrics(
    val isSynced: Boolean,
    val lines: List<LyricLine>,
    val fileOffsetMs: Long = 0L
)

object LrcParser {
    private val TIMESTAMP_REGEX = Regex("""\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?]""")
    private val OFFSET_REGEX = Regex("""^\[offset:([+-]?\d+)]""", RegexOption.IGNORE_CASE)
    private val META_REGEX = Regex("""^\[(ar|ti|al|by|re|ve|length):.*]$""", RegexOption.IGNORE_CASE)

    fun parse(raw: String?): ParsedLyrics {
        if (raw.isNullOrBlank()) return ParsedLyrics(isSynced = false, lines = emptyList())

        val synced = ArrayList<LyricLine>(64)
        val plain = ArrayList<LyricLine>(64)
        var fileOffsetMs = 0L
        var foundTimestamp = false

        for (rawLine in raw.lineSequence()) {
            val line = rawLine.trim()
            if (line.isEmpty()) {
                if (!foundTimestamp) plain.add(LyricLine(null, ""))
                continue
            }

            val offsetMatch = OFFSET_REGEX.find(line)
            if (offsetMatch != null) {
                fileOffsetMs = offsetMatch.groupValues[1].toLongOrNull() ?: 0L
                continue
            }

            if (META_REGEX.matches(line)) continue

            val matches = TIMESTAMP_REGEX.findAll(line).toList()
            if (matches.isNotEmpty()) {
                foundTimestamp = true
                val text = line.replace(TIMESTAMP_REGEX, "").trim()
                for (m in matches) {
                    val min = m.groupValues[1].toLongOrNull() ?: 0L
                    val sec = m.groupValues[2].toLongOrNull() ?: 0L
                    val fracStr = m.groupValues[3]
                    val fracMs = when (fracStr.length) {
                        1 -> (fracStr.toLongOrNull() ?: 0L) * 100L
                        2 -> (fracStr.toLongOrNull() ?: 0L) * 10L
                        3 -> fracStr.toLongOrNull() ?: 0L
                        else -> if (fracStr.length > 3) fracStr.take(3).toLongOrNull() ?: 0L else 0L
                    }
                    synced.add(LyricLine(min * 60_000L + sec * 1_000L + fracMs, text))
                }
            } else {
                plain.add(LyricLine(null, line))
            }
        }

        if (foundTimestamp && synced.isNotEmpty()) {
            synced.sortBy { it.timeMs ?: 0L }
            return ParsedLyrics(isSynced = true, lines = synced, fileOffsetMs = fileOffsetMs)
        }

        while (plain.isNotEmpty() && plain.first().text.isEmpty()) plain.removeAt(0)
        while (plain.isNotEmpty() && plain.last().text.isEmpty()) plain.removeAt(plain.lastIndex)
        return ParsedLyrics(isSynced = false, lines = plain)
    }

    /**
     * O(log n) binary search for active synced lyric line index — zero jank at 120Hz.
     */
    fun findActiveIndex(lines: List<LyricLine>, positionMs: Long, offsetMs: Long = 0L): Int {
        if (lines.isEmpty()) return -1
        val target = positionMs - offsetMs + 50L
        var low = 0
        var high = lines.lastIndex
        var result = -1

        while (low <= high) {
            val mid = (low + high) ushr 1
            val time = lines[mid].timeMs ?: return -1
            if (time <= target) {
                result = mid
                low = mid + 1
            } else {
                high = mid - 1
            }
        }
        return result
    }

    fun formatDuration(ms: Long): String {
        val totalSeconds = (ms / 1000L).coerceAtLeast(0L)
        val hours = totalSeconds / 3600L
        val mins = (totalSeconds % 3600L) / 60L
        val secs = totalSeconds % 60L
        return if (hours > 0) {
            "%d:%02d:%02d".format(hours, mins, secs)
        } else {
            "%d:%02d".format(mins, secs)
        }
    }
}
