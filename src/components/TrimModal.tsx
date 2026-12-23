import { Download, Loader2, Pause, Play, Plus, Scissors, X } from 'lucide-react';
import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  computeWaveformPeaks,
  decodeAudioBlob,
  encodeWavSlice,
  formatTrimTime,
} from '../lib/audioTrim';
import { getAudioBlob } from '../lib/storage';
import { Track } from '../types/music';

interface TrimModalProps {
  track: Track;
  onClose: () => void;
  onSaveToLibrary: (
    sourceTrack: Track,
    wavBlob: Blob,
    durationSec: number,
    clipTitle: string
  ) => Promise<void>;
}

const MIN_CLIP_SEC = 0.5;

export function TrimModal({ track, onClose, onSaveToLibrary }: TrimModalProps) {
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(Math.max(MIN_CLIP_SEC, track.duration || 10));
  const [applyFade, setApplyFade] = useState(true);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewPos, setPreviewPos] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [clipTitle, setClipTitle] = useState(`${track.title} (Trim)`);

  const waveformRef = useRef<HTMLDivElement | null>(null);
  const activeHandleRef = useRef<'start' | 'end' | null>(null);
  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const stopPreview = useCallback(() => {
    if (previewTimerRef.current) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    try {
      previewSourceRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    previewSourceRef.current = null;
    if (previewCtxRef.current) {
      previewCtxRef.current.close().catch(() => {});
      previewCtxRef.current = null;
    }
    setIsPreviewing(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const blob = await getAudioBlob(track.id);
        if (!blob) {
          throw new Error('Local audio data not found for this track.');
        }
        const decoded = await decodeAudioBlob(blob);
        if (cancelled) return;
        setAudioBuffer(decoded);
        setPeaks(computeWaveformPeaks(decoded, 88));
        setStartSec(0);
        setEndSec(Math.min(decoded.duration, Math.max(MIN_CLIP_SEC, Math.min(30, decoded.duration))));
        setPreviewPos(0);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not decode this audio file for trimming.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      stopPreview();
    };
  }, [stopPreview, track.id]);

  const totalDuration = audioBuffer?.duration ?? (track.duration || 1);
  const clipDuration = Math.max(0, endSec - startSec);
  const startPct = totalDuration > 0 ? (startSec / totalDuration) * 100 : 0;
  const endPct = totalDuration > 0 ? (endSec / totalDuration) * 100 : 100;
  const playheadPct = totalDuration > 0 ? (previewPos / totalDuration) * 100 : 0;

  const togglePreview = () => {
    if (!audioBuffer) return;
    if (isPreviewing) {
      stopPreview();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;

    const gainNode = ctx.createGain();
    const playLen = Math.max(0.1, endSec - startSec);
    if (applyFade) {
      const fadeLen = Math.min(0.45, playLen / 4);
      gainNode.gain.setValueAtTime(0.01, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(1, ctx.currentTime + fadeLen);
      gainNode.gain.setValueAtTime(1, Math.max(ctx.currentTime + fadeLen, ctx.currentTime + playLen - fadeLen));
      gainNode.gain.linearRampToValueAtTime(0.01, ctx.currentTime + playLen);
    }

    src.connect(gainNode);
    gainNode.connect(ctx.destination);

    const startedAt = ctx.currentTime;
    src.onended = () => {
      stopPreview();
      setPreviewPos(startSec);
    };

    previewCtxRef.current = ctx;
    previewSourceRef.current = src;
    setPreviewPos(startSec);
    setIsPreviewing(true);
    src.start(0, startSec, playLen);

    previewTimerRef.current = window.setInterval(() => {
      const elapsed = ctx.currentTime - startedAt;
      setPreviewPos(Math.min(endSec, startSec + elapsed));
    }, 50);
  };

  const updateHandleFromClientX = (clientX: number) => {
    const el = waveformRef.current;
    if (!el || !activeHandleRef.current) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const sec = ratio * totalDuration;

    if (activeHandleRef.current === 'start') {
      const clamped = Math.max(0, Math.min(endSec - MIN_CLIP_SEC, sec));
      setStartSec(Number(clamped.toFixed(1)));
      if (!isPreviewing) setPreviewPos(clamped);
    } else {
      const clamped = Math.min(totalDuration, Math.max(startSec + MIN_CLIP_SEC, sec));
      setEndSec(Number(clamped.toFixed(1)));
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>, which: 'start' | 'end') => {
    e.stopPropagation();
    stopPreview();
    activeHandleRef.current = which;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!activeHandleRef.current) return;
    updateHandleFromClientX(e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    activeHandleRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleDownload = () => {
    if (!audioBuffer) return;
    stopPreview();
    const wavBlob = encodeWavSlice(audioBuffer, startSec, endSec, applyFade);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (clipTitle.trim() || `${track.title}_trim`).replace(/[^\w\s-]/g, '');
    a.download = `${safeName}.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!audioBuffer || isSaving) return;
    stopPreview();
    setIsSaving(true);
    try {
      const wavBlob = encodeWavSlice(audioBuffer, startSec, endSec, applyFade);
      await onSaveToLibrary(
        track,
        wavBlob,
        clipDuration,
        clipTitle.trim() || `${track.title} (Trim)`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save trimmed clip.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#141417] border border-white/[0.08] shadow-2xl p-5 sm:p-6 space-y-5 text-[#F2F0EB]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#E5A93C] text-xs font-medium uppercase tracking-wider mb-1">
              <Scissors className="w-3.5 h-3.5" />
              <span>Trim Audio</span>
            </div>
            <h2 className="font-serif text-xl font-medium text-[#F6F4EF] truncate">
              {track.title}
            </h2>
            <p className="text-xs text-[#9A9994] truncate mt-0.5 tabular-nums">
              {track.artist} · Full length {formatTrimTime(totalDuration)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            className="p-2 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] shrink-0"
            aria-label="Close trimmer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="h-44 flex flex-col items-center justify-center gap-3 text-[#9A9994]">
            <Loader2 className="w-6 h-6 animate-spin text-[#E5A93C]" />
            <span className="text-xs">Analyzing waveform...</span>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-[#E06C65]">
            {error}
          </div>
        ) : (
          <>
            {/* Clip Name */}
            <div className="space-y-1.5">
              <label htmlFor="trim-clip-name" className="text-[11px] uppercase tracking-wider text-[#9A9994]">
                Clip Name
              </label>
              <input
                id="trim-clip-name"
                type="text"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
                className="w-full bg-[#1C1C21] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-[#F2F0EB] focus:border-[#E5A93C]/60 focus:outline-none"
              />
            </div>

            {/* Interactive Waveform Stage */}
            <div className="space-y-2">
              <div
                ref={waveformRef}
                className="relative h-28 rounded-xl bg-[#0D0D0F] border border-white/[0.08] overflow-hidden select-none touch-none px-1 flex items-center"
              >
                {/* Waveform Bars */}
                <div className="w-full h-full flex items-center justify-between gap-[2px] px-1">
                  {peaks.map((amp, i) => {
                    const barPct = (i / Math.max(1, peaks.length - 1)) * 100;
                    const inside = barPct >= startPct && barPct <= endPct;
                    return (
                      <div
                        key={i}
                        style={{ height: `${Math.round(amp * 82)}%` }}
                        className={`flex-1 rounded-full transition-colors duration-75 ${
                          inside ? 'bg-[#E5A93C]' : 'bg-white/[0.16]'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Dimmed outside overlays */}
                <div
                  className="absolute inset-y-0 left-0 bg-black/55 pointer-events-none"
                  style={{ width: `${startPct}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-black/55 pointer-events-none"
                  style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                />

                {/* Preview playhead */}
                {isPreviewing && (
                  <div
                    className="absolute inset-y-0 w-[2px] bg-[#F2F0EB] shadow pointer-events-none"
                    style={{ left: `${playheadPct}%` }}
                  />
                )}

                {/* Start Handle */}
                <div
                  onPointerDown={(e) => handlePointerDown(e, 'start')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ left: `${startPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-6 cursor-ew-resize flex items-center justify-center z-10"
                  role="slider"
                  aria-label="Trim start position"
                  aria-valuemin={0}
                  aria-valuemax={totalDuration}
                  aria-valuenow={startSec}
                >
                  <div className="w-[3px] h-full bg-[#E5A93C] relative">
                    <div className="w-3.5 h-6 rounded-sm bg-[#E5A93C] text-[#0D0D0F] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 shadow-md" />
                  </div>
                </div>

                {/* End Handle */}
                <div
                  onPointerDown={(e) => handlePointerDown(e, 'end')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ left: `${endPct}%` }}
                  className="absolute inset-y-0 -translate-x-1/2 w-6 cursor-ew-resize flex items-center justify-center z-10"
                  role="slider"
                  aria-label="Trim end position"
                  aria-valuemin={0}
                  aria-valuemax={totalDuration}
                  aria-valuenow={endSec}
                >
                  <div className="w-[3px] h-full bg-[#E5A93C] relative">
                    <div className="w-3.5 h-6 rounded-sm bg-[#E5A93C] text-[#0D0D0F] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 shadow-md" />
                  </div>
                </div>
              </div>

              {/* Numeric Precision Controls */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[#1C1C21] border border-white/[0.06] py-2 px-2">
                  <div className="text-[10px] uppercase tracking-wider text-[#9A9994]">Start</div>
                  <div className="text-sm font-mono tabular-nums text-[#F2F0EB] mt-0.5">
                    {formatTrimTime(startSec)}
                  </div>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setStartSec((s) => Math.max(0, Number((s - 0.5).toFixed(1))));
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E0DA]"
                    >
                      −0.5s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setStartSec((s) =>
                          Math.min(endSec - MIN_CLIP_SEC, Number((s + 0.5).toFixed(1)))
                        );
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E0DA]"
                    >
                      +0.5s
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-[#1C1C21] border border-white/[0.06] py-2 px-2 flex flex-col justify-center">
                  <div className="text-[10px] uppercase tracking-wider text-[#9A9994]">Clip Length</div>
                  <div className="text-base font-mono tabular-nums font-semibold text-[#E5A93C] mt-0.5">
                    {formatTrimTime(clipDuration)}
                  </div>
                </div>

                <div className="rounded-lg bg-[#1C1C21] border border-white/[0.06] py-2 px-2">
                  <div className="text-[10px] uppercase tracking-wider text-[#9A9994]">End</div>
                  <div className="text-sm font-mono tabular-nums text-[#F2F0EB] mt-0.5">
                    {formatTrimTime(endSec)}
                  </div>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setEndSec((e) =>
                          Math.max(startSec + MIN_CLIP_SEC, Number((e - 0.5).toFixed(1)))
                        );
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E0DA]"
                    >
                      −0.5s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreview();
                        setEndSec((e) => Math.min(totalDuration, Number((e + 0.5).toFixed(1))));
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E0DA]"
                    >
                      +0.5s
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview + Fade Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={togglePreview}
                className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F2F0EB] flex items-center gap-2 transition-colors"
              >
                {isPreviewing ? (
                  <>
                    <Pause className="w-3.5 h-3.5" fill="currentColor" />
                    Stop Preview
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                    Preview Clip
                  </>
                )}
              </button>

              <label className="flex items-center gap-2 text-xs text-[#B8B6B0] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyFade}
                  onChange={(e) => setApplyFade(e.target.checked)}
                  className="accent-[#E5A93C] rounded"
                />
                <span>Smooth fade in / out (0.5s)</span>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={handleDownload}
                className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#E2E0DA] flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download .wav
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#F0BA55] text-[#0D0D0F] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Save to Library
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
