/** Copies the on-device AI runtimes out of node_modules so the site serves them itself: no other host ever sees a child's camera or drawing. Runs before dev and build. */
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/ml/run", { recursive: true });
const files = {
  "node_modules/@mediapipe/tasks-vision/wasm": ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"],
  "node_modules/onnxruntime-web/dist": ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"],
};
for (const [from, names] of Object.entries(files)) for (const name of names) copyFileSync(`${from}/${name}`, `public/ml/run/${name}`);
