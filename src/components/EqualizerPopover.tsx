import { Moon, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { EQ_LABELS, EQ_PRESETS } from '../types/music';

interface EqualizerPopoverProps {
  eqGains: number[];
  eqPreset: string;
  bassBoost: number;
  stereoBalance: number;
  playbackRate: number;
  crossfadeSeconds: number;
  sleepTimerMode: 'off' | 'minutes' | 'endOfTrack';
  sleepRemainingSec: number | null;
  onChangeGain: (index: number, gain: number) => void;
  onSelectPreset: (name: string) => void;
  onChangeBassBoost: (db: number) => void;
  onChangeBalance: (val: number) => void;
  onChangeRate: (rate: number) => void;
  onChangeCrossfade: (seconds: number) => void;
  onSetSleepMinutes: (minutes: number) => void;
  onSetSleepEndOfTrack: () => void;
  onCancelSleep: () => void;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const CROSSFADE_OPTIONS = [0, 2, 4, 6, 8];
const SLEEP_MINUTES = [15, 30, 45, 60];

function formatSleepLeft(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function EqualizerPopover({
  eqGains,
  eqPreset,
  bassBoost,
  stereoBalance,
  playbackRate,
  crossfadeSeconds,
  sleepTimerMode,
  sleepRemainingSec,
  onChangeGain,
  onSelectPreset,
  onChangeBassBoost,
  onChangeBalance,
  onChangeRate,
  onChangeCrossfade,
  onSetSleepMinutes,
  onSetSleepEndOfTrack,
  onCancelSleep,
  onClose,
}: EqualizerPopoverProps) {
  const [tab, setTab] = useState<'eq' | 'playback'>('eq');

  return (
    <div
      role="dialog"
      aria-label="Audio effects, crossfade, and sleep timer"
      className="fixed bottom-24 right-4 sm:right-6 z-40 w-[336px] max-w-[calc(100vw-2rem)] bg-[#16161a] border border-white/[0.1] rounded-xl shadow-2xl shadow-black/60 p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-[#F2F0EB]">Sound &amp; Playback</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onSelectPreset('Flat');
              onChangeBassBoost(0);
              onChangeBalance(0);
              onChangeRate(1);
              onChangeCrossfade(0);
            }}
            className="p-1.5 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
            title="Reset all audio settings"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9A9994] hover:text-[#F2F0EB] hover:bg-white/[0.06] transition-colors"
            aria-label="Close audio controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-white/[0.05] rounded-lg mb-4">
        <button
          type="button"
          onClick={() => setTab('eq')}
          className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'eq' ? 'bg-[#26262C] text-[#F2F0EB]' : 'text-[#9A9994] hover:text-[#F2F0EB]'
          }`}
        >
          Equalizer &amp; Tone
        </button>
        <button
          type="button"
          onClick={() => setTab('playback')}
          className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'playback'
              ? 'bg-[#26262C] text-[#F2F0EB]'
              : 'text-[#9A9994] hover:text-[#F2F0EB]'
          }`}
        >
          Timer &amp; Flow
        </button>
      </div>

      {tab === 'eq' ? (
        <>
          {/* Presets */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {Object.keys(EQ_PRESETS).map((name) => {
              const active = eqPreset === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectPreset(name)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E5A93C] text-[#0D0D0F]'
                      : 'bg-white/[0.05] text-[#B8B6B0] hover:bg-white/[0.1] hover:text-[#F2F0EB]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>

          {/* 5-Band Sliders */}
          <div className="grid grid-cols-5 gap-3 mb-4 pb-4 border-b border-white/[0.08]">
            {EQ_LABELS.map((label, idx) => {
              const val = eqGains[idx] ?? 0;
              return (
                <div key={label} className="flex flex-col items-center gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-[#E5A93C]">
                    {val > 0 ? `+${val}` : val}
                  </span>
                  <div className="relative h-22 w-6 flex items-center justify-center">
                    <div className="w-1 h-full rounded-full bg-white/[0.1] overflow-hidden relative">
                      <div
                        className="absolute left-0 right-0 bg-[#E5A93C]/70"
                        style={{
                          bottom: val >= 0 ? '50%' : `${50 + (val / 12) * 50}%`,
                          height: `${(Math.abs(val) / 12) * 50}%`,
                        }}
                      />
                    </div>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={val}
                      aria-label={`${label} Hz gain`}
                      onChange={(e) => onChangeGain(idx, Number(e.target.value))}
                      className="studio-slider absolute w-22 -rotate-90 origin-center"
                    />
                  </div>
                  <span className="text-[11px] font-mono text-[#9A9994]">{label}</span>
                </div>
              );
            })}
          </div>

          {/* Bass Boost + Stereo Balance */}
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-[#9A9994]">Bass boost</span>
                <span className="text-xs font-mono tabular-nums text-[#F2F0EB]">
                  +{bassBoost} dB
                </span>
              </div>
              <div className="relative h-4 flex items-center">
                <div className="w-full h-1 rounded-full bg-white/[0.12] overflow-hidden">
                  <div
                    className="h-full bg-[#E5A93C] rounded-full"
                    style={{ width: `${(bassBoost / 10) * 100}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={bassBoost}
                  aria-label="Bass boost gain"
                  onChange={(e) => onChangeBassBoost(Number(e.target.value))}
                  className="studio-slider absolute inset-0 w-full"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-[#9A9994]">Stereo balance</span>
                <span className="text-xs font-mono tabular-nums text-[#F2F0EB]">
                  {stereoBalance === 0
                    ? 'Center'
                    : stereoBalance < 0
                      ? `L ${Math.round(Math.abs(stereoBalance) * 100)}%`
                      : `R ${Math.round(stereoBalance * 100)}%`}
                </span>
              </div>
              <div className="relative h-4 flex items-center">
                <div className="w-full h-1 rounded-full bg-white/[0.12]" />
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={stereoBalance}
                  aria-label="Stereo balance"
                  onChange={(e) => onChangeBalance(Number(e.target.value))}
                  className="studio-slider absolute inset-0 w-full"
                />
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {/* Speed */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#9A9994]">Playback speed</span>
              <span className="text-xs font-mono tabular-nums text-[#F2F0EB]">
                {playbackRate}×
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1 bg-white/[0.04] p-1 rounded-lg">
              {SPEED_OPTIONS.map((rate) => {
                const active = Math.abs(playbackRate - rate) < 0.01;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onChangeRate(rate)}
                    className={`py-1.5 text-[11px] font-mono tabular-nums rounded-md transition-colors ${
                      active
                        ? 'bg-[#26262c] text-[#F2F0EB] font-medium'
                        : 'text-[#9A9994] hover:text-[#F2F0EB]'
                    }`}
                  >
                    {rate}×
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crossfade */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#9A9994]">Crossfade</span>
              <span className="text-xs font-mono tabular-nums text-[#F2F0EB]">
                {crossfadeSeconds === 0 ? 'Off' : `${crossfadeSeconds}s`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 bg-white/[0.04] p-1 rounded-lg">
              {CROSSFADE_OPTIONS.map((sec) => {
                const active = crossfadeSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeCrossfade(sec)}
                    className={`py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors ${
                      active
                        ? 'bg-[#26262c] text-[#F2F0EB] font-medium'
                        : 'text-[#9A9994] hover:text-[#F2F0EB]'
                    }`}
                  >
                    {sec === 0 ? 'Off' : `${sec}s`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sleep Timer */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#9A9994] flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-[#E5A93C]" />
                Sleep timer
              </span>
              <span className="text-xs font-mono tabular-nums text-[#E5A93C]">
                {sleepTimerMode === 'endOfTrack'
                  ? 'End of song'
                  : sleepTimerMode === 'minutes' && sleepRemainingSec !== null
                    ? formatSleepLeft(sleepRemainingSec)
                    : 'Off'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 mb-2">
              {SLEEP_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onSetSleepMinutes(mins)}
                  className="py-1.5 text-xs font-mono rounded-md bg-white/[0.05] text-[#D4D2CC] hover:bg-[#E5A93C] hover:text-[#0D0D0F] transition-colors"
                >
                  {mins}m
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSetSleepEndOfTrack}
                className={`flex-1 py-1.5 text-xs rounded-md transition-colors ${
                  sleepTimerMode === 'endOfTrack'
                    ? 'bg-[#E5A93C] text-[#0D0D0F] font-semibold'
                    : 'bg-white/[0.05] text-[#D4D2CC] hover:bg-white/[0.1]'
                }`}
              >
                Stop after current song
              </button>
              {sleepTimerMode !== 'off' && (
                <button
                  type="button"
                  onClick={onCancelSleep}
                  className="px-3 py-1.5 text-xs rounded-md bg-white/[0.05] text-[#E06C65] hover:bg-[#E06C65]/15 transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
