import {
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Scissors,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MouseEvent, useState } from 'react';
import { formatDuration } from '../lib/lrc';
import { ABLoop, RepeatMode, Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface PlayerBarProps {
  track: Track | null;
  coverUrl?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  abLoop: ABLoop;
  sleepActive: boolean;
  showLyricsPanel: boolean;
  showEQ: boolean;
  isQueueView: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onCycleABLoop: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleLyrics: () => void;
  onToggleEQ: () => void;
  onOpenQueue: () => void;
  onOpenFocus: () => void;
  onOpenTrim: () => void;
}

export function PlayerBar({
  track,
  coverUrl,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  abLoop,
  sleepActive,
  showLyricsPanel,
  showEQ,
  isQueueView,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onCycleABLoop,
  onToggleFavorite,
  onToggleLyrics,
  onToggleEQ,
  onOpenQueue,
  onOpenFocus,
  onOpenTrim,
}: PlayerBarProps) {
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);

  const effectiveDuration = duration > 0 ? duration : (track?.duration ?? 0);
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const effectiveVolume = muted ? 0 : volume;

  const loopStartPct =
    abLoop.start !== null && effectiveDuration > 0
      ? Math.min(100, (abLoop.start / effectiveDuration) * 100)
      : null;
  const loopEndPct =
    abLoop.end !== null && effectiveDuration > 0
      ? Math.min(100, (abLoop.end / effectiveDuration) * 100)
      : null;

  const handleTrackMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!effectiveDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPct(pct * 100);
    setHoverTime(pct * effectiveDuration);
  };

  const abLabel =
    abLoop.start === null ? 'A–B' : abLoop.end === null ? 'A–' : 'A–B';

  return (
    <footer className="relative z-30 h-[84px] sm:h-[88px] bg-[#111114] border-t border-white/[0.08] px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6 shrink-0">
      {/* Left: Now Playing Info */}
      <div className="flex items-center gap-3 min-w-0 w-[40%] sm:w-[28%] lg:w-[28%]">
        {track ? (
          <>
            <button
              type="button"
              onClick={onOpenFocus}
              className="group relative shrink-0 rounded-md overflow-hidden"
              title="Open full-screen player"
              aria-label="Open full-screen player"
            >
              <CoverArt
                src={coverUrl}
                alt={track.title}
                className="w-12 h-12"
                roundedClassName="rounded-md"
              />
              <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Maximize2 className="w-4 h-4 text-[#F2F0EB]" />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onOpenFocus}
                className="block max-w-full text-left text-sm font-medium text-[#F2F0EB] hover:text-[#E5A93C] transition-colors truncate"
              >
                {track.title}
              </button>
              <p className="text-xs text-[#8E8D88] truncate">{track.artist}</p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(track.id)}
              className={`hidden sm:flex p-2 rounded-full transition-colors shrink-0 ${
                track.favorite
                  ? 'text-[#E5A93C] hover:bg-[#E5A93C]/10'
                  : 'text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
              }`}
              aria-label={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart className="w-4 h-4" fill={track.favorite ? 'currentColor' : 'none'} />
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3 min-w-0">
            <CoverArt alt="No track selected" className="w-12 h-12 opacity-50" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#777671] truncate">Ready to play</p>
              <p className="text-xs text-[#5A5955] truncate">Select or drop local audio</p>
            </div>
          </div>
        )}
      </div>

      {/* Center: Transport + Seek */}
      <div className="flex flex-col items-center justify-center gap-1.5 flex-1 max-w-[560px] min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-3.5">
          <button
            type="button"
            onClick={onToggleShuffle}
            className={`hidden sm:flex p-1.5 rounded-full transition-colors ${
              shuffle ? 'text-[#E5A93C]' : 'text-[#8E8D88] hover:text-[#F2F0EB]'
            }`}
            aria-label="Toggle shuffle"
            title="Shuffle (S)"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!track}
            className="p-1.5 rounded-full text-[#D4D2CC] hover:text-white disabled:opacity-35 transition-colors"
            aria-label="Previous track"
          >
            <SkipBack className="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="currentColor" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!track}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#F2F0EB] text-[#0D0D0F] hover:bg-[#E5A93C] disabled:opacity-35 transition-colors flex items-center justify-center shrink-0"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="currentColor" />
            ) : (
              <Play className="w-4 h-4 sm:w-[18px] sm:h-[18px] ml-0.5" fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!track}
            className="p-1.5 rounded-full text-[#D4D2CC] hover:text-white disabled:opacity-35 transition-colors"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="currentColor" />
          </button>

          <button
            type="button"
            onClick={onOpenQueue}
            className={`sm:hidden p-1.5 rounded-full transition-colors ${
              isQueueView ? 'text-[#E5A93C]' : 'text-[#8E8D88] hover:text-[#F2F0EB]'
            }`}
            aria-label="View playing queue"
            title="Playing queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            className={`hidden sm:flex p-1.5 rounded-full transition-colors ${
              repeat !== 'off' ? 'text-[#E5A93C]' : 'text-[#8E8D88] hover:text-[#F2F0EB]'
            }`}
            aria-label={`Repeat: ${repeat}`}
            title="Repeat (R)"
          >
            {repeat === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            disabled={!track}
            onClick={onCycleABLoop}
            className={`hidden md:flex px-1.5 py-0.5 text-[10px] font-mono rounded transition-colors disabled:opacity-30 whitespace-nowrap ${
              abLoop.start !== null
                ? 'text-[#E5A93C] bg-[#E5A93C]/15'
                : 'text-[#8E8D88] hover:text-[#F2F0EB]'
            }`}
            title="Set A–B loop (click to set start A, end B, then clear)"
          >
            {abLabel}
          </button>
        </div>

        {/* Seek Bar */}
        <div className="hidden sm:flex items-center gap-2.5 w-full">
          <span className="text-[11px] font-mono tabular-nums text-[#8E8D88] w-10 text-right shrink-0">
            {formatDuration(currentTime)}
          </span>
          <div
            className="relative flex-1 h-5 flex items-center group"
            onMouseMove={handleTrackMouseMove}
            onMouseLeave={() => setHoverTime(null)}
          >
            {hoverTime !== null && track && (
              <div
                className="pointer-events-none absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#232329] border border-white/[0.1] text-[10px] font-mono tabular-nums text-[#F2F0EB]"
                style={{ left: `${hoverPct}%` }}
              >
                {formatDuration(hoverTime)}
              </div>
            )}
            <div className="w-full h-1 rounded-full bg-white/[0.14] overflow-hidden relative">
              {loopStartPct !== null && loopEndPct !== null && loopEndPct > loopStartPct && (
                <div
                  className="absolute top-0 bottom-0 bg-[#E5A93C]/35"
                  style={{ left: `${loopStartPct}%`, width: `${loopEndPct - loopStartPct}%` }}
                />
              )}
              <div
                className="relative h-full bg-[#E5A93C] rounded-full transition-[background-color]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {loopStartPct !== null && (
              <div
                className="pointer-events-none absolute top-1.5 w-0.5 h-2 bg-[#F2F0EB]"
                style={{ left: `${loopStartPct}%` }}
              />
            )}
            {loopEndPct !== null && (
              <div
                className="pointer-events-none absolute top-1.5 w-0.5 h-2 bg-[#F2F0EB]"
                style={{ left: `${loopEndPct}%` }}
              />
            )}
            <input
              type="range"
              min={0}
              max={effectiveDuration || 1}
              step={0.1}
              disabled={!track}
              value={Math.min(currentTime, effectiveDuration || 1)}
              aria-label="Seek playback position"
              onChange={(e) => onSeek(Number(e.target.value))}
              className="studio-slider absolute inset-0 w-full disabled:cursor-not-allowed"
            />
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[#8E8D88] w-10 shrink-0">
            {formatDuration(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Lyrics, Queue, Sound/Timer, Volume */}
      <div className="hidden sm:flex items-center justify-end gap-1.5 w-[28%]">
        <button
          type="button"
          disabled={!track}
          onClick={onOpenTrim}
          className="p-2 rounded-md text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          aria-label="Trim audio"
          title="Trim audio"
        >
          <Scissors className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleLyrics}
          className={`p-2 rounded-md transition-colors ${
            showLyricsPanel
              ? 'text-[#E5A93C] bg-[#E5A93C]/12'
              : 'text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
          }`}
          aria-label="Toggle lyrics panel"
          title="Lyrics (L)"
        >
          <Mic2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenQueue}
          className={`p-2 rounded-md transition-colors ${
            isQueueView
              ? 'text-[#E5A93C] bg-[#E5A93C]/12'
              : 'text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
          }`}
          aria-label="View playback queue"
          title="Playback queue"
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleEQ}
          className={`relative p-2 rounded-md transition-colors ${
            showEQ || sleepActive
              ? 'text-[#E5A93C] bg-[#E5A93C]/12'
              : 'text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
          }`}
          aria-label="Sound, crossfade, and sleep timer"
          title="Sound, crossfade & sleep timer"
        >
          {sleepActive ? <Moon className="w-4 h-4" /> : <SlidersHorizontal className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-1.5 ml-1">
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-md text-[#8E8D88] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
            aria-label={muted ? 'Unmute' : 'Mute'}
            title="Mute (M)"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <div className="relative w-20 lg:w-24 h-5 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/[0.14] overflow-hidden">
              <div
                className="h-full bg-[#F2F0EB] rounded-full"
                style={{ width: `${effectiveVolume * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              aria-label="Volume"
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="studio-slider absolute inset-0 w-full"
            />
          </div>
        </div>
      </div>

      {/* Mobile progress hairline */}
      <div className="sm:hidden absolute top-0 left-0 right-0 h-[2px] bg-white/[0.08]">
        <div className="h-full bg-[#E5A93C]" style={{ width: `${progressPct}%` }} />
      </div>
    </footer>
  );
}
