export interface ExtractedMetadata {
  title: string;
  artist: string;
  album: string;
  year?: string;
  genre?: string;
  trackNumber?: number;
  lyrics?: string;
  coverBlob?: Blob;
  duration: number;
}

const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  'mp3',
  'flac',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'opus',
  'webm',
]);

export function isAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return SUPPORTED_AUDIO_EXTENSIONS.has(ext);
}

export function isLyricsFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return ext === 'lrc' || ext === 'txt';
}

export function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim();
}

export function normalizeMatchKey(filename: string): string {
  return stripExtension(filename)
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFilenameFallback(fileName: string): {
  title: string;
  artist: string;
  trackNumber?: number;
} {
  const base = stripExtension(fileName).replace(/_/g, ' ').trim();

  // Pattern: "01 - Artist - Title" or "01. Artist - Title"
  const numArtistTitle = base.match(/^(\d{1,3})\s*[.\-–]\s*(.+?)\s*[-–]\s*(.+)$/);
  if (numArtistTitle) {
    return {
      trackNumber: parseInt(numArtistTitle[1], 10),
      artist: numArtistTitle[2].trim(),
      title: numArtistTitle[3].trim(),
    };
  }

  // Pattern: "Artist - Title"
  const artistTitle = base.match(/^(.+?)\s+[-–]\s+(.+)$/);
  if (artistTitle) {
    return {
      artist: artistTitle[1].trim(),
      title: artistTitle[2].trim(),
    };
  }

  // Pattern: "01 Title"
  const numTitle = base.match(/^(\d{1,3})\s*[.\-–]?\s+(.+)$/);
  if (numTitle && numTitle[2].length > 1) {
    return {
      trackNumber: parseInt(numTitle[1], 10),
      artist: 'Unknown Artist',
      title: numTitle[2].trim(),
    };
  }

  return {
    artist: 'Unknown Artist',
    title: base || 'Untitled Track',
  };
}

function decodeSynchsafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function decodeTextBytes(encodingByte: number, data: Uint8Array): string {
  if (data.length === 0) return '';
  let text = '';
  try {
    if (encodingByte === 0) {
      text = new TextDecoder('iso-8859-1').decode(data);
    } else if (encodingByte === 1) {
      text = new TextDecoder('utf-16').decode(data);
    } else if (encodingByte === 2) {
      text = new TextDecoder('utf-16be').decode(data);
    } else {
      text = new TextDecoder('utf-8').decode(data);
    }
  } catch {
    text = new TextDecoder('utf-8', { fatal: false }).decode(data);
  }
  return text.replace(/\0+$/g, '').trim();
}

function findNullTerminator(data: Uint8Array, start: number, encodingByte: number): number {
  const isTwoByte = encodingByte === 1 || encodingByte === 2;
  if (isTwoByte) {
    for (let i = start; i + 1 < data.length; i += 2) {
      if (data[i] === 0 && data[i + 1] === 0) return i;
    }
    return data.length;
  }
  for (let i = start; i < data.length; i++) {
    if (data[i] === 0) return i;
  }
  return data.length;
}

function removeUnsynchronization(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i]);
    if (bytes[i] === 0xff && bytes[i + 1] === 0x00) {
      i++;
    }
  }
  return new Uint8Array(out);
}

function parseAPICFrame(data: Uint8Array): Blob | undefined {
  if (data.length < 16) return undefined;
  const encoding = data[0];
  let cursor = 1;

  // MIME type (null-terminated ISO-8859-1)
  const mimeEnd = findNullTerminator(data, cursor, 0);
  let mime = decodeTextBytes(0, data.subarray(cursor, mimeEnd)) || 'image/jpeg';
  if (mime === 'JPG' || mime === 'jpg') mime = 'image/jpeg';
  if (mime === 'PNG' || mime === 'png') mime = 'image/png';
  cursor = mimeEnd + 1;

  // Picture type byte
  cursor += 1;

  // Description (null-terminated with frame encoding)
  const descEnd = findNullTerminator(data, cursor, encoding);
  cursor = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);

  if (cursor >= data.length) return undefined;
  const imageBytes = data.slice(cursor);
  if (imageBytes.byteLength < 64) return undefined;
  return new Blob([imageBytes], { type: mime });
}

function parseUSLTFrame(data: Uint8Array): string | undefined {
  if (data.length < 6) return undefined;
  const encoding = data[0];
  // Skip 3-byte language code
  let cursor = 4;
  const descEnd = findNullTerminator(data, cursor, encoding);
  cursor = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
  if (cursor >= data.length) return undefined;
  const lyrics = decodeTextBytes(encoding, data.subarray(cursor));
  return lyrics.length > 0 ? lyrics : undefined;
}

function parseID3v2(buffer: ArrayBuffer): Partial<ExtractedMetadata> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10) return {};
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return {};
  }

  const version = bytes[3];
  const flags = bytes[5];
  const tagSize = decodeSynchsafe(bytes, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);
  let body = bytes.subarray(10, tagEnd);

  if (version === 3 && (flags & 0x80) !== 0) {
    body = removeUnsynchronization(body);
  }

  let offset = 0;
  // Extended header skip (v2.3 / v2.4)
  if ((flags & 0x40) !== 0 && body.length >= 4) {
    const extSize =
      version === 4 ? decodeSynchsafe(body, 0) : readUint32BE(body, 0) + 4;
    offset += extSize;
  }

  const result: Partial<ExtractedMetadata> = {};

  while (offset + (version === 2 ? 6 : 10) <= body.length) {
    let frameId = '';
    let frameSize = 0;
    let headerSize = 10;
    let frameFlags = 0;

    if (version === 2) {
      headerSize = 6;
      frameId = String.fromCharCode(body[offset], body[offset + 1], body[offset + 2]);
      frameSize = (body[offset + 3] << 16) | (body[offset + 4] << 8) | body[offset + 5];
    } else {
      frameId = String.fromCharCode(
        body[offset],
        body[offset + 1],
        body[offset + 2],
        body[offset + 3]
      );
      frameSize =
        version === 4
          ? decodeSynchsafe(body, offset + 4)
          : readUint32BE(body, offset + 4);
      frameFlags = (body[offset + 8] << 8) | body[offset + 9];
    }

    if (!frameId || frameId.charCodeAt(0) === 0 || frameSize <= 0) break;
    const dataStart = offset + headerSize;
    const dataEnd = dataStart + frameSize;
    if (dataEnd > body.length) break;

    let frameData = body.subarray(dataStart, dataEnd);
    if (version === 4 && (frameFlags & 0x0002) !== 0) {
      frameData = removeUnsynchronization(frameData);
    }

    if (frameId === 'TIT2' || frameId === 'TT2') {
      result.title = decodeTextBytes(frameData[0], frameData.subarray(1));
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      result.artist = decodeTextBytes(frameData[0], frameData.subarray(1));
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      result.album = decodeTextBytes(frameData[0], frameData.subarray(1));
    } else if (frameId === 'TYER' || frameId === 'TDRC' || frameId === 'TYE') {
      const yr = decodeTextBytes(frameData[0], frameData.subarray(1));
      result.year = yr.slice(0, 4);
    } else if (frameId === 'TCON' || frameId === 'TCO') {
      const g = decodeTextBytes(frameData[0], frameData.subarray(1));
      result.genre = g.replace(/^\(\d+\)/, '').trim() || undefined;
    } else if (frameId === 'TRCK' || frameId === 'TRK') {
      const trk = decodeTextBytes(frameData[0], frameData.subarray(1));
      const parsedNum = parseInt(trk.split('/')[0], 10);
      if (Number.isFinite(parsedNum) && parsedNum > 0) result.trackNumber = parsedNum;
    } else if (frameId === 'APIC') {
      if (!result.coverBlob) {
        result.coverBlob = parseAPICFrame(frameData);
      }
    } else if (frameId === 'USLT' || frameId === 'ULT') {
      if (!result.lyrics) {
        result.lyrics = parseUSLTFrame(frameData);
      }
    }

    offset = dataEnd;
  }

  return result;
}

function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(file);
    let settled = false;

    const finish = (dur: number) => {
      if (settled) return;
      settled = true;
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 0);
    };

    const timer = window.setTimeout(() => finish(0), 6000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = url;
  });
}

export async function extractTrackMetadata(file: File): Promise<ExtractedMetadata> {
  const fallback = parseFilenameFallback(file.name);
  let tagData: Partial<ExtractedMetadata> = {};

  try {
    // Read up to first 6 MB to capture embedded cover art safely without loading huge lossless files into RAM
    const sliceSize = Math.min(file.size, 6 * 1024 * 1024);
    const buffer = await file.slice(0, sliceSize).arrayBuffer();
    tagData = parseID3v2(buffer);
  } catch {
    tagData = {};
  }

  const duration = await probeAudioDuration(file);

  return {
    title: tagData.title || fallback.title,
    artist: tagData.artist || fallback.artist,
    album: tagData.album || 'Local Library',
    year: tagData.year,
    genre: tagData.genre,
    trackNumber: tagData.trackNumber ?? fallback.trackNumber,
    lyrics: tagData.lyrics,
    coverBlob: tagData.coverBlob,
    duration,
  };
}
