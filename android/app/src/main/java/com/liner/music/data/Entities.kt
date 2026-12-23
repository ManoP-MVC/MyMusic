package com.liner.music.data

import androidx.compose.runtime.Immutable
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Immutable
@Entity(
    tableName = "tracks",
    indices = [
        Index("title"),
        Index("artist"),
        Index("album"),
        Index("favorite"),
        Index("lastPlayedAt")
    ]
)
data class TrackEntity(
    @PrimaryKey val id: Long, // MediaStore _ID for zero-copy stability
    val contentUri: String,
    val title: String,
    val artist: String,
    val album: String,
    val albumArtUri: String?,
    val durationMs: Long,
    val filePath: String?,
    val mimeType: String,
    val fileSizeBytes: Long,
    val addedAt: Long,
    val favorite: Boolean = false,
    val playCount: Int = 0,
    val lastPlayedAt: Long? = null
)

@Immutable
@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val description: String = "",
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "playlist_tracks",
    primaryKeys = ["playlistId", "trackId"],
    foreignKeys = [
        ForeignKey(
            entity = PlaylistEntity::class,
            parentColumns = ["id"],
            childColumns = ["playlistId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = TrackEntity::class,
            parentColumns = ["id"],
            childColumns = ["trackId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("playlistId"), Index("trackId"), Index("position")]
)
data class PlaylistTrackCrossRef(
    val playlistId: Long,
    val trackId: Long,
    val position: Int
)

@Immutable
@Entity(
    tableName = "lyrics",
    foreignKeys = [
        ForeignKey(
            entity = TrackEntity::class,
            parentColumns = ["id"],
            childColumns = ["trackId"],
            onDelete = ForeignKey.CASCADE
        )
    ]
)
data class LyricEntity(
    @PrimaryKey val trackId: Long,
    val rawText: String,
    val offsetMs: Long = 0L,
    val updatedAt: Long = System.currentTimeMillis()
)

@Immutable
data class PlaylistWithCount(
    val id: Long,
    val name: String,
    val description: String,
    val trackCount: Int,
    val createdAt: Long
)

@Immutable
data class AlbumSummary(
    val album: String,
    val artist: String,
    val albumArtUri: String?,
    val trackCount: Int,
    val totalDurationMs: Long,
    val latestAddedAt: Long
)

@Immutable
data class ArtistSummary(
    val artist: String,
    val albumArtUri: String?,
    val albumCount: Int,
    val trackCount: Int,
    val totalPlays: Int
)
