import { audioContext, bell, clap, initAudio, kick, marimba, musicOutput, pluck, shaker } from "../../kit/audio";

/**
 * One small band. Every player has a two-bar part in the same key and tempo, so any mix of them
 * sounds good. Notes are booked on the audio clock a little ahead; `beat()` tells the scene where the
 * music is, to dance in time.
 */
export const BPM = 104;
const STEP = 60 / BPM / 4;
const STEPS = 32;
const C = 60;

type Part = (step: number, at: number) => void;
const on = (steps: number[], step: number) => steps.includes(step);
// I – vi – IV – V, half a bar each.
const CHORDS = [
  [0, 4, 7],
  [9, 12, 16],
  [5, 9, 12],
  [7, 11, 14],
];
const chord = (step: number) => CHORDS[Math.floor(step / 8) % 4];

export const PARTS: Record<string, Part> = {
  // Elephant: big drum
  elephant: (s, t) => {
    if (on([0, 8, 16, 24, 30], s)) kick(t, 0.6);
  },
  // Bunny: clapping
  bunny: (s, t) => {
    if (s % 16 === 4 || s % 16 === 12) clap(t, 0.2);
  },
  // Chick: shaker
  chick: (s, t) => {
    if (s % 2 === 0) shaker(t, s % 4 === 2 ? 0.11 : 0.05);
  },
  // Panda: bass
  panda: (s, t) => {
    if (on([0, 3, 6], s % 8)) pluck(C - 24 + chord(s)[s % 8 === 6 ? 2 : 0], t, 0.36);
  },
  // Monkey: guitar chords
  monkey: (s, t) => {
    if (on([2, 6, 7], s % 8)) chord(s).forEach((n, i) => pluck(C + n, t + i * 0.012, 0.09));
  },
  // Fox: marimba tune
  fox: (s, t) => {
    const tune: Record<number, number> = { 0: 12, 3: 16, 6: 19, 8: 21, 11: 19, 14: 16, 16: 17, 19: 21, 22: 24, 24: 23, 27: 19, 30: 14 };
    if (tune[s] !== undefined) marimba(C + tune[s], t, 0.26, "music");
  },
  // Parrot: little bells
  parrot: (s, t) => {
    if (s % 4 === 2) bell(C + 12 + chord(s)[Math.floor(s / 4) % 3], t, 0.1, "music");
  },
  // Cat: long singing notes, a slide up to each
  cat: (s, t) => {
    if (s % 8 !== 0) return;
    const ctx = audioContext()!;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const f = 440 * Math.pow(2, (C + 12 + chord(s)[2] - 69) / 12);
    osc.type = "sine";
    osc.frequency.setValueAtTime(f * 0.8, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    const shake = ctx.createOscillator();
    const depth = ctx.createGain();
    shake.frequency.value = 5.5;
    depth.gain.value = f * 0.012;
    shake.connect(depth).connect(osc.frequency);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.09, t + 0.09);
    amp.gain.setValueAtTime(0.09, t + STEP * 6);
    amp.gain.linearRampToValueAtTime(0, t + STEP * 7.6);
    osc.connect(amp).connect(musicOutput());
    osc.start(t);
    shake.start(t);
    osc.stop(t + STEP * 8);
    shake.stop(t + STEP * 8);
  },
};

let timer = 0;
let zero = 0;

export function startBand(playing: () => Set<string>) {
  const ctx = initAudio();
  if (!ctx) return;
  zero = ctx.currentTime + 0.12;
  let step = 0;
  timer = window.setInterval(() => {
    // Back from another app: start on the beat again instead of rushing through the missed notes.
    if (zero + step * STEP < ctx.currentTime - 0.5) {
      zero = ctx.currentTime + 0.1;
      step = 0;
    }
    while (zero + step * STEP < ctx.currentTime + 0.2) {
      const at = zero + step * STEP;
      for (const who of playing()) PARTS[who]?.(step % STEPS, at);
      step++;
    }
  }, 50);
}
export function stopBand() {
  window.clearInterval(timer);
}
/** Position in beats since the start. */
export const beat = () => {
  const ctx = audioContext();
  return ctx ? Math.max(0, (ctx.currentTime - zero) / (STEP * 4)) : 0;
};
