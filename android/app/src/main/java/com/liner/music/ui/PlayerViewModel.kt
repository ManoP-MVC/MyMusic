package com.liner.music.ui

import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import androidx.compose.runtime.Immutable
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.liner.music.LinerApplication
import com.liner.music.audio.AudioTrimmer
import com.liner.music.data.AlbumSummary
import com.liner.music.data.ArtistSummary
import com.liner.music.data.LyricEntity
import com.liner.music.data.MediaStoreScanner
import com.liner.music.data.PlaylistEntity
import com.liner.music.data.PlaylistWithCount
import com.liner.music.data.TrackEntity
import com.liner.music.lyrics.LrcParser
import com.liner.music.lyrics.ParsedLyrics
import com.liner.music.playback.PlaybackService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class LibraryTab { SONGS, ALBUMS, ARTISTS, FAVORITES, MOST_PLAYED, RECENT, PLAYLISTS }

enum class SongSortOption(val label: String) {
    TITLE("Title"),
    ARTIST("Artist"),
    ALBUM("Album"),
    DURATION("Duration"),
    DATE_ADDED("Date added")
}

enum class AlbumSortOption(val label: String) {
    ALBUM("Album"),
    ARTIST("Artist"),
    TRACK_COUNT("Track count"),
    DATE_ADDED("Recently added")
}

@Immutable
data class SelectedAlbumKey(
    val album: String,
    val artist: String
)

@Immutable
data class PlaybackUiState(
    val currentTrack: TrackEntity? = null,
    val queue: List<TrackEntity> = emptyList(),
    val currentQueueIndex: Int = -1,
    val isPlaying: Boolean = false,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val shuffleEnabled: Boolean = false,
    val repeatMode: Int = Player.REPEAT_MODE_OFF,
    val playbackSpeed: Float = 1.0f,
    val loopStartMs: Long? = null,
    val loopEndMs: Long? = null,
    val sleepRemainingSec: Int? = null
)

class PlayerViewModel(app: Application) : AndroidViewModel(app) {
    private val dao = (app as LinerApplication).database.linerDao()
    private val scanner = MediaStoreScanner(app, dao)
    private val prefs = app.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private var sleepJob: Job? = null
    private var hasRestoredIntoController = false
    private var isRestoringSnapshot = false
    private var lastSavedTickMs = 0L

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _selectedTab = MutableStateFlow(LibraryTab.SONGS)
    val selectedTab: StateFlow<LibraryTab> = _selectedTab.asStateFlow()

    private val _songSort = MutableStateFlow(SongSortOption.TITLE)
    val songSort: StateFlow<SongSortOption> = _songSort.asStateFlow()

    private val _songSortAscending = MutableStateFlow(true)
    val songSortAscending: StateFlow<Boolean> = _songSortAscending.asStateFlow()

    private val _albumSort = MutableStateFlow(AlbumSortOption.ALBUM)
    val albumSort: StateFlow<AlbumSortOption> = _albumSort.asStateFlow()

    private val _albumSortAscending = MutableStateFlow(true)
    val albumSortAscending: StateFlow<Boolean> = _albumSortAscending.asStateFlow()

    private val _albumGridColumns = MutableStateFlow(
        prefs.getInt(KEY_ALBUM_GRID_COLS, 2).coerceIn(2, 4)
    )
    val albumGridColumns: StateFlow<Int> = _albumGridColumns.asStateFlow()

    private val _selectedAlbum = MutableStateFlow<SelectedAlbumKey?>(null)
    val selectedAlbum: StateFlow<SelectedAlbumKey?> = _selectedAlbum.asStateFlow()

    private val _selectedArtist = MutableStateFlow<String?>(null)
    val selectedArtist: StateFlow<String?> = _selectedArtist.asStateFlow()

    private val _activePlaylistId = MutableStateFlow<Long?>(null)
    val activePlaylistId: StateFlow<Long?> = _activePlaylistId.asStateFlow()

    private val _isScanning = MutableStateFlow(false)
    val isScanning: StateFlow<Boolean> = _isScanning.asStateFlow()

    private val _lastScanCount = MutableStateFlow<Int?>(null)
    val lastScanCount: StateFlow<Int?> = _lastScanCount.asStateFlow()

    private val _playback = MutableStateFlow(PlaybackUiState())
    val playback: StateFlow<PlaybackUiState> = _playback.asStateFlow()

    val allTracks: StateFlow<List<TrackEntity>> = dao.observeAllTracks()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val allAlbums: StateFlow<List<AlbumSummary>> = dao.observeAlbums()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val allArtists: StateFlow<List<ArtistSummary>> = dao.observeArtists()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val mostPlayed: StateFlow<List<TrackEntity>> = dao.observeMostPlayed()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val filteredTracks: StateFlow<List<TrackEntity>> = combine(
        allTracks,
        _searchQuery,
        _songSort,
        _songSortAscending
    ) { list, q, sort, asc ->
        val query = q.trim()
        val matched = if (query.isEmpty()) list else list.filter {
            it.title.contains(query, ignoreCase = true) ||
                it.artist.contains(query, ignoreCase = true) ||
                it.album.contains(query, ignoreCase = true)
        }
        val sorted = when (sort) {
            SongSortOption.TITLE -> matched.sortedBy { it.title.lowercase() }
            SongSortOption.ARTIST -> matched.sortedWith(compareBy({ it.artist.lowercase() }, { it.title.lowercase() }))
            SongSortOption.ALBUM -> matched.sortedWith(compareBy({ it.album.lowercase() }, { it.title.lowercase() }))
            SongSortOption.DURATION -> matched.sortedBy { it.durationMs }
            SongSortOption.DATE_ADDED -> matched.sortedBy { it.addedAt }
        }
        if (asc) sorted else sorted.asReversed()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val filteredAlbums: StateFlow<List<AlbumSummary>> = combine(
        allAlbums,
        _searchQuery,
        _albumSort,
        _albumSortAscending
    ) { list, q, sort, asc ->
        val query = q.trim()
        val matched = if (query.isEmpty()) list else list.filter {
            it.album.contains(query, ignoreCase = true) ||
                it.artist.contains(query, ignoreCase = true)
        }
        val sorted = when (sort) {
            AlbumSortOption.ALBUM -> matched.sortedBy { it.album.lowercase() }
            AlbumSortOption.ARTIST -> matched.sortedWith(compareBy({ it.artist.lowercase() }, { it.album.lowercase() }))
            AlbumSortOption.TRACK_COUNT -> matched.sortedBy { it.trackCount }
            AlbumSortOption.DATE_ADDED -> matched.sortedBy { it.latestAddedAt }
        }
        if (asc) sorted else sorted.asReversed()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activeAlbumTracks: StateFlow<List<TrackEntity>> = _selectedAlbum
        .flatMapLatest { key ->
            if (key == null) flowOf(emptyList())
            else dao.observeTracksForAlbum(key.album)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val filteredArtists: StateFlow<List<ArtistSummary>> = combine(
        allArtists,
        _searchQuery
    ) { list, q ->
        val query = q.trim()
        if (query.isEmpty()) list else list.filter {
            it.artist.contains(query, ignoreCase = true)
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activeArtistTracks: StateFlow<List<TrackEntity>> = _selectedArtist
        .flatMapLatest { artist ->
            if (artist == null) flowOf(emptyList())
            else dao.observeTracksForArtist(artist)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val favorites: StateFlow<List<TrackEntity>> = dao.observeFavorites()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val recentTracks: StateFlow<List<TrackEntity>> = dao.observeRecentlyPlayed()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val playlists: StateFlow<List<PlaylistWithCount>> = dao.observePlaylists()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activePlaylistTracks: StateFlow<List<TrackEntity>> = _activePlaylistId
        .flatMapLatest { id -> if (id == null) flowOf(emptyList()) else dao.observeTracksForPlaylist(id) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val activeLyricsEntity: StateFlow<LyricEntity?> = _playback
        .map { it.currentTrack?.id }
        .flatMapLatest { id -> if (id == null) flowOf(null) else dao.observeLyrics(id) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val parsedLyrics: StateFlow<ParsedLyrics> = activeLyricsEntity
        .map { LrcParser.parse(it?.rawText) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ParsedLyrics(false, emptyList()))

    private val playerListener = object : Player.Listener {
        override fun onIsPlayingChanged(isPlaying: Boolean) {
            val pos = controller?.currentPosition?.coerceAtLeast(0L) ?: _playback.value.positionMs
            _playback.value = _playback.value.copy(isPlaying = isPlaying, positionMs = pos)
            if (!isPlaying) {
                persistPlaybackState()
            }
        }

        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            if (isRestoringSnapshot) return
            val id = mediaItem?.mediaId?.toLongOrNull() ?: return
            val c = controller
            val match = allTracks.value.firstOrNull { it.id == id }
                ?: _playback.value.queue.firstOrNull { it.id == id }
            val currentIdx = c?.currentMediaItemIndex ?: _playback.value.queue.indexOfFirst { it.id == id }
            val isManualOrAuto = reason != Player.MEDIA_ITEM_TRANSITION_REASON_PLAYLIST_CHANGED
            _playback.value = _playback.value.copy(
                currentTrack = match,
                currentQueueIndex = currentIdx,
                durationMs = match?.durationMs ?: c?.duration?.coerceAtLeast(0L) ?: 0L,
                positionMs = if (isManualOrAuto) 0L else _playback.value.positionMs,
                loopStartMs = if (isManualOrAuto) null else _playback.value.loopStartMs,
                loopEndMs = if (isManualOrAuto) null else _playback.value.loopEndMs
            )
            persistPlaybackState()
            if (isManualOrAuto) {
                viewModelScope.launch(Dispatchers.IO) {
                    dao.recordPlay(id)
                }
            }
        }

        override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) {
            _playback.value = _playback.value.copy(shuffleEnabled = shuffleModeEnabled)
            persistPlaybackState()
        }

        override fun onRepeatModeChanged(repeatMode: Int) {
            _playback.value = _playback.value.copy(repeatMode = repeatMode)
            persistPlaybackState()
        }
    }

    init {
        connectController()
        // Restore last played song + queue as soon as tracks arrive from Room
        viewModelScope.launch {
            allTracks.collect { tracks ->
                if (tracks.isEmpty()) return@collect
                if (_playback.value.currentTrack == null || _playback.value.queue.isEmpty()) {
                    restoreSavedPlayback(tracks, attachToController = true)
                } else {
                    // Refresh favorite / metadata fields for tracks already in queue
                    val byId = tracks.associateBy { it.id }
                    val refreshedQueue = _playback.value.queue.mapNotNull { byId[it.id] }
                    val refreshedCurrent = _playback.value.currentTrack?.let { byId[it.id] }
                        ?: refreshedQueue.getOrNull(_playback.value.currentQueueIndex)
                        ?: refreshedQueue.firstOrNull()
                    val refreshedIdx = if (refreshedCurrent != null) {
                        refreshedQueue.indexOfFirst { it.id == refreshedCurrent.id }
                    } else {
                        -1
                    }
                    _playback.value = _playback.value.copy(
                        currentTrack = refreshedCurrent,
                        queue = refreshedQueue,
                        currentQueueIndex = refreshedIdx
                    )
                    if (!hasRestoredIntoController && controller != null) {
                        restoreSavedPlayback(tracks, attachToController = true)
                    }
                }
            }
        }
        // Lightweight position ticker: polls only while actively playing to save battery
        viewModelScope.launch {
            while (isActive) {
                val c = controller
                if (c != null && c.isPlaying) {
                    val pos = c.currentPosition.coerceAtLeast(0L)
                    val state = _playback.value
                    val loopStart = state.loopStartMs
                    val loopEnd = state.loopEndMs
                    if (loopStart != null && loopEnd != null && pos >= loopEnd) {
                        c.seekTo(loopStart)
                        _playback.value = state.copy(
                            positionMs = loopStart,
                            durationMs = c.duration.coerceAtLeast(state.currentTrack?.durationMs ?: 0L)
                        )
                    } else {
                        _playback.value = state.copy(
                            positionMs = pos,
                            durationMs = c.duration.coerceAtLeast(state.currentTrack?.durationMs ?: 0L)
                        )
                    }
                    val now = System.currentTimeMillis()
                    if (now - lastSavedTickMs > 2_500L) {
                        lastSavedTickMs = now
                        persistPlaybackState()
                    }
                    delay(120L)
                } else {
                    delay(400L)
                }
            }
        }
    }

    private fun connectController() {
        val app = getApplication<Application>()
        val token = SessionToken(app, ComponentName(app, PlaybackService::class.java))
        controllerFuture = MediaController.Builder(app, token).buildAsync().also { future ->
            future.addListener(
                {
                    runCatching { future.get() }.getOrNull()?.let { mc ->
                        controller = mc
                        mc.addListener(playerListener)
                        syncOrRestoreFromController(mc)
                    }
                },
                ContextCompat.getMainExecutor(app)
            )
        }
    }

    private fun syncOrRestoreFromController(mc: MediaController) {
        val tracks = allTracks.value
        val count = mc.mediaItemCount
        if (count > 0) {
            // Reopened while background PlaybackService still holds the live queue
            val byId = tracks.associateBy { it.id }
            val liveQueue = ArrayList<TrackEntity>(count)
            for (i in 0 until count) {
                val id = mc.getMediaItemAt(i).mediaId.toLongOrNull()
                val match = if (id != null) byId[id] else null
                if (match != null) {
                    liveQueue.add(match)
                }
            }
            val currentMediaId = mc.currentMediaItem?.mediaId?.toLongOrNull()
            val liveTrack = if (currentMediaId != null) byId[currentMediaId] else null
            val liveIdx = if (liveTrack != null) liveQueue.indexOfFirst { it.id == liveTrack.id } else -1
            if (liveTrack != null && liveQueue.isNotEmpty()) {
                hasRestoredIntoController = true
                _playback.value = _playback.value.copy(
                    currentTrack = liveTrack,
                    queue = liveQueue,
                    currentQueueIndex = liveIdx,
                    isPlaying = mc.isPlaying,
                    positionMs = mc.currentPosition.coerceAtLeast(0L),
                    durationMs = mc.duration.coerceAtLeast(liveTrack.durationMs),
                    shuffleEnabled = mc.shuffleModeEnabled,
                    repeatMode = mc.repeatMode
                )
                persistPlaybackState()
                return
            }
        }
        if (tracks.isNotEmpty()) {
            restoreSavedPlayback(tracks, attachToController = true)
        } else {
            _playback.value = _playback.value.copy(
                shuffleEnabled = prefs.getBoolean(KEY_SHUFFLE, mc.shuffleModeEnabled),
                repeatMode = prefs.getInt(KEY_REPEAT, mc.repeatMode),
                playbackSpeed = prefs.getFloat(KEY_SPEED, 1.0f).coerceIn(0.5f, 2.0f)
            )
        }
    }

    private fun restoreSavedPlayback(tracks: List<TrackEntity>, attachToController: Boolean) {
        if (tracks.isEmpty()) return
        val byId = tracks.associateBy { it.id }
        val savedQueueStr = prefs.getString(KEY_QUEUE_IDS, null).orEmpty()
        val savedIds = if (savedQueueStr.isNotBlank()) {
            savedQueueStr.split(',').mapNotNull { it.trim().toLongOrNull() }
        } else {
            emptyList()
        }
        val restoredQueue = savedIds.mapNotNull { byId[it] }.ifEmpty { tracks }
        val savedTrackId = prefs.getLong(KEY_LAST_TRACK_ID, -1L)
        val recentFallback = tracks
            .filter { (it.lastPlayedAt ?: 0L) > 0L }
            .maxByOrNull { it.lastPlayedAt ?: 0L }
        val targetTrack = byId[savedTrackId]
            ?: recentFallback
            ?: restoredQueue.firstOrNull()
            ?: tracks.first()

        val finalQueue = if (restoredQueue.any { it.id == targetTrack.id }) {
            restoredQueue
        } else {
            listOf(targetTrack) + restoredQueue
        }
        val targetIdx = finalQueue.indexOfFirst { it.id == targetTrack.id }.coerceAtLeast(0)
        val savedPos = if (targetTrack.id == savedTrackId) {
            prefs.getLong(KEY_LAST_POS_MS, 0L).coerceIn(0L, targetTrack.durationMs.coerceAtLeast(0L))
        } else {
            0L
        }
        val savedShuffle = prefs.getBoolean(KEY_SHUFFLE, false)
        val savedRepeat = prefs.getInt(KEY_REPEAT, Player.REPEAT_MODE_OFF)
        val savedSpeed = prefs.getFloat(KEY_SPEED, 1.0f).coerceIn(0.5f, 2.0f)

        _playback.value = _playback.value.copy(
            currentTrack = targetTrack,
            queue = finalQueue,
            currentQueueIndex = targetIdx,
            positionMs = savedPos,
            durationMs = targetTrack.durationMs,
            shuffleEnabled = savedShuffle,
            repeatMode = savedRepeat,
            playbackSpeed = savedSpeed
        )

        val mc = controller
        if (attachToController && mc != null && mc.mediaItemCount == 0 && !hasRestoredIntoController) {
            isRestoringSnapshot = true
            try {
                mc.setMediaItems(finalQueue.map(::toMediaItem), targetIdx, savedPos)
                mc.shuffleModeEnabled = savedShuffle
                mc.repeatMode = savedRepeat
                mc.setPlaybackSpeed(savedSpeed)
                mc.prepare()
                hasRestoredIntoController = true
            } finally {
                isRestoringSnapshot = false
            }
        }
    }

    private fun persistPlaybackState() {
        val state = _playback.value
        val track = state.currentTrack ?: return
        val idsString = state.queue.take(500).joinToString(",") { it.id.toString() }
        prefs.edit()
            .putLong(KEY_LAST_TRACK_ID, track.id)
            .putString(KEY_QUEUE_IDS, idsString)
            .putLong(KEY_LAST_POS_MS, state.positionMs.coerceAtLeast(0L))
            .putBoolean(KEY_SHUFFLE, state.shuffleEnabled)
            .putInt(KEY_REPEAT, state.repeatMode)
            .putFloat(KEY_SPEED, state.playbackSpeed)
            .apply()
    }

    private fun toMediaItem(track: TrackEntity): MediaItem {
        return MediaItem.Builder()
            .setMediaId(track.id.toString())
            .setUri(Uri.parse(track.contentUri))
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(track.title)
                    .setArtist(track.artist)
                    .setAlbumTitle(track.album)
                    .setArtworkUri(track.albumArtUri?.let(Uri::parse))
                    .build()
            )
            .build()
    }

    /**
     * Scans device MediaStore on Dispatchers.IO.
     * Triggered automatically on first install/launch and whenever user refreshes.
     */
    fun scanLibrary() {
        if (_isScanning.value) return
        viewModelScope.launch {
            _isScanning.value = true
            try {
                val count = scanner.scanAndSync()
                _lastScanCount.value = count
            } finally {
                _isScanning.value = false
            }
        }
    }

    fun setSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun setSongSort(option: SongSortOption) {
        if (_songSort.value == option) {
            _songSortAscending.value = !_songSortAscending.value
        } else {
            _songSort.value = option
            _songSortAscending.value = option != SongSortOption.DATE_ADDED && option != SongSortOption.DURATION
        }
    }

    fun toggleSongSortDirection() {
        _songSortAscending.value = !_songSortAscending.value
    }

    fun setAlbumSort(option: AlbumSortOption) {
        if (_albumSort.value == option) {
            _albumSortAscending.value = !_albumSortAscending.value
        } else {
            _albumSort.value = option
            _albumSortAscending.value = option != AlbumSortOption.DATE_ADDED && option != AlbumSortOption.TRACK_COUNT
        }
    }

    fun toggleAlbumSortDirection() {
        _albumSortAscending.value = !_albumSortAscending.value
    }

    fun setAlbumGridColumns(columns: Int) {
        val clamped = columns.coerceIn(2, 4)
        _albumGridColumns.value = clamped
        prefs.edit().putInt(KEY_ALBUM_GRID_COLS, clamped).apply()
    }

    fun selectTab(tab: LibraryTab) {
        _selectedTab.value = tab
        if (tab != LibraryTab.PLAYLISTS) _activePlaylistId.value = null
        if (tab != LibraryTab.ALBUMS) _selectedAlbum.value = null
        if (tab != LibraryTab.ARTISTS) _selectedArtist.value = null
    }

    fun openAlbum(album: AlbumSummary?) {
        _selectedAlbum.value = album?.let { SelectedAlbumKey(it.album, it.artist) }
    }

    fun openArtist(artist: String?) {
        _selectedArtist.value = artist
    }

    fun openPlaylist(playlistId: Long?) {
        _activePlaylistId.value = playlistId
    }

    fun playTracks(tracks: List<TrackEntity>, startIndex: Int) {
        val c = controller ?: return
        if (tracks.isEmpty() || startIndex !in tracks.indices) return
        val items = tracks.map(::toMediaItem)
        hasRestoredIntoController = true
        c.setMediaItems(items, startIndex, 0L)
        c.prepare()
        c.play()
        _playback.value = _playback.value.copy(
            currentTrack = tracks[startIndex],
            queue = tracks,
            currentQueueIndex = startIndex,
            durationMs = tracks[startIndex].durationMs,
            positionMs = 0L,
            isPlaying = true
        )
        persistPlaybackState()
    }

    fun playTracksShuffled(tracks: List<TrackEntity>) {
        if (tracks.isEmpty()) return
        controller?.shuffleModeEnabled = true
        playTracks(tracks, (tracks.indices).random())
    }

    fun playQueueIndex(index: Int) {
        val state = _playback.value
        val queue = state.queue
        if (index !in queue.indices) return
        val c = controller
        if (c != null && c.mediaItemCount == queue.size) {
            c.seekToDefaultPosition(index)
            c.prepare()
            c.play()
            _playback.value = state.copy(
                currentTrack = queue[index],
                currentQueueIndex = index,
                durationMs = queue[index].durationMs,
                positionMs = 0L,
                isPlaying = true
            )
            persistPlaybackState()
        } else {
            playTracks(queue, index)
        }
    }

    fun removeFromQueue(index: Int) {
        val state = _playback.value
        val queue = state.queue
        if (index !in queue.indices) return
        val updated = queue.toMutableList().apply { removeAt(index) }
        val c = controller
        if (c != null && c.mediaItemCount == queue.size) {
            c.removeMediaItem(index)
        }
        val nextCurrentIdx = when {
            updated.isEmpty() -> -1
            index < state.currentQueueIndex -> state.currentQueueIndex - 1
            index == state.currentQueueIndex -> state.currentQueueIndex.coerceAtMost(updated.lastIndex)
            else -> state.currentQueueIndex
        }
        val nextTrack = updated.getOrNull(nextCurrentIdx)
        _playback.value = state.copy(
            queue = updated,
            currentQueueIndex = nextCurrentIdx,
            currentTrack = nextTrack,
            durationMs = nextTrack?.durationMs ?: 0L,
            positionMs = if (index == state.currentQueueIndex) 0L else state.positionMs
        )
        persistPlaybackState()
    }

    fun clearUpcomingQueue() {
        val state = _playback.value
        val current = state.currentTrack ?: return
        val currentIdx = state.currentQueueIndex
        val c = controller
        if (c != null && currentIdx in 0 until c.mediaItemCount) {
            if (currentIdx + 1 < c.mediaItemCount) {
                c.removeMediaItems(currentIdx + 1, c.mediaItemCount)
            }
            if (currentIdx > 0) {
                c.removeMediaItems(0, currentIdx)
            }
        }
        _playback.value = state.copy(
            queue = listOf(current),
            currentQueueIndex = 0
        )
        persistPlaybackState()
    }

    fun togglePlayPause() {
        val c = controller ?: return
        if (c.mediaItemCount == 0 && _playback.value.queue.isNotEmpty()) {
            val state = _playback.value
            val idx = state.currentQueueIndex.coerceIn(0, state.queue.lastIndex)
            isRestoringSnapshot = true
            try {
                c.setMediaItems(state.queue.map(::toMediaItem), idx, state.positionMs)
                c.prepare()
                hasRestoredIntoController = true
            } finally {
                isRestoringSnapshot = false
            }
            c.play()
            return
        }
        if (c.isPlaying) {
            c.pause()
            persistPlaybackState()
        } else {
            c.play()
        }
    }

    fun seekTo(positionMs: Long) {
        val c = controller ?: return
        val clamped = positionMs.coerceAtLeast(0L)
        c.seekTo(clamped)
        _playback.value = _playback.value.copy(positionMs = clamped)
        persistPlaybackState()
    }

    fun skipNext() {
        val c = controller ?: return
        if (c.mediaItemCount == 0 && _playback.value.queue.isNotEmpty()) {
            val nextIdx = (_playback.value.currentQueueIndex + 1) % _playback.value.queue.size
            playQueueIndex(nextIdx)
            return
        }
        if (c.hasNextMediaItem()) {
            c.seekToNext()
        } else if (_playback.value.queue.isNotEmpty()) {
            playQueueIndex(0)
        }
    }

    fun skipPrevious() {
        val c = controller ?: return
        if (c.currentPosition > 3_000L) {
            c.seekTo(0L)
            _playback.value = _playback.value.copy(positionMs = 0L)
            persistPlaybackState()
        } else if (c.hasPreviousMediaItem()) {
            c.seekToPrevious()
        } else if (_playback.value.queue.isNotEmpty()) {
            playQueueIndex(_playback.value.queue.lastIndex)
        }
    }

    fun toggleShuffle() {
        val c = controller ?: return
        c.shuffleModeEnabled = !c.shuffleModeEnabled
        persistPlaybackState()
    }

    fun cycleRepeatMode() {
        val c = controller ?: return
        c.repeatMode = when (c.repeatMode) {
            Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
            Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
            else -> Player.REPEAT_MODE_OFF
        }
        persistPlaybackState()
    }

    fun setPlaybackSpeed(speed: Float) {
        val clamped = speed.coerceIn(0.5f, 2.0f)
        controller?.setPlaybackSpeed(clamped)
        _playback.value = _playback.value.copy(playbackSpeed = clamped)
        persistPlaybackState()
    }

    fun cycleAbLoop() {
        val c = controller ?: return
        val state = _playback.value
        val pos = c.currentPosition.coerceAtLeast(0L)
        val start = state.loopStartMs
        val end = state.loopEndMs
        when {
            start == null -> _playback.value = state.copy(loopStartMs = pos, loopEndMs = null)
            end == null && pos > start + 500L -> _playback.value = state.copy(loopEndMs = pos)
            else -> _playback.value = state.copy(loopStartMs = null, loopEndMs = null)
        }
    }

    fun startSleepTimerMinutes(minutes: Int) {
        sleepJob?.cancel()
        if (minutes <= 0) {
            _playback.value = _playback.value.copy(sleepRemainingSec = null)
            return
        }
        var remaining = minutes * 60
        _playback.value = _playback.value.copy(sleepRemainingSec = remaining)
        sleepJob = viewModelScope.launch {
            while (remaining > 0 && isActive) {
                delay(1_000L)
                remaining -= 1
                _playback.value = _playback.value.copy(sleepRemainingSec = remaining)
            }
            if (isActive && remaining <= 0) {
                controller?.pause()
                _playback.value = _playback.value.copy(sleepRemainingSec = null)
            }
        }
    }

    fun cancelSleepTimer() {
        sleepJob?.cancel()
        sleepJob = null
        _playback.value = _playback.value.copy(sleepRemainingSec = null)
    }

    fun toggleFavorite(trackId: Long) {
        viewModelScope.launch(Dispatchers.IO) {
            dao.toggleFavorite(trackId)
            val current = _playback.value.currentTrack
            if (current != null && current.id == trackId) {
                _playback.value = _playback.value.copy(
                    currentTrack = current.copy(favorite = !current.favorite)
                )
            }
        }
    }

    fun createPlaylist(name: String, description: String) {
        val trimmed = name.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch(Dispatchers.IO) {
            dao.insertPlaylist(PlaylistEntity(name = trimmed, description = description.trim()))
        }
    }

    fun deletePlaylist(playlistId: Long) {
        viewModelScope.launch(Dispatchers.IO) {
            dao.deletePlaylist(playlistId)
            if (_activePlaylistId.value == playlistId) {
                _activePlaylistId.value = null
            }
        }
    }

    fun addTrackToPlaylist(playlistId: Long, trackId: Long) {
        viewModelScope.launch(Dispatchers.IO) {
            dao.addTrackToPlaylist(playlistId, trackId)
        }
    }

    fun removeTrackFromPlaylist(playlistId: Long, trackId: Long) {
        viewModelScope.launch(Dispatchers.IO) {
            dao.removeTrackFromPlaylist(playlistId, trackId)
        }
    }

    fun saveLyrics(trackId: Long, rawText: String, offsetMs: Long = 0L) {
        viewModelScope.launch(Dispatchers.IO) {
            dao.upsertLyrics(LyricEntity(trackId = trackId, rawText = rawText, offsetMs = offsetMs))
        }
    }

    fun nudgeLyricsOffset(deltaMs: Long) {
        val entity = activeLyricsEntity.value ?: return
        viewModelScope.launch(Dispatchers.IO) {
            dao.updateLyricsOffset(entity.trackId, entity.offsetMs + deltaMs)
        }
    }

    fun playFrom(positionMs: Long) {
        val c = controller ?: return
        val clamped = positionMs.coerceAtLeast(0L)
        c.seekTo(clamped)
        if (!c.isPlaying) c.play()
        _playback.value = _playback.value.copy(positionMs = clamped, isPlaying = true)
    }

    fun pausePlayback() {
        val c = controller ?: return
        if (c.isPlaying) c.pause()
        _playback.value = _playback.value.copy(isPlaying = false)
    }

    fun trimTrack(
        track: TrackEntity,
        startMs: Long,
        endMs: Long,
        outputTitle: String,
        applyFade: Boolean,
        onResult: (Result<String>) -> Unit
    ) {
        viewModelScope.launch {
            val result = AudioTrimmer.trimTrack(
                context = getApplication(),
                track = track,
                startMs = startMs,
                endMs = endMs,
                outputTitle = outputTitle,
                applyFade = applyFade
            )
            withContext(Dispatchers.Main) {
                result.fold(
                    onSuccess = {
                        scanLibrary()
                        onResult(Result.success("Saved to Music/MyMusic Trims"))
                    },
                    onFailure = { err ->
                        onResult(Result.failure(err))
                    }
                )
            }
        }
    }

    override fun onCleared() {
        persistPlaybackState()
        sleepJob?.cancel()
        controller?.removeListener(playerListener)
        controllerFuture?.let { MediaController.releaseFuture(it) }
        super.onCleared()
    }

    companion object {
        private const val PREFS_NAME = "mymusic_playback"
        private const val KEY_LAST_TRACK_ID = "last_track_id"
        private const val KEY_QUEUE_IDS = "queue_ids"
        private const val KEY_LAST_POS_MS = "last_position_ms"
        private const val KEY_SHUFFLE = "shuffle_enabled"
        private const val KEY_REPEAT = "repeat_mode"
        private const val KEY_SPEED = "playback_speed"
        private const val KEY_ALBUM_GRID_COLS = "album_grid_columns"
    }
}
