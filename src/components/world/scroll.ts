"use client";

/**
 * Where the visitor is in Umay's day: 0 is the morning, 5 the night. Written by the page's scroll,
 * read by the 3D world every frame; a plain object, so scrolling never re-renders anything.
 */
export const day = { at: 0, speed: 0 };

/** Each `[data-hour]` section is one stop; between two stops the camera travels. */
export function followScroll(root: HTMLElement): () => void {
  let stops: number[] = [];
  const measure = () => {
    stops = [...root.querySelectorAll<HTMLElement>("[data-hour]")].map((el) => el.getBoundingClientRect().top + window.scrollY);
  };
  const update = () => {
    const y = window.scrollY + window.innerHeight * 0.3;
    let i = stops.findIndex((top) => top > y);
    if (i === -1) i = stops.length;
    i = Math.max(1, i);
    const from = stops[i - 1];
    const to = stops[i] ?? document.documentElement.scrollHeight;
    // Stay at a stop for most of its section, travel in the last part.
    const k = Math.min(1, Math.max(0, (y - from) / Math.max(1, to - from)));
    const travel = Math.min(1, Math.max(0, (k - 0.62) / 0.38));
    day.at = Math.min(stops.length - 1, i - 1 + travel * travel * (3 - 2 * travel));
  };
  const onResize = () => {
    measure();
    update();
  };
  onResize();
  const observer = new ResizeObserver(onResize);
  observer.observe(root);
  window.addEventListener("scroll", update, { passive: true });
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", update);
  };
}
