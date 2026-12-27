import type { Locale } from "@/i18n/routing";
import { audioContext, duckMusic, initAudio, isMuted, voiceOutput } from "./audio";
import type { Line } from "./lines";

/**
 * The narrator, for players who cannot read yet. Each language is one recorded file plus a list of
 * where every line starts (`scripts/voice.mjs` makes both). If the file cannot load, the device's own
 * voice reads the line instead, so a game never goes silent.
 */
interface Sprite {
  buffer: AudioBuffer;
  at: Record<string, [start: number, length: number]>;
}

const sprites = new Map<Locale, Promise<Sprite | null>>();
let source: AudioBufferSourceNode | null = null;
let chain: Promise<unknown> = Promise.resolve();
let generation = 0;

export function loadVoice(locale: Locale) {
  let sprite = sprites.get(locale);
  if (!sprite) {
    sprite = (async () => {
      const ctx = initAudio();
      if (!ctx) return null;
      const [index, sound] = await Promise.all([fetch(`/voice/${locale}.json`), fetch(`/voice/${locale}.mp3`)]);
      if (!index.ok || !sound.ok) return null;
      return { at: await index.json(), buffer: await ctx.decodeAudioData(await sound.arrayBuffer()) };
    })().catch(() => null);
    sprites.set(locale, sprite);
  }
  return sprite;
}

function fallback(locale: Locale, text: string) {
  return new Promise<void>((done) => {
    if (isMuted() || !("speechSynthesis" in window)) return done();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale === "tr" ? "tr-TR" : "en-US";
    u.rate = 0.95;
    u.pitch = 1.15;
    u.onend = u.onerror = () => done();
    window.speechSynthesis.speak(u);
    window.setTimeout(done, 6000);
  });
}

async function speak(locale: Locale, line: Line, text: string) {
  const sprite = await loadVoice(locale);
  const spot = sprite?.at[line];
  const ctx = audioContext();
  const out = voiceOutput();
  duckMusic(true);
  if (!sprite || !spot || !ctx || !out) await fallback(locale, text);
  else
    await new Promise<void>((done) => {
      source = ctx.createBufferSource();
      source.buffer = sprite.buffer;
      const gain = ctx.createGain();
      gain.gain.value = 1.25;
      source.connect(gain).connect(out);
      source.onended = () => done();
      source.start(0, spot[0], spot[1]);
    });
  duckMusic(false);
}

/** Says a line. By default it cuts in; `queue` waits for the one before. Resolves when it has been said. */
export function sayLine(locale: Locale, line: Line, text: string, { queue = false } = {}): Promise<void> {
  if (!queue) hush();
  const mine = generation;
  const said = chain.then(() => (mine === generation ? speak(locale, line, text) : undefined));
  chain = said.catch(() => {});
  return said;
}

export function hush() {
  generation++;
  chain = Promise.resolve();
  try {
    source?.stop();
  } catch {}
  source = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
