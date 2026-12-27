"use client";

/** Palms and fingertips seen by the camera, 0–1 from the top left, already mirrored. */
export type Spot = { x: number; y: number };

export interface Hands {
  video: HTMLVideoElement;
  /** The newest hands; asks for the next look by itself. */
  read: () => Spot[];
  stop: () => void;
}

/** Enough to find a palm, small enough for an old phone. */
const LOOK_WIDTH = 320;

/**
 * Finds hands in the camera picture on this device (MediaPipe, served by this site). No frame is kept
 * or sent anywhere, and the camera goes off the moment the mode is left.
 */
export async function openHands(): Promise<Hands> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } });
  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  const worker = new Worker(new URL("./hands.worker.ts", import.meta.url), { type: "module" });
  const stop = () => {
    stream.getTracks().forEach((t) => t.stop());
    worker.terminate();
    video.srcObject = null;
  };
  let spots: Spot[] = [];
  let busy = false;
  try {
    await video.play();
    await new Promise<void>((ok, no) => {
      worker.onerror = (e) => no(new Error(e.message));
      worker.onmessage = ({ data }) => (data.ready ? ok() : no(new Error(data.failed)));
    });
  } catch (error) {
    stop();
    throw error;
  }
  worker.onmessage = ({ data }) => {
    spots = data.spots;
    busy = false;
  };
  return {
    video,
    stop,
    read() {
      if (!busy && video.readyState >= 2) {
        busy = true;
        createImageBitmap(video, { resizeWidth: LOOK_WIDTH, resizeHeight: Math.round((LOOK_WIDTH * video.videoHeight) / video.videoWidth) }).then(
          (frame) => worker.postMessage({ frame, at: performance.now() }, [frame]),
          () => (busy = false)
        );
      }
      return spots;
    },
  };
}
