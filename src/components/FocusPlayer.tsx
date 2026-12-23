import {
  ChevronDown,
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useState } from 'react';
import { formatDuration } from '../lib/lrc';
import { RepeatMode, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { LyricsPanel } from './LyricsPanel';
import { Visualizer } from './Visualizer';

interface FocusPlayerProps {
  track: Track;
  coverUrl?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  analyser: AnalyserNode | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onSaveLyrics: (trackId: string, rawLyrics: string, offsetMs?: number) => void;
}

export function FocusPlayer({
  track,
  coverUrl,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  analyser,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onSaveLyrics,
}: FocusPlayerProps) {
  const [showMobileLyrics, setShowMobileLyrics] = useState(false);
  const effectiveDuration = duration > 0 ? duration : track.duration;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0B0D] text-[#F2F0EB]">
      {/* Subtle ambient cover backdrop */}
      {coverUrl && (
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
        >
          <img
            src={coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-125 blur-[96px] opacity-[0.16]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/70 via-[#0B0B0D]/80 to-[#0B0B0D]/95" />
        </div>
      )}

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 h-16 shrink-0 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 text-sm text-[#B8B6B0] hover:text-[#F2F0EB] transition-colors py-2 pr-3"
        >
          <ChevronDown className="w-5 h-5" />
          <span className="whitespace-nowrap hidden sm:inline">Back to library</span>
        </button>

        <div className="lg:hidden flex items-center gap-1 p-1 bg-white/[0.06] rounded-lg">
          <button
            type="button"
            onClick={() => setShowMobileLyrics(false)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              !showMobileLyrics ? 'bg-[#26262C] text-[#F2F0EB]' : 'text-[#9A9994]'
            }`}
          >
            Player
          </button>
          <button
            type="button"
            onClick={() => setShowMobileLyrics(true)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              showMobileLyrics ? 'bg-[#26262C] text-[#F2F0EB]' : 'text-[#9A9994]'
            }`}
          >
            Lyrics
          </button>
        </div>

        <div className="text-xs text-[#8E8D88] truncate max-w-[260px] hidden lg:block">
          {track.album}
          {track.year ? ` · ${track.year}` : ''}
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(track.id)}
          className={`p-2 rounded-full transition-colors ${
            track.favorite
              ? 'text-[#E5A93C] hover:bg-[#E5A93C]/10'
              : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
          }`}
          aria-label={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Heart className="w-5 h-5" fill={track.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Main Split Stage */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 max-w-[1400px] w-full mx-auto px-6 sm:px-10 py-6 gap-8 lg:gap-12 overflow-hidden">
        {/* Left: Artwork, Title, Visualizer, Transport */}
        <div
          className={`lg:col-span-5 flex-col items-center justify-center min-h-0 gap-6 ${
            showMobileLyrics ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="relative w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 shrink-0">
            <CoverArt
              src={coverUrl}
              alt={`${track.title} cover art`}
              className="w-full h-full shadow-2xl shadow-black/70"
              iconClassName="w-16 h-16"
              roundedClassName="rounded-xl"
            />
          </div>

          <div className="text-center max-w-sm w-full">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#F6F4EF] truncate">
              {track.title}
            </h1>
            <p className="text-sm text-[#9A9994] mt-1 truncate">
              {track.artist}
              {track.album ? ` · ${track.album}` : ''}
            </p>
          </div>

          <div className="w-full max-w-sm">
            <Visualizer analyser={analyser} isPlaying={isPlaying} barCount={32} className="w-full h-12" />
          </div>

          {/* Seek Bar */}
          <div className="w-full max-w-sm space-y-2">
            <div className="relative h-5 flex items-center">
              <div className="w-full h-1 rounded-full bg-white/[0.12] overflow-hidden">
                <div
                  className="h-full bg-[#E5A93C] rounded-full"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={effectiveDuration || 1}
                step={0.1}
                value={Math.min(currentTime, effectiveDuration || 1)}
                aria-label="Seek track position"
                onChange={(e) => onSeek(Number(e.target.value))}
                className="studio-slider absolute inset-0 w-full"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8E8D88]">
              <span>{formatDuration(currentTime)}</span>
              <span>-{formatDuration(Math.max(0, effectiveDuration - currentTime))}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`p-2.5 rounded-full transition-colors ${
                shuffle ? 'text-[#E5A93C]' : 'text-[#8E8D88] hover:text-[#F2F0EB]'
              }`}
              aria-label="Toggle shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              className="p-2.5 rounded-full text-[#E2E0DA] hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Previous track"
            >
              <SkipBack className="w-5 h-5" fill="currentColor" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="w-14 h-14 rounded-full bg-[#E5A93C] text-[#0D0D0F] hover:bg-[#F0BA55] transition-transform active:scale-95 flex items-center justify-center shadow-lg shadow-[#E5A93C]/20"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-6 h-6" fill="currentColor" />
              ) : (
                <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="p-2.5 rounded-full text-[#E2E0DA] hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Next track"
            >
              <SkipForward className="w-5 h-5" fill="currentColor" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              className={`p-2.5 rounded-full transition-colors ${
                repeat !== 'off' ? 'text-[#E5A93C]' : 'text-[#8E8D88] hover:text-[#F2F0EB]'
              }`}
              aria-label={`Repeat mode: ${repeat}`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Right: Editorial Lyrics */}
        <div
          className={`lg:col-span-7 min-h-0 flex-col ${
            showMobileLyrics ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <LyricsPanel
            variant="focus"
            track={track}
            currentTime={currentTime}
            isPlaying={isPlaying}
            onSeek={onSeek}
            onSaveLyrics={onSaveLyrics}
          />
        </div>
      </div>
    </div>
  );
}
