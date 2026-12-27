"use client";

import { initAudio } from "../../kit/audio";

/**
 * Hears a blow on the microphone: a loud, low, steady hiss. The sound is measured in the page and
 * thrown away; nothing is recorded.
 */
export interface Breath {
  /** 0 when quiet, up to 1 for a strong blow. */
  read: () => number;
  stop: () => void;
}

export async function openBreath(): Promise<Breath> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  const ctx = initAudio()!;
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.5;
  source.connect(analyser);
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const low = Math.ceil(400 / (ctx.sampleRate / 1024));
  let quiet = 0.35;
  return {
    read() {
      analyser.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 1; i <= low; i++) sum += bins[i];
      const level = sum / low / 255;
      // The room's own noise sets the floor, and it adapts slowly.
      quiet += (level - quiet) * (level < quiet ? 0.05 : 0.001);
      return Math.min(1, Math.max(0, (level - quiet - 0.22) / 0.3));
    },
    stop() {
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
    },
  };
}
