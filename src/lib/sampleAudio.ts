import { Playlist, Track } from '../types/music';

interface SampleSpec {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  trackNumber: number;
  duration: number;
  coverSrc: string;
  chords: number[][]; // Frequencies in Hz for lush Rhodes-like pads
  bass: number[];
  bpm: number;
  lyrics: string;
}

const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'sample-harbor-dusk',
    title: 'Harbor at Dusk',
    artist: 'Hana Lindqvist',
    album: 'Quiet Frequencies',
    year: '2025',
    genre: 'Ambient',
    trackNumber: 1,
    duration: 44,
    coverSrc: '/src/assets/images/cover_midnight_vinyl_1798011202816.jpg',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 220.0, 261.63, 329.63], // Dm9
    ],
    bass: [87.31, 98.0, 82.41, 73.42],
    bpm: 76,
    lyrics: `[ti:Harbor at Dusk]
[ar:Hana Lindqvist]
[al:Quiet Frequencies]

[00:00.50] Amber holds the water line
[00:05.80] Softly as the ferries turn
[00:11.20] Salt and cedar on the pier
[00:16.50] Waiting for the sky to dim
[00:22.00] Every lantern finds a ripple
[00:27.40] Quiet echoes down the quay
[00:33.00] Let the harbor keep our evening
[00:38.20] Slow enough to hear the tide`,
  },
  {
    id: 'sample-spool-memory',
    title: 'Magnetic Tape No. 4',
    artist: 'Tomasz Kowal',
    album: 'Analog Rooms',
    year: '2024',
    genre: 'Lo-Fi Instrumental',
    trackNumber: 2,
    duration: 42,
    coverSrc: '/src/assets/images/cover_amber_tape_1798011199016.jpg',
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
    ],
    bass: [110.0, 87.31, 65.41, 73.42],
    bpm: 82,
    lyrics: `[ti:Magnetic Tape No. 4]
[ar:Tomasz Kowal]
[al:Analog Rooms]

[00:00.60] Quarter inch of dust and warmth
[00:05.60] Reels turning in a quiet room
[00:10.90] Notes we kept between the takes
[00:16.10] Soft hiss riding underneath
[00:21.40] Press record before it fades
[00:26.70] Every flaw stays true in time
[00:32.00] Spin it back to where we started
[00:37.20] Leave the needle on the groove`,
  },
  {
    id: 'sample-glass-rain',
    title: 'Rain on Studio Glass',
    artist: 'Mina Takahashi',
    album: 'Late Hours',
    year: '2026',
    genre: 'Chill',
    trackNumber: 3,
    duration: 46,
    coverSrc: '/src/assets/images/cover_rain_window_1798011198020.jpg',
    chords: [
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [155.56, 196.0, 233.08, 293.66], // Ebmaj7
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [174.61, 220.0, 261.63, 349.23], // F
    ],
    bass: [98.0, 77.78, 116.54, 87.31],
    bpm: 72,
    lyrics: `[ti:Rain on Studio Glass]
[ar:Mina Takahashi]
[al:Late Hours]

[00:00.80] Streetlamps blur into amber pools
[00:06.20] Tracing silver down the pane
[00:11.80] Coffee cools beside the keys
[00:17.20] Nothing asks us to be loud
[00:23.00] Distant footsteps fade away
[00:28.50] Only rhythm on the roof
[00:34.20] Close your eyes and let it linger
[00:39.80] Morning waits beyond the mist`,
  },
];

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const headerSize = 44;
  const arrayBuffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

async function synthesizeTrack(spec: SampleSpec): Promise<Blob> {
  const sampleRate = 22050; // Crisp, compact WAV size (~1.9 MB each)
  const totalFrames = Math.ceil(spec.duration * sampleRate);
  const ctx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.72;

  // Warm low-pass filter for tape character
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = 1850;
  lpf.Q.value = 0.6;

  lpf.connect(master);
  master.connect(ctx.destination);

  const beatDur = 60 / spec.bpm;
  const barDur = beatDur * 4;
  const numBars = Math.ceil(spec.duration / barDur);

  // Subtle fade in / fade out
  master.gain.setValueAtTime(0.001, 0);
  master.gain.linearRampToValueAtTime(0.72, 1.4);
  master.gain.setValueAtTime(0.72, spec.duration - 2.6);
  master.gain.linearRampToValueAtTime(0.001, spec.duration);

  for (let bar = 0; bar < numBars; bar++) {
    const startTime = bar * barDur;
    const endTime = Math.min(spec.duration, startTime + barDur);
    const chord = spec.chords[bar % spec.chords.length];
    const bassFreq = spec.bass[bar % spec.bass.length];

    // Warm pad chord
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const pan = ctx.createStereoPanner();

      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      // Gentle detune for analog warmth
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, startTime);

      pan.pan.value = (idx - 1.5) * 0.28;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.075, startTime + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.032, endTime);

      osc.connect(gain);
      gain.connect(pan);
      pan.connect(lpf);
      osc.start(startTime);
      osc.stop(endTime + 0.15);
    });

    // Gentle Rhodes-style plucked arpeggio notes inside the bar
    chord.forEach((freq, noteIdx) => {
      const pluckTime = startTime + noteIdx * beatDur * 0.92;
      if (pluckTime >= spec.duration - 0.5) return;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq * 2;
      overtone.type = 'triangle';
      overtone.frequency.value = freq * 4;

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.08;

      gain.gain.setValueAtTime(0.0001, pluckTime);
      gain.gain.linearRampToValueAtTime(0.068, pluckTime + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, pluckTime + beatDur * 2.2);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(lpf);

      osc.start(pluckTime);
      overtone.start(pluckTime);
      osc.stop(pluckTime + beatDur * 2.4);
      overtone.stop(pluckTime + beatDur * 2.4);
    });

    // Deep subtle bass note
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.value = bassFreq;
    bassGain.gain.setValueAtTime(0.0001, startTime);
    bassGain.gain.linearRampToValueAtTime(0.18, startTime + 0.2);
    bassGain.gain.exponentialRampToValueAtTime(0.04, endTime);
    bassOsc.connect(bassGain);
    bassGain.connect(lpf);
    bassOsc.start(startTime);
    bassOsc.stop(endTime + 0.1);
  }

  // Subtle warm tape texture (very quiet filtered vinyl crackle/air)
  const noiseBuffer = ctx.createBuffer(1, totalFrames, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < totalFrames; i++) {
    noiseData[i] = (Math.random() * 2 - 1) * 0.008;
  }
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 1100;
  noiseFilter.Q.value = 0.9;
  noiseSrc.connect(noiseFilter);
  noiseFilter.connect(master);
  noiseSrc.start(0);

  const rendered = await ctx.startRendering();
  return audioBufferToWavBlob(rendered);
}

export async function generateSampleSession(): Promise<{
  items: Array<{ track: Track; blob: Blob }>;
  playlist: Playlist;
}> {
  const now = Date.now();
  const items: Array<{ track: Track; blob: Blob }> = [];

  for (let i = 0; i < SAMPLE_SPECS.length; i++) {
    const spec = SAMPLE_SPECS[i];
    const blob = await synthesizeTrack(spec);
    const track: Track = {
      id: spec.id,
      title: spec.title,
      artist: spec.artist,
      album: spec.album,
      year: spec.year,
      genre: spec.genre,
      trackNumber: spec.trackNumber,
      duration: spec.duration,
      fileName: `${spec.artist} - ${spec.title}.wav`,
      mimeType: 'audio/wav',
      fileSize: blob.size,
      coverSrc: spec.coverSrc,
      lyrics: spec.lyrics,
      lyricsOffsetMs: 0,
      favorite: i === 0,
      playCount: 0,
      addedAt: now - (SAMPLE_SPECS.length - i) * 1000,
      isSample: true,
    };
    items.push({ track, blob });
  }

  const playlist: Playlist = {
    id: 'sample-playlist-late-night',
    name: 'Late Night Listening',
    description: 'Warm ambient sample tracks with synced LRC lyrics to test Liner right away.',
    trackIds: items.map((x) => x.track.id),
    coverSrc: SAMPLE_SPECS[0].coverSrc,
    createdAt: now,
    updatedAt: now,
  };

  return { items, playlist };
}
