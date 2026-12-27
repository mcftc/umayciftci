"use client";

import type { InferenceSession } from "onnxruntime-web";
import { THINGS } from "./things";

/** A stroke as the finger drew it. */
export type Stroke = { x: number; y: number }[];

/**
 * The drawing recogniser: a small network trained on Google's Quick, Draw! doodles, run here on the
 * device by ONNX Runtime. Drawings are never uploaded.
 */
let loading: Promise<{ session: InferenceSession; labels: string[]; Tensor: typeof import("onnxruntime-web").Tensor }> | null = null;

export function loadGuesser() {
  loading ??= (async () => {
    const ort = await import("onnxruntime-web/wasm");
    ort.env.wasm.wasmPaths = "/ml/run/";
    ort.env.wasm.numThreads = 1;
    const [labels, session] = await Promise.all([fetch("/ml/doodle-labels.json").then((r) => r.json()), ort.InferenceSession.create("/ml/doodle.onnx", { executionProviders: ["wasm"] })]);
    return { labels, session, Tensor: ort.Tensor };
  })();
  loading.catch(() => (loading = null));
  return loading;
}

const SIDE = 28;
/** The doodles it learned from fill a 256-pixel box with a 16-pixel pen. */
const BOX = 256;
const PEN = 18;
const PAD = 20;

function rasterise(strokes: Stroke[]) {
  const all = strokes.flat();
  const minX = Math.min(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const w = Math.max(...all.map((p) => p.x)) - minX;
  const h = Math.max(...all.map((p) => p.y)) - minY;
  const scale = BOX / Math.max(w, h, 1);
  const size = BOX + PAD * 2;
  const big = new OffscreenCanvas(size, size);
  const ctx = big.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = PEN;
  ctx.lineCap = ctx.lineJoin = "round";
  const ox = PAD + (BOX - w * scale) / 2;
  const oy = PAD + (BOX - h * scale) / 2;
  for (const s of strokes) {
    ctx.beginPath();
    s.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](ox + (p.x - minX) * scale, oy + (p.y - minY) * scale));
    if (s.length === 1) ctx.lineTo(ox + (s[0].x - minX) * scale + 0.1, oy + (s[0].y - minY) * scale);
    ctx.stroke();
  }
  // Average each block, as the training pictures were made.
  const src = ctx.getImageData(0, 0, size, size).data;
  const out = new Float32Array(SIDE * SIDE);
  const step = size / SIDE;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      let sum = 0;
      let n = 0;
      for (let yy = Math.floor(y * step); yy < (y + 1) * step; yy++)
        for (let xx = Math.floor(x * step); xx < (x + 1) * step; xx++) {
          sum += src[(yy * size + xx) * 4];
          n++;
        }
      out[y * SIDE + x] = sum / n / 255;
    }
  return out;
}

export interface Guess {
  thing: string;
  sure: number;
}

/** The best three of the things the island knows. */
export async function guess(strokes: Stroke[]): Promise<Guess[]> {
  const { session, labels, Tensor } = await loadGuesser();
  const input = new Tensor("float32", rasterise(strokes), [1, 1, SIDE, SIDE]);
  const result = await session.run({ [session.inputNames[0]]: input });
  const scores = result[session.outputNames[0]].data as Float32Array;
  const known = labels.map((label, i) => ({ thing: label, score: scores[i] })).filter((k) => THINGS[k.thing]);
  const top = Math.max(...known.map((k) => k.score));
  const sum = known.reduce((n, k) => n + Math.exp(k.score - top), 0);
  return known
    .map((k) => ({ thing: k.thing, sure: Math.exp(k.score - top) / sum }))
    .sort((a, b) => b.sure - a.sure)
    .slice(0, 3);
}
