import {
  ArrowLeft,
  Check,
  Clock,
  Disc3,
  Download,
  Flame,
  FolderPlus,
  Heart,
  LayoutGrid,
  Library,
  ListMusic,
  Menu,
  Mic2,
  Palette,
  Pencil,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ChangeEvent,
  DragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CoverArt } from './components/CoverArt';
import { EqualizerPopover } from './components/EqualizerPopover';
import { FocusPlayer } from './components/FocusPlayer';
import { LyricsPanel } from './components/LyricsPanel';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistModal } from './components/PlaylistModal';
import { TrackList } from './components/TrackList';
import { TrackMetadataModal } from './components/TrackMetadataModal';
import { TrimModal } from './components/TrimModal';
import { formatTotalDuration } from './lib/lrc';
import {
  extractTrackMetadata,
  isAudioFile,
  isLyricsFile,
  normalizeMatchKey,
} from './lib/metadata';
import { generateSampleSession } from './lib/sampleAudio';
import {
  deletePlaylistRecord,
  deleteTrackRecord,
  getAllPlaylists,
  getAllTracks,
  getAudioBlob,
  getCoverBlob,
  getEstimatedStorageUsage,
  loadPlayerPrefs,
  saveCoverBlob,
  savePlayerPrefs,
  savePlaylist,
  saveTrackWithMedia,
  updateTrack,
} from './lib/storage';
import {
  APP_THEMES,
  AppThemeId,
  loadSavedTheme,
  saveTheme,
} from './lib/themes';
import {
  ABLoop,
  AlbumSortField,
  EQ_FREQUENCIES,
  EQ_PRESETS,
  PlayerPrefs,
  Playlist,
  SortDirection,
  SortField,
  Track,
  ViewSelection,
} from './types/music';

const HERO_STUDIO_IMAGE = '/src/assets/images/hero_listening_studio_1798011198949.jpg';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export default function App() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [isGeneratingSamples, setIsGeneratingSamples] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [dragTargetPlaylistId, setDragTargetPlaylistId] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<PlayerPrefs>(() => loadPlayerPrefs());
  const [theme, setTheme] = useState<AppThemeId>(() => loadSavedTheme());
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [view, setView] = useState<ViewSelection>({ type: 'library' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('addedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [albumSortField, setAlbumSortField] = useState<AlbumSortField>('album');
  const [albumSortDirection, setAlbumSortDirection] = useState<SortDirection>('asc');
  const [albumGridColumns, setAlbumGridColumns] = useState<2 | 3 | 4>(() => {
    try {
      const saved = Number(window.localStorage.getItem('mymusic_album_grid_cols'));
      return saved === 3 || saved === 4 ? saved : 2;
    } catch {
      return 2;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('mymusic_album_grid_cols', String(albumGridColumns));
    } catch {
      // Ignore storage errors
    }
  }, [albumGridColumns]);

  // Playback state
  const [queue, setQueue] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Overlays & modals
  const [showEQ, setShowEQ] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileLyricsOpen, setMobileLyricsOpen] = useState(false);
  const [playlistModal, setPlaylistModal] = useState<
    | { mode: 'create' }
    | { mode: 'edit'; playlist: Playlist }
    | null
  >(null);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [trimmingTrack, setTrimmingTrack] = useState<Track | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  // Trending playback helpers: A-B loop & sleep timer
  const [abLoop, setAbLoop] = useState<ABLoop>({ start: null, end: null });
  const [sleepTimerMode, setSleepTimerMode] = useState<'off' | 'minutes' | 'endOfTrack'>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqNodesRef = useRef<BiquadFilterNode[]>([]);
  const bassBoostNodeRef = useRef<BiquadFilterNode | null>(null);
  const pannerNodeRef = useRef<StereoPannerNode | null>(null);
  const analyserNodeRef = useRef<AnalyserNode | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragCounterRef = useRef(0);
  const coverUrlsRef = useRef<Record<string, string>>({});

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Keep prefs synced to localStorage
  useEffect(() => {
    savePlayerPrefs(prefs);
  }, [prefs]);

  // Apply and persist active theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  // Focus inline search input when opened
  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [searchOpen]);

  // Keep coverUrlsRef synced for cleanup on unmount
  useEffect(() => {
    coverUrlsRef.current = coverUrls;
  }, [coverUrls]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      Object.values(coverUrlsRef.current).forEach((u) => {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      });
    };
  }, []);

  // Load library from IndexedDB on boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedTracks, loadedPlaylists] = await Promise.all([
          getAllTracks(),
          getAllPlaylists(),
        ]);
        if (!active) return;

        loadedTracks.sort((a, b) => b.addedAt - a.addedAt);
        loadedPlaylists.sort((a, b) => a.createdAt - b.createdAt);

        const nextCoverUrls: Record<string, string> = {};
        for (const t of loadedTracks) {
          if (t.hasCoverBlob) {
            const blob = await getCoverBlob(t.id);
            if (blob) {
              nextCoverUrls[t.id] = URL.createObjectURL(blob);
            }
          }
        }
        if (!active) {
          Object.values(nextCoverUrls).forEach((u) => URL.revokeObjectURL(u));
          return;
        }

        setCoverUrls(nextCoverUrls);
        setTracks(loadedTracks);
        setPlaylists(loadedPlaylists);

        // Restore persisted queue, last played song, and timestamp across restarts
        const byId = new Map(loadedTracks.map((t) => [t.id, t]));
        let savedQueue: string[] = [];
        let savedTrackId: string | null = null;
        let savedTime = 0;
        try {
          const raw = window.localStorage.getItem('mymusic_playback_state_v1');
          if (raw) {
            const parsed = JSON.parse(raw) as {
              queue?: string[];
              currentTrackId?: string | null;
              currentTime?: number;
            };
            if (Array.isArray(parsed.queue)) {
              savedQueue = parsed.queue.filter((id) => typeof id === 'string' && byId.has(id));
            }
            if (typeof parsed.currentTrackId === 'string' && byId.has(parsed.currentTrackId)) {
              savedTrackId = parsed.currentTrackId;
            }
            if (typeof parsed.currentTime === 'number' && Number.isFinite(parsed.currentTime)) {
              savedTime = Math.max(0, parsed.currentTime);
            }
          }
        } catch {
          // Ignore malformed localStorage state
        }

        const recentFallback = [...loadedTracks]
          .filter((t) => (t.lastPlayedAt ?? 0) > 0)
          .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))[0];

        const restoredQueue = savedQueue.length > 0 ? savedQueue : loadedTracks.map((t) => t.id);
        const restoredTrackId =
          savedTrackId ?? recentFallback?.id ?? restoredQueue[0] ?? loadedTracks[0]?.id ?? null;

        setQueue(restoredQueue);
        setCurrentTrackId(restoredTrackId);
        if (restoredTrackId && savedTrackId === restoredTrackId) {
          const meta = byId.get(restoredTrackId);
          const safeTime = meta ? Math.min(savedTime, meta.duration || savedTime) : savedTime;
          setCurrentTime(safeTime);
          if (meta?.duration) setDuration(meta.duration);
        }
      } catch {
        showToast('Could not read local browser storage.');
      } finally {
        if (active) setIsLoadingLibrary(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

  // Persist current playing queue, last played song, and timestamp across restarts
  useEffect(() => {
    if (isLoadingLibrary) return;
    try {
      window.localStorage.setItem(
        'mymusic_playback_state_v1',
        JSON.stringify({
          queue: queue.slice(0, 500),
          currentTrackId,
          currentTime: Math.max(0, Math.floor(currentTime)),
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [currentTrackId, currentTime, isLoadingLibrary, queue]);

  // Initialize Web Audio API EQ + Analyser graph on first play
  const ensureAudioGraph = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const node = ctx.createBiquadFilter();
        node.type =
          idx === 0
            ? 'lowshelf'
            : idx === EQ_FREQUENCIES.length - 1
              ? 'highshelf'
              : 'peaking';
        node.frequency.value = freq;
        node.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.0;
        node.gain.value = prefs.eqGains[idx] ?? 0;
        return node;
      });

      const bassNode = ctx.createBiquadFilter();
      bassNode.type = 'lowshelf';
      bassNode.frequency.value = 95;
      bassNode.gain.value = prefs.bassBoost;

      const pannerNode = ctx.createStereoPanner();
      pannerNode.pan.value = prefs.stereoBalance;

      const analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 256;
      analyserNode.smoothingTimeConstant = 0.82;

      source.connect(filters[0]);
      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1]);
      }
      filters[filters.length - 1].connect(bassNode);
      bassNode.connect(pannerNode);
      pannerNode.connect(analyserNode);
      analyserNode.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      eqNodesRef.current = filters;
      bassBoostNodeRef.current = bassNode;
      pannerNodeRef.current = pannerNode;
      analyserNodeRef.current = analyserNode;
      setAnalyser(analyserNode);
    }

    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  }, [prefs.bassBoost, prefs.eqGains, prefs.stereoBalance]);

  // Apply volume, mute, playbackRate, EQ, bass boost, and stereo balance reactively
  useEffect(() => {
    const audioEl = audioRef.current;
    if (audioEl) {
      audioEl.volume = prefs.muted ? 0 : prefs.volume;
      audioEl.playbackRate = prefs.playbackRate;
    }
  }, [prefs.volume, prefs.muted, prefs.playbackRate]);

  useEffect(() => {
    eqNodesRef.current.forEach((node, idx) => {
      node.gain.value = prefs.eqGains[idx] ?? 0;
    });
  }, [prefs.eqGains]);

  useEffect(() => {
    if (bassBoostNodeRef.current) {
      bassBoostNodeRef.current.gain.value = prefs.bassBoost;
    }
  }, [prefs.bassBoost]);

  useEffect(() => {
    if (pannerNodeRef.current) {
      pannerNodeRef.current.pan.value = prefs.stereoBalance;
    }
  }, [prefs.stereoBalance]);

  // Sleep timer countdown with gentle fade-out
  useEffect(() => {
    if (sleepTimerMode !== 'minutes' || sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      const audioEl = audioRef.current;
      if (audioEl) {
        audioEl.pause();
        audioEl.volume = prefs.muted ? 0 : prefs.volume;
      }
      setIsPlaying(false);
      setSleepTimerMode('off');
      setSleepRemainingSec(null);
      showToast('Sleep timer ended — playback paused.');
      return;
    }

    // Gentle 4-second fade out before stopping
    if (sleepRemainingSec <= 4 && audioRef.current && !prefs.muted) {
      audioRef.current.volume = Math.max(0.02, prefs.volume * (sleepRemainingSec / 4));
    }

    const timer = window.setTimeout(() => {
      setSleepRemainingSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [prefs.muted, prefs.volume, showToast, sleepRemainingSec, sleepTimerMode]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? null,
    [tracks, currentTrackId]
  );

  const currentCoverUrl = currentTrack
    ? coverUrls[currentTrack.id] || currentTrack.coverSrc
    : undefined;

  // Load & play a specific track from IndexedDB
  const loadAndPlayTrack = useCallback(
    async (trackId: string, autoPlay = true) => {
      const audioEl = audioRef.current;
      if (!audioEl) return;
      setPlaybackError(null);

      try {
        const blob = await getAudioBlob(trackId);
        if (!blob) {
          setPlaybackError('Audio file could not be loaded from local storage.');
          showToast('Audio file missing from local storage.');
          return;
        }

        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        audioUrlRef.current = nextUrl;

        audioEl.src = nextUrl;
        audioEl.playbackRate = prefs.playbackRate;
        setCurrentTrackId(trackId);
        setCurrentTime(0);
        setAbLoop({ start: null, end: null });

        if (fadeTimerRef.current) {
          window.clearInterval(fadeTimerRef.current);
          fadeTimerRef.current = null;
        }

        const targetVol = prefs.muted ? 0 : prefs.volume;
        const doFadeIn = autoPlay && prefs.crossfadeSeconds > 0 && targetVol > 0;
        audioEl.volume = doFadeIn ? 0.02 : targetVol;

        if (autoPlay) {
          ensureAudioGraph();
          await audioEl.play();
          setIsPlaying(true);

          if (doFadeIn) {
            const steps = 16;
            const stepMs = (Math.min(prefs.crossfadeSeconds, 6) * 1000) / steps;
            let count = 0;
            fadeTimerRef.current = window.setInterval(() => {
              count += 1;
              if (!audioRef.current) return;
              const nextVol = Math.min(targetVol, targetVol * (count / steps));
              audioRef.current.volume = nextVol;
              if (count >= steps && fadeTimerRef.current) {
                window.clearInterval(fadeTimerRef.current);
                fadeTimerRef.current = null;
              }
            }, stepMs);
          }

          // Increment play count & lastPlayedAt
          setTracks((prev) =>
            prev.map((t) => {
              if (t.id !== trackId) return t;
              const updated: Track = {
                ...t,
                playCount: t.playCount + 1,
                lastPlayedAt: Date.now(),
              };
              updateTrack(updated).catch(() => {});
              return updated;
            })
          );
        }
      } catch {
        setIsPlaying(false);
        setPlaybackError('Playback failed for this audio format.');
      }
    },
    [ensureAudioGraph, prefs.crossfadeSeconds, prefs.muted, prefs.playbackRate, prefs.volume, showToast]
  );

  const togglePlay = useCallback(async () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (!currentTrackId) {
      const firstId = queue[0] || tracks[0]?.id;
      if (firstId) {
        await loadAndPlayTrack(firstId, true);
      }
      return;
    }

    if (isPlaying) {
      audioEl.pause();
      setIsPlaying(false);
    } else {
      try {
        ensureAudioGraph();
        await audioEl.play();
        setIsPlaying(true);
      } catch {
        const resumeAt = currentTime > 0 ? currentTime : 0;
        await loadAndPlayTrack(currentTrackId, true);
        if (resumeAt > 0 && audioRef.current) {
          audioRef.current.currentTime = resumeAt;
          setCurrentTime(resumeAt);
        }
      }
    }
  }, [currentTime, currentTrackId, ensureAudioGraph, isPlaying, loadAndPlayTrack, queue, tracks]);

  const handleSeek = useCallback((time: number) => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    const clamped = Math.max(0, Math.min(time, Number.isFinite(audioEl.duration) ? audioEl.duration : time));
    audioEl.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const playNext = useCallback(
    (fromEnded = false) => {
      const activeQueue = queue.length > 0 ? queue : tracks.map((t) => t.id);
      if (activeQueue.length === 0) return;

      if (fromEnded && prefs.repeat === 'one' && currentTrackId) {
        handleSeek(0);
        audioRef.current?.play().catch(() => {});
        return;
      }

      if (prefs.shuffle && activeQueue.length > 1) {
        const candidates = activeQueue.filter((id) => id !== currentTrackId);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        loadAndPlayTrack(pick, true);
        return;
      }

      const idx = currentTrackId ? activeQueue.indexOf(currentTrackId) : -1;
      const nextIdx = idx + 1;
      if (nextIdx < activeQueue.length) {
        loadAndPlayTrack(activeQueue[nextIdx], true);
      } else if (prefs.repeat === 'all' || !fromEnded) {
        loadAndPlayTrack(activeQueue[0], true);
      } else {
        setIsPlaying(false);
      }
    },
    [currentTrackId, handleSeek, loadAndPlayTrack, prefs.repeat, prefs.shuffle, queue, tracks]
  );

  const playPrev = useCallback(() => {
    const audioEl = audioRef.current;
    if (audioEl && audioEl.currentTime > 3) {
      handleSeek(0);
      return;
    }

    const activeQueue = queue.length > 0 ? queue : tracks.map((t) => t.id);
    if (activeQueue.length === 0) return;
    const idx = currentTrackId ? activeQueue.indexOf(currentTrackId) : 0;
    const prevIdx = idx <= 0 ? activeQueue.length - 1 : idx - 1;
    loadAndPlayTrack(activeQueue[prevIdx], true);
  }, [currentTrackId, handleSeek, loadAndPlayTrack, queue, tracks]);

  // Attach Media Session API metadata & hardware key handlers
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentCoverUrl ? [{ src: currentCoverUrl }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext(false));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') handleSeek(details.seekTime);
      });
    } catch {
      // Ignore Media Session errors on unsupported browsers
    }
  }, [currentCoverUrl, currentTrack, handleSeek, playNext, playPrev, togglePlay]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setPrefs((p) => ({
          ...p,
          muted: false,
          volume: Math.min(1, Number((p.volume + 0.05).toFixed(2))),
        }));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setPrefs((p) => ({
          ...p,
          volume: Math.max(0, Number((p.volume - 0.05).toFixed(2))),
        }));
      } else if (e.key.toLowerCase() === 'm') {
        setPrefs((p) => ({ ...p, muted: !p.muted }));
      } else if (e.key.toLowerCase() === 'l') {
        setPrefs((p) => ({ ...p, showLyricsPanel: !p.showLyricsPanel }));
      } else if (e.key.toLowerCase() === 's') {
        setPrefs((p) => ({ ...p, shuffle: !p.shuffle }));
      } else if (e.key.toLowerCase() === 'r') {
        setPrefs((p) => ({
          ...p,
          repeat: p.repeat === 'off' ? 'all' : p.repeat === 'all' ? 'one' : 'off',
        }));
      } else if (e.key.toLowerCase() === 'f' && currentTrackId) {
        setShowFocus((prev) => !prev);
      } else if (e.key === 'Escape' && showFocus) {
        setShowFocus(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTime, currentTrackId, handleSeek, showFocus, togglePlay]);

  // Import local audio + matching .lrc/.txt lyric files
  const importFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const audioFiles = files.filter(isAudioFile);
      const lyricsFiles = files.filter(isLyricsFile);

      if (audioFiles.length === 0 && lyricsFiles.length === 0) {
        showToast('No supported audio or lyrics files found.');
        return;
      }

      setIsImporting(true);
      try {
        // Map lyrics files by normalized stem name
        const lyricsMap = new Map<string, string>();
        for (const lf of lyricsFiles) {
          try {
            const text = await lf.text();
            lyricsMap.set(normalizeMatchKey(lf.name), text);
          } catch {
            // Skip unreadable lyrics file
          }
        }

        const newTracks: Track[] = [];
        const newCoverMap: Record<string, string> = {};

        for (const file of audioFiles) {
          const meta = await extractTrackMetadata(file);
          const id = createId('trk');
          const matchKey = normalizeMatchKey(file.name);
          const matchedLyrics =
            lyricsMap.get(matchKey) ||
            lyricsMap.get(normalizeMatchKey(`${meta.artist} - ${meta.title}`)) ||
            lyricsMap.get(normalizeMatchKey(meta.title)) ||
            meta.lyrics;

          const track: Track = {
            id,
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            year: meta.year,
            genre: meta.genre,
            trackNumber: meta.trackNumber,
            duration: meta.duration,
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            fileSize: file.size,
            hasCoverBlob: Boolean(meta.coverBlob),
            lyrics: matchedLyrics,
            lyricsOffsetMs: 0,
            favorite: false,
            playCount: 0,
            addedAt: Date.now() + newTracks.length,
          };

          await saveTrackWithMedia(track, file, meta.coverBlob);
          if (meta.coverBlob) {
            newCoverMap[id] = URL.createObjectURL(meta.coverBlob);
          }
          newTracks.push(track);
        }

        // Also match standalone lyrics files to existing library tracks
        let matchedExistingCount = 0;
        let updatedTracks = [...tracks];
        if (lyricsMap.size > 0) {
          const nextUpdated: Track[] = [];
          for (const t of updatedTracks) {
            const matchText =
              lyricsMap.get(normalizeMatchKey(t.fileName)) ||
              lyricsMap.get(normalizeMatchKey(`${t.artist} - ${t.title}`)) ||
              lyricsMap.get(normalizeMatchKey(t.title));
            if (matchText) {
              const patched: Track = { ...t, lyrics: matchText, lyricsOffsetMs: 0 };
              await updateTrack(patched);
              nextUpdated.push(patched);
              matchedExistingCount++;
            } else {
              nextUpdated.push(t);
            }
          }
          updatedTracks = nextUpdated;
        }

        const merged = [...newTracks.reverse(), ...updatedTracks];
        setCoverUrls((prev) => ({ ...prev, ...newCoverMap }));
        setTracks(merged);

        if (newTracks.length > 0) {
          setQueue((prev) => [...prev, ...newTracks.map((t) => t.id)]);
          // If importing while viewing a custom playlist, append new tracks to that playlist too
          if (view.type === 'playlist') {
            setPlaylists((prev) =>
              prev.map((pl) => {
                if (pl.id !== view.playlistId) return pl;
                const updated: Playlist = {
                  ...pl,
                  trackIds: [...pl.trackIds, ...newTracks.map((t) => t.id)],
                  updatedAt: Date.now(),
                };
                savePlaylist(updated).catch(() => {});
                return updated;
              })
            );
          }
        }

        if (newTracks.length > 0 && matchedExistingCount > 0) {
          showToast(
            `Added ${newTracks.length} track${newTracks.length === 1 ? '' : 's'} and synced ${matchedExistingCount} lyric file${matchedExistingCount === 1 ? '' : 's'}.`
          );
        } else if (newTracks.length > 0) {
          showToast(`Added ${newTracks.length} local track${newTracks.length === 1 ? '' : 's'}.`);
        } else if (matchedExistingCount > 0) {
          showToast(
            `Attached lyrics to ${matchedExistingCount} track${matchedExistingCount === 1 ? '' : 's'}.`
          );
        } else {
          showToast('No matching track found for that lyrics file. Select a song first.');
        }
      } catch {
        showToast('Some files could not be saved locally.');
      } finally {
        setIsImporting(false);
      }
    },
    [showToast, tracks, view]
  );

  // Load 3 synthesized sample tracks with synced LRC lyrics
  const handleLoadSamples = useCallback(async () => {
    setIsGeneratingSamples(true);
    try {
      const { items, playlist } = await generateSampleSession();
      const existingIds = new Set(tracks.map((t) => t.id));
      const added: Track[] = [];
      for (const { track, blob } of items) {
        if (!existingIds.has(track.id)) {
          await saveTrackWithMedia(track, blob);
          added.push(track);
        }
      }
      await savePlaylist(playlist);

      if (added.length > 0) {
        setTracks((prev) => [...added, ...prev]);
        setQueue((prev) => [...prev, ...added.map((t) => t.id)]);
      }
      setPlaylists((prev) => {
        if (prev.some((p) => p.id === playlist.id)) return prev;
        return [...prev, playlist];
      });
      setView({ type: 'playlist', playlistId: playlist.id });
      showToast('Sample listening session ready with synced lyrics.');
    } catch {
      showToast('Could not generate sample audio.');
    } finally {
      setIsGeneratingSamples(false);
    }
  }, [showToast, tracks]);

  // Drag & drop files overlay
  const handleWindowDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleWindowDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingFiles(false);
    }
  };

  const handleWindowDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
  };

  const handleWindowDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingFiles(false);
    if (e.dataTransfer.files?.length) {
      importFiles(e.dataTransfer.files);
    }
  };

  // Track CRUD
  const handleToggleFavorite = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const updated = { ...t, favorite: !t.favorite };
        updateTrack(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const handleSaveLyrics = useCallback(
    (trackId: string, rawLyrics: string, offsetMs?: number) => {
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const updated: Track = {
            ...t,
            lyrics: rawLyrics,
            lyricsOffsetMs: offsetMs !== undefined ? offsetMs : t.lyricsOffsetMs ?? 0,
          };
          updateTrack(updated).catch(() => {});
          return updated;
        })
      );
      if (offsetMs === undefined) {
        showToast('Lyrics saved.');
      }
    },
    [showToast]
  );

  const handleSaveTrackMeta = useCallback(
    async (
      trackId: string,
      updates: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'year' | 'genre'>>,
      newCoverBlob?: Blob
    ) => {
      if (newCoverBlob) {
        await saveCoverBlob(trackId, newCoverBlob);
        const nextUrl = URL.createObjectURL(newCoverBlob);
        setCoverUrls((prev) => {
          const old = prev[trackId];
          if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
          return { ...prev, [trackId]: nextUrl };
        });
      }

      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const updated: Track = {
            ...t,
            ...updates,
            hasCoverBlob: newCoverBlob ? true : t.hasCoverBlob,
          };
          updateTrack(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Track info updated.');
    },
    [showToast]
  );

  const handleDeleteTrack = useCallback(
    async (trackId: string) => {
      await deleteTrackRecord(trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      setQueue((prev) => prev.filter((id) => id !== trackId));
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (!pl.trackIds.includes(trackId)) return pl;
          const updated = {
            ...pl,
            trackIds: pl.trackIds.filter((id) => id !== trackId),
            updatedAt: Date.now(),
          };
          savePlaylist(updated).catch(() => {});
          return updated;
        })
      );
      setCoverUrls((prev) => {
        const old = prev[trackId];
        if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
        const next = { ...prev };
        delete next[trackId];
        return next;
      });
      if (currentTrackId === trackId) {
        audioRef.current?.pause();
        setIsPlaying(false);
        setCurrentTrackId(null);
        setCurrentTime(0);
        setDuration(0);
      }
      showToast('Removed track from library.');
    },
    [currentTrackId, showToast]
  );

  // Playlist CRUD
  const handleCreatePlaylist = useCallback(
    async (name: string, description: string) => {
      const now = Date.now();
      const pl: Playlist = {
        id: createId('pl'),
        name,
        description,
        trackIds: [],
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylist(pl);
      setPlaylists((prev) => [...prev, pl]);
      setView({ type: 'playlist', playlistId: pl.id });
      showToast(`Created playlist "${name}".`);
    },
    [showToast]
  );

  const handleEditPlaylist = useCallback(
    async (playlistId: string, name: string, description: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const updated: Playlist = { ...pl, name, description, updatedAt: Date.now() };
          savePlaylist(updated).catch(() => {});
          return updated;
        })
      );
      showToast('Playlist updated.');
    },
    [showToast]
  );

  const handleDeletePlaylist = useCallback(
    async (playlistId: string) => {
      await deletePlaylistRecord(playlistId);
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      setView({ type: 'library' });
      showToast('Playlist deleted.');
    },
    [showToast]
  );

  const handleAddToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.trackIds.includes(trackId)) {
        showToast(`Already in "${target.name}".`);
        return;
      }
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const updated: Playlist = {
            ...pl,
            trackIds: [...pl.trackIds, trackId],
            updatedAt: Date.now(),
          };
          savePlaylist(updated).catch(() => {});
          return updated;
        })
      );
      showToast(`Added to "${target.name}".`);
    },
    [playlists, showToast]
  );

  const handleRemoveFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const updated: Playlist = {
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
          updatedAt: Date.now(),
        };
        savePlaylist(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const handleReorderPlaylist = useCallback((playlistId: string, fromIdx: number, toIdx: number) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const nextIds = [...pl.trackIds];
        const [moved] = nextIds.splice(fromIdx, 1);
        nextIds.splice(toIdx, 0, moved);
        const updated: Playlist = { ...pl, trackIds: nextIds, updatedAt: Date.now() };
        savePlaylist(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const handleExportM3U = useCallback(
    (playlist: Playlist) => {
      const byId = new Map<string, Track>(tracks.map((t) => [t.id, t]));
      const lines = ['#EXTM3U'];
      for (const id of playlist.trackIds) {
        const t = byId.get(id);
        if (!t) continue;
        lines.push(`#EXTINF:${Math.round(t.duration)},${t.artist} - ${t.title}`);
        lines.push(t.fileName);
      }
      const blob = new Blob([lines.join('\n')], { type: 'audio/x-mpegurl;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${playlist.name}.m3u`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${playlist.name}.m3u`);
    },
    [showToast, tracks]
  );

  // Active playlist & filtered track view
  const activePlaylist = useMemo(
    () =>
      view.type === 'playlist'
        ? playlists.find((p) => p.id === view.playlistId) ?? null
        : null,
    [playlists, view]
  );

  const albums = useMemo(() => {
    const map = new Map<
      string,
      {
        album: string;
        artist: string;
        artistSet: Set<string>;
        coverUrl?: string;
        trackCount: number;
        totalDuration: number;
        latestAddedAt: number;
      }
    >();
    for (const t of tracks) {
      const normalizedAlbum = (t.album || 'Unknown Album').trim();
      const key = normalizedAlbum.toLowerCase();
      const existing = map.get(key);
      const art = coverUrls[t.id] || t.coverSrc;
      const trackArtist = (t.artist || 'Unknown Artist').trim();
      if (existing) {
        existing.trackCount += 1;
        existing.totalDuration += t.duration || 0;
        existing.artistSet.add(trackArtist);
        if (!existing.coverUrl && art) existing.coverUrl = art;
        if (t.addedAt > existing.latestAddedAt) existing.latestAddedAt = t.addedAt;
      } else {
        map.set(key, {
          album: normalizedAlbum,
          artist: trackArtist,
          artistSet: new Set([trackArtist]),
          coverUrl: art,
          trackCount: 1,
          totalDuration: t.duration || 0,
          latestAddedAt: t.addedAt,
        });
      }
    }
    return Array.from(map.values()).map((entry) => ({
      album: entry.album,
      artist: entry.artistSet.size > 1 ? 'Various Artists' : entry.artist,
      artists: Array.from(entry.artistSet),
      coverUrl: entry.coverUrl,
      trackCount: entry.trackCount,
      totalDuration: entry.totalDuration,
      latestAddedAt: entry.latestAddedAt,
    }));
  }, [coverUrls, tracks]);

  const visibleAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? albums.filter(
          (a) =>
            a.album.toLowerCase().includes(q) ||
            a.artist.toLowerCase().includes(q) ||
            a.artists.some((name) => name.toLowerCase().includes(q))
        )
      : [...albums];
    const dir = albumSortDirection === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (albumSortField === 'artist') return a.artist.localeCompare(b.artist) * dir;
      if (albumSortField === 'trackCount') return (a.trackCount - b.trackCount) * dir;
      if (albumSortField === 'addedAt') return (a.latestAddedAt - b.latestAddedAt) * dir;
      return a.album.localeCompare(b.album) * dir;
    });
    return list;
  }, [albumSortDirection, albumSortField, albums, searchQuery]);

  const artists = useMemo(() => {
    const map = new Map<
      string,
      { artist: string; coverUrl?: string; trackCount: number; albumSet: Set<string>; totalPlays: number }
    >();
    for (const t of tracks) {
      const existing = map.get(t.artist);
      const art = coverUrls[t.id] || t.coverSrc;
      if (existing) {
        existing.trackCount += 1;
        existing.albumSet.add(t.album);
        existing.totalPlays += t.playCount || 0;
        if (!existing.coverUrl && art) existing.coverUrl = art;
      } else {
        map.set(t.artist, {
          artist: t.artist,
          coverUrl: art,
          trackCount: 1,
          albumSet: new Set([t.album]),
          totalPlays: t.playCount || 0,
        });
      }
    }
    return Array.from(map.values())
      .map((a) => ({
        artist: a.artist,
        coverUrl: a.coverUrl,
        trackCount: a.trackCount,
        albumCount: a.albumSet.size,
        totalPlays: a.totalPlays,
      }))
      .sort((a, b) => a.artist.localeCompare(b.artist));
  }, [coverUrls, tracks]);

  const visibleArtists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q ? artists.filter((a) => a.artist.toLowerCase().includes(q)) : artists;
  }, [artists, searchQuery]);

  const totalLibraryPlays = useMemo(
    () => tracks.reduce((sum, t) => sum + (t.playCount || 0), 0),
    [tracks]
  );

  const visibleTracks = useMemo(() => {
    const byId = new Map<string, Track>(tracks.map((t) => [t.id, t]));
    let list: Track[] = [];

    if (view.type === 'library') {
      list = [...tracks];
    } else if (view.type === 'albums' && view.selectedAlbum) {
      const targetAlbum = (view.selectedAlbum.album || 'Unknown Album').trim().toLowerCase();
      list = tracks.filter(
        (t) => (t.album || 'Unknown Album').trim().toLowerCase() === targetAlbum
      );
    } else if (view.type === 'artists' && view.selectedArtist) {
      list = tracks.filter((t) => t.artist === view.selectedArtist);
    } else if (view.type === 'favorites') {
      list = tracks.filter((t) => t.favorite);
    } else if (view.type === 'mostPlayed') {
      list = tracks
        .filter((t) => t.playCount > 0)
        .sort((a, b) => b.playCount - a.playCount);
    } else if (view.type === 'recent') {
      list = tracks
        .filter((t) => t.lastPlayedAt)
        .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));
    } else if (view.type === 'queue') {
      list = queue.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
    } else if (view.type === 'playlist' && activePlaylist) {
      list = activePlaylist.trackIds
        .map((id) => byId.get(id))
        .filter((t): t is Track => Boolean(t));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          (t.genre?.toLowerCase().includes(q) ?? false)
      );
    }

    // Preserve explicit manual ordering for playlist, queue, and mostPlayed views
    if (
      view.type === 'library' ||
      view.type === 'favorites' ||
      view.type === 'albums' ||
      view.type === 'artists'
    ) {
      const dir = sortDirection === 'asc' ? 1 : -1;
      list.sort((a, b) => {
        if (sortField === 'title') return a.title.localeCompare(b.title) * dir;
        if (sortField === 'artist') return a.artist.localeCompare(b.artist) * dir;
        if (sortField === 'album') return a.album.localeCompare(b.album) * dir;
        if (sortField === 'duration') return (a.duration - b.duration) * dir;
        return (a.addedAt - b.addedAt) * dir;
      });
    }

    return list;
  }, [activePlaylist, queue, searchQuery, sortDirection, sortField, tracks, view]);

  const totalVisibleDuration = useMemo(
    () => visibleTracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [visibleTracks]
  );

  const storageBytes = useMemo(() => getEstimatedStorageUsage(tracks), [tracks]);

  const handlePlayFromVisible = (trackId: string) => {
    const ids = visibleTracks.map((t) => t.id);
    if (ids.length > 0) setQueue(ids);
    loadAndPlayTrack(trackId, true);
  };

  const handlePlayAllVisible = (shuffled = false) => {
    if (visibleTracks.length === 0) return;
    const ids = visibleTracks.map((t) => t.id);
    if (shuffled) {
      const copy = [...ids];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setQueue(copy);
      setPrefs((p) => ({ ...p, shuffle: true }));
      loadAndPlayTrack(copy[0], true);
    } else {
      setQueue(ids);
      setPrefs((p) => ({ ...p, shuffle: false }));
      loadAndPlayTrack(ids[0], true);
    }
  };

  const handleAddToQueue = (trackId: string) => {
    setQueue((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
    showToast('Added to queue.');
  };

  const handleReorderQueue = (fromIdx: number, toIdx: number) => {
    setQueue((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      importFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleSaveTrimmedClip = useCallback(
    async (sourceTrack: Track, wavBlob: Blob, durationSec: number, clipTitle: string) => {
      const newId = createId('track');
      const coverBlob = await getCoverBlob(sourceTrack.id);
      const safeFile = `${clipTitle.replace(/[^\w\s-]/g, '').trim() || 'trimmed_clip'}.wav`;
      const newTrack: Track = {
        id: newId,
        title: clipTitle,
        artist: sourceTrack.artist,
        album: sourceTrack.album,
        year: sourceTrack.year,
        duration: durationSec,
        fileName: safeFile,
        mimeType: 'audio/wav',
        fileSize: wavBlob.size,
        addedAt: Date.now(),
        favorite: false,
        playCount: 0,
        hasCoverBlob: Boolean(coverBlob),
        coverSrc: !coverBlob ? sourceTrack.coverSrc : undefined,
        lyricsOffsetMs: 0,
      };
      await saveTrackWithMedia(newTrack, wavBlob, coverBlob ?? undefined);
      setTracks((prev) => [newTrack, ...prev]);
      if (coverBlob) {
        const url = URL.createObjectURL(coverBlob);
        setCoverUrls((prev) => ({ ...prev, [newId]: url }));
      }
      showToast(`Saved "${clipTitle}" to library.`);
    },
    [showToast]
  );

  const navTitle =
    view.type === 'library'
      ? 'All Songs'
      : view.type === 'albums'
        ? view.selectedAlbum?.album ?? 'Albums'
        : view.type === 'artists'
          ? view.selectedArtist ?? 'Artists'
          : view.type === 'favorites'
            ? 'Favorites'
            : view.type === 'mostPlayed'
              ? 'Most Played'
              : view.type === 'recent'
                ? 'Recently Played'
                : view.type === 'queue'
                  ? 'Queue'
                  : activePlaylist?.name ?? 'Playlist';

  const activePlaylistCover = activePlaylist
    ? activePlaylist.coverSrc ||
      (activePlaylist.trackIds[0]
        ? coverUrls[activePlaylist.trackIds[0]] ||
          tracks.find((t) => t.id === activePlaylist.trackIds[0])?.coverSrc
        : undefined)
    : undefined;

  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand Wordmark + Trendy Play/Lyric Mark */}
      <div className="h-14 px-5 flex items-center justify-between shrink-0 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={() => {
            setView({ type: 'library' });
            setMobileNavOpen(false);
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <svg
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="w-6 h-6 shrink-0 rounded-md"
          >
            <rect width="64" height="64" rx="14" fill="#1B1B20" />
            <path
              d="M14 21C14 19.3 15.9 18.3 17.3 19.2L29.5 27.4C30.8 28.3 30.8 30.2 29.5 31.1L17.3 39.3C15.9 40.2 14 39.2 14 37.5V21Z"
              fill="#E5A93C"
              transform="translate(0 2.5)"
            />
            <rect x="30" y="21" width="21" height="8" rx="4" fill="#F2F0EB" />
            <rect x="30" y="35" width="21" height="8" rx="4" fill="#F2F0EB" />
          </svg>
          <span className="font-serif text-xl font-medium tracking-tight text-[#F6F4EF]">
            MyMusic
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#9A9994] hover:text-[#F2F0EB]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Library Nav */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-6">
        <nav aria-label="Library navigation" className="space-y-0.5">
          {[
            { key: 'library', label: 'Songs', icon: Library, count: tracks.length },
            { key: 'albums', label: 'Albums', icon: Disc3, count: albums.length },
            { key: 'artists', label: 'Artists', icon: Users, count: artists.length },
            {
              key: 'favorites',
              label: 'Favorites',
              icon: Heart,
              count: tracks.filter((t) => t.favorite).length,
            },
            {
              key: 'mostPlayed',
              label: 'Most Played',
              icon: Flame,
              count: tracks.filter((t) => t.playCount > 0).length,
            },
            {
              key: 'recent',
              label: 'Recently Played',
              icon: Clock,
              count: tracks.filter((t) => t.lastPlayedAt).length,
            },
            { key: 'queue', label: 'Queue', icon: ListMusic, count: queue.length },
          ].map((item) => {
            const Icon = item.icon;
            const active = view.type === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setView({
                    type: item.key as
                      | 'library'
                      | 'albums'
                      | 'artists'
                      | 'favorites'
                      | 'mostPlayed'
                      | 'recent'
                      | 'queue',
                  });
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-white/[0.08] text-[#F2F0EB] font-medium'
                    : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5A93C]' : ''}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[#6E6D68]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Playlists Section */}
        <div>
          <div className="flex items-center justify-between px-3 mb-2">
            <span className="text-xs font-medium text-[#7A7974]">Playlists</span>
            <button
              type="button"
              onClick={() => setPlaylistModal({ mode: 'create' })}
              className="p-1 rounded text-[#8E8D88] hover:text-[#E5A93C] hover:bg-white/[0.06] transition-colors"
              title="Create playlist"
              aria-label="Create playlist"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {playlists.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#61605B]">
              Create a playlist to group local tracks.
            </p>
          ) : (
            <div className="space-y-0.5">
              {playlists.map((pl) => {
                const active = view.type === 'playlist' && view.playlistId === pl.id;
                const isDropTarget = dragTargetPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setView({ type: 'playlist', playlistId: pl.id });
                      setMobileNavOpen(false);
                    }}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes('application/x-liner-track-id')) {
                        e.preventDefault();
                        setDragTargetPlaylistId(pl.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragTargetPlaylistId === pl.id) setDragTargetPlaylistId(null);
                    }}
                    onDrop={(e) => {
                      const trkId = e.dataTransfer.getData('application/x-liner-track-id');
                      if (trkId) {
                        e.preventDefault();
                        handleAddToPlaylist(pl.id, trkId);
                      }
                      setDragTargetPlaylistId(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                      isDropTarget
                        ? 'bg-[#E5A93C]/20 text-[#F2F0EB] ring-1 ring-[#E5A93C]/60'
                        : active
                          ? 'bg-white/[0.08] text-[#F2F0EB] font-medium'
                          : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="text-[11px] font-mono tabular-nums text-[#6E6D68] shrink-0">
                      {pl.trackIds.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Local Import Actions */}
      <div className="p-3 border-t border-white/[0.06] space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="w-full py-2.5 px-3 rounded-lg bg-[#E5A93C] text-[#0D0D0F] hover:bg-[#F0BA55] disabled:opacity-60 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          {isImporting ? 'Importing...' : 'Add audio files'}
        </button>
        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          disabled={isImporting}
          className="w-full py-2 px-3 rounded-lg bg-white/[0.05] text-[#D4D2CC] hover:bg-white/[0.1] disabled:opacity-60 text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          Import folder
        </button>
        {tracks.length > 0 && (
          <p className="text-[11px] font-mono tabular-nums text-[#666561] text-center pt-1">
            {tracks.length} tracks · {formatBytes(storageBytes)}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#0D0D0F] text-[#F2F0EB] overflow-hidden relative"
      onDragEnter={handleWindowDragEnter}
      onDragLeave={handleWindowDragLeave}
      onDragOver={handleWindowDragOver}
      onDrop={handleWindowDrop}
    >
      {/* Hidden Audio Element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setCurrentTime(t);
          // Enforce A-B loop repeat seamlessly
          if (abLoop.start !== null && abLoop.end !== null && t >= abLoop.end) {
            e.currentTarget.currentTime = abLoop.start;
            setCurrentTime(abLoop.start);
          }
          // Gentle crossfade ramp-down near track end
          if (
            prefs.crossfadeSeconds > 0 &&
            sleepTimerMode !== 'endOfTrack' &&
            !prefs.muted &&
            Number.isFinite(e.currentTarget.duration) &&
            e.currentTarget.duration > prefs.crossfadeSeconds + 1
          ) {
            const remaining = e.currentTarget.duration - t;
            if (remaining <= prefs.crossfadeSeconds && remaining > 0) {
              e.currentTarget.volume = Math.max(
                0.03,
                prefs.volume * (remaining / prefs.crossfadeSeconds)
              );
            }
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => {
          if (sleepTimerMode === 'endOfTrack') {
            setIsPlaying(false);
            setSleepTimerMode('off');
            setSleepRemainingSec(null);
            showToast('Sleep timer stopped after current song.');
            return;
          }
          playNext(true);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.wav,.m4a,.aac,.ogg,.opus,.webm,.lrc,.txt"
        className="hidden"
        onChange={handleFileInputChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Upper Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-[248px] shrink-0 bg-[#111114] border-r border-white/[0.08] flex-col">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileNavOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="w-[268px] max-w-[82vw] h-full bg-[#111114] border-r border-white/[0.08]"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 flex flex-col h-full bg-[#0D0D0F] overflow-hidden">
          {/* Top Toolbar */}
          <header className="h-14 px-4 sm:px-7 flex items-center justify-between gap-3 border-b border-white/[0.08] shrink-0">
            {searchOpen ? (
              <div className="flex items-center gap-2 w-full min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="p-2 -ml-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] shrink-0"
                  aria-label="Close search"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="relative flex-1 min-w-0">
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      view.type === 'albums'
                        ? 'Search albums or artists...'
                        : view.type === 'artists'
                          ? 'Search artists...'
                          : 'Search songs, albums, artists...'
                    }
                    className="w-full bg-transparent text-sm text-[#F2F0EB] placeholder:text-[#686762] py-1.5 focus:outline-none"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(true)}
                    className="lg:hidden p-2 -ml-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB]"
                    aria-label="Open menu"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <span className="text-sm font-medium text-[#B8B6B0] truncate">
                    {navTitle}
                  </span>
                </div>

                <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
                  {tracks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                      aria-label="Search library"
                      title="Search"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowThemeMenu((prev) => !prev)}
                      className={`p-2 rounded-md transition-colors ${
                        showThemeMenu
                          ? 'text-[#E5A93C] bg-white/[0.06]'
                          : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
                      }`}
                      aria-label="Change theme"
                      title="Theme"
                    >
                      <Palette className="w-4 h-4" />
                    </button>

                    {showThemeMenu && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setShowThemeMenu(false)}
                        />
                        <div className="absolute right-0 top-11 z-50 w-60 rounded-xl bg-[#1C1C21] border border-white/[0.08] shadow-2xl p-2 space-y-1">
                          <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#9A9994]">
                            Theme
                          </div>
                          {APP_THEMES.map((option) => {
                            const selected = option.id === theme;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => {
                                  setTheme(option.id);
                                  setShowThemeMenu(false);
                                }}
                                className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-colors ${
                                  selected
                                    ? 'bg-white/[0.08] text-[#F2F0EB]'
                                    : 'text-[#B8B6B0] hover:bg-white/[0.04]'
                                }`}
                              >
                                <span
                                  className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center border border-white/20"
                                  style={{ backgroundColor: option.canvas }}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: option.accent }}
                                  />
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className="block text-xs font-medium text-[#F2F0EB] truncate">
                                    {option.label}
                                  </span>
                                  <span className="block text-[10px] text-[#9A9994] truncate">
                                    {option.subtitle}
                                  </span>
                                </span>
                                {selected && (
                                  <Check className="w-3.5 h-3.5 shrink-0 text-[#E5A93C]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setMobileLyricsOpen((prev) => !prev)}
                    className={`xl:hidden p-2 rounded-md transition-colors ${
                      mobileLyricsOpen
                        ? 'text-[#E5A93C] bg-[#E5A93C]/12'
                        : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
                    }`}
                    aria-label="Toggle lyrics"
                  >
                    <Mic2 className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </header>

          {/* Scrollable Content */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-7 py-6 sm:py-8">
            {isLoadingLibrary ? (
              <div className="space-y-3 max-w-4xl">
                {[...Array(5)].map((_, idx) => (
                  <div
                    key={idx}
                    className="h-14 rounded-lg bg-white/[0.03] animate-pulse"
                  />
                ))}
              </div>
            ) : tracks.length === 0 ? (
              /* Studio Empty State Hero */
              <div className="max-w-4xl mx-auto">
                <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] min-h-[380px] sm:min-h-[420px] flex items-end">
                  <img
                    src={HERO_STUDIO_IMAGE}
                    alt="Minimalist turntable on a dark walnut console"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0F] via-[#0D0D0F]/72 to-[#0D0D0F]/25" />

                  <div className="relative z-10 p-6 sm:p-10 max-w-xl space-y-5">
                    <h1 className="font-serif text-3xl sm:text-5xl font-medium leading-[1.1] tracking-tight text-[#F6F4EF] text-balance">
                      Your music, played offline.
                    </h1>
                    <p className="text-sm sm:text-base text-[#C4C2BC] leading-relaxed">
                      Drop MP3, FLAC, WAV, or M4A files anywhere to build playlists and follow
                      synced .lrc lyrics. Audio stays privately in your browser.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isImporting}
                        className="px-5 py-2.5 rounded-lg bg-[#E5A93C] text-[#0D0D0F] hover:bg-[#F0BA55] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-4 h-4" />
                        Add audio files
                      </button>
                      <button
                        type="button"
                        onClick={() => folderInputRef.current?.click()}
                        disabled={isImporting}
                        className="px-4 py-2.5 rounded-lg bg-white/[0.1] text-[#F2F0EB] hover:bg-white/[0.16] text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap backdrop-blur-xs"
                      >
                        <FolderPlus className="w-4 h-4" />
                        Import folder
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadSamples}
                        disabled={isGeneratingSamples}
                        className="px-3 py-2.5 text-sm font-medium text-[#E5A93C] hover:text-[#F0BA55] underline underline-offset-4 transition-colors whitespace-nowrap disabled:opacity-50"
                      >
                        {isGeneratingSamples ? 'Creating samples...' : 'Load 3 sample tracks'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quiet Capabilities Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8 pt-8 border-t border-white/[0.08]">
                  <div>
                    <h2 className="text-sm font-semibold text-[#F2F0EB]">
                      Automatic tag reading
                    </h2>
                    <p className="text-xs text-[#8E8D88] mt-1.5 leading-relaxed">
                      Extracts embedded ID3 title, artist, album, cover artwork, and lyrics
                      directly on your device.
                    </p>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#F2F0EB]">
                      Synced LRC lyrics
                    </h2>
                    <p className="text-xs text-[#8E8D88] mt-1.5 leading-relaxed">
                      Import matching .lrc files, click any line to seek, or tap timestamps live
                      to sync plain text.
                    </p>
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#F2F0EB]">
                      Playlists &amp; equalizer
                    </h2>
                    <p className="text-xs text-[#8E8D88] mt-1.5 leading-relaxed">
                      Organize with drag-and-drop playlists, export .m3u lists, and tune playback
                      with a 5-band EQ.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Active Library / Playlist View */
              <div className="max-w-5xl space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-5 border-b border-white/[0.08]">
                  <div className="flex items-start gap-4 min-w-0">
                    {view.type === 'albums' && view.selectedAlbum && (
                      <CoverArt
                        src={
                          albums.find(
                            (a) =>
                              a.album === view.selectedAlbum!.album &&
                              a.artist === view.selectedAlbum!.artist
                          )?.coverUrl
                        }
                        alt={view.selectedAlbum.album}
                        className="w-20 h-20 sm:w-24 sm:h-24 shrink-0"
                        iconClassName="w-8 h-8"
                        roundedClassName="rounded-lg"
                      />
                    )}
                    {view.type === 'playlist' && activePlaylist && (
                      <CoverArt
                        src={activePlaylistCover}
                        alt={activePlaylist.name}
                        className="w-20 h-20 sm:w-24 sm:h-24 shrink-0"
                        iconClassName="w-8 h-8"
                        roundedClassName="rounded-lg"
                      />
                    )}
                    <div className="min-w-0">
                      {view.type === 'albums' && view.selectedAlbum && (
                        <button
                          type="button"
                          onClick={() => setView({ type: 'albums' })}
                          className="flex items-center gap-1.5 text-xs text-[#E5A93C] hover:text-[#F0BA55] mb-1.5"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to albums
                        </button>
                      )}
                      {view.type === 'artists' && view.selectedArtist && (
                        <button
                          type="button"
                          onClick={() => setView({ type: 'artists' })}
                          className="flex items-center gap-1.5 text-xs text-[#E5A93C] hover:text-[#F0BA55] mb-1.5"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to artists
                        </button>
                      )}
                      <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#F6F4EF] truncate">
                        {navTitle}
                      </h1>
                      {view.type === 'albums' && view.selectedAlbum && (
                        <p className="text-sm text-[#9A9994] mt-1">{view.selectedAlbum.artist}</p>
                      )}
                      {view.type === 'playlist' && activePlaylist?.description && (
                        <p className="text-sm text-[#9A9994] mt-1 max-w-xl">
                          {activePlaylist.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E8D88] mt-2 tabular-nums">
                        {view.type === 'albums' && !view.selectedAlbum ? (
                          <>
                            <span>
                              {visibleAlbums.length}{' '}
                              {visibleAlbums.length === 1 ? 'album' : 'albums'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {visibleAlbums.reduce((sum, a) => sum + a.trackCount, 0)}{' '}
                              {visibleAlbums.reduce((sum, a) => sum + a.trackCount, 0) === 1
                                ? 'song'
                                : 'songs'}
                            </span>
                          </>
                        ) : view.type === 'artists' && !view.selectedArtist ? (
                          <span>
                            {visibleArtists.length}{' '}
                            {visibleArtists.length === 1 ? 'artist' : 'artists'}
                          </span>
                        ) : (
                          <>
                            <span>
                              {view.type === 'library' && searchQuery.trim()
                                ? `${visibleTracks.length} of ${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`
                                : `${visibleTracks.length} ${visibleTracks.length === 1 ? 'song' : 'songs'}`}
                            </span>
                            {totalVisibleDuration > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatTotalDuration(totalVisibleDuration)}</span>
                              </>
                            )}
                          </>
                        )}
                        {view.type === 'mostPlayed' && totalLibraryPlays > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{totalLibraryPlays} total plays</span>
                          </>
                        )}
                        {view.type === 'playlist' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Drag rows to reorder</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Primary Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {((view.type !== 'albums' && view.type !== 'artists') ||
                      (view.type === 'albums' && view.selectedAlbum) ||
                      (view.type === 'artists' && view.selectedArtist)) &&
                      visibleTracks.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePlayAllVisible(false)}
                            className="px-4 py-2 rounded-lg bg-[#E5A93C] text-[#0D0D0F] hover:bg-[#F0BA55] text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" fill="currentColor" />
                            Play
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePlayAllVisible(true)}
                            className="px-3.5 py-2 rounded-lg bg-white/[0.06] text-[#E2E0DA] hover:bg-white/[0.11] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Shuffle className="w-3.5 h-3.5" />
                            Shuffle
                          </button>
                        </>
                      )}

                    {view.type === 'playlist' && activePlaylist && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPlaylistModal({ mode: 'edit', playlist: activePlaylist })
                          }
                          className="p-2 rounded-lg text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                          title="Edit playlist"
                          aria-label="Edit playlist"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportM3U(activePlaylist)}
                          className="p-2 rounded-lg text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                          title="Export as .m3u playlist"
                          aria-label="Export playlist"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlaylist(activePlaylist.id)}
                          className="p-2 rounded-lg text-[#9A9994] hover:text-[#E06C65] hover:bg-[#E06C65]/10 transition-colors"
                          title="Delete playlist"
                          aria-label="Delete playlist"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Sort Controls (search now lives cleanly in the top header) */}
                {(view.type === 'library' || view.type === 'favorites' || view.type === 'albums') && (
                  <div className="flex items-center justify-end gap-3">
                    {view.type === 'albums' && !view.selectedAlbum ? (
                      <div className="flex flex-wrap items-center gap-2 ml-auto">
                        <div
                          className="inline-flex items-center gap-0.5 p-0.5 bg-[#16161A] border border-white/[0.08] rounded-md"
                          role="group"
                          aria-label="Album grid size"
                        >
                          <LayoutGrid className="w-3.5 h-3.5 text-[#7A7974] mx-1.5" />
                          {([2, 3, 4] as const).map((cols) => {
                            const active = albumGridColumns === cols;
                            return (
                              <button
                                key={cols}
                                type="button"
                                onClick={() => setAlbumGridColumns(cols)}
                                className={`px-2 py-0.5 rounded text-[11px] font-medium tabular-nums transition-colors ${
                                  active
                                    ? 'bg-[#E5A93C] text-[#0D0D0F]'
                                    : 'text-[#9A9994] hover:text-[#F2F0EB]'
                                }`}
                                aria-pressed={active}
                                title={`1×${cols} album grid`}
                              >
                                1×{cols}
                              </button>
                            );
                          })}
                        </div>
                        <label htmlFor="album-sort-select" className="text-xs text-[#7A7974] ml-1">
                          Sort
                        </label>
                        <select
                          id="album-sort-select"
                          value={albumSortField}
                          onChange={(e) => setAlbumSortField(e.target.value as AlbumSortField)}
                          className="bg-[#16161A] border border-white/[0.08] rounded-md px-2.5 py-1 text-xs text-[#E2E0DA] focus:border-[#E5A93C]/60 focus:outline-none"
                        >
                          <option value="album">Album</option>
                          <option value="artist">Artist</option>
                          <option value="trackCount">Track count</option>
                          <option value="addedAt">Recently added</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setAlbumSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }
                          className="px-2 py-1 rounded-md text-xs text-[#9A9994] hover:text-[#F2F0EB] bg-[#16161A] border border-white/[0.08]"
                          title="Toggle album sort direction"
                        >
                          {albumSortDirection === 'asc' ? 'A–Z' : 'Z–A'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 ml-auto">
                        <label htmlFor="sort-select" className="text-xs text-[#7A7974]">
                          Sort
                        </label>
                        <select
                          id="sort-select"
                          value={sortField}
                          onChange={(e) => setSortField(e.target.value as SortField)}
                          className="bg-[#16161A] border border-white/[0.08] rounded-md px-2.5 py-1 text-xs text-[#E2E0DA] focus:border-[#E5A93C]/60 focus:outline-none"
                        >
                          <option value="addedAt">Date added</option>
                          <option value="title">Title</option>
                          <option value="artist">Artist</option>
                          <option value="album">Album</option>
                          <option value="duration">Duration</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
                          }
                          className="px-2 py-1 rounded-md text-xs text-[#9A9994] hover:text-[#F2F0EB] bg-[#16161A] border border-white/[0.08]"
                          title="Toggle sort direction"
                        >
                          {sortDirection === 'asc' ? 'A–Z' : 'Z–A'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {playbackError && (
                  <div className="text-xs text-[#E06C65] bg-[#E06C65]/10 border border-[#E06C65]/25 rounded-lg px-3.5 py-2.5">
                    {playbackError}
                  </div>
                )}

                {/* Cross-Search: Matching Albums above Songs */}
                {view.type === 'library' && searchQuery.trim() && visibleAlbums.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-xs font-medium text-[#8E8D88]">Matching albums</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {visibleAlbums.slice(0, 4).map((alb) => (
                        <button
                          key={`${alb.album}-${alb.artist}`}
                          type="button"
                          onClick={() =>
                            setView({
                              type: 'albums',
                              selectedAlbum: { album: alb.album, artist: alb.artist },
                            })
                          }
                          className="text-left group"
                        >
                          <CoverArt
                            src={alb.coverUrl}
                            alt={alb.album}
                            className="w-full aspect-square mb-2 transition-transform group-hover:scale-[1.02]"
                            iconClassName="w-8 h-8"
                            roundedClassName="rounded-lg"
                          />
                          <p className="text-sm font-medium text-[#F2F0EB] group-hover:text-[#E5A93C] truncate">
                            {alb.album}
                          </p>
                          <p className="text-xs text-[#8E8D88] truncate">
                            {alb.artist} · {alb.trackCount}{' '}
                            {alb.trackCount === 1 ? 'song' : 'songs'}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Artists Grid View */}
                {view.type === 'artists' && !view.selectedArtist ? (
                  visibleArtists.length === 0 ? (
                    <div className="py-16 text-center border border-dashed border-white/[0.1] rounded-xl">
                      <p className="text-sm font-medium text-[#B8B6B0]">No matching artists</p>
                      <p className="text-xs text-[#73726D] mt-1">
                        Try searching another artist name.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                      {visibleArtists.map((ar) => (
                        <button
                          key={ar.artist}
                          type="button"
                          onClick={() =>
                            setView({ type: 'artists', selectedArtist: ar.artist })
                          }
                          className="text-left group"
                        >
                          <CoverArt
                            src={ar.coverUrl}
                            alt={ar.artist}
                            className="w-full aspect-square mb-2.5 transition-transform duration-200 group-hover:scale-[1.02]"
                            iconClassName="w-9 h-9"
                            roundedClassName="rounded-full"
                          />
                          <p className="text-sm font-semibold text-[#F2F0EB] group-hover:text-[#E5A93C] truncate transition-colors text-center">
                            {ar.artist}
                          </p>
                          <p className="text-xs text-[#8E8D88] truncate mt-0.5 tabular-nums text-center">
                            {ar.albumCount} {ar.albumCount === 1 ? 'album' : 'albums'} ·{' '}
                            {ar.trackCount} {ar.trackCount === 1 ? 'song' : 'songs'}
                          </p>
                        </button>
                      ))}
                    </div>
                  )
                ) : view.type === 'albums' && !view.selectedAlbum ? (
                  visibleAlbums.length === 0 ? (
                    <div className="py-16 text-center border border-dashed border-white/[0.1] rounded-xl">
                      <p className="text-sm font-medium text-[#B8B6B0]">No matching albums</p>
                      <p className="text-xs text-[#73726D] mt-1">
                        Try searching a different album or artist name.
                      </p>
                    </div>
                  ) : (
                    <div
                      className={`grid ${
                        albumGridColumns === 4
                          ? 'grid-cols-4 gap-2.5 sm:gap-3'
                          : albumGridColumns === 3
                            ? 'grid-cols-3 gap-3.5 sm:gap-4'
                            : 'grid-cols-2 gap-5'
                      }`}
                    >
                      {visibleAlbums.map((alb) => (
                        <button
                          key={`${alb.album}-${alb.artist}`}
                          type="button"
                          onClick={() =>
                            setView({
                              type: 'albums',
                              selectedAlbum: { album: alb.album, artist: alb.artist },
                            })
                          }
                          className="text-left group min-w-0"
                        >
                          <CoverArt
                            src={alb.coverUrl}
                            alt={alb.album}
                            className={`w-full aspect-square transition-transform duration-200 group-hover:scale-[1.02] ${
                              albumGridColumns === 4 ? 'mb-1.5' : albumGridColumns === 3 ? 'mb-2' : 'mb-2.5'
                            }`}
                            iconClassName={albumGridColumns === 4 ? 'w-6 h-6' : albumGridColumns === 3 ? 'w-7 h-7' : 'w-9 h-9'}
                            roundedClassName={albumGridColumns === 4 ? 'rounded-lg' : albumGridColumns === 3 ? 'rounded-[10px]' : 'rounded-xl'}
                          />
                          <p
                            className={`font-semibold text-[#F2F0EB] group-hover:text-[#E5A93C] truncate transition-colors ${
                              albumGridColumns === 4 ? 'text-[11px] leading-tight' : albumGridColumns === 3 ? 'text-xs leading-snug' : 'text-sm'
                            }`}
                          >
                            {alb.album}
                          </p>
                          <p
                            className={`text-[#8E8D88] truncate mt-0.5 tabular-nums ${
                              albumGridColumns === 4 ? 'text-[10px]' : albumGridColumns === 3 ? 'text-[11px]' : 'text-xs'
                            }`}
                          >
                            {albumGridColumns === 4
                              ? `${alb.trackCount} ${alb.trackCount === 1 ? 'song' : 'songs'}`
                              : `${alb.artist} · ${alb.trackCount} ${alb.trackCount === 1 ? 'song' : 'songs'}`}
                          </p>
                        </button>
                      ))}
                    </div>
                  )
                ) : visibleTracks.length === 0 ? (
                  <div className="py-16 text-center border border-dashed border-white/[0.1] rounded-xl">
                    <p className="text-sm font-medium text-[#B8B6B0]">
                      {searchQuery
                        ? 'No matching songs'
                        : view.type === 'playlist'
                          ? 'This playlist is empty'
                          : view.type === 'favorites'
                            ? 'No favorite tracks yet'
                            : view.type === 'recent'
                              ? 'Nothing played yet'
                              : 'Queue is empty'}
                    </p>
                    <p className="text-xs text-[#73726D] mt-1">
                      {searchQuery
                        ? 'Try a different song, artist, or album search.'
                        : view.type === 'playlist'
                          ? 'Drag songs onto this playlist or use the track menu to add them.'
                          : 'Start playing songs from your local library.'}
                    </p>
                    {view.type === 'playlist' && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 px-4 py-2 rounded-lg bg-[#E5A93C] text-[#0D0D0F] text-xs font-semibold hover:bg-[#F0BA55] transition-colors"
                      >
                        Add audio files
                      </button>
                    )}
                  </div>
                ) : (
                  <TrackList
                    tracks={visibleTracks}
                    coverUrls={coverUrls}
                    currentTrackId={currentTrackId}
                    isPlaying={isPlaying}
                    playlists={playlists}
                    activePlaylistId={activePlaylist?.id ?? null}
                    allowReorder={
                      (view.type === 'playlist' || view.type === 'queue') && !searchQuery
                    }
                    onPlayTrack={handlePlayFromVisible}
                    onTogglePlay={togglePlay}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToPlaylist={handleAddToPlaylist}
                    onAddToQueue={handleAddToQueue}
                    onRemoveFromPlaylist={handleRemoveFromPlaylist}
                    onDeleteTrack={handleDeleteTrack}
                    onEditTrack={(track) => setEditingTrack(track)}
                    onReorder={
                      view.type === 'playlist' && activePlaylist
                        ? (from, to) => handleReorderPlaylist(activePlaylist.id, from, to)
                        : view.type === 'queue'
                          ? handleReorderQueue
                          : undefined
                    }
                  />
                )}
              </div>
            )}
          </div>
        </main>

        {/* Right Lyrics Panel (Desktop) */}
        {prefs.showLyricsPanel && (
          <div className="hidden xl:block w-[340px] 2xl:w-[380px] shrink-0 h-full min-h-0">
            <LyricsPanel
              track={currentTrack}
              currentTime={currentTime}
              isPlaying={isPlaying}
              onSeek={handleSeek}
              onSaveLyrics={handleSaveLyrics}
              onClose={() => setPrefs((p) => ({ ...p, showLyricsPanel: false }))}
            />
          </div>
        )}

        {/* Mobile/Tablet Lyrics Slide-Over */}
        {mobileLyricsOpen && (
          <div
            className="xl:hidden fixed inset-0 z-40 bg-black/70 flex justify-end"
            onClick={() => setMobileLyricsOpen(false)}
          >
            <div
              className="w-[340px] max-w-[90vw] h-[calc(100%-84px)]"
              onClick={(e) => e.stopPropagation()}
            >
              <LyricsPanel
                track={currentTrack}
                currentTime={currentTime}
                isPlaying={isPlaying}
                onSeek={handleSeek}
                onSaveLyrics={handleSaveLyrics}
                onClose={() => setMobileLyricsOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Persistent Bottom Player Bar */}
      <PlayerBar
        track={currentTrack}
        coverUrl={currentCoverUrl}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={prefs.volume}
        muted={prefs.muted}
        shuffle={prefs.shuffle}
        repeat={prefs.repeat}
        abLoop={abLoop}
        sleepActive={sleepTimerMode !== 'off'}
        showLyricsPanel={prefs.showLyricsPanel}
        showEQ={showEQ}
        isQueueView={view.type === 'queue'}
        onTogglePlay={togglePlay}
        onPrev={playPrev}
        onNext={() => playNext(false)}
        onSeek={handleSeek}
        onVolumeChange={(v) => setPrefs((p) => ({ ...p, volume: v, muted: v === 0 }))}
        onToggleMute={() => setPrefs((p) => ({ ...p, muted: !p.muted }))}
        onToggleShuffle={() => setPrefs((p) => ({ ...p, shuffle: !p.shuffle }))}
        onCycleRepeat={() =>
          setPrefs((p) => ({
            ...p,
            repeat: p.repeat === 'off' ? 'all' : p.repeat === 'all' ? 'one' : 'off',
          }))
        }
        onCycleABLoop={() => {
          if (!currentTrack) return;
          setAbLoop((prev) => {
            if (prev.start === null) {
              showToast('Loop point A set.');
              return { start: currentTime, end: null };
            }
            if (prev.end === null) {
              if (currentTime <= prev.start + 0.5) {
                showToast('Set point B after point A.');
                return prev;
              }
              showToast('A–B loop active.');
              return { start: prev.start, end: currentTime };
            }
            showToast('A–B loop cleared.');
            return { start: null, end: null };
          });
        }}
        onToggleFavorite={handleToggleFavorite}
        onToggleLyrics={() => {
          if (window.innerWidth < 1280) {
            setMobileLyricsOpen((prev) => !prev);
          } else {
            setPrefs((p) => ({ ...p, showLyricsPanel: !p.showLyricsPanel }));
          }
        }}
        onToggleEQ={() => setShowEQ((prev) => !prev)}
        onOpenQueue={() => setView({ type: 'queue' })}
        onOpenFocus={() => {
          if (currentTrack) setShowFocus(true);
        }}
        onOpenTrim={() => {
          if (currentTrack) setTrimmingTrack(currentTrack);
        }}
      />

      {/* Sound, Equalizer, Crossfade & Sleep Timer Popover */}
      {showEQ && (
        <EqualizerPopover
          eqGains={prefs.eqGains}
          eqPreset={prefs.eqPreset}
          bassBoost={prefs.bassBoost}
          stereoBalance={prefs.stereoBalance}
          playbackRate={prefs.playbackRate}
          crossfadeSeconds={prefs.crossfadeSeconds}
          sleepTimerMode={sleepTimerMode}
          sleepRemainingSec={sleepRemainingSec}
          onChangeGain={(idx, gain) =>
            setPrefs((p) => {
              const next = [...p.eqGains];
              next[idx] = gain;
              return { ...p, eqGains: next, eqPreset: 'Custom' };
            })
          }
          onSelectPreset={(name) =>
            setPrefs((p) => ({
              ...p,
              eqPreset: name,
              eqGains: [...(EQ_PRESETS[name] ?? EQ_PRESETS.Flat)],
            }))
          }
          onChangeBassBoost={(db) => setPrefs((p) => ({ ...p, bassBoost: db }))}
          onChangeBalance={(val) => setPrefs((p) => ({ ...p, stereoBalance: val }))}
          onChangeRate={(rate) => setPrefs((p) => ({ ...p, playbackRate: rate }))}
          onChangeCrossfade={(seconds) => {
            setPrefs((p) => ({ ...p, crossfadeSeconds: seconds }));
            showToast(seconds === 0 ? 'Crossfade off.' : `Crossfade set to ${seconds}s.`);
          }}
          onSetSleepMinutes={(minutes) => {
            setSleepTimerMode('minutes');
            setSleepRemainingSec(minutes * 60);
            showToast(`Sleep timer set for ${minutes} min.`);
          }}
          onSetSleepEndOfTrack={() => {
            setSleepTimerMode('endOfTrack');
            setSleepRemainingSec(null);
            showToast('Will pause after current song.');
          }}
          onCancelSleep={() => {
            setSleepTimerMode('off');
            setSleepRemainingSec(null);
            if (audioRef.current) {
              audioRef.current.volume = prefs.muted ? 0 : prefs.volume;
            }
            showToast('Sleep timer cancelled.');
          }}
          onClose={() => setShowEQ(false)}
        />
      )}

      {/* Full-Screen Focus Player */}
      {showFocus && currentTrack && (
        <FocusPlayer
          track={currentTrack}
          coverUrl={currentCoverUrl}
          queueTracks={queue
            .map((id) => tracks.find((t) => t.id === id))
            .filter((t): t is Track => Boolean(t))}
          coverUrls={coverUrls}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={prefs.muted ? 0 : prefs.volume}
          shuffle={prefs.shuffle}
          repeat={prefs.repeat}
          analyser={analyser}
          onClose={() => setShowFocus(false)}
          onTogglePlay={togglePlay}
          onPrev={playPrev}
          onNext={() => playNext(false)}
          onSeek={handleSeek}
          onVolumeChange={(v) => setPrefs((p) => ({ ...p, volume: v, muted: v === 0 }))}
          onToggleShuffle={() => setPrefs((p) => ({ ...p, shuffle: !p.shuffle }))}
          onCycleRepeat={() =>
            setPrefs((p) => ({
              ...p,
              repeat: p.repeat === 'off' ? 'all' : p.repeat === 'all' ? 'one' : 'off',
            }))
          }
          onToggleFavorite={handleToggleFavorite}
          onSaveLyrics={handleSaveLyrics}
          onOpenTrim={() => setTrimmingTrack(currentTrack)}
          onPlayQueueTrack={(trackId) => loadAndPlayTrack(trackId, true)}
          onRemoveFromQueue={(trackId) =>
            setQueue((prev) => prev.filter((id) => id !== trackId))
          }
          onClearUpcomingQueue={() => {
            if (currentTrackId) setQueue([currentTrackId]);
          }}
        />
      )}

      {/* Audio Trimmer Modal */}
      {trimmingTrack && (
        <TrimModal
          track={trimmingTrack}
          onClose={() => setTrimmingTrack(null)}
          onSaveToLibrary={handleSaveTrimmedClip}
        />
      )}

      {/* Playlist Create/Edit Modal */}
      {playlistModal && (
        <PlaylistModal
          mode={playlistModal.mode}
          initialName={
            playlistModal.mode === 'edit' ? playlistModal.playlist.name : ''
          }
          initialDescription={
            playlistModal.mode === 'edit' ? playlistModal.playlist.description : ''
          }
          onSubmit={(name, desc) => {
            if (playlistModal.mode === 'create') {
              handleCreatePlaylist(name, desc);
            } else {
              handleEditPlaylist(playlistModal.playlist.id, name, desc);
            }
          }}
          onClose={() => setPlaylistModal(null)}
        />
      )}

      {/* Track Metadata Edit Modal */}
      {editingTrack && (
        <TrackMetadataModal
          track={editingTrack}
          coverUrl={coverUrls[editingTrack.id] || editingTrack.coverSrc}
          onSave={handleSaveTrackMeta}
          onClose={() => setEditingTrack(null)}
        />
      )}

      {/* Drag & Drop Audio Overlay */}
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 bg-[#0D0D0F]/88 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-md w-full border-2 border-dashed border-[#E5A93C] rounded-2xl p-10 text-center bg-[#141417]">
            <Upload className="w-8 h-8 text-[#E5A93C] mx-auto mb-3" />
            <p className="font-serif text-2xl text-[#F6F4EF]">Drop audio or lyrics</p>
            <p className="text-sm text-[#9A9994] mt-1.5">
              Supports MP3, FLAC, WAV, M4A, OGG, and matching .lrc files.
            </p>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1D1D23] border border-white/[0.12] text-xs font-medium text-[#F2F0EB] shadow-xl shadow-black/50 whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
