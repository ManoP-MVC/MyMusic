export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: string;
  genre?: string;
  trackNumber?: number;
  duration: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  /** Optional static URL for sample artwork; user-imported art lives in IndexedDB coverBlobs */
  coverSrc?: string;
  hasCoverBlob?: boolean;
  /** Raw LRC or plain lyrics text */
  lyrics?: string;
  /** Timing offset in milliseconds (positive delays lyrics, negative advances them) */
  lyricsOffsetMs?: number;
  favorite: boolean;
  playCount: number;
  addedAt: number;
  lastPlayedAt?: number;
  isSample?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  coverSrc?: string;
  createdAt: number;
  updatedAt: number;
}

export interface LyricLine {
  time: number | null; // seconds, null for unsynced plain lyrics
  text: string;
}

export interface ABLoop {
  start: number | null;
  end: number | null;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type SortField = 'addedAt' | 'title' | 'artist' | 'album' | 'duration';
export type AlbumSortField = 'album' | 'artist' | 'trackCount' | 'addedAt';
export type SortDirection = 'asc' | 'desc';

export type ViewSelection =
  | { type: 'library' }
  | { type: 'albums'; selectedAlbum?: { album: string; artist: string } }
  | { type: 'artists'; selectedArtist?: string }
  | { type: 'favorites' }
  | { type: 'mostPlayed' }
  | { type: 'recent' }
  | { type: 'queue' }
  | { type: 'playlist'; playlistId: string };

export interface PlayerPrefs {
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackRate: number;
  eqGains: number[]; // 5 bands: 60, 230, 910, 3600, 14000 Hz
  eqPreset: string;
  bassBoost: number; // 0 to 10 dB
  stereoBalance: number; // -1 (L) to +1 (R)
  crossfadeSeconds: number; // 0, 2, 4, 6, 8
  showLyricsPanel: boolean;
}

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60', '230', '910', '3.6k', '14k'] as const;

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0],
  Warm: [3, 2, 0, -1, -2],
  'Bass Boost': [6, 4, 0, 0, 1],
  Vocal: [-2, 0, 4, 3, 0],
  'Late Night': [2, 1, -1, -2, -3],
  Electronic: [5, 2, -1, 3, 5],
  Acoustic: [2, 1, 1, 2, 3],
};

export const DEFAULT_PREFS: PlayerPrefs = {
  volume: 0.85,
  muted: false,
  shuffle: false,
  repeat: 'off',
  playbackRate: 1,
  eqGains: [0, 0, 0, 0, 0],
  eqPreset: 'Flat',
  bassBoost: 0,
  stereoBalance: 0,
  crossfadeSeconds: 0,
  showLyricsPanel: true,
};
