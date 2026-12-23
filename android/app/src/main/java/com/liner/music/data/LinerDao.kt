package com.liner.music.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface LinerDao {
    @Query("SELECT * FROM tracks ORDER BY title COLLATE NOCASE ASC")
    fun observeAllTracks(): Flow<List<TrackEntity>>

    @Query("SELECT * FROM tracks WHERE favorite = 1 ORDER BY title COLLATE NOCASE ASC")
    fun observeFavorites(): Flow<List<TrackEntity>>

    @Query("SELECT * FROM tracks WHERE lastPlayedAt IS NOT NULL ORDER BY lastPlayedAt DESC LIMIT 100")
    fun observeRecentlyPlayed(): Flow<List<TrackEntity>>

    @Query(
        """
        SELECT MIN(album) AS album,
               CASE WHEN COUNT(DISTINCT artist) > 1 THEN 'Various Artists' ELSE MIN(artist) END AS artist,
               MAX(albumArtUri) AS albumArtUri,
               COUNT(*) AS trackCount,
               SUM(durationMs) AS totalDurationMs,
               MAX(addedAt) AS latestAddedAt
        FROM tracks
        GROUP BY LOWER(TRIM(album))
        ORDER BY MIN(album) COLLATE NOCASE ASC
        """
    )
    fun observeAlbums(): Flow<List<AlbumSummary>>

    @Query(
        """
        SELECT * FROM tracks
        WHERE LOWER(TRIM(album)) = LOWER(TRIM(:album))
        ORDER BY title COLLATE NOCASE ASC
        """
    )
    fun observeTracksForAlbum(album: String): Flow<List<TrackEntity>>

    @Query(
        """
        SELECT artist,
               MAX(albumArtUri) AS albumArtUri,
               COUNT(DISTINCT album) AS albumCount,
               COUNT(*) AS trackCount,
               COALESCE(SUM(playCount), 0) AS totalPlays
        FROM tracks
        GROUP BY artist
        ORDER BY artist COLLATE NOCASE ASC
        """
    )
    fun observeArtists(): Flow<List<ArtistSummary>>

    @Query("SELECT * FROM tracks WHERE artist = :artist ORDER BY album COLLATE NOCASE ASC, title COLLATE NOCASE ASC")
    fun observeTracksForArtist(artist: String): Flow<List<TrackEntity>>

    @Query("SELECT * FROM tracks WHERE playCount > 0 ORDER BY playCount DESC, lastPlayedAt DESC LIMIT 100")
    fun observeMostPlayed(): Flow<List<TrackEntity>>

    @Query(
        """
        SELECT p.id, p.name, p.description, p.createdAt,
               COUNT(pt.trackId) AS trackCount
        FROM playlists p
        LEFT JOIN playlist_tracks pt ON p.id = pt.playlistId
        GROUP BY p.id
        ORDER BY p.createdAt ASC
        """
    )
    fun observePlaylists(): Flow<List<PlaylistWithCount>>

    @Query(
        """
        SELECT t.* FROM tracks t
        INNER JOIN playlist_tracks pt ON t.id = pt.trackId
        WHERE pt.playlistId = :playlistId
        ORDER BY pt.position ASC
        """
    )
    fun observeTracksForPlaylist(playlistId: Long): Flow<List<TrackEntity>>

    @Query("SELECT * FROM lyrics WHERE trackId = :trackId LIMIT 1")
    fun observeLyrics(trackId: Long): Flow<LyricEntity?>

    @Query("SELECT id FROM tracks")
    suspend fun getAllTrackIds(): List<Long>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertTracksIgnoreExisting(tracks: List<TrackEntity>)

    @Query("UPDATE tracks SET favorite = NOT favorite WHERE id = :trackId")
    suspend fun toggleFavorite(trackId: Long)

    @Query("UPDATE tracks SET playCount = playCount + 1, lastPlayedAt = :timestamp WHERE id = :trackId")
    suspend fun recordPlay(trackId: Long, timestamp: Long = System.currentTimeMillis())

    @Query("DELETE FROM tracks WHERE id IN (:ids)")
    suspend fun deleteTracksByIds(ids: List<Long>)

    @Insert
    suspend fun insertPlaylist(playlist: PlaylistEntity): Long

    @Query("UPDATE playlists SET name = :name, description = :description, updatedAt = :updatedAt WHERE id = :id")
    suspend fun updatePlaylist(id: Long, name: String, description: String, updatedAt: Long = System.currentTimeMillis())

    @Query("DELETE FROM playlists WHERE id = :playlistId")
    suspend fun deletePlaylist(playlistId: Long)

    @Query("SELECT COALESCE(MAX(position), -1) + 1 FROM playlist_tracks WHERE playlistId = :playlistId")
    suspend fun nextPositionInPlaylist(playlistId: Long): Int

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertPlaylistTrack(crossRef: PlaylistTrackCrossRef)

    @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId AND trackId = :trackId")
    suspend fun removeTrackFromPlaylist(playlistId: Long, trackId: Long)

    @Query("DELETE FROM playlist_tracks WHERE playlistId = :playlistId")
    suspend fun clearPlaylistTracks(playlistId: Long)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPlaylistTracks(items: List<PlaylistTrackCrossRef>)

    @Transaction
    suspend fun addTrackToPlaylist(playlistId: Long, trackId: Long) {
        val pos = nextPositionInPlaylist(playlistId)
        insertPlaylistTrack(PlaylistTrackCrossRef(playlistId, trackId, pos))
    }

    @Transaction
    suspend fun reorderPlaylist(playlistId: Long, orderedTrackIds: List<Long>) {
        clearPlaylistTracks(playlistId)
        insertPlaylistTracks(
            orderedTrackIds.mapIndexed { index, trackId ->
                PlaylistTrackCrossRef(playlistId, trackId, index)
            }
        )
    }

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLyrics(lyric: LyricEntity)

    @Query("UPDATE lyrics SET offsetMs = :offsetMs, updatedAt = :updatedAt WHERE trackId = :trackId")
    suspend fun updateLyricsOffset(trackId: Long, offsetMs: Long, updatedAt: Long = System.currentTimeMillis())

    @Query("SELECT COUNT(*) FROM lyrics WHERE trackId = :trackId")
    suspend fun hasLyrics(trackId: Long): Int
}
