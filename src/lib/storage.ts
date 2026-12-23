import { DEFAULT_PREFS, PlayerPrefs, Playlist, Track } from '../types/music';

const DB_NAME = 'liner-music-db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_AUDIO = 'audioBlobs';
const STORE_COVERS = 'coverBlobs';
const STORE_PLAYLISTS = 'playlists';
const PREFS_KEY = 'liner_player_prefs_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO);
      }
      if (!db.objectStoreNames.contains(STORE_COVERS)) {
        db.createObjectStore(STORE_COVERS);
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllTracks(): Promise<Track[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_TRACKS, 'readonly');
  return requestToPromise(tx.objectStore(STORE_TRACKS).getAll());
}

export async function saveTrackWithMedia(
  track: Track,
  audioBlob: Blob,
  coverBlob?: Blob
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO, STORE_COVERS], 'readwrite');
  tx.objectStore(STORE_TRACKS).put(track);
  tx.objectStore(STORE_AUDIO).put(audioBlob, track.id);
  if (coverBlob) {
    tx.objectStore(STORE_COVERS).put(coverBlob, track.id);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function updateTrack(track: Track): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_TRACKS, 'readwrite');
  tx.objectStore(STORE_TRACKS).put(track);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteTrackRecord(trackId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO, STORE_COVERS], 'readwrite');
  tx.objectStore(STORE_TRACKS).delete(trackId);
  tx.objectStore(STORE_AUDIO).delete(trackId);
  tx.objectStore(STORE_COVERS).delete(trackId);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAudioBlob(trackId: string): Promise<Blob | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORE_AUDIO, 'readonly');
  return requestToPromise(tx.objectStore(STORE_AUDIO).get(trackId));
}

export async function getCoverBlob(trackId: string): Promise<Blob | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORE_COVERS, 'readonly');
  return requestToPromise(tx.objectStore(STORE_COVERS).get(trackId));
}

export async function saveCoverBlob(trackId: string, blob: Blob): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_COVERS, 'readwrite');
  tx.objectStore(STORE_COVERS).put(blob, trackId);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
  return requestToPromise(tx.objectStore(STORE_PLAYLISTS).getAll());
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
  tx.objectStore(STORE_PLAYLISTS).put(playlist);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePlaylistRecord(playlistId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
  tx.objectStore(STORE_PLAYLISTS).delete(playlistId);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadPlayerPrefs(): PlayerPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      eqGains:
        Array.isArray(parsed.eqGains) && parsed.eqGains.length === 5
          ? parsed.eqGains
          : DEFAULT_PREFS.eqGains,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePlayerPrefs(prefs: PlayerPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getEstimatedStorageUsage(tracks: Track[]): number {
  return tracks.reduce((sum, t) => sum + (t.fileSize || 0), 0);
}
