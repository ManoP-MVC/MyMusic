package com.liner.music.ui

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.media.AudioManager
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCut
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.Player
import coil3.compose.AsyncImage
import com.liner.music.data.AlbumSummary
import com.liner.music.data.ArtistSummary
import com.liner.music.data.PlaylistWithCount
import com.liner.music.data.TrackEntity
import com.liner.music.lyrics.LrcParser
import com.liner.music.ui.theme.AppThemePreset
import com.liner.music.ui.theme.LinerColors
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun LinerApp(
    viewModel: PlayerViewModel,
    hasAudioPermission: Boolean,
    onRequestPermission: () -> Unit,
    onImportLyricsClick: () -> Unit
) {
    val selectedTab by viewModel.selectedTab.collectAsStateWithLifecycle()
    val searchQuery by viewModel.searchQuery.collectAsStateWithLifecycle()
    val allTracks by viewModel.allTracks.collectAsStateWithLifecycle()
    val tracks by viewModel.filteredTracks.collectAsStateWithLifecycle()
    val albums by viewModel.filteredAlbums.collectAsStateWithLifecycle()
    val selectedAlbum by viewModel.selectedAlbum.collectAsStateWithLifecycle()
    val activeAlbumTracks by viewModel.activeAlbumTracks.collectAsStateWithLifecycle()
    val artists by viewModel.filteredArtists.collectAsStateWithLifecycle()
    val selectedArtist by viewModel.selectedArtist.collectAsStateWithLifecycle()
    val activeArtistTracks by viewModel.activeArtistTracks.collectAsStateWithLifecycle()
    val mostPlayed by viewModel.mostPlayed.collectAsStateWithLifecycle()
    val songSort by viewModel.songSort.collectAsStateWithLifecycle()
    val songSortAscending by viewModel.songSortAscending.collectAsStateWithLifecycle()
    val albumSort by viewModel.albumSort.collectAsStateWithLifecycle()
    val albumSortAscending by viewModel.albumSortAscending.collectAsStateWithLifecycle()
    val favorites by viewModel.favorites.collectAsStateWithLifecycle()
    val recentTracks by viewModel.recentTracks.collectAsStateWithLifecycle()
    val playlists by viewModel.playlists.collectAsStateWithLifecycle()
    val activePlaylistId by viewModel.activePlaylistId.collectAsStateWithLifecycle()
    val activePlaylistTracks by viewModel.activePlaylistTracks.collectAsStateWithLifecycle()
    val isScanning by viewModel.isScanning.collectAsStateWithLifecycle()
    val playback by viewModel.playback.collectAsStateWithLifecycle()
    val parsedLyrics by viewModel.parsedLyrics.collectAsStateWithLifecycle()
    val lyricEntity by viewModel.activeLyricsEntity.collectAsStateWithLifecycle()

    val context = LocalContext.current
    var showNowPlaying by remember { mutableStateOf(false) }
    var showCreatePlaylist by remember { mutableStateOf(false) }
    var showThemePicker by remember { mutableStateOf(false) }
    var searchActive by remember { mutableStateOf(false) }
    var trackForPlaylistPicker by remember { mutableStateOf<TrackEntity?>(null) }
    var trackToTrim by remember { mutableStateOf<TrackEntity?>(null) }
    var showQueueSheet by remember { mutableStateOf(false) }
    val searchFocusRequester = remember { FocusRequester() }

    LaunchedEffect(searchActive) {
        if (searchActive) {
            runCatching { searchFocusRequester.requestFocus() }
        }
    }

    // Intercept system navigation Back button so sub-screens, search, and tabs navigate back
    // and pressing Back on the root Songs tab minimizes to background instead of killing the app.
    BackHandler(enabled = true) {
        when {
            trackToTrim != null -> trackToTrim = null
            showQueueSheet -> showQueueSheet = false
            trackForPlaylistPicker != null -> trackForPlaylistPicker = null
            showThemePicker -> showThemePicker = false
            showCreatePlaylist -> showCreatePlaylist = false
            showNowPlaying -> showNowPlaying = false
            searchActive -> {
                searchActive = false
                viewModel.setSearchQuery("")
            }
            selectedTab == LibraryTab.ALBUMS && selectedAlbum != null -> viewModel.openAlbum(null)
            selectedTab == LibraryTab.ARTISTS && selectedArtist != null -> viewModel.openArtist(null)
            selectedTab == LibraryTab.PLAYLISTS && activePlaylistId != null -> viewModel.openPlaylist(null)
            selectedTab != LibraryTab.SONGS -> viewModel.selectTab(LibraryTab.SONGS)
            else -> context.findActivity()?.moveTaskToBack(true)
        }
    }

    val fabTracks = when (selectedTab) {
        LibraryTab.SONGS -> tracks
        LibraryTab.FAVORITES -> favorites
        LibraryTab.MOST_PLAYED -> mostPlayed
        LibraryTab.RECENT -> recentTracks
        LibraryTab.ALBUMS -> if (selectedAlbum != null) activeAlbumTracks else emptyList()
        LibraryTab.ARTISTS -> if (selectedArtist != null) activeArtistTracks else emptyList()
        LibraryTab.PLAYLISTS -> if (activePlaylistId != null) activePlaylistTracks else emptyList()
    }

    Scaffold(
        containerColor = LinerColors.Canvas,
        floatingActionButton = {
            if (hasAudioPermission && fabTracks.isNotEmpty()) {
                FloatingActionButton(
                    onClick = { viewModel.playTracksShuffled(fabTracks) },
                    containerColor = LinerColors.Amber,
                    contentColor = LinerColors.OnAmber,
                    shape = CircleShape,
                    elevation = FloatingActionButtonDefaults.elevation(defaultElevation = 6.dp),
                    modifier = Modifier.size(54.dp)
                ) {
                    Icon(Icons.Rounded.Shuffle, contentDescription = "Shuffle play")
                }
            }
        },
        topBar = {
            Column(modifier = Modifier.background(LinerColors.Surface)) {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = LinerColors.Surface,
                        titleContentColor = LinerColors.Ink
                    ),
                    navigationIcon = {
                        if (searchActive) {
                            IconButton(
                                onClick = {
                                    searchActive = false
                                    viewModel.setSearchQuery("")
                                }
                            ) {
                                Icon(
                                    Icons.AutoMirrored.Rounded.ArrowBack,
                                    contentDescription = "Close search",
                                    tint = LinerColors.Ink
                                )
                            }
                        }
                    },
                    title = {
                        if (searchActive) {
                            val hint = when (selectedTab) {
                                LibraryTab.ALBUMS -> "Search albums or artists..."
                                LibraryTab.ARTISTS -> "Search artists..."
                                else -> "Search songs, albums, artists..."
                            }
                            BasicTextField(
                                value = searchQuery,
                                onValueChange = viewModel::setSearchQuery,
                                singleLine = true,
                                cursorBrush = SolidColor(LinerColors.Amber),
                                textStyle = TextStyle(
                                    color = LinerColors.Ink,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Normal
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .focusRequester(searchFocusRequester),
                                decorationBox = { innerTextField ->
                                    Box(contentAlignment = Alignment.CenterStart) {
                                        if (searchQuery.isEmpty()) {
                                            Text(hint, color = LinerColors.InkSubtle, fontSize = 15.sp)
                                        }
                                        innerTextField()
                                    }
                                }
                            )
                        } else {
                            Text(
                                text = "MyMusic",
                                fontFamily = FontFamily.Serif,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    },
                    actions = {
                        if (searchActive) {
                            if (searchQuery.isNotEmpty()) {
                                IconButton(onClick = { viewModel.setSearchQuery("") }) {
                                    Icon(Icons.Rounded.Close, contentDescription = "Clear search", tint = LinerColors.InkMuted)
                                }
                            }
                        } else {
                            IconButton(onClick = { searchActive = true }) {
                                Icon(Icons.Rounded.Search, contentDescription = "Search", tint = LinerColors.Ink)
                            }
                            IconButton(onClick = { showThemePicker = true }) {
                                Icon(Icons.Rounded.Palette, contentDescription = "Change theme", tint = LinerColors.InkMuted)
                            }
                            if (selectedTab == LibraryTab.PLAYLISTS && activePlaylistId == null) {
                                IconButton(onClick = { showCreatePlaylist = true }) {
                                    Icon(Icons.Rounded.Add, contentDescription = "New playlist", tint = LinerColors.Amber)
                                }
                            }
                            IconButton(onClick = { if (hasAudioPermission) viewModel.scanLibrary() else onRequestPermission() }) {
                                Icon(
                                    Icons.Rounded.Refresh,
                                    contentDescription = "Rescan library",
                                    tint = if (isScanning) LinerColors.Amber else LinerColors.InkMuted
                                )
                            }
                        }
                    }
                )

                if (isScanning) {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().height(2.dp),
                        color = LinerColors.Amber,
                        trackColor = LinerColors.Hairline
                    )
                }

                ScrollableTabRow(
                    selectedTabIndex = selectedTab.ordinal,
                    edgePadding = 12.dp,
                    containerColor = LinerColors.Surface,
                    contentColor = LinerColors.Ink,
                    indicator = { positions ->
                        Box(
                            Modifier
                                .tabIndicatorOffset(positions[selectedTab.ordinal])
                                .height(2.dp)
                                .background(LinerColors.Amber)
                        )
                    },
                    divider = { HorizontalDivider(color = LinerColors.Hairline) }
                ) {
                    val labels = listOf("Songs", "Albums", "Artists", "Favorites", "Most Played", "Recent", "Playlists")
                    LibraryTab.entries.forEachIndexed { idx, tab ->
                        Tab(
                            selected = selectedTab == tab,
                            onClick = { viewModel.selectTab(tab) },
                            text = {
                                Text(
                                    text = labels[idx],
                                    maxLines = 1,
                                    color = if (selectedTab == tab) LinerColors.Ink else LinerColors.InkMuted,
                                    fontSize = 13.sp,
                                    fontWeight = if (selectedTab == tab) FontWeight.SemiBold else FontWeight.Normal
                                )
                            }
                        )
                    }
                }
            }
        },
        bottomBar = {
            playback.currentTrack?.let { current ->
                MiniPlayerBar(
                    track = current,
                    isPlaying = playback.isPlaying,
                    positionMs = playback.positionMs,
                    durationMs = playback.durationMs,
                    onClick = { showNowPlaying = true },
                    onTogglePlay = viewModel::togglePlayPause,
                    onNext = viewModel::skipNext,
                    onOpenQueue = { showQueueSheet = true }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (!hasAudioPermission) {
                EmptyPermissionState(onRequestPermission = onRequestPermission)
            } else {
                when (selectedTab) {
                    LibraryTab.SONGS -> {
                        val songsCountText = if (searchQuery.isNotBlank()) {
                            "${tracks.size} of ${allTracks.size} ${if (allTracks.size == 1) "Song" else "Songs"}"
                        } else {
                            "${allTracks.size} ${if (allTracks.size == 1) "Song" else "Songs"}"
                        }
                        Column(Modifier.fillMaxSize()) {
                            CountAndSortHeader(
                                countLabel = songsCountText,
                                sortLabel = songSort.label,
                                ascending = songSortAscending,
                                sortOptions = SongSortOption.entries.map { it.label },
                                onSelectSort = { idx -> viewModel.setSongSort(SongSortOption.entries[idx]) },
                                onToggleDirection = viewModel::toggleSongSortDirection
                            )

                            // Cross-search matching albums right inside Songs search
                            if (searchQuery.isNotBlank() && albums.isNotEmpty()) {
                                Text(
                                    text = "Matching albums",
                                    color = LinerColors.InkMuted,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                                )
                                LazyRow(
                                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    items(albums, key = { "${it.album}-${it.artist}" }) { alb ->
                                        Column(
                                            modifier = Modifier
                                                .width(120.dp)
                                                .clickable {
                                                    viewModel.selectTab(LibraryTab.ALBUMS)
                                                    viewModel.openAlbum(alb)
                                                }
                                        ) {
                                            TrackCover(
                                                uri = alb.albumArtUri,
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .aspectRatio(1f)
                                                    .clip(RoundedCornerShape(10.dp))
                                            )
                                            Spacer(Modifier.height(6.dp))
                                            Text(
                                                text = alb.album,
                                                color = LinerColors.Ink,
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Medium,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Text(
                                                text = alb.artist,
                                                color = LinerColors.InkMuted,
                                                fontSize = 11.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                }
                                HorizontalDivider(color = LinerColors.Hairline, modifier = Modifier.padding(vertical = 6.dp))
                            }

                            TrackLazyList(
                                tracks = tracks,
                                currentTrackId = playback.currentTrack?.id,
                                emptyMessage = if (isScanning) "Scanning device audio..." else "No matching songs found.",
                                onTrackClick = { idx -> viewModel.playTracks(tracks, idx) },
                                onToggleFavorite = viewModel::toggleFavorite,
                                onAddToPlaylist = { trackForPlaylistPicker = it }
                            )
                        }
                    }

                    LibraryTab.ALBUMS -> {
                        val openAlbum = selectedAlbum
                        if (openAlbum == null) {
                            val totalAlbumSongs = albums.sumOf { it.trackCount }
                            val albumsCountText = "${albums.size} ${if (albums.size == 1) "Album" else "Albums"} · $totalAlbumSongs ${if (totalAlbumSongs == 1) "Song" else "Songs"}"
                            Column(Modifier.fillMaxSize()) {
                                CountAndSortHeader(
                                    countLabel = albumsCountText,
                                    sortLabel = albumSort.label,
                                    ascending = albumSortAscending,
                                    sortOptions = AlbumSortOption.entries.map { it.label },
                                    onSelectSort = { idx -> viewModel.setAlbumSort(AlbumSortOption.entries[idx]) },
                                    onToggleDirection = viewModel::toggleAlbumSortDirection
                                )
                                AlbumsGrid(
                                    albums = albums,
                                    emptyMessage = if (isScanning) "Scanning albums..." else "No matching albums found.",
                                    onAlbumClick = viewModel::openAlbum
                                )
                            }
                        } else {
                            AlbumDetailView(
                                albumName = openAlbum.album,
                                artistName = openAlbum.artist,
                                tracks = activeAlbumTracks,
                                currentTrackId = playback.currentTrack?.id,
                                onBack = { viewModel.openAlbum(null) },
                                onPlayAll = { viewModel.playTracks(activeAlbumTracks, 0) },
                                onShuffle = { viewModel.playTracksShuffled(activeAlbumTracks) },
                                onTrackClick = { idx -> viewModel.playTracks(activeAlbumTracks, idx) },
                                onToggleFavorite = viewModel::toggleFavorite,
                                onAddToPlaylist = { trackForPlaylistPicker = it }
                            )
                        }
                    }

                    LibraryTab.ARTISTS -> {
                        val openArtist = selectedArtist
                        if (openArtist == null) {
                            Column(Modifier.fillMaxSize()) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${artists.size} ${if (artists.size == 1) "Artist" else "Artists"}",
                                        color = LinerColors.InkMuted,
                                        fontSize = 13.sp
                                    )
                                }
                                ArtistsGrid(
                                    artists = artists,
                                    emptyMessage = if (isScanning) "Scanning artists..." else "No matching artists found.",
                                    onArtistClick = { viewModel.openArtist(it.artist) }
                                )
                            }
                        } else {
                            ArtistDetailView(
                                artistName = openArtist,
                                tracks = activeArtistTracks,
                                currentTrackId = playback.currentTrack?.id,
                                onBack = { viewModel.openArtist(null) },
                                onPlayAll = { viewModel.playTracks(activeArtistTracks, 0) },
                                onShuffle = { viewModel.playTracksShuffled(activeArtistTracks) },
                                onTrackClick = { idx -> viewModel.playTracks(activeArtistTracks, idx) },
                                onToggleFavorite = viewModel::toggleFavorite,
                                onAddToPlaylist = { trackForPlaylistPicker = it }
                            )
                        }
                    }

                    LibraryTab.FAVORITES -> TrackLazyList(
                        tracks = favorites,
                        currentTrackId = playback.currentTrack?.id,
                        emptyMessage = "No favorite tracks yet.",
                        onTrackClick = { idx -> viewModel.playTracks(favorites, idx) },
                        onToggleFavorite = viewModel::toggleFavorite,
                        onAddToPlaylist = { trackForPlaylistPicker = it }
                    )

                    LibraryTab.MOST_PLAYED -> TrackLazyList(
                        tracks = mostPlayed,
                        currentTrackId = playback.currentTrack?.id,
                        emptyMessage = "Listen to songs to rank your most played tracks.",
                        onTrackClick = { idx -> viewModel.playTracks(mostPlayed, idx) },
                        onToggleFavorite = viewModel::toggleFavorite,
                        onAddToPlaylist = { trackForPlaylistPicker = it }
                    )

                    LibraryTab.RECENT -> TrackLazyList(
                        tracks = recentTracks,
                        currentTrackId = playback.currentTrack?.id,
                        emptyMessage = "Play a track to see your listening history.",
                        onTrackClick = { idx -> viewModel.playTracks(recentTracks, idx) },
                        onToggleFavorite = viewModel::toggleFavorite,
                        onAddToPlaylist = { trackForPlaylistPicker = it }
                    )

                    LibraryTab.PLAYLISTS -> {
                        val openId = activePlaylistId
                        if (openId == null) {
                            PlaylistsList(
                                playlists = playlists,
                                onOpen = viewModel::openPlaylist,
                                onDelete = viewModel::deletePlaylist,
                                onCreateClick = { showCreatePlaylist = true }
                            )
                        } else {
                            val meta = playlists.firstOrNull { it.id == openId }
                            Column(Modifier.fillMaxSize()) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    TextButton(onClick = { viewModel.openPlaylist(null) }) {
                                        Text("All playlists", color = LinerColors.Amber)
                                    }
                                    Text(
                                        text = meta?.name ?: "Playlist",
                                        color = LinerColors.Ink,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${activePlaylistTracks.size} tracks",
                                        color = LinerColors.InkMuted,
                                        fontSize = 12.sp
                                    )
                                }
                                HorizontalDivider(color = LinerColors.Hairline)
                                TrackLazyList(
                                    tracks = activePlaylistTracks,
                                    currentTrackId = playback.currentTrack?.id,
                                    emptyMessage = "Use the + icon on any song to add it here.",
                                    onTrackClick = { idx -> viewModel.playTracks(activePlaylistTracks, idx) },
                                    onToggleFavorite = viewModel::toggleFavorite,
                                    onAddToPlaylist = { trackForPlaylistPicker = it },
                                    onRemoveFromPlaylist = { trackId ->
                                        viewModel.removeTrackFromPlaylist(openId, trackId)
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreatePlaylist) {
        CreatePlaylistDialog(
            onDismiss = { showCreatePlaylist = false },
            onCreate = { name, desc ->
                viewModel.createPlaylist(name, desc)
                showCreatePlaylist = false
            }
        )
    }

    if (showThemePicker) {
        ThemePickerDialog(
            currentTheme = LinerColors.activeTheme,
            onSelectTheme = { preset ->
                LinerColors.selectTheme(preset, context)
            },
            onDismiss = { showThemePicker = false }
        )
    }

    trackForPlaylistPicker?.let { track ->
        AlertDialog(
            onDismissRequest = { trackForPlaylistPicker = null },
            containerColor = LinerColors.SurfaceElevated,
            title = { Text("Add to playlist", color = LinerColors.Ink) },
            text = {
                if (playlists.isEmpty()) {
                    Text("Create a playlist first in the Playlists tab.", color = LinerColors.InkMuted)
                } else {
                    Column {
                        playlists.forEach { pl ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        viewModel.addTrackToPlaylist(pl.id, track.id)
                                        trackForPlaylistPicker = null
                                    }
                                    .padding(vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(pl.name, color = LinerColors.Ink)
                                Text("${pl.trackCount}", color = LinerColors.InkMuted, fontSize = 12.sp)
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { trackForPlaylistPicker = null }) {
                    Text("Close", color = LinerColors.Amber)
                }
            }
        )
    }

    val activeTrack = playback.currentTrack
    if (showNowPlaying && activeTrack != null) {
        ModalBottomSheet(
            onDismissRequest = { showNowPlaying = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = LinerColors.Canvas,
            dragHandle = null
        ) {
            NowPlayingSheet(
                track = activeTrack,
                playback = playback,
                parsedLyrics = parsedLyrics,
                offsetMs = (lyricEntity?.offsetMs ?: 0L) + parsedLyrics.fileOffsetMs,
                onDismiss = { showNowPlaying = false },
                onTogglePlay = viewModel::togglePlayPause,
                onPrev = viewModel::skipPrevious,
                onNext = viewModel::skipNext,
                onSeek = viewModel::seekTo,
                onToggleShuffle = viewModel::toggleShuffle,
                onCycleRepeat = viewModel::cycleRepeatMode,
                onToggleFavorite = { viewModel.toggleFavorite(activeTrack.id) },
                onImportLyrics = onImportLyricsClick,
                onNudgeOffset = viewModel::nudgeLyricsOffset,
                onSetSpeed = viewModel::setPlaybackSpeed,
                onCycleAbLoop = viewModel::cycleAbLoop,
                onStartSleepTimer = viewModel::startSleepTimerMinutes,
                onCancelSleepTimer = viewModel::cancelSleepTimer,
                onOpenTrim = { trackToTrim = activeTrack },
                onOpenQueue = { showQueueSheet = true }
            )
        }
    }

    if (showQueueSheet) {
        ModalBottomSheet(
            onDismissRequest = { showQueueSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = LinerColors.SurfaceElevated
        ) {
            PlayingQueueSheet(
                queue = playback.queue,
                currentIndex = playback.currentQueueIndex,
                isPlaying = playback.isPlaying,
                onPlayIndex = { idx -> viewModel.playQueueIndex(idx) },
                onRemoveIndex = { idx -> viewModel.removeFromQueue(idx) },
                onClearUpcoming = { viewModel.clearUpcomingQueue() },
                onDismiss = { showQueueSheet = false }
            )
        }
    }

    trackToTrim?.let { target ->
        TrimAudioDialog(
            track = target,
            playback = playback,
            onPreviewStart = { startMs -> viewModel.playFrom(startMs) },
            onPreviewStop = { viewModel.pausePlayback() },
            onSaveTrim = { startMs, endMs, title, applyFade, onDone ->
                viewModel.trimTrack(
                    track = target,
                    startMs = startMs,
                    endMs = endMs,
                    outputTitle = title,
                    applyFade = applyFade,
                    onResult = onDone
                )
            },
            onDismiss = { trackToTrim = null }
        )
    }
}

@Composable
private fun CountAndSortHeader(
    countLabel: String,
    sortLabel: String,
    ascending: Boolean,
    sortOptions: List<String>,
    onSelectSort: (Int) -> Unit,
    onToggleDirection: () -> Unit
) {
    var menuOpen by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 8.dp, top = 6.dp, bottom = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = countLabel,
            color = LinerColors.InkMuted,
            fontSize = 13.sp,
            fontFamily = FontFamily.SansSerif
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box {
                TextButton(
                    onClick = { menuOpen = true },
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = sortLabel,
                        color = LinerColors.InkMuted,
                        fontSize = 13.sp
                    )
                }
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    sortOptions.forEachIndexed { idx, label ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = label,
                                    color = if (label == sortLabel) LinerColors.Amber else LinerColors.Ink
                                )
                            },
                            onClick = {
                                menuOpen = false
                                onSelectSort(idx)
                            }
                        )
                    }
                }
            }
            IconButton(onClick = onToggleDirection, modifier = Modifier.size(32.dp)) {
                Icon(
                    imageVector = if (ascending) Icons.Rounded.ArrowUpward else Icons.Rounded.ArrowDownward,
                    contentDescription = "Toggle sort order",
                    tint = LinerColors.InkMuted,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
private fun ThemePickerDialog(
    currentTheme: AppThemePreset,
    onSelectTheme: (AppThemePreset) -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = LinerColors.SurfaceElevated,
        title = {
            Text(
                text = "App Theme",
                color = LinerColors.Ink,
                fontFamily = FontFamily.Serif,
                fontSize = 20.sp
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AppThemePreset.entries.forEach { preset ->
                    val selected = preset == currentTheme
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) preset.palette.amber.copy(alpha = 0.14f) else LinerColors.Surface)
                            .border(
                                width = 1.dp,
                                color = if (selected) preset.palette.amber else LinerColors.Hairline,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable { onSelectTheme(preset) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(preset.palette.canvas)
                                .border(1.5.dp, preset.palette.inkMuted.copy(alpha = 0.3f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(14.dp)
                                    .clip(CircleShape)
                                    .background(preset.palette.amber)
                            )
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = preset.label,
                                color = LinerColors.Ink,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = preset.subtitle,
                                color = LinerColors.InkMuted,
                                fontSize = 11.sp
                            )
                        }
                        if (selected) {
                            Icon(
                                Icons.Rounded.Check,
                                contentDescription = "Selected",
                                tint = preset.palette.amber,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Done", color = LinerColors.Amber)
            }
        }
    )
}

@Composable
private fun AlbumsGrid(
    albums: List<AlbumSummary>,
    emptyMessage: String,
    onAlbumClick: (AlbumSummary) -> Unit
) {
    if (albums.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
            Text(emptyMessage, color = LinerColors.InkMuted, fontSize = 14.sp)
        }
        return
    }

    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp, top = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        items(albums, key = { "${it.album}-${it.artist}" }) { alb ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onAlbumClick(alb) }
            ) {
                TrackCover(
                    uri = alb.albumArtUri,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(1f)
                        .clip(RoundedCornerShape(12.dp))
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = alb.album,
                    color = LinerColors.Ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${alb.artist} · ${alb.trackCount} ${if (alb.trackCount == 1) "song" else "songs"}",
                    color = LinerColors.InkMuted,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun AlbumDetailView(
    albumName: String,
    artistName: String,
    tracks: List<TrackEntity>,
    currentTrackId: Long?,
    onBack: () -> Unit,
    onPlayAll: () -> Unit,
    onShuffle: () -> Unit,
    onTrackClick: (Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onAddToPlaylist: (TrackEntity) -> Unit
) {
    val coverUri = tracks.firstOrNull { !it.albumArtUri.isNullOrBlank() }?.albumArtUri
    val totalMs = tracks.sumOf { it.durationMs }

    Column(Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back to albums", tint = LinerColors.Ink)
            }
            Text("Albums", color = LinerColors.InkMuted, fontSize = 13.sp)
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TrackCover(uri = coverUri, modifier = Modifier.size(92.dp).clip(RoundedCornerShape(12.dp)))
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = albumName,
                    fontFamily = FontFamily.Serif,
                    fontSize = 20.sp,
                    color = LinerColors.Ink,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(text = artistName, color = LinerColors.InkMuted, fontSize = 13.sp)
                Text(
                    text = "${tracks.size} songs · ${LrcParser.formatDuration(totalMs)}",
                    color = LinerColors.InkSubtle,
                    fontSize = 12.sp
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = onPlayAll,
                enabled = tracks.isNotEmpty(),
                colors = ButtonDefaults.buttonColors(containerColor = LinerColors.Amber, contentColor = LinerColors.OnAmber),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Play album")
            }
            OutlinedButton(
                onClick = onShuffle,
                enabled = tracks.isNotEmpty(),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Rounded.Shuffle, contentDescription = null, tint = LinerColors.Ink, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Shuffle", color = LinerColors.Ink)
            }
        }

        HorizontalDivider(color = LinerColors.Hairline)
        TrackLazyList(
            tracks = tracks,
            currentTrackId = currentTrackId,
            emptyMessage = "No songs in this album.",
            onTrackClick = onTrackClick,
            onToggleFavorite = onToggleFavorite,
            onAddToPlaylist = onAddToPlaylist
        )
    }
}

@Composable
private fun ArtistsGrid(
    artists: List<ArtistSummary>,
    emptyMessage: String,
    onArtistClick: (ArtistSummary) -> Unit
) {
    if (artists.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
            Text(emptyMessage, color = LinerColors.InkMuted, fontSize = 14.sp)
        }
        return
    }

    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp, top = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        items(artists, key = { it.artist }) { artist ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onArtistClick(artist) },
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(0.82f)
                        .aspectRatio(1f)
                        .clip(CircleShape)
                        .background(LinerColors.SurfaceElevated),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.Person, contentDescription = null, tint = LinerColors.InkSubtle, modifier = Modifier.size(36.dp))
                    if (!artist.albumArtUri.isNullOrBlank()) {
                        AsyncImage(
                            model = artist.albumArtUri,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    text = artist.artist,
                    color = LinerColors.Ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${artist.albumCount} ${if (artist.albumCount == 1) "album" else "albums"} · ${artist.trackCount} ${if (artist.trackCount == 1) "song" else "songs"}",
                    color = LinerColors.InkMuted,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun ArtistDetailView(
    artistName: String,
    tracks: List<TrackEntity>,
    currentTrackId: Long?,
    onBack: () -> Unit,
    onPlayAll: () -> Unit,
    onShuffle: () -> Unit,
    onTrackClick: (Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onAddToPlaylist: (TrackEntity) -> Unit
) {
    val coverUri = tracks.firstOrNull { !it.albumArtUri.isNullOrBlank() }?.albumArtUri
    val albumCount = tracks.map { it.album }.distinct().size
    val totalPlays = tracks.sumOf { it.playCount }

    Column(Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back to artists", tint = LinerColors.Ink)
            }
            Text("Artists", color = LinerColors.InkMuted, fontSize = 13.sp)
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TrackCover(uri = coverUri, modifier = Modifier.size(84.dp).clip(CircleShape))
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = artistName,
                    fontFamily = FontFamily.Serif,
                    fontSize = 22.sp,
                    color = LinerColors.Ink,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "$albumCount ${if (albumCount == 1) "album" else "albums"} · ${tracks.size} songs · $totalPlays plays",
                    color = LinerColors.InkMuted,
                    fontSize = 12.sp
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Button(
                onClick = onPlayAll,
                enabled = tracks.isNotEmpty(),
                colors = ButtonDefaults.buttonColors(containerColor = LinerColors.Amber, contentColor = LinerColors.OnAmber),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Play all")
            }
            OutlinedButton(
                onClick = onShuffle,
                enabled = tracks.isNotEmpty(),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Rounded.Shuffle, contentDescription = null, tint = LinerColors.Ink, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Shuffle", color = LinerColors.Ink)
            }
        }

        HorizontalDivider(color = LinerColors.Hairline)
        TrackLazyList(
            tracks = tracks,
            currentTrackId = currentTrackId,
            emptyMessage = "No songs for this artist.",
            onTrackClick = onTrackClick,
            onToggleFavorite = onToggleFavorite,
            onAddToPlaylist = onAddToPlaylist
        )
    }
}

@Composable
private fun TrackLazyList(
    tracks: List<TrackEntity>,
    currentTrackId: Long?,
    emptyMessage: String,
    onTrackClick: (Int) -> Unit,
    onToggleFavorite: (Long) -> Unit,
    onAddToPlaylist: (TrackEntity) -> Unit,
    onRemoveFromPlaylist: ((Long) -> Unit)? = null
) {
    if (tracks.isEmpty()) {
        Box(modifier = Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
            Text(emptyMessage, color = LinerColors.InkMuted, fontSize = 14.sp)
        }
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 96.dp)
    ) {
        itemsIndexed(
            items = tracks,
            key = { _, item -> item.id }
        ) { index, track ->
            val isCurrent = track.id == currentTrackId
            var menuOpen by remember { mutableStateOf(false) }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (isCurrent) LinerColors.Amber.copy(alpha = 0.08f) else LinerColors.Canvas)
                    .clickable { onTrackClick(index) }
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TrackCover(uri = track.albumArtUri, modifier = Modifier.size(48.dp))
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = track.title,
                        color = if (isCurrent) LinerColors.Amber else LinerColors.Ink,
                        fontWeight = FontWeight.Medium,
                        fontSize = 14.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${track.artist} · ${LrcParser.formatDuration(track.durationMs)}",
                        color = LinerColors.InkMuted,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                IconButton(onClick = { onToggleFavorite(track.id) }) {
                    Icon(
                        imageVector = if (track.favorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                        contentDescription = "Favorite",
                        tint = if (track.favorite) LinerColors.Amber else LinerColors.InkSubtle,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Box {
                    IconButton(onClick = { menuOpen = true }) {
                        Icon(
                            Icons.Rounded.PlaylistAdd,
                            contentDescription = "Playlist actions",
                            tint = LinerColors.InkMuted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                        DropdownMenuItem(
                            text = { Text("Add to playlist") },
                            onClick = {
                                menuOpen = false
                                onAddToPlaylist(track)
                            }
                        )
                        if (onRemoveFromPlaylist != null) {
                            DropdownMenuItem(
                                text = { Text("Remove from playlist") },
                                onClick = {
                                    menuOpen = false
                                    onRemoveFromPlaylist(track.id)
                                }
                            )
                        }
                    }
                }
            }
            HorizontalDivider(color = LinerColors.Hairline, modifier = Modifier.padding(start = 76.dp))
        }
    }
}

@Composable
private fun PlaylistsList(
    playlists: List<PlaylistWithCount>,
    onOpen: (Long) -> Unit,
    onDelete: (Long) -> Unit,
    onCreateClick: () -> Unit
) {
    if (playlists.isEmpty()) {
        Column(
            modifier = Modifier.fillMaxSize().padding(32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("No playlists yet", color = LinerColors.Ink, fontWeight = FontWeight.Medium)
            Spacer(Modifier.height(6.dp))
            Text("Group your local tracks for any mood or session.", color = LinerColors.InkMuted, fontSize = 13.sp)
            Spacer(Modifier.height(16.dp))
            Button(
                onClick = onCreateClick,
                colors = ButtonDefaults.buttonColors(containerColor = LinerColors.Amber, contentColor = LinerColors.OnAmber)
            ) {
                Text("Create playlist")
            }
        }
        return
    }

    LazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp)) {
        itemsIndexed(playlists, key = { _, p -> p.id }) { _, pl ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(LinerColors.Surface)
                    .clickable { onOpen(pl.id) }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text(pl.name, color = LinerColors.Ink, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    Text(
                        text = "${pl.trackCount} ${if (pl.trackCount == 1) "track" else "tracks"}",
                        color = LinerColors.InkMuted,
                        fontSize = 12.sp
                    )
                }
                IconButton(onClick = { onDelete(pl.id) }) {
                    Icon(Icons.Rounded.Delete, contentDescription = "Delete playlist", tint = LinerColors.InkSubtle)
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun MiniPlayerBar(
    track: TrackEntity,
    isPlaying: Boolean,
    positionMs: Long,
    durationMs: Long,
    onClick: () -> Unit,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit,
    onOpenQueue: () -> Unit
) {
    val progress = if (durationMs > 0L) (positionMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f) else 0f
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LinerColors.Surface)
            .clickable(onClick = onClick)
    ) {
        Box(modifier = Modifier.fillMaxWidth().height(2.dp).background(LinerColors.Hairline)) {
            Box(modifier = Modifier.fillMaxWidth(progress).height(2.dp).background(LinerColors.Amber))
        }
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TrackCover(uri = track.albumArtUri, modifier = Modifier.size(44.dp))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(track.title, color = LinerColors.Ink, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(track.artist, color = LinerColors.InkMuted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            IconButton(onClick = onTogglePlay) {
                Icon(
                    imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                    contentDescription = if (isPlaying) "Pause" else "Play",
                    tint = LinerColors.Ink
                )
            }
            IconButton(onClick = onNext) {
                Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = LinerColors.InkMuted)
            }
            IconButton(onClick = onOpenQueue) {
                Icon(
                    Icons.AutoMirrored.Rounded.QueueMusic,
                    contentDescription = "Playing queue",
                    tint = LinerColors.InkMuted
                )
            }
        }
    }
}

@Composable
private fun NowPlayingSheet(
    track: TrackEntity,
    playback: PlaybackUiState,
    parsedLyrics: com.liner.music.lyrics.ParsedLyrics,
    offsetMs: Long,
    onDismiss: () -> Unit,
    onTogglePlay: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onSeek: (Long) -> Unit,
    onToggleShuffle: () -> Unit,
    onCycleRepeat: () -> Unit,
    onToggleFavorite: () -> Unit,
    onImportLyrics: () -> Unit,
    onNudgeOffset: (Long) -> Unit,
    onSetSpeed: (Float) -> Unit,
    onCycleAbLoop: () -> Unit,
    onStartSleepTimer: (Int) -> Unit,
    onCancelSleepTimer: () -> Unit,
    onOpenTrim: () -> Unit,
    onOpenQueue: () -> Unit
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    val audioManager = remember(context) {
        context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    }
    val maxVolume = remember(audioManager) {
        audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
    }

    var showLyrics by remember { mutableStateOf(false) }
    var speedMenuOpen by remember { mutableStateOf(false) }

    BackHandler(enabled = showLyrics) {
        showLyrics = false
    }
    var sleepMenuOpen by remember { mutableStateOf(false) }
    var volumeActive by remember { mutableStateOf(false) }
    var volumePercent by remember {
        mutableStateOf((audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) * 100f / maxVolume).roundToInt())
    }
    var lastNonZeroVolume by remember { mutableStateOf(volumePercent.coerceAtLeast(25)) }
    var hideVolumeJob by remember { mutableStateOf<Job?>(null) }
    val dragOffsetX = remember { Animatable(0f) }
    var activeSwipeHint by remember { mutableStateOf(0) } // -1 = prev, 1 = next, 0 = none
    var slideDirection by remember { mutableStateOf(1) } // 1 = next (slide from right), -1 = prev (slide from left)
    var stageWidthPx by remember { mutableStateOf(900f) }
    var isTransitioning by remember { mutableStateOf(false) }

    fun applyVolumeRatio(rawRatio: Float) {
        val ratio = rawRatio.coerceIn(0f, 1f)
        val step = (ratio * maxVolume).roundToInt().coerceIn(0, maxVolume)
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, step, 0)
        val pct = (ratio * 100f).roundToInt()
        volumePercent = pct
        if (pct > 0) lastNonZeroVolume = pct
        volumeActive = true
        hideVolumeJob?.cancel()
        hideVolumeJob = scope.launch {
            delay(1_150L)
            volumeActive = false
        }
    }

    fun triggerSkip(direction: Int) {
        if (isTransitioning) return
        slideDirection = direction
        isTransitioning = true
        val exitTarget = if (direction > 0) -stageWidthPx * 0.72f else stageWidthPx * 0.72f
        scope.launch {
            dragOffsetX.animateTo(exitTarget, tween(durationMillis = 150))
            if (direction > 0) onNext() else onPrev()
            dragOffsetX.snapTo(0f)
            activeSwipeHint = 0
            isTransitioning = false
        }
    }

    val activeLyricIdx by remember(parsedLyrics, playback.positionMs, offsetMs) {
        derivedStateOf {
            if (!parsedLyrics.isSynced) -1
            else LrcParser.findActiveIndex(parsedLyrics.lines, playback.positionMs, offsetMs)
        }
    }
    val listState = rememberLazyListState()

    LaunchedEffect(activeLyricIdx, showLyrics) {
        if (showLyrics && activeLyricIdx >= 0) {
            listState.animateScrollToItem((activeLyricIdx - 2).coerceAtLeast(0))
        }
    }

    val skipThresholdPx = with(density) { 64.dp.toPx() }
    val maxDragPx = with(density) { 180.dp.toPx() }
    val fullVolumeDragPx = with(density) { 260.dp.toPx() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            IconButton(onClick = onDismiss) {
                Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Close", tint = LinerColors.Ink)
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { showLyrics = !showLyrics }) {
                    Icon(
                        Icons.Rounded.Lyrics,
                        contentDescription = "Toggle lyrics",
                        tint = if (showLyrics) LinerColors.Amber else LinerColors.InkMuted
                    )
                }
                IconButton(onClick = onOpenQueue) {
                    Icon(
                        Icons.AutoMirrored.Rounded.QueueMusic,
                        contentDescription = "Playing queue",
                        tint = LinerColors.InkMuted
                    )
                }
                IconButton(onClick = onOpenTrim) {
                    Icon(
                        Icons.Rounded.ContentCut,
                        contentDescription = "Trim audio",
                        tint = LinerColors.InkMuted
                    )
                }
                IconButton(onClick = onToggleFavorite) {
                    Icon(
                        if (track.favorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                        contentDescription = "Favorite",
                        tint = if (track.favorite) LinerColors.Amber else LinerColors.InkMuted
                    )
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        if (showLyrics) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Lyrics", color = LinerColors.Ink, fontWeight = FontWeight.SemiBold)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (parsedLyrics.isSynced) {
                        TextButton(onClick = { onNudgeOffset(-500L) }) { Text("-0.5s", color = LinerColors.InkMuted, fontSize = 12.sp) }
                        TextButton(onClick = { onNudgeOffset(500L) }) { Text("+0.5s", color = LinerColors.InkMuted, fontSize = 12.sp) }
                    }
                    IconButton(onClick = onImportLyrics) {
                        Icon(Icons.Rounded.UploadFile, contentDescription = "Import .lrc", tint = LinerColors.Amber)
                    }
                }
            }
            if (parsedLyrics.lines.isEmpty()) {
                Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Text("No lyrics attached. Tap the upload icon to load a .lrc file.", color = LinerColors.InkMuted, fontSize = 13.sp)
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    contentPadding = PaddingValues(vertical = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    itemsIndexed(parsedLyrics.lines) { idx, line ->
                        val active = idx == activeLyricIdx
                        Text(
                            text = line.text.ifEmpty { "♪" },
                            fontFamily = FontFamily.Serif,
                            fontSize = if (active) 22.sp else 18.sp,
                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                            color = if (active) LinerColors.Ink else LinerColors.InkMuted,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(enabled = line.timeMs != null) {
                                    line.timeMs?.let { onSeek((it + offsetMs).coerceAtLeast(0L)) }
                                }
                                .padding(vertical = 2.dp)
                        )
                    }
                }
            }
        } else {
            // Interactive gesture stage:
            // - Swipe right-to-left (slide right side in) -> Next song
            // - Swipe left-to-right (slide left side in) -> Previous song
            // - Scroll/drag up or down -> Adjust media volume
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .onSizeChanged { stageWidthPx = it.width.toFloat().coerceAtLeast(300f) }
                    .pointerInput(track.id, maxVolume) {
                        var axisLocked = 0 // 0 = undecided, 1 = horizontal skip, 2 = vertical volume
                        var startVolRatio = 0f
                        var verticalAccum = 0f
                        var lastStep = -1

                        detectDragGestures(
                            onDragStart = {
                                axisLocked = 0
                                verticalAccum = 0f
                                activeSwipeHint = 0
                                val curVol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                                startVolRatio = curVol.toFloat() / maxVolume.toFloat()
                                lastStep = curVol
                            },
                            onDrag = { change, dragAmount ->
                                if (axisLocked == 0) {
                                    if (abs(dragAmount.x) > 6f || abs(dragAmount.y) > 6f) {
                                        axisLocked = if (abs(dragAmount.x) > abs(dragAmount.y)) 1 else 2
                                    }
                                }
                                if (axisLocked == 1) {
                                    change.consume()
                                    val nextOffset = (dragOffsetX.value + dragAmount.x).coerceIn(-maxDragPx, maxDragPx)
                                    scope.launch { dragOffsetX.snapTo(nextOffset) }
                                    activeSwipeHint = when {
                                        nextOffset < -skipThresholdPx * 0.45f -> 1
                                        nextOffset > skipThresholdPx * 0.45f -> -1
                                        else -> 0
                                    }
                                } else if (axisLocked == 2) {
                                    change.consume()
                                    verticalAccum -= dragAmount.y
                                    val newRatio = (startVolRatio + verticalAccum / fullVolumeDragPx).coerceIn(0f, 1f)
                                    val newStep = (newRatio * maxVolume).roundToInt().coerceIn(0, maxVolume)
                                    if (newStep != lastStep) {
                                        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, newStep, 0)
                                        lastStep = newStep
                                    }
                                    val pct = (newRatio * 100f).roundToInt()
                                    volumePercent = pct
                                    if (pct > 0) lastNonZeroVolume = pct
                                    hideVolumeJob?.cancel()
                                    volumeActive = true
                                }
                            },
                            onDragEnd = {
                                if (axisLocked == 1) {
                                    val dx = dragOffsetX.value
                                    if (dx < -skipThresholdPx) {
                                        triggerSkip(1)
                                    } else if (dx > skipThresholdPx) {
                                        triggerSkip(-1)
                                    } else {
                                        activeSwipeHint = 0
                                        scope.launch {
                                            dragOffsetX.animateTo(0f, spring(dampingRatio = 0.82f, stiffness = 420f))
                                        }
                                    }
                                } else if (axisLocked == 2) {
                                    hideVolumeJob?.cancel()
                                    hideVolumeJob = scope.launch {
                                        delay(1_150L)
                                        volumeActive = false
                                    }
                                }
                            },
                            onDragCancel = {
                                activeSwipeHint = 0
                                scope.launch { dragOffsetX.animateTo(0f, spring()) }
                                hideVolumeJob?.cancel()
                                hideVolumeJob = scope.launch {
                                    delay(900L)
                                    volumeActive = false
                                }
                            }
                        )
                    },
                contentAlignment = Alignment.Center
            ) {
                // Swipe previous / next edge cues
                androidx.compose.animation.AnimatedVisibility(
                    visible = activeSwipeHint == -1,
                    enter = fadeIn(tween(120)),
                    exit = fadeOut(tween(120)),
                    modifier = Modifier.align(Alignment.CenterStart)
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Rounded.ChevronLeft, contentDescription = null, tint = LinerColors.Amber, modifier = Modifier.size(32.dp))
                        Text("Prev", color = LinerColors.Amber, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                androidx.compose.animation.AnimatedVisibility(
                    visible = activeSwipeHint == 1,
                    enter = fadeIn(tween(120)),
                    exit = fadeOut(tween(120)),
                    modifier = Modifier.align(Alignment.CenterEnd)
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = LinerColors.Amber, modifier = Modifier.size(32.dp))
                        Text("Next", color = LinerColors.Amber, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                // Smooth directional slide transition when song changes
                AnimatedContent(
                    targetState = track,
                    contentKey = { it.id },
                    transitionSpec = {
                        val dir = if (slideDirection >= 0) 1 else -1
                        (slideInHorizontally(
                            animationSpec = tween(durationMillis = 280),
                            initialOffsetX = { fullWidth -> dir * (fullWidth / 2) }
                        ) + fadeIn(animationSpec = tween(durationMillis = 240))) togetherWith
                            (slideOutHorizontally(
                                animationSpec = tween(durationMillis = 220),
                                targetOffsetX = { fullWidth -> -dir * (fullWidth / 2) }
                            ) + fadeOut(animationSpec = tween(durationMillis = 180)))
                    },
                    label = "artwork_slide"
                ) { currentTrack ->
                    TrackCover(
                        uri = currentTrack.albumArtUri,
                        modifier = Modifier
                            .size(268.dp)
                            .graphicsLayer {
                                translationX = dragOffsetX.value
                                val progress = (abs(dragOffsetX.value) / maxDragPx).coerceIn(0f, 1f)
                                alpha = 1f - progress * 0.35f
                                scaleX = 1f - progress * 0.06f
                                scaleY = 1f - progress * 0.06f
                            }
                            .clip(RoundedCornerShape(16.dp))
                    )
                }
            }

            // Always-horizontal interactive volume meter (also tracks vertical art drag)
            HorizontalVolumeMeter(
                volumePercent = volumePercent,
                highlighted = volumeActive,
                onChangeVolume = { ratio -> applyVolumeRatio(ratio) },
                onToggleMute = {
                    if (volumePercent > 0) {
                        lastNonZeroVolume = volumePercent
                        applyVolumeRatio(0f)
                    } else {
                        applyVolumeRatio(lastNonZeroVolume / 100f)
                    }
                }
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Swipe art for prev / next · Drag up / down for volume",
                color = LinerColors.InkSubtle,
                fontSize = 11.sp,
                modifier = Modifier.padding(bottom = 12.dp)
            )
        }

        Column(Modifier.fillMaxWidth()) {
            AnimatedContent(
                targetState = track,
                contentKey = { it.id },
                transitionSpec = {
                    val dir = if (slideDirection >= 0) 1 else -1
                    (slideInHorizontally(
                        animationSpec = tween(durationMillis = 260),
                        initialOffsetX = { w -> dir * (w / 6) }
                    ) + fadeIn(tween(220))) togetherWith
                        (slideOutHorizontally(
                            animationSpec = tween(durationMillis = 180),
                            targetOffsetX = { w -> -dir * (w / 6) }
                        ) + fadeOut(tween(150)))
                },
                label = "meta_slide"
            ) { currentTrack ->
                Column(Modifier.fillMaxWidth()) {
                    Text(
                        text = currentTrack.title,
                        fontFamily = FontFamily.Serif,
                        fontSize = 24.sp,
                        color = LinerColors.Ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${currentTrack.artist} · ${currentTrack.album}",
                        color = LinerColors.InkMuted,
                        fontSize = 14.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            Spacer(Modifier.height(14.dp))

            val maxMs = playback.durationMs.coerceAtLeast(1L)
            StudioSeekBar(
                positionMs = playback.positionMs.coerceIn(0L, maxMs),
                durationMs = maxMs,
                loopStartMs = playback.loopStartMs,
                loopEndMs = playback.loopEndMs,
                onSeek = onSeek
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(LrcParser.formatDuration(playback.positionMs), color = LinerColors.InkMuted, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                Text(LrcParser.formatDuration(playback.durationMs), color = LinerColors.InkMuted, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            }

            Spacer(Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onToggleShuffle) {
                    Icon(Icons.Rounded.Shuffle, contentDescription = "Shuffle", tint = if (playback.shuffleEnabled) LinerColors.Amber else LinerColors.InkMuted)
                }
                IconButton(onClick = { triggerSkip(-1) }) {
                    Icon(Icons.Rounded.SkipPrevious, contentDescription = "Previous", tint = LinerColors.Ink, modifier = Modifier.size(32.dp))
                }
                IconButton(
                    onClick = onTogglePlay,
                    modifier = Modifier.size(64.dp).clip(CircleShape).background(LinerColors.Amber)
                ) {
                    Icon(
                        if (playback.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (playback.isPlaying) "Pause" else "Play",
                        tint = LinerColors.OnAmber,
                        modifier = Modifier.size(34.dp)
                    )
                }
                IconButton(onClick = { triggerSkip(1) }) {
                    Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = LinerColors.Ink, modifier = Modifier.size(32.dp))
                }
                IconButton(onClick = onCycleRepeat) {
                    val icon = if (playback.repeatMode == Player.REPEAT_MODE_ONE) Icons.Rounded.RepeatOne else Icons.Rounded.Repeat
                    Icon(
                        icon,
                        contentDescription = "Repeat",
                        tint = if (playback.repeatMode != Player.REPEAT_MODE_OFF) LinerColors.Amber else LinerColors.InkMuted
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Playback Speed
                Box {
                    TextButton(onClick = { speedMenuOpen = true }) {
                        Icon(
                            Icons.Rounded.Speed,
                            contentDescription = "Playback speed",
                            tint = if (playback.playbackSpeed != 1.0f) LinerColors.Amber else LinerColors.InkMuted,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        val speedLabel = if (playback.playbackSpeed == 1.0f) "1×" else "${playback.playbackSpeed}×"
                        Text(
                            text = speedLabel,
                            color = if (playback.playbackSpeed != 1.0f) LinerColors.Amber else LinerColors.InkMuted,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    DropdownMenu(expanded = speedMenuOpen, onDismissRequest = { speedMenuOpen = false }) {
                        listOf(0.5f, 0.75f, 1.0f, 1.25f, 1.5f, 2.0f).forEach { speed ->
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "${speed}×",
                                        color = if (playback.playbackSpeed == speed) LinerColors.Amber else LinerColors.Ink
                                    )
                                },
                                onClick = {
                                    speedMenuOpen = false
                                    onSetSpeed(speed)
                                }
                            )
                        }
                    }
                }

                // A-B Loop Repeater
                val loopStart = playback.loopStartMs
                val loopEnd = playback.loopEndMs
                val loopActive = loopStart != null
                val loopLabel = when {
                    loopStart != null && loopEnd != null -> "A–B · ${LrcParser.formatDuration(loopStart)}"
                    loopStart != null -> "A: ${LrcParser.formatDuration(loopStart)}"
                    else -> "A–B"
                }
                TextButton(onClick = onCycleAbLoop) {
                    Text(
                        text = loopLabel,
                        color = if (loopActive) LinerColors.Amber else LinerColors.InkMuted,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = if (loopActive) FontWeight.SemiBold else FontWeight.Normal
                    )
                }

                // Sleep Timer
                Box {
                    val remaining = playback.sleepRemainingSec
                    TextButton(onClick = { sleepMenuOpen = true }) {
                        Icon(
                            Icons.Rounded.Bedtime,
                            contentDescription = "Sleep timer",
                            tint = if (remaining != null) LinerColors.Amber else LinerColors.InkMuted,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        val sleepLabel = if (remaining != null) {
                            "${remaining / 60}:${(remaining % 60).toString().padStart(2, '0')}"
                        } else {
                            "Sleep"
                        }
                        Text(
                            text = sleepLabel,
                            color = if (remaining != null) LinerColors.Amber else LinerColors.InkMuted,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    DropdownMenu(expanded = sleepMenuOpen, onDismissRequest = { sleepMenuOpen = false }) {
                        if (remaining != null) {
                            DropdownMenuItem(
                                text = { Text("Turn off timer", color = LinerColors.Amber) },
                                onClick = {
                                    sleepMenuOpen = false
                                    onCancelSleepTimer()
                                }
                            )
                        }
                        listOf(15, 30, 45, 60).forEach { mins ->
                            DropdownMenuItem(
                                text = { Text("$mins minutes", color = LinerColors.Ink) },
                                onClick = {
                                    sleepMenuOpen = false
                                    onStartSleepTimer(mins)
                                }
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}

@Composable
private fun StudioSeekBar(
    positionMs: Long,
    durationMs: Long,
    loopStartMs: Long?,
    loopEndMs: Long?,
    onSeek: (Long) -> Unit
) {
    val safeMax = durationMs.coerceAtLeast(1L)
    var barWidthPx by remember { mutableStateOf(1f) }
    val density = LocalDensity.current
    val progress = (positionMs.toFloat() / safeMax.toFloat()).coerceIn(0f, 1f)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(28.dp)
            .onSizeChanged { barWidthPx = it.width.toFloat().coerceAtLeast(1f) }
            .pointerInput(safeMax) {
                detectTapGestures { offset ->
                    val ratio = (offset.x / barWidthPx).coerceIn(0f, 1f)
                    onSeek((ratio * safeMax).toLong())
                }
            }
            .pointerInput(safeMax) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val ratio = (change.position.x / barWidthPx).coerceIn(0f, 1f)
                    onSeek((ratio * safeMax).toLong())
                }
            },
        contentAlignment = Alignment.CenterStart
    ) {
        // Slim background track
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(4.dp)
                .clip(CircleShape)
                .background(LinerColors.Hairline)
        )
        // Optional A-B loop segment highlight
        if (loopStartMs != null && loopEndMs != null && loopEndMs > loopStartMs) {
            val startFrac = (loopStartMs.toFloat() / safeMax.toFloat()).coerceIn(0f, 1f)
            val endFrac = (loopEndMs.toFloat() / safeMax.toFloat()).coerceIn(startFrac, 1f)
            val barWidthDp = with(density) { barWidthPx.toDp() }
            Box(
                modifier = Modifier
                    .padding(start = barWidthDp * startFrac)
                    .width((barWidthDp * (endFrac - startFrac)).coerceAtLeast(2.dp))
                    .height(4.dp)
                    .clip(CircleShape)
                    .background(LinerColors.Amber.copy(alpha = 0.4f))
            )
        }
        // Active filled track
        Box(
            modifier = Modifier
                .fillMaxWidth(progress)
                .height(4.dp)
                .clip(CircleShape)
                .background(LinerColors.Amber)
        )
        // Circular thumb
        val thumbRadiusPx = with(density) { 6.dp.toPx() }
        val thumbOffsetX = ((barWidthPx * progress) - thumbRadiusPx).coerceIn(0f, (barWidthPx - thumbRadiusPx * 2f).coerceAtLeast(0f))
        Box(
            modifier = Modifier
                .graphicsLayer { translationX = thumbOffsetX }
                .size(12.dp)
                .clip(CircleShape)
                .background(LinerColors.Amber)
        )
    }
}

@Composable
private fun TrackCover(uri: String?, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(LinerColors.SurfaceElevated),
        contentAlignment = Alignment.Center
    ) {
        Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = LinerColors.InkSubtle)
        if (!uri.isNullOrBlank()) {
            AsyncImage(
                model = uri,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }
    }
}

@Composable
private fun EmptyPermissionState(onRequestPermission: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("Access your local audio", color = LinerColors.Ink, fontFamily = FontFamily.Serif, fontSize = 24.sp)
        Spacer(Modifier.height(8.dp))
        Text(
            "Allow access once so MyMusic automatically scans your songs and albums on every launch.",
            color = LinerColors.InkMuted,
            fontSize = 14.sp
        )
        Spacer(Modifier.height(20.dp))
        Button(
            onClick = onRequestPermission,
            colors = ButtonDefaults.buttonColors(containerColor = LinerColors.Amber, contentColor = LinerColors.OnAmber)
        ) {
            Text("Grant audio permission")
        }
    }
}

@Composable
private fun CreatePlaylistDialog(onDismiss: () -> Unit, onCreate: (String, String) -> Unit) {
    var name by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = LinerColors.SurfaceElevated,
        title = { Text("New playlist", color = LinerColors.Ink) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name") }, singleLine = true)
                OutlinedTextField(value = description, onValueChange = { description = it }, label = { Text("Description") })
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = LinerColors.InkMuted) } },
        confirmButton = {
            Button(
                enabled = name.isNotBlank(),
                onClick = { onCreate(name, description) },
                colors = ButtonDefaults.buttonColors(containerColor = LinerColors.Amber, contentColor = LinerColors.OnAmber)
            ) {
                Text("Create")
            }
        }
    )
}

@Composable
private fun TrimAudioDialog(
    track: TrackEntity,
    playback: PlaybackUiState,
    onPreviewStart: (Long) -> Unit,
    onPreviewStop: () -> Unit,
    onSaveTrim: (Long, Long, String, Boolean, (Result<String>) -> Unit) -> Unit,
    onDismiss: () -> Unit
) {
    val totalMs = remember(track.id, track.durationMs, playback.durationMs) {
        val candidate = if (playback.currentTrack?.id == track.id && playback.durationMs > 0L) {
            playback.durationMs
        } else {
            track.durationMs
        }
        candidate.coerceAtLeast(1_000L)
    }
    var startMs by remember(track.id) { mutableStateOf(0L) }
    var endMs by remember(track.id, totalMs) {
        mutableStateOf(minOf(totalMs, 30_000L).coerceAtLeast(minOf(totalMs, 500L)))
    }
    var clipTitle by remember(track.id) { mutableStateOf("${track.title} (Trim)") }
    var applyFade by remember(track.id) { mutableStateOf(true) }
    var isPreviewing by remember(track.id) { mutableStateOf(false) }
    var isSaving by remember(track.id) { mutableStateOf(false) }
    var statusMessage by remember(track.id) { mutableStateOf<String?>(null) }
    var isError by remember(track.id) { mutableStateOf(false) }
    var previewJob by remember { mutableStateOf<Job?>(null) }
    val scope = rememberCoroutineScope()

    val minGapMs = 500L
    val clipDurationMs = (endMs - startMs).coerceAtLeast(0L)

    fun stopPreview() {
        previewJob?.cancel()
        previewJob = null
        if (isPreviewing) {
            isPreviewing = false
            onPreviewStop()
        }
    }

    DisposableEffect(track.id) {
        onDispose {
            previewJob?.cancel()
            previewJob = null
        }
    }

    AlertDialog(
        onDismissRequest = {
            if (!isSaving) {
                stopPreview()
                onDismiss()
            }
        },
        containerColor = LinerColors.SurfaceElevated,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    Icons.Rounded.ContentCut,
                    contentDescription = null,
                    tint = LinerColors.Amber,
                    modifier = Modifier.size(20.dp)
                )
                Text("Trim audio", color = LinerColors.Ink, fontFamily = FontFamily.Serif)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = track.title,
                    color = LinerColors.InkMuted,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                OutlinedTextField(
                    value = clipTitle,
                    onValueChange = { clipTitle = it },
                    label = { Text("Clip name") },
                    singleLine = true,
                    enabled = !isSaving,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = LinerColors.Amber,
                        unfocusedBorderColor = LinerColors.Hairline,
                        focusedLabelColor = LinerColors.Amber,
                        unfocusedLabelColor = LinerColors.InkMuted,
                        focusedTextColor = LinerColors.Ink,
                        unfocusedTextColor = LinerColors.Ink,
                        cursorColor = LinerColors.Amber
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                // Range bar with draggable Start / End handles
                StudioTrimRangeBar(
                    totalMs = totalMs,
                    startMs = startMs,
                    endMs = endMs,
                    enabled = !isSaving,
                    onChangeStart = { next ->
                        stopPreview()
                        startMs = next.coerceIn(0L, (endMs - minGapMs).coerceAtLeast(0L))
                    },
                    onChangeEnd = { next ->
                        stopPreview()
                        endMs = next.coerceIn((startMs + minGapMs).coerceAtMost(totalMs), totalMs)
                    }
                )

                // Readouts
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Start ${formatTrimMs(startMs)}", color = LinerColors.InkMuted, fontSize = 11.sp)
                    Text(
                        "Clip ${formatTrimMs(clipDurationMs)}",
                        color = LinerColors.Amber,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text("End ${formatTrimMs(endMs)}", color = LinerColors.InkMuted, fontSize = 11.sp)
                }

                // Precision nudge controls
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        TextButton(
                            enabled = !isSaving,
                            onClick = {
                                stopPreview()
                                startMs = (startMs - 1_000L).coerceAtLeast(0L)
                            },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)
                        ) { Text("-1s", color = LinerColors.InkMuted, fontSize = 11.sp) }
                        TextButton(
                            enabled = !isSaving,
                            onClick = {
                                stopPreview()
                                startMs = (startMs + 1_000L).coerceAtMost((endMs - minGapMs).coerceAtLeast(0L))
                            },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)
                        ) { Text("+1s", color = LinerColors.InkMuted, fontSize = 11.sp) }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        TextButton(
                            enabled = !isSaving,
                            onClick = {
                                stopPreview()
                                endMs = (endMs - 1_000L).coerceAtLeast((startMs + minGapMs).coerceAtMost(totalMs))
                            },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)
                        ) { Text("-1s", color = LinerColors.InkMuted, fontSize = 11.sp) }
                        TextButton(
                            enabled = !isSaving,
                            onClick = {
                                stopPreview()
                                endMs = (endMs + 1_000L).coerceAtMost(totalMs)
                            },
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)
                        ) { Text("+1s", color = LinerColors.InkMuted, fontSize = 11.sp) }
                    }
                }

                // Fade toggle
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(enabled = !isSaving) { applyFade = !applyFade },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = applyFade,
                        onCheckedChange = { if (!isSaving) applyFade = it },
                        colors = CheckboxDefaults.colors(
                            checkedColor = LinerColors.Amber,
                            uncheckedColor = LinerColors.InkMuted,
                            checkmarkColor = LinerColors.OnAmber
                        )
                    )
                    Spacer(Modifier.width(4.dp))
                    Text("Smooth fade in / out (0.5s)", color = LinerColors.Ink, fontSize = 13.sp)
                }

                // Preview toggle
                OutlinedButton(
                    enabled = !isSaving && clipDurationMs >= minGapMs,
                    onClick = {
                        if (isPreviewing) {
                            stopPreview()
                        } else {
                            statusMessage = null
                            isError = false
                            isPreviewing = true
                            onPreviewStart(startMs)
                            val speed = playback.playbackSpeed.coerceAtLeast(0.5f)
                            val waitMs = ((endMs - startMs) / speed).toLong().coerceAtLeast(300L)
                            previewJob?.cancel()
                            previewJob = scope.launch {
                                delay(waitMs)
                                isPreviewing = false
                                onPreviewStop()
                            }
                        }
                    },
                    border = BorderStroke(1.dp, LinerColors.Hairline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        if (isPreviewing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = null,
                        tint = LinerColors.Amber,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        if (isPreviewing) "Stop preview" else "Preview selection",
                        color = LinerColors.Ink
                    )
                }

                if (statusMessage != null) {
                    Text(
                        text = statusMessage ?: "",
                        color = if (isError) LinerColors.Ink else LinerColors.Amber,
                        fontSize = 12.sp
                    )
                }
            }
        },
        dismissButton = {
            TextButton(
                enabled = !isSaving,
                onClick = {
                    stopPreview()
                    onDismiss()
                }
            ) {
                Text("Cancel", color = LinerColors.InkMuted)
            }
        },
        confirmButton = {
            Button(
                enabled = !isSaving && clipDurationMs >= minGapMs,
                onClick = {
                    stopPreview()
                    isSaving = true
                    statusMessage = "Trimming audio..."
                    isError = false
                    onSaveTrim(startMs, endMs, clipTitle.trim(), applyFade) { result ->
                        isSaving = false
                        result.fold(
                            onSuccess = { msg ->
                                statusMessage = msg
                                isError = false
                                scope.launch {
                                    delay(900L)
                                    onDismiss()
                                }
                            },
                            onFailure = { err ->
                                statusMessage = err.message ?: "Failed to trim audio."
                                isError = true
                            }
                        )
                    }
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = LinerColors.Amber,
                    contentColor = LinerColors.OnAmber
                )
            ) {
                if (isSaving) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = LinerColors.OnAmber
                    )
                    Spacer(Modifier.width(8.dp))
                }
                Text(if (isSaving) "Saving..." else "Save clip")
            }
        }
    )
}

@Composable
private fun StudioTrimRangeBar(
    totalMs: Long,
    startMs: Long,
    endMs: Long,
    enabled: Boolean,
    onChangeStart: (Long) -> Unit,
    onChangeEnd: (Long) -> Unit
) {
    val safeTotal = totalMs.coerceAtLeast(1L)
    var barWidthPx by remember { mutableStateOf(1f) }
    var activeHandle by remember { mutableStateOf(0) } // 1 = start, 2 = end
    val density = LocalDensity.current
    val currentStartMs by rememberUpdatedState(startMs)
    val currentEndMs by rememberUpdatedState(endMs)
    val currentOnChangeStart by rememberUpdatedState(onChangeStart)
    val currentOnChangeEnd by rememberUpdatedState(onChangeEnd)
    val startFrac = (startMs.toFloat() / safeTotal.toFloat()).coerceIn(0f, 1f)
    val endFrac = (endMs.toFloat() / safeTotal.toFloat()).coerceIn(startFrac, 1f)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(38.dp)
            .onSizeChanged { barWidthPx = it.width.toFloat().coerceAtLeast(1f) }
            .pointerInput(safeTotal, enabled) {
                if (!enabled) return@pointerInput
                detectTapGestures { offset ->
                    val ratio = (offset.x / barWidthPx).coerceIn(0f, 1f)
                    val targetMs = (ratio * safeTotal).toLong()
                    val distStart = abs(targetMs - currentStartMs)
                    val distEnd = abs(targetMs - currentEndMs)
                    if (distStart <= distEnd) currentOnChangeStart(targetMs) else currentOnChangeEnd(targetMs)
                }
            }
            .pointerInput(safeTotal, enabled) {
                if (!enabled) return@pointerInput
                detectHorizontalDragGestures(
                    onDragStart = { offset ->
                        val ratio = (offset.x / barWidthPx).coerceIn(0f, 1f)
                        val targetMs = (ratio * safeTotal).toLong()
                        activeHandle = if (abs(targetMs - currentStartMs) <= abs(targetMs - currentEndMs)) 1 else 2
                    },
                    onDragEnd = { activeHandle = 0 },
                    onDragCancel = { activeHandle = 0 },
                    onHorizontalDrag = { change, _ ->
                        change.consume()
                        val ratio = (change.position.x / barWidthPx).coerceIn(0f, 1f)
                        val targetMs = (ratio * safeTotal).toLong()
                        if (activeHandle == 1) {
                            currentOnChangeStart(targetMs)
                        } else if (activeHandle == 2) {
                            currentOnChangeEnd(targetMs)
                        }
                    }
                )
            },
        contentAlignment = Alignment.CenterStart
    ) {
        // Base track
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(10.dp)
                .clip(RoundedCornerShape(5.dp))
                .background(LinerColors.Hairline)
        )
        // Selected range fill
        val barWidthDp = with(density) { barWidthPx.toDp() }
        Box(
            modifier = Modifier
                .padding(start = barWidthDp * startFrac)
                .width((barWidthDp * (endFrac - startFrac)).coerceAtLeast(4.dp))
                .height(10.dp)
                .clip(RoundedCornerShape(5.dp))
                .background(LinerColors.Amber.copy(alpha = 0.72f))
        )
        // Start handle
        val handleW = with(density) { 10.dp.toPx() }
        val startOffset = (barWidthPx * startFrac - handleW / 2f).coerceIn(0f, (barWidthPx - handleW).coerceAtLeast(0f))
        Box(
            modifier = Modifier
                .graphicsLayer { translationX = startOffset }
                .width(10.dp)
                .height(26.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(LinerColors.Amber)
                .border(1.dp, LinerColors.OnAmber.copy(alpha = 0.35f), RoundedCornerShape(4.dp))
        )
        // End handle
        val endOffset = (barWidthPx * endFrac - handleW / 2f).coerceIn(0f, (barWidthPx - handleW).coerceAtLeast(0f))
        Box(
            modifier = Modifier
                .graphicsLayer { translationX = endOffset }
                .width(10.dp)
                .height(26.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(LinerColors.Amber)
                .border(1.dp, LinerColors.OnAmber.copy(alpha = 0.35f), RoundedCornerShape(4.dp))
        )
    }
}

private fun formatTrimMs(ms: Long): String {
    val safe = ms.coerceAtLeast(0L)
    val totalSec = safe / 1000L
    val mins = totalSec / 60L
    val secs = totalSec % 60L
    val tenths = (safe % 1000L) / 100L
    val secStr = secs.toString().padStart(2, '0')
    return "$mins:$secStr.$tenths"
}

@Composable
private fun HorizontalVolumeMeter(
    volumePercent: Int,
    highlighted: Boolean,
    onChangeVolume: (Float) -> Unit,
    onToggleMute: () -> Unit
) {
    var barWidthPx by remember { mutableStateOf(1f) }
    val density = LocalDensity.current
    val currentOnChangeVolume by rememberUpdatedState(onChangeVolume)
    val fraction = (volumePercent / 100f).coerceIn(0f, 1f)

    Surface(
        color = LinerColors.SurfaceElevated.copy(alpha = if (highlighted) 0.98f else 0.72f),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, if (highlighted) LinerColors.Amber.copy(alpha = 0.65f) else LinerColors.Hairline),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 4.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            IconButton(onClick = onToggleMute, modifier = Modifier.size(30.dp)) {
                Icon(
                    imageVector = if (volumePercent == 0) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                    contentDescription = if (volumePercent == 0) "Unmute" else "Mute",
                    tint = if (highlighted || volumePercent > 0) LinerColors.Amber else LinerColors.InkMuted,
                    modifier = Modifier.size(18.dp)
                )
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(26.dp)
                    .onSizeChanged { barWidthPx = it.width.toFloat().coerceAtLeast(1f) }
                    .pointerInput(Unit) {
                        detectTapGestures { offset ->
                            currentOnChangeVolume((offset.x / barWidthPx).coerceIn(0f, 1f))
                        }
                    }
                    .pointerInput(Unit) {
                        detectHorizontalDragGestures { change, _ ->
                            change.consume()
                            currentOnChangeVolume((change.position.x / barWidthPx).coerceIn(0f, 1f))
                        }
                    },
                contentAlignment = Alignment.CenterStart
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(5.dp)
                        .clip(CircleShape)
                        .background(LinerColors.Hairline)
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction)
                        .height(5.dp)
                        .clip(CircleShape)
                        .background(LinerColors.Amber)
                )
                val thumbSizePx = with(density) { 12.dp.toPx() }
                val offsetX = (barWidthPx * fraction - thumbSizePx / 2f).coerceIn(0f, (barWidthPx - thumbSizePx).coerceAtLeast(0f))
                Box(
                    modifier = Modifier
                        .graphicsLayer { translationX = offsetX }
                        .size(12.dp)
                        .clip(CircleShape)
                        .background(LinerColors.Amber)
                )
            }
            Text(
                text = "$volumePercent%",
                color = if (highlighted) LinerColors.Ink else LinerColors.InkMuted,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                modifier = Modifier.width(34.dp)
            )
        }
    }
}

@Composable
private fun PlayingQueueSheet(
    queue: List<TrackEntity>,
    currentIndex: Int,
    isPlaying: Boolean,
    onPlayIndex: (Int) -> Unit,
    onRemoveIndex: (Int) -> Unit,
    onClearUpcoming: () -> Unit,
    onDismiss: () -> Unit
) {
    val listState = rememberLazyListState()
    LaunchedEffect(currentIndex, queue.size) {
        if (currentIndex in queue.indices) {
            listState.scrollToItem((currentIndex - 2).coerceAtLeast(0))
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(bottom = 16.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = "Playing queue",
                    color = LinerColors.Ink,
                    fontFamily = FontFamily.Serif,
                    fontSize = 20.sp
                )
                Text(
                    text = if (queue.size == 1) "1 song" else "${queue.size} songs",
                    color = LinerColors.InkMuted,
                    fontSize = 12.sp
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (queue.size > 1) {
                    TextButton(onClick = onClearUpcoming) {
                        Text("Keep current", color = LinerColors.Amber, fontSize = 12.sp)
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Rounded.Close, contentDescription = "Close queue", tint = LinerColors.InkMuted)
                }
            }
        }
        HorizontalDivider(color = LinerColors.Hairline)

        if (queue.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Queue is empty.", color = LinerColors.InkMuted, fontSize = 14.sp)
            }
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(420.dp),
                contentPadding = PaddingValues(vertical = 8.dp)
            ) {
                itemsIndexed(
                    items = queue,
                    key = { idx, item -> "${item.id}_$idx" }
                ) { idx, item ->
                    val isCurrent = idx == currentIndex
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                if (isCurrent) LinerColors.Amber.copy(alpha = 0.12f)
                                else LinerColors.SurfaceElevated
                            )
                            .clickable { onPlayIndex(idx) }
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier.width(28.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            if (isCurrent) {
                                Icon(
                                    imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                                    contentDescription = "Current track",
                                    tint = LinerColors.Amber,
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                Text(
                                    text = "${idx + 1}",
                                    color = LinerColors.InkSubtle,
                                    fontSize = 12.sp,
                                    fontFamily = FontFamily.Monospace
                                )
                            }
                        }
                        Spacer(Modifier.width(8.dp))
                        TrackCover(uri = item.albumArtUri, modifier = Modifier.size(40.dp))
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = item.title,
                                color = if (isCurrent) LinerColors.Amber else LinerColors.Ink,
                                fontSize = 14.sp,
                                fontWeight = if (isCurrent) FontWeight.SemiBold else FontWeight.Normal,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${item.artist} · ${LrcParser.formatDuration(item.durationMs)}",
                                color = LinerColors.InkMuted,
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        IconButton(onClick = { onRemoveIndex(idx) }) {
                            Icon(
                                Icons.Rounded.Close,
                                contentDescription = "Remove from queue",
                                tint = LinerColors.InkSubtle,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
