/// <reference lib="webworker" />
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

/** Looks for hands away from the page's own thread, so balloons keep moving smoothly. */
const TIPS = [8, 12, 4, 20, 9];
let tracker: HandLandmarker | null = null;

const ready = (async () => {
  const files = await FilesetResolver.forVisionTasks("/ml/run", true);
  const make = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "/ml/hand_landmarker.task", delegate }, runningMode: "VIDEO", numHands: 4, ...(delegate === "GPU" ? { canvas: new OffscreenCanvas(1, 1) } : {}) });
  tracker = await make("GPU").catch(() => make("CPU"));
})();
ready.then(
  () => postMessage({ ready: true }),
  (error) => postMessage({ failed: String(error) })
);

self.onmessage = async ({ data }: MessageEvent<{ frame: ImageBitmap; at: number }>) => {
  await ready;
  const found = tracker!.detectForVideo(data.frame, data.at).landmarks;
  data.frame.close();
  postMessage({ spots: found.flatMap((hand) => TIPS.map((i) => ({ x: 1 - hand[i].x, y: hand[i].y }))) });
};
