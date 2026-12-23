/**
 * Client-side Web Audio waveform analyzer and PCM 16-bit WAV slicer.
 * Runs 100% locally in the browser with zero external libraries.
 */

export async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function computeWaveformPeaks(buffer: AudioBuffer, barCount = 88): number[] {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  if (length === 0 || barCount <= 0) return [];

  const samplesPerBar = Math.max(1, Math.floor(length / barCount));
  const rawPeaks: number[] = [];
  let globalMax = 0.01;

  for (let i = 0; i < barCount; i++) {
    const start = i * samplesPerBar;
    const end = Math.min(length, start + samplesPerBar);
    const step = Math.max(1, Math.floor((end - start) / 120));
    let peak = 0;

    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let j = start; j < end; j += step) {
        const v = Math.abs(data[j]);
        if (v > peak) peak = v;
      }
    }
    rawPeaks.push(peak);
    if (peak > globalMax) globalMax = peak;
  }

  return rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / globalMax)));
}

export function formatTrimTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function encodeWavSlice(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number,
  applyFade: boolean
): Blob {
  const sampleRate = buffer.sampleRate;
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const safeStart = Math.max(0, Math.min(buffer.duration, startSec));
  const safeEnd = Math.max(safeStart + 0.1, Math.min(buffer.duration, endSec));

  const startFrame = Math.floor(safeStart * sampleRate);
  const endFrame = Math.min(buffer.length, Math.floor(safeEnd * sampleRate));
  const frameCount = Math.max(1, endFrame - startFrame);

  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = frameCount * blockAlign;
  const output = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(output);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // Standard RIFF/WAVE header
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channelData: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channelData.push(buffer.getChannelData(ch));
  }

  const fadeFrames = applyFade
    ? Math.min(Math.floor(frameCount / 4), Math.floor(sampleRate * 0.5))
    : 0;

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    let gain = 1;
    if (fadeFrames > 0) {
      if (i < fadeFrames) {
        gain = i / fadeFrames;
      } else if (i > frameCount - fadeFrames) {
        gain = (frameCount - i) / fadeFrames;
      }
    }

    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channelData[ch][startFrame + i] * gain));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([output], { type: 'audio/wav' });
}
