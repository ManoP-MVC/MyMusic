import {
  Check,
  Clock,
  Download,
  Edit3,
  FileText,
  Minus,
  Plus,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  findActiveLyricIndex,
  formatLrcTimestamp,
  parseLyrics,
  serializeToLrc,
} from '../lib/lrc';
import { LyricLine, Track } from '../types/music';

interface LyricsPanelProps {
  track: Track | null;
  currentTime: number;
  isPlaying: boolean;
  onSeek: (time: number) => void;
  onSaveLyrics: (trackId: string, rawLyrics: string, offsetMs?: number) => void;
  onClose?: () => void;
  variant?: 'sidebar' | 'focus';
}

type LyricsMode = 'view' | 'edit' | 'sync';

export function LyricsPanel({
  track,
  currentTime,
  isPlaying,
  onSeek,
  onSaveLyrics,
  onClose,
  variant = 'sidebar',
}: LyricsPanelProps) {
  const [mode, setMode] = useState<LyricsMode>('view');
  const [draft, setDraft] = useState('');
  const [syncLines, setSyncLines] = useState<LyricLine[]>([]);
  const [syncCursor, setSyncCursor] = useState(0);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevTrackIdRef = useRef<string | null>(null);

  const parsed = useMemo(() => parseLyrics(track?.lyrics), [track?.lyrics]);
  const totalOffsetMs = (track?.lyricsOffsetMs ?? 0) + parsed.fileOffsetMs;

  const activeIndex = useMemo(() => {
    if (!parsed.isSynced) return -1;
    return findActiveLyricIndex(parsed.lines, currentTime, totalOffsetMs);
  }, [parsed, currentTime, totalOffsetMs]);

  useEffect(() => {
    if (track?.id !== prevTrackIdRef.current) {
      prevTrackIdRef.current = track?.id ?? null;
      setMode('view');
      setDraft(track?.lyrics ?? '');
    }
  }, [track?.id, track?.lyrics]);

  useEffect(() => {
    if (mode !== 'view' || !parsed.isSynced || activeIndex < 0) return;
    activeLineRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeIndex, mode, parsed.isSynced]);

  const startEdit = () => {
    setDraft(track?.lyrics ?? '');
    setMode('edit');
  };

  const startSync = () => {
    const sourceLines = parsed.lines
      .map((l) => l.text.trim())
      .filter((t) => t.length > 0);
    if (sourceLines.length === 0) {
      setDraft('');
      setMode('edit');
      return;
    }
    setSyncLines(sourceLines.map((text) => ({ time: null, text })));
    setSyncCursor(0);
    setMode('sync');
  };

  const stampCurrentLine = () => {
    if (syncCursor >= syncLines.length) return;
    setSyncLines((prev) =>
      prev.map((line, i) => (i === syncCursor ? { ...line, time: currentTime } : line))
    );
    setSyncCursor((c) => Math.min(c + 1, syncLines.length));
  };

  const saveEdit = () => {
    if (!track) return;
    onSaveLyrics(track.id, draft);
    setMode('view');
  };

  const saveSynced = () => {
    if (!track) return;
    const output = serializeToLrc(syncLines, {
      title: track.title,
      artist: track.artist,
      album: track.album,
    });
    onSaveLyrics(track.id, output, 0);
    setMode('view');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !track) return;
    const text = await file.text();
    onSaveLyrics(track.id, text, 0);
    setDraft(text);
    setMode('view');
  };

  const handleExportLrc = () => {
    if (!track || !track.lyrics) return;
    const blob = new Blob([track.lyrics], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${track.artist} - ${track.title}.lrc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const nudgeOffset = (deltaMs: number) => {
    if (!track) return;
    const nextOffset = (track.lyricsOffsetMs ?? 0) + deltaMs;
    onSaveLyrics(track.id, track.lyrics ?? '', nextOffset);
  };

  const isFocus = variant === 'focus';

  return (
    <aside
      className={`flex flex-col h-full min-h-0 ${
        isFocus ? 'w-full' : 'bg-[#121215] border-l border-white/[0.08]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-5 h-14 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#F2F0EB] whitespace-nowrap">
            {mode === 'edit' ? 'Edit lyrics' : mode === 'sync' ? 'Sync lyrics' : 'Lyrics'}
          </h2>
          {track && mode === 'view' && parsed.lines.length > 0 && (
            <span className="text-xs text-[#6E6D68] whitespace-nowrap">
              {parsed.isSynced ? '· Synced' : '· Plain text'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {track && mode === 'view' && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                title="Import .lrc or .txt lyrics"
                aria-label="Import lyrics file"
              >
                <Upload className="w-4 h-4" />
              </button>
              {parsed.lines.length > 0 && (
                <button
                  type="button"
                  onClick={startSync}
                  className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                  title="Sync lyric timing"
                  aria-label="Sync lyric timing"
                >
                  <Clock className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={startEdit}
                className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                title="Edit or paste lyrics"
                aria-label="Edit lyrics"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              {track.lyrics && (
                <button
                  type="button"
                  onClick={handleExportLrc}
                  className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
                  title="Export as .lrc file"
                  aria-label="Export lyrics"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}
            </>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
              aria-label="Close lyrics panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".lrc,.txt,text/plain"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>

      {/* Sync offset bar when viewing synced lyrics */}
      {track && mode === 'view' && parsed.isSynced && (
        <div className="flex items-center justify-between px-5 py-2 border-b border-white/[0.06] bg-white/[0.015] shrink-0">
          <span className="text-[11px] text-[#8E8D88]">Timing offset</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => nudgeOffset(-500)}
              className="p-1 rounded text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.08] transition-colors"
              title="Advance lyrics by 0.5s"
              aria-label="Advance lyrics by 0.5 seconds"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-[11px] font-mono tabular-nums text-[#D4D2CC] min-w-[46px] text-center">
              {(track.lyricsOffsetMs ?? 0) === 0
                ? '0.0s'
                : `${(track.lyricsOffsetMs ?? 0) > 0 ? '+' : ''}${((track.lyricsOffsetMs ?? 0) / 1000).toFixed(1)}s`}
            </span>
            <button
              type="button"
              onClick={() => nudgeOffset(500)}
              className="p-1 rounded text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.08] transition-colors"
              title="Delay lyrics by 0.5s"
              aria-label="Delay lyrics by 0.5 seconds"
            >
              <Plus className="w-3 h-3" />
            </button>
            {(track.lyricsOffsetMs ?? 0) !== 0 && (
              <button
                type="button"
                onClick={() => onSaveLyrics(track.id, track.lyrics ?? '', 0)}
                className="p-1 rounded text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.08] transition-colors"
                title="Reset offset"
                aria-label="Reset offset"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6">
        {!track ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <FileText className="w-7 h-7 text-[#5A5955] mb-3" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#B8B6B0]">Nothing playing</p>
            <p className="text-xs text-[#73726D] mt-1 max-w-[220px]">
              Play a track to see synced lyrics, import an .lrc file, or add your own lines.
            </p>
          </div>
        ) : mode === 'edit' ? (
          <div className="flex flex-col h-full gap-4">
            <p className="text-xs text-[#9A9994] leading-relaxed">
              Paste plain lyrics or time-synced LRC lines like{' '}
              <span className="font-mono text-[#D4D2CC]">[00:12.50] First line</span>.
            </p>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="[00:00.00] Enter lyrics here..."
              className="flex-1 min-h-[260px] w-full resize-none bg-[#0D0D0F] border border-white/[0.1] rounded-lg p-3.5 text-sm leading-relaxed text-[#F2F0EB] placeholder:text-[#5F5E59] font-mono focus:border-[#E5A93C]/60 focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="px-3.5 py-2 text-xs font-medium text-[#B8B6B0] hover:text-[#F2F0EB] rounded-lg hover:bg-white/[0.06] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="px-4 py-2 text-xs font-semibold text-[#0D0D0F] bg-[#E5A93C] hover:bg-[#F0BA55] rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                Save lyrics
              </button>
            </div>
          </div>
        ) : mode === 'sync' ? (
          <div className="flex flex-col h-full gap-4">
            <div className="bg-[#1A1A1F] border border-white/[0.08] rounded-lg p-3.5 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-xs font-medium text-[#F2F0EB]">
                  {isPlaying ? 'Listening to playback' : 'Press play to begin syncing'}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#E5A93C] mt-0.5">
                  Current time {formatLrcTimestamp(currentTime)}
                </p>
              </div>
              <button
                type="button"
                disabled={syncCursor >= syncLines.length}
                onClick={stampCurrentLine}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E5A93C] text-[#0D0D0F] hover:bg-[#F0BA55] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                Stamp line
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {syncLines.map((line, i) => {
                const isNext = i === syncCursor;
                return (
                  <button
                    key={`${i}-${line.text}`}
                    type="button"
                    onClick={() => setSyncCursor(i)}
                    className={`w-full text-left flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      isNext
                        ? 'bg-[#E5A93C]/15 text-[#F2F0EB]'
                        : line.time !== null
                          ? 'text-[#B8B6B0] hover:bg-white/[0.04]'
                          : 'text-[#6E6D68] hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="text-[11px] font-mono tabular-nums text-[#E5A93C] w-14 shrink-0">
                      {line.time !== null ? formatLrcTimestamp(line.time) : '--:--.--'}
                    </span>
                    <span className="text-sm truncate">{line.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="px-3.5 py-2 text-xs font-medium text-[#B8B6B0] hover:text-[#F2F0EB] rounded-lg hover:bg-white/[0.06] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSynced}
                className="px-4 py-2 text-xs font-semibold text-[#0D0D0F] bg-[#E5A93C] hover:bg-[#F0BA55] rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                Save synced LRC
              </button>
            </div>
          </div>
        ) : parsed.lines.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <FileText className="w-7 h-7 text-[#5A5955] mb-3" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#D4D2CC]">No lyrics yet</p>
            <p className="text-xs text-[#7E7D78] mt-1 max-w-[230px] leading-relaxed">
              Add plain text or import a matching <span className="font-mono">.lrc</span> file for{' '}
              {track.title}.
            </p>
            <div className="flex items-center gap-2 mt-5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 text-xs font-medium text-[#F2F0EB] bg-white/[0.07] hover:bg-white/[0.12] rounded-lg transition-colors"
              >
                Import .lrc
              </button>
              <button
                type="button"
                onClick={startEdit}
                className="px-3.5 py-2 text-xs font-semibold text-[#0D0D0F] bg-[#E5A93C] hover:bg-[#F0BA55] rounded-lg transition-colors"
              >
                Write lyrics
              </button>
            </div>
          </div>
        ) : parsed.isSynced ? (
          <div className={`space-y-5 ${isFocus ? 'py-12 px-2' : 'py-6'}`}>
            {parsed.lines.map((line, i) => {
              const isActive = i === activeIndex;
              const isPast = activeIndex > -1 && i < activeIndex;
              return (
                <button
                  key={`${i}-${line.time}`}
                  ref={isActive ? activeLineRef : null}
                  type="button"
                  onClick={() => {
                    if (line.time !== null) {
                      onSeek(Math.max(0, line.time + totalOffsetMs / 1000));
                    }
                  }}
                  className={`group block w-full text-left transition-all duration-200 rounded-md focus-visible:outline-offset-4 ${
                    isFocus ? 'text-2xl sm:text-3xl leading-snug' : 'text-lg leading-relaxed'
                  } ${
                    isActive
                      ? 'text-[#F6F4EF] font-medium font-serif'
                      : isPast
                        ? 'text-[#777671] hover:text-[#D4D2CC] font-serif'
                        : 'text-[#8C8B85] hover:text-[#E2E0DA] font-serif'
                  }`}
                >
                  <span className="flex items-baseline gap-3">
                    <span
                      className={`text-[11px] font-mono tabular-nums transition-opacity shrink-0 ${
                        isActive
                          ? 'text-[#E5A93C] opacity-100'
                          : 'text-[#666561] opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {line.time !== null ? formatLrcTimestamp(line.time).slice(0, 5) : ''}
                    </span>
                    <span className={isActive ? 'text-[#F6F4EF]' : ''}>
                      {line.text || '♪'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className={`space-y-4 ${isFocus ? 'max-w-xl py-8' : 'py-2'}`}>
            {parsed.lines.map((line, i) =>
              line.text === '' ? (
                <div key={i} className="h-3" aria-hidden="true" />
              ) : (
                <p
                  key={i}
                  className={`font-serif text-[#E4E2DC] ${
                    isFocus ? 'text-xl sm:text-2xl leading-relaxed' : 'text-base leading-7'
                  }`}
                >
                  {line.text}
                </p>
              )
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
