import { LyricLine } from '../types/music';

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_REGEX = /^\[offset:([+-]?\d+)\]/i;
const META_REGEX = /^\[(ar|ti|al|by|re|ve|length):.*\]$/i;

export interface ParsedLyrics {
  isSynced: boolean;
  lines: LyricLine[];
  fileOffsetMs: number;
}

/**
 * Parses either synced LRC format or plain multiline lyrics text.
 * Supports multiple timestamps per line, centiseconds/milliseconds, and [offset:ms].
 */
export function parseLyrics(raw?: string): ParsedLyrics {
  if (!raw || !raw.trim()) {
    return { isSynced: false, lines: [], fileOffsetMs: 0 };
  }

  const rawLines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let fileOffsetMs = 0;
  const synced: LyricLine[] = [];
  const plain: LyricLine[] = [];
  let foundTimestamp = false;

  for (const originalLine of rawLines) {
    const trimmed = originalLine.trim();
    if (!trimmed) {
      if (!foundTimestamp) {
        plain.push({ time: null, text: '' });
      }
      continue;
    }

    const offsetMatch = trimmed.match(OFFSET_REGEX);
    if (offsetMatch) {
      fileOffsetMs = parseInt(offsetMatch[1], 10) || 0;
      continue;
    }

    if (META_REGEX.test(trimmed)) {
      continue;
    }

    TIMESTAMP_REGEX.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIMESTAMP_REGEX.exec(trimmed)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fracRaw = match[3] || '0';
      const frac =
        fracRaw.length === 1
          ? parseInt(fracRaw, 10) / 10
          : fracRaw.length === 2
            ? parseInt(fracRaw, 10) / 100
            : parseInt(fracRaw.slice(0, 3), 10) / 1000;
      timestamps.push(minutes * 60 + seconds + frac);
    }

    if (timestamps.length > 0) {
      foundTimestamp = true;
      const text = trimmed.replace(TIMESTAMP_REGEX, '').trim();
      for (const time of timestamps) {
        synced.push({ time, text });
      }
    } else {
      plain.push({ time: null, text: trimmed });
    }
  }

  if (foundTimestamp && synced.length > 0) {
    synced.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
    return { isSynced: true, lines: synced, fileOffsetMs };
  }

  // Trim leading/trailing empty lines for plain lyrics
  while (plain.length > 0 && plain[0].text === '') plain.shift();
  while (plain.length > 0 && plain[plain.length - 1].text === '') plain.pop();

  return { isSynced: false, lines: plain, fileOffsetMs: 0 };
}

/**
 * Returns the index of the currently active synced lyric line for a given playback time.
 */
export function findActiveLyricIndex(
  lines: LyricLine[],
  currentTime: number,
  offsetMs = 0
): number {
  if (lines.length === 0) return -1;
  const adjusted = currentTime - offsetMs / 1000;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].time;
    if (t === null) continue;
    if (t <= adjusted + 0.05) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export function formatLrcTimestamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const centis = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function serializeToLrc(
  lines: LyricLine[],
  meta?: { title?: string; artist?: string; album?: string }
): string {
  const header: string[] = [];
  if (meta?.title) header.push(`[ti:${meta.title}]`);
  if (meta?.artist) header.push(`[ar:${meta.artist}]`);
  if (meta?.album) header.push(`[al:${meta.album}]`);

  const body = lines.map((line) =>
    line.time !== null ? `[${formatLrcTimestamp(line.time)}] ${line.text}` : line.text
  );

  return header.length > 0 ? [...header, '', ...body].join('\n') : body.join('\n');
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatTotalDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 1) return '< 1 min';
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins} min`;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}
