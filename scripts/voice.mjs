/**
 * Records the narrator: every line of src/game/kit/lines.ts, in both languages, with Gemini TTS, and
 * packs each language into one file (public/voice/<locale>.mp3 + .json with where each line starts).
 *
 *   GEMINI_API_KEY=… node scripts/voice.mjs [--only key,key] [--redo key,key]
 *
 * Several lines are read in one go and cut apart at the silences; a batch whose pieces do not
 * match its texts is recorded again in halves.
 *
 * Recordings are kept in .voice-raw/ by text, so only new or changed lines cost anything. The key is a
 * tool's key: it is never part of the site, which only ships the finished sound.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { LINES } from "../src/game/kit/lines.ts";

const API = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** The light model speaks with the same designed voice and has its own daily allowance. */
const MODEL = "gemini-3.8-flash-lite-tts";
const VOICES = {
  tr: { voice: "voice_ah1lfza7h9oq", style: "very cheerful, playful and warm, like a favourite aunt playing on the floor with a two-year-old; a smile in the voice; natural Istanbul Turkish" },
  en: { voice: "leda", style: "very cheerful, playful and warm, like a favourite aunt playing on the floor with a two-year-old; a smile in the voice" },
};
const GAP = 0.18;
const PARALLEL = 3;
/** Lines read in one request, with silences to cut at: the allowance counts requests, not words. */
const BATCH = Number(process.env.BATCH ?? 8);
const PAUSE = " These are separate lines: leave two full seconds of silence between them.";
/** The key's tier allows ten recordings a minute. */
const PACE_MS = 6300;
let turn = 0;
const myTurn = () => {
  turn = Math.max(Date.now(), turn + PACE_MS);
  return new Promise((r) => setTimeout(r, turn - Date.now()));
};

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1].split(",") : null);
const only = arg("--only");
const redo = arg("--redo") ?? [];
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
const seconds = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());

async function record(text, { voice, style }) {
  for (let attempt = 1; ; attempt++) {
    await myTurn();
    const response = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        model: MODEL,
        input: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice }] },
      }),
    });
    const body = await response.json().catch(() => ({}));
    const sound = (body.steps ?? []).flatMap((s) => s.content ?? []).filter((c) => c.type === "audio").at(-1);
    if (response.ok && sound) return Buffer.from(sound.data, "base64");
    if (attempt === 5) throw new Error(`${response.status} ${JSON.stringify(body).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, response.status === 429 ? 30_000 : 4000 * attempt));
  }
}

/** Cuts a recording into `count` pieces at its longest silences (a breath inside a line is shorter). */
function pieces(file, count) {
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-38dB:d=0.28", "-f", "null", "-"]).stderr.toString();
  const end = seconds(file);
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const inner = starts.map((a, n) => [a, ends[n] ?? end]).filter(([a, b]) => a > 0.15 && b < end - 0.15);
  if (inner.length < count - 1) return null;
  const cuts = inner.sort((x, y) => y[1] - y[0] - (x[1] - x[0])).slice(0, count - 1).sort((x, y) => x[0] - y[0]);
  return Array.from({ length: count }, (_, n) => [n ? cuts[n - 1][1] : 0, n < count - 1 ? cuts[n][0] : end]);
}

const clean = (input, output, cut = []) =>
  ff(...cut, "-i", input, "-af", "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,loudnorm=I=-17:TP=-2:LRA=7,aresample=24000", "-ac", "1", output);

async function recordBatch(jobs, how, dir, name) {
  const raw = `${dir}/batch-${name}.raw.wav`;
  if (jobs.length === 1) {
    writeFileSync(raw, await record(jobs[0].text, how));
    clean(raw, jobs[0].file);
    return rmSync(raw);
  }
  writeFileSync(raw, await record(jobs.map((j) => j.text).join("\n\n[long pause]\n\n"), { ...how, style: how.style + "." + PAUSE }));
  const parts = pieces(raw, jobs.length);
  // The pieces must also be about as long as their texts, or two lines have run together.
  if (parts?.every(([a, b], i) => b - a > 0.2 + jobs[i].text.length * 0.022 && b - a < 1.5 + jobs[i].text.length * 0.15)) {
    jobs.forEach((j, i) => clean(raw, j.file, ["-ss", String(Math.max(0, parts[i][0] - 0.05)), "-to", String(parts[i][1] + 0.12)]));
    return rmSync(raw);
  }
  console.log("  halving:", jobs.map((j) => j.key).join(" "));
  rmSync(raw);
  const half = Math.ceil(jobs.length / 2);
  await recordBatch(jobs.slice(0, half), how, dir, `${name}a`);
  await recordBatch(jobs.slice(half), how, dir, `${name}b`);
}

mkdirSync("public/voice", { recursive: true });
for (const [locale, how] of Object.entries(VOICES)) {
  const dir = `.voice-raw/${locale}`;
  mkdirSync(dir, { recursive: true });
  const jobs = Object.entries(LINES).map(([key, text]) => ({
    key,
    text: text[locale],
    file: `${dir}/${key}-${createHash("sha1").update(text[locale] + how.voice).digest("hex").slice(0, 8)}.wav`,
  }));
  for (const j of jobs) if (redo.includes(j.key)) rmSync(j.file, { force: true });
  const todo = jobs.filter((j) => !existsSync(j.file) && (!only || only.includes(j.key)));
  console.log(locale, "to record:", todo.length, "of", jobs.length);
  const batches = [];
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < batches.length) {
        const n = next++;
        await recordBatch(batches[n], how, dir, n);
      }
    })
  );
  const ready = jobs.filter((j) => existsSync(j.file));
  const index = {};
  let at = 0;
  const silence = `${dir}/silence.wav`;
  ff("-f", "lavfi", "-i", `anullsrc=r=24000:cl=mono`, "-t", String(GAP), silence);
  const list = [];
  for (const j of ready) {
    const length = seconds(j.file);
    index[j.key] = [Number(at.toFixed(3)), Number((length + 0.05).toFixed(3))];
    at += length + GAP;
    list.push(`file '${process.cwd()}/${j.file}'`, `file '${process.cwd()}/${silence}'`);
  }
  writeFileSync(`${dir}/list.txt`, list.join("\n"));
  ff("-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-c:a", "libmp3lame", "-b:a", "56k", `public/voice/${locale}.mp3`);
  writeFileSync(`public/voice/${locale}.json`, JSON.stringify(index));
  console.log(locale, ready.length, "lines,", at.toFixed(0), "s");
}
