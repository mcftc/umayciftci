/** Small timed animations for game logic: `await tween(300, (k) => …)`. They run on the page's own frames. */
export function tween(ms: number, step: (k: number) => void, ease: (t: number) => number = (t) => t): Promise<void> {
  return new Promise((done) => {
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      step(ease(t));
      if (t < 1) requestAnimationFrame(frame);
      else done();
    };
    requestAnimationFrame(frame);
  });
}
export const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));
