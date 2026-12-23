import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Scissors,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PointerEvent, useEffect, useRef, useState, WheelEvent } from 'react';
import { formatDuration } from '../lib/lrc';
import { RepeatMode, Track } from '../types/music';
import { CoverArt } from './CoverArt';
import { LyricsPanel } from './LyricsPanel';
import { Visualizer } from './Visualizer';

interface FocusPlayerProps {
  track: Track;
  coverUrl?: string;
  queueTracks: Track[];
  coverUrls: Record<string, string>;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  analyser: AnalyserNode | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onSaveLyrics: (trackId: string, rawLyrics: string, offsetMs?: number) => void;
  onOpenTrim: () => void;
  onPlayQueueTrack: (trackId: string) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onClearUpcomingQueue: () => void;
}

const SKIP_THRESHOLD_PX = 64;
const MAX_DRAG_PX = 160;
const FULL_VOLUME_DRAG_PX = 240;

export function FocusPlayer({
  track,
  coverUrl,
  queueTracks,
  coverUrls,
  isPlaying,
  currentTime,
  duration,
  volume,
  shuffle,
  repeat,
  analyser,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onSaveLyrics,
  onOpenTrim,
  onPlayQueueTrack,
  onRemoveFromQueue,
  onClearUpcomingQueue,
}: FocusPlayerProps) {
  const [showMobileLyrics, setShowMobileLyrics] = useState(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [swipeHint, setSwipeHint] = useState<'prev' | 'next' | null>(null);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [volumeActive, setVolumeActive] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const lastVolRef = useRef(volume > 0 ? volume : 0.8);

  const hudTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startVol: number;
    axis: 'none' | 'x' | 'y';
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startVol: volume,
    axis: 'none',
  });

  const effectiveDuration = duration > 0 ? duration : track.duration;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const volumePercent = Math.round(volume * 100);

  useEffect(() => {
    if (volume > 0) lastVolRef.current = volume;
  }, [volume]);

  const pulseVolumeMeter = () => {
    setVolumeActive(true);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setVolumeActive(false), 1150);
  };

  useEffect(() => {
    return () => {
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const triggerSkip = (dir: 'next' | 'prev') => {
    if (isTransitioning) return;
    setSlideDir(dir);
    setIsTransitioning(true);
    setSwipeHint(null);
    setDragOffsetX(dir === 'next' ? -180 : 180);

    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      if (dir === 'next') {
        onNext();
      } else {
        onPrev();
      }
      setDragOffsetX(0);
      setIsTransitioning(false);
    }, 145);
  };

  const handleStageWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const next = Math.min(1, Math.max(0, Number((volume + delta).toFixed(2))));
    onVolumeChange(next);
    pulseVolumeMeter();
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    gestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startVol: volume,
      axis: 'none',
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.axis === 'none') {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      } else {
        return;
      }
    }

    if (g.axis === 'x') {
      const clamped = Math.max(-MAX_DRAG_PX, Math.min(MAX_DRAG_PX, dx));
      setDragOffsetX(clamped);
      if (clamped < -SKIP_THRESHOLD_PX * 0.45) {
        setSwipeHint('next');
      } else if (clamped > SKIP_THRESHOLD_PX * 0.45) {
        setSwipeHint('prev');
      } else {
        setSwipeHint(null);
      }
    } else if (g.axis === 'y') {
      const next = Math.min(1, Math.max(0, Number((g.startVol - dy / FULL_VOLUME_DRAG_PX).toFixed(2))));
      onVolumeChange(next);
      pulseVolumeMeter();
    }
  };

  const finishGesture = (e: PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    if (g.axis === 'x') {
      const dx = e.clientX - g.startX;
      if (dx < -SKIP_THRESHOLD_PX) {
        triggerSkip('next');
      } else if (dx > SKIP_THRESHOLD_PX) {
        triggerSkip('prev');
      } else {
        setDragOffsetX(0);
        setSwipeHint(null);
      }
    } else {
      setDragOffsetX(0);
      setSwipeHint(null);
    }

    g.active = false;
    g.axis = 'none';
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const dragProgress = Math.min(1, Math.abs(dragOffsetX) / MAX_DRAG_PX);
  const enterAnimClass = slideDir === 'next' ? 'track-slide-in-right' : 'track-slide-in-left';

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
            className="w-full h-full object-cover scale-125 blur-[96px] opacity-[0.16] transition-all duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/70 via-[#0B0B0D]/80 to-[#0B0B0D]/95" />
        </div>
      )}

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-10 h-16 shrink-0 border-b border-white/[0.06]">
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

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowQueueDrawer((v) => !v)}
            className={`p-2 rounded-full transition-colors ${
              showQueueDrawer
                ? 'text-[#E5A93C] bg-[#E5A93C]/12'
                : 'text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06]'
            }`}
            aria-label="Playing queue"
            title="Playing queue"
          >
            <ListMusic className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenTrim}
            className="p-2 rounded-full text-[#9A9994] hover:text-[#E5A93C] hover:bg-white/[0.06] transition-colors"
            aria-label="Trim audio"
            title="Trim audio"
          >
            <Scissors className="w-5 h-5" />
          </button>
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
      </div>

      {/* Main Split Stage */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 max-w-[1400px] w-full mx-auto px-6 sm:px-10 py-6 gap-8 lg:gap-12 overflow-hidden">
        {/* Left: Artwork Gesture Stage, Horizontal Volume Meter, Title, Visualizer, Transport */}
        <div
          className={`lg:col-span-5 flex-col items-center justify-center min-h-0 gap-4 ${
            showMobileLyrics ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div
            onWheel={handleStageWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishGesture}
            onPointerCancel={finishGesture}
            className="relative w-full max-w-sm flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing py-2 overflow-hidden"
            aria-label="Swipe left or right to skip track, scroll or drag up and down to adjust volume"
          >
            {/* Side Skip Hints */}
            <div
              className={`absolute left-1 z-10 flex flex-col items-center text-[#E5A93C] transition-opacity duration-150 pointer-events-none ${
                swipeHint === 'prev' ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <ChevronLeft className="w-7 h-7" />
              <span className="text-[11px] font-semibold">Prev</span>
            </div>
            <div
              className={`absolute right-1 z-10 flex flex-col items-center text-[#E5A93C] transition-opacity duration-150 pointer-events-none ${
                swipeHint === 'next' ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <ChevronRight className="w-7 h-7" />
              <span className="text-[11px] font-semibold">Next</span>
            </div>

            <div
              key={track.id}
              style={{
                transform: `translateX(${dragOffsetX}px) scale(${1 - dragProgress * 0.06})`,
                opacity: 1 - dragProgress * 0.35,
                transition:
                  dragOffsetX === 0 && !isTransitioning
                    ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease'
                    : isTransitioning
                      ? 'transform 145ms cubic-bezier(0.4, 0, 1, 1), opacity 145ms ease'
                      : 'none',
              }}
              className={`relative w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 shrink-0 pointer-events-none ${enterAnimClass}`}
            >
              <CoverArt
                src={coverUrl}
                alt={`${track.title} cover art`}
                className="w-full h-full shadow-2xl shadow-black/70"
                iconClassName="w-16 h-16"
                roundedClassName="rounded-xl"
              />
            </div>
          </div>

          {/* Horizontal Interactive Volume Meter (never vertical) */}
          <div
            className={`w-full max-w-sm flex items-center gap-3 px-3 py-1.5 rounded-xl border transition-colors ${
              volumeActive
                ? 'bg-[#1C1C21] border-[#E5A93C]/60'
                : 'bg-white/[0.04] border-white/[0.08]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (volumePercent > 0) {
                  lastVolRef.current = volume;
                  onVolumeChange(0);
                } else {
                  onVolumeChange(lastVolRef.current || 0.8);
                }
                pulseVolumeMeter();
              }}
              className="text-[#E5A93C] hover:opacity-80 transition-opacity shrink-0"
              aria-label={volumePercent === 0 ? 'Unmute volume' : 'Mute volume'}
            >
              {volumePercent === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="relative flex-1 h-5 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-white/[0.12] overflow-hidden">
                <div
                  className="h-full bg-[#E5A93C] rounded-full transition-[width] duration-75"
                  style={{ width: `${volumePercent}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                aria-label="Horizontal volume slider"
                onChange={(e) => {
                  onVolumeChange(Number(e.target.value));
                  pulseVolumeMeter();
                }}
                className="studio-slider absolute inset-0 w-full"
              />
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#C8C6C0] w-9 text-right shrink-0">
              {volumePercent}%
            </span>
          </div>

          <p className="text-[11px] text-[#7A7974] -mt-2 text-center">
            Swipe art for prev / next · Scroll or drag up / down for volume
          </p>

          <div key={`meta-${track.id}`} className={`text-center max-w-sm w-full ${enterAnimClass}`}>
            <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#F6F4EF] truncate">
              {track.title}
            </h1>
            <p className="text-sm text-[#9A9994] mt-1 truncate">
              {track.artist}
              {track.album ? ` · ${track.album}` : ''}
            </p>
          </div>

          <div className="w-full max-w-sm">
            <Visualizer analyser={analyser} isPlaying={isPlaying} barCount={32} className="w-full h-10" />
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
              onClick={() => triggerSkip('prev')}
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
              onClick={() => triggerSkip('next')}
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

      {/* Current Playing Queue Sheet Drawer */}
      {showQueueDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center sm:justify-end"
          onClick={() => setShowQueueDrawer(false)}
        >
          <div
            className="w-full sm:w-[400px] sm:h-full max-h-[80vh] sm:max-h-full bg-[#151519] border-t sm:border-t-0 sm:border-l border-white/[0.08] rounded-t-2xl sm:rounded-none flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
              <div>
                <h2 className="font-serif text-lg text-[#F2F0EB]">Playing queue</h2>
                <p className="text-xs text-[#8E8D88]">
                  {queueTracks.length === 1 ? '1 song' : `${queueTracks.length} songs`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {queueTracks.length > 1 && (
                  <button
                    type="button"
                    onClick={onClearUpcomingQueue}
                    className="text-xs text-[#E5A93C] hover:underline px-2 py-1"
                  >
                    Keep current
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowQueueDrawer(false)}
                  className="p-1.5 rounded-full text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06]"
                  aria-label="Close queue"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-2">
              {queueTracks.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#8E8D88]">
                  Queue is empty.
                </div>
              ) : (
                queueTracks.map((item, idx) => {
                  const isCurrent = item.id === track.id;
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                        isCurrent ? 'bg-[#E5A93C]/12' : 'hover:bg-white/[0.04]'
                      }`}
                      onClick={() => {
                        setSlideDir('next');
                        onPlayQueueTrack(item.id);
                      }}
                    >
                      <div className="w-6 text-center shrink-0">
                        {isCurrent ? (
                          isPlaying ? (
                            <Pause className="w-3.5 h-3.5 text-[#E5A93C] mx-auto" fill="currentColor" />
                          ) : (
                            <Play className="w-3.5 h-3.5 text-[#E5A93C] mx-auto" fill="currentColor" />
                          )
                        ) : (
                          <span className="text-[11px] font-mono text-[#777671]">{idx + 1}</span>
                        )}
                      </div>
                      <CoverArt
                        src={coverUrls[item.id] ?? item.coverSrc}
                        alt={item.title}
                        className="w-10 h-10 shrink-0"
                        roundedClassName="rounded-md"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm truncate ${
                            isCurrent ? 'text-[#E5A93C] font-semibold' : 'text-[#F2F0EB]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-[#8E8D88] truncate">
                          {item.artist} · {formatDuration(item.duration)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFromQueue(item.id);
                        }}
                        className="p-1.5 rounded-full text-[#777671] hover:text-[#F2F0EB] hover:bg-white/[0.08]"
                        aria-label={`Remove ${item.title} from queue`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
