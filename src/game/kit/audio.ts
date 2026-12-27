/**
 * Every sound effect and every bar of music is made here with Web Audio; no audio files except the
 * voice (see voice.ts). One context, created on the first touch because browsers insist.
 */
type Wave = OscillatorType;

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
/** Where a game that schedules its own music connects it. */
export const musicOutput = () => musicBus;
let sfxBus: GainNode;
let wet: ConvolverNode;
let noise: AudioBuffer;

const MUTE_KEY = "umay:muted";
let muted = false;
const listeners = new Set<() => void>();

export function initAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.5;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    // A small bright room, made from decaying noise.
    const length = ctx.sampleRate * 1.1;
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
    wet = ctx.createConvolver();
    wet.buffer = impulse;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.16;
    musicBus.connect(master);
    sfxBus.connect(master);
    musicBus.connect(wet);
    sfxBus.connect(wet);
    wet.connect(wetGain).connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    try {
      muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {}
    master.gain.value = muted ? 0 : 0.9;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export const audioContext = () => ctx;
export const voiceOutput = () => (initAudio() ? master : null);
export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {}
  if (ctx) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.03);
  listeners.forEach((l) => l());
}
export const onMuteChange = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** The voice speaks over quieter music. */
export function duckMusic(on: boolean) {
  if (ctx) musicBus.gain.setTargetAtTime(on ? 0.2 : 0.5, ctx.currentTime, on ? 0.06 : 0.35);
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Note {
  at?: number;
  midi: number;
  to?: number;
  length: number;
  gain?: number;
  wave?: Wave;
  attack?: number;
  bus?: "music" | "sfx";
  cutoff?: number;
}

function tone({ at = 0, midi, to, length, gain = 0.25, wave = "sine", attack = 0.004, bus = "sfx", cutoff }: Note) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, bus === "music" ? at : ctx.currentTime + at);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz(midi), t);
  if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(hz(to), t + length);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  let tail: AudioNode = amp;
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    amp.connect(filter);
    tail = filter;
  }
  osc.connect(amp);
  tail.connect(bus === "music" ? musicBus : sfxBus);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

function hiss({ at = 0, length, gain = 0.2, from = 2000, to = from, q = 1, type = "bandpass", bus = "sfx" }: { at?: number; length: number; gain?: number; from?: number; to?: number; q?: number; type?: BiquadFilterType; bus?: "music" | "sfx" }) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, bus === "music" ? at : ctx.currentTime + at);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(amp).connect(bus === "music" ? musicBus : sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + length + 0.05);
}

/** Wooden bar: a sine with a bright overtone that dies first. */
export function marimba(midi: number, at = 0, gain = 0.32, bus: "music" | "sfx" = "sfx") {
  tone({ at, midi, length: 0.7, gain, bus });
  tone({ at, midi: midi + 24, length: 0.12, gain: gain * 0.35, bus });
}
export function bell(midi: number, at = 0, gain = 0.18, bus: "music" | "sfx" = "sfx") {
  tone({ at, midi, length: 1.3, gain, bus });
  tone({ at, midi: midi + 19.02, length: 0.7, gain: gain * 0.4, bus });
  tone({ at, midi: midi + 28, length: 0.35, gain: gain * 0.18, bus });
}
export function pluck(midi: number, at = 0, gain = 0.16, bus: "music" | "sfx" = "music") {
  tone({ at, midi, length: 0.45, gain, wave: "triangle", cutoff: 2600, bus });
  tone({ at, midi: midi + 12, length: 0.18, gain: gain * 0.3, wave: "square", cutoff: 1800, bus });
}
export function kick(at = 0, gain = 0.5, bus: "music" | "sfx" = "music") {
  tone({ at, midi: 48, to: 26, length: 0.22, gain, bus });
}
export function shaker(at = 0, gain = 0.05, bus: "music" | "sfx" = "music") {
  hiss({ at, length: 0.06, gain, from: 7000, q: 0.8, type: "highpass", bus });
}
export function clap(at = 0, gain = 0.16, bus: "music" | "sfx" = "music") {
  hiss({ at, length: 0.13, gain, from: 1500, q: 0.9, bus });
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const pentatonic = (step: number, root = 60) => root + SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length];

export const sfx = {
  pop: (step = 0) => {
    hiss({ length: 0.07, gain: 0.5, from: 1800, to: 500, q: 0.7 });
    tone({ midi: 74 + step, to: 50, length: 0.1, gain: 0.35 });
    marimba(pentatonic(step, 72), 0.02, 0.22);
  },
  tap: () => tone({ midi: 79, to: 72, length: 0.07, gain: 0.22 }),
  boing: (pitch = 0) => {
    tone({ midi: 48 + pitch, to: 67 + pitch, length: 0.16, gain: 0.3, wave: "triangle" });
    tone({ at: 0.13, midi: 67 + pitch, to: 58 + pitch, length: 0.22, gain: 0.2, wave: "triangle" });
  },
  whoosh: () => hiss({ length: 0.32, gain: 0.16, from: 500, to: 2600, q: 0.8 }),
  thud: (weight = 1) => {
    tone({ midi: 45, to: 28, length: 0.2, gain: 0.5 * weight });
    hiss({ length: 0.09, gain: 0.22 * weight, from: 420, to: 160, q: 0.6 });
  },
  crash: () => {
    for (let i = 0; i < 7; i++) {
      hiss({ at: i * 0.07, length: 0.12, gain: 0.24, from: 300 + Math.random() * 700, to: 160, q: 0.7 });
      tone({ at: i * 0.07, midi: 40 + Math.random() * 14, to: 30, length: 0.14, gain: 0.24 });
    }
  },
  ding: (step = 0) => bell(pentatonic(step, 72)),
  munch: () => {
    for (let i = 0; i < 3; i++) hiss({ at: i * 0.12, length: 0.07, gain: 0.34, from: 1100 - i * 130, to: 420, q: 1.4 });
  },
  splash: () => hiss({ length: 0.4, gain: 0.25, from: 2600, to: 500, q: 0.5 }),
  scrub: () => hiss({ length: 0.11, gain: 0.08, from: 4200, to: 5200, q: 1.1 }),
  sparkle: () => [0, 2, 4, 5, 7].forEach((s, i) => bell(pentatonic(s, 79), i * 0.055, 0.09)),
  cheer: () => [0, 2, 4, 5, 7, 8].forEach((s, i) => marimba(pentatonic(s, 67), i * 0.085, 0.3)),
  oops: () => {
    tone({ midi: 64, to: 57, length: 0.22, gain: 0.22, wave: "triangle" });
    tone({ at: 0.2, midi: 60, to: 50, length: 0.3, gain: 0.2, wave: "triangle" });
  },
};

/* ── music ─────────────────────────────────────────────────────────────── */

interface Song {
  bpm: number;
  /** Chord roots and qualities, one per bar. */
  chords: number[][];
  /** Which eighth notes the melody may fall on, and how likely. */
  busy: number;
  drums: boolean;
  lead: "marimba" | "bell" | "pluck";
}

const MAJOR = (r: number) => [r, r + 4, r + 7];
const MINOR = (r: number) => [r, r + 3, r + 7];

const SONGS: Record<"day" | "play" | "run" | "night", Song> = {
  day: { bpm: 92, chords: [MAJOR(60), MINOR(57), MAJOR(65), MAJOR(67)], busy: 0.42, drums: false, lead: "marimba" },
  play: { bpm: 112, chords: [MAJOR(60), MAJOR(65), MAJOR(60), MAJOR(67)], busy: 0.55, drums: true, lead: "marimba" },
  run: { bpm: 132, chords: [MAJOR(62), MINOR(59), MAJOR(67), MAJOR(69)], busy: 0.62, drums: true, lead: "pluck" },
  night: { bpm: 64, chords: [MAJOR(60), MINOR(64), MAJOR(65), MAJOR(60)], busy: 0.3, drums: false, lead: "bell" },
};
export type SongName = keyof typeof SONGS;

let timer: number | undefined;
let playing: SongName | null = null;

/** Looks a little ahead and books notes on the audio clock, so a slow frame never bends the beat. */
export function playMusic(name: SongName) {
  if (!initAudio() || playing === name) return;
  stopMusic();
  playing = name;
  const song = SONGS[name];
  const eighth = 30 / song.bpm;
  let step = 0;
  let next = ctx!.currentTime + 0.1;
  let melody = 4;
  // Four bars are composed once and repeated with small changes: a tune, not random notes.
  const motif = Array.from({ length: 16 }, () => (Math.random() < song.busy ? Math.round((Math.random() - 0.5) * 4) : null));
  const lead = { marimba, bell, pluck }[song.lead];
  timer = window.setInterval(() => {
    if (!ctx) return;
    if (next < ctx.currentTime - 1) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 8) % song.chords.length;
      const beat = step % 8;
      const chord = song.chords[bar];
      if (beat === 0) tone({ at: next, midi: chord[0] - 24, length: eighth * 5, gain: 0.26, wave: "triangle", bus: "music", cutoff: 700 });
      if (beat === 5 && song.drums) tone({ at: next, midi: chord[2] - 24, length: eighth * 2, gain: 0.2, wave: "triangle", bus: "music", cutoff: 700 });
      if (name === "night" ? beat % 2 === 0 : beat % 2 === 1) pluck(chord[Math.floor(beat / 2) % 3], next, name === "night" ? 0.07 : 0.1);
      if (song.drums) {
        if (beat === 0 || beat === 4) kick(next, 0.34);
        if (beat === 2 || beat === 6) clap(next, 0.07);
        shaker(next, beat % 2 ? 0.022 : 0.036);
      }
      const move = motif[step % 16];
      if (move !== null && !(step % 64 > 55 && beat > 4)) {
        melody = Math.max(0, Math.min(8, melody + move));
        // On strong beats the melody lands in the chord, so it always sounds right.
        const midi = beat % 4 === 0 ? chord[melody % 3] + 12 : pentatonic(melody, song.chords[0][0] + 12);
        lead(midi, next, name === "night" ? 0.07 : 0.13, "music");
      }
      step++;
      next += eighth;
    }
  }, 60);
}

export function stopMusic() {
  window.clearInterval(timer);
  playing = null;
}
export const currentSong = () => playing;
