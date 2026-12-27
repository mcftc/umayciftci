/**
 * Photographs the site's own 3D scenes: a cover for every game, the still picture behind the home page,
 * the sharing card. Run it against a dev server after a scene changes: node scripts/covers.mjs [ids…]
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = "http://localhost:3300";
const only = process.argv.slice(2);
const wait = (p, ms) => p.waitForTimeout(ms);
const tap = (p, x, y) => p.mouse.click(1280 * x, 720 * y);
const code = (p, c) => p.evaluate((k) => window.dispatchEvent(new KeyboardEvent("keydown", { code: k })), c);

/** Plays each game to a good moment. */
const GAMES = {
  bubbles: ["kopuk-soleni", async (p) => { await wait(p, 5000); const b = await p.getByRole("button", { name: /Basılı tut/ }).boundingBox(); await p.mouse.move(b.x + 30, b.y + 30); await p.mouse.down(); await wait(p, 1500); }],
  house: ["cee-ee-apartmani", async (p) => { for (const [x, y] of [[0.36, 0.3], [0.5, 0.3], [0.5, 0.5], [0.64, 0.5], [0.36, 0.7], [0.64, 0.7]]) { await tap(p, x, y); await wait(p, 260); } await wait(p, 1300); }],
  band: ["hayvan-orkestrasi", async (p) => { for (const [x, y] of [[0.34, 0.4], [0.45, 0.37], [0.55, 0.37], [0.66, 0.4], [0.33, 0.55], [0.66, 0.57]]) { await tap(p, x, y); await wait(p, 250); } await wait(p, 1200); }],
  cafe: ["pati-lokantasi", async (p) => { await wait(p, 2600); }],
  draw: ["ciz-canlansin", async (p) => { await p.evaluate(() => localStorage.setItem("umay:island", JSON.stringify(["house", "sun", "cat", "tree", "elephant", "hot air balloon", "ice cream", "car", "penguin", "flower", "cloud", "strawberry", "castle", "bunny", "palm tree"].map((thing, id) => ({ id, thing }))))); await p.reload(); await p.getByRole("button", { name: "Oyna", exact: true }).click(); await wait(p, 3500); await p.addStyleTag({ content: "main section:has(canvas[role=img]){display:none!important}" }); await wait(p, 1500); }],
  tower: ["goge-kadar-kule", async (p) => { for (let i = 0; i < 6; i++) { await p.waitForFunction(() => { const t = window.__tower; return t.crane.current.ready && Math.abs(t.crane.current.x - t.top.current.x) < 0.25; }); await tap(p, 0.5, 0.5); await wait(p, 900); } await wait(p, 900); }],
  run: ["paytak-kosu", async (p) => { await p.evaluate(() => { window.__run.current.friendAt = 14; }); for (let i = 0; i < 42; i++) { await p.evaluate(() => { const w = window.__run.current; const near = w.things.filter((t) => t.z > w.metres && t.z - w.metres < 5 && t.kind !== "fruit" && t.kind !== "friend"); const f = w.things.find((t) => t.kind === "friend" && t.z > w.metres && t.z - w.metres < 16); const bad = (l) => near.some((t) => t.lane === l); let g = f ? f.lane : w.lane; if (bad(g)) g = [0, -1, 1].find((l) => !bad(l)) ?? g; w.lane = g; }); await wait(p, 190); } await code(p, "ArrowUp"); await wait(p, 330); }],
  brush: ["dis-fircalama", async (p) => { await wait(p, 6500); }],
};

const webp = (from, to, size, quality = 82) => execFileSync("magick", [from, "-resize", `${size}^`, "-gravity", "center", "-extent", size, "-quality", String(quality), to]);
mkdirSync("public/covers", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });

async function game(id) {
  const [slug, play] = GAMES[id];
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.goto(`${BASE}/tr/oyunlar/${slug}`, { waitUntil: "load" });
  await page.getByRole("button", { name: "Oyna", exact: true }).click();
  await page.locator("canvas").first().waitFor();
  await wait(page, 2200);
  await play(page);
  // The picture is the scene alone, without buttons.
  await page.addStyleTag({ content: "main *{visibility:hidden!important} main canvas:not([role=img]){visibility:visible!important} nextjs-portal{display:none!important}" });
  const raw = `public/covers/${id}.png`;
  await page.screenshot({ path: raw });
  webp(raw, `public/covers/${id}.webp`, "1280x720");
  webp(raw, `public/covers/${id}-s.webp`, "640x360", 80);
  rmSync(raw);
  await page.context().close();
}

async function home() {
  for (const [name, width, height] of [["home-wide", 1600, 900], ["home-tall", 480, 1000]]) {
    const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
    await page.goto(`${BASE}/tr`, { waitUntil: "load" });
    await page.locator("#world canvas").waitFor();
    await wait(page, 9000);
    await page.addStyleTag({ content: "header,main>*,footer,#day *,[role=status],body>p,nextjs-portal{visibility:hidden!important} #world,#world *{visibility:visible!important}" });
    const shot = async (to, size, q) => {
      await page.screenshot({ path: "public/covers/x.png" });
      if (to.endsWith(".jpg")) execFileSync("magick", ["public/covers/x.png", "-resize", `${size}^`, "-gravity", "south", "-extent", size, "-quality", String(q), to]);
      else webp("public/covers/x.png", to, size, q);
      rmSync("public/covers/x.png");
    };
    await shot(`public/covers/${name}.webp`, `${width}x${height}`, 72);
    if (name === "home-wide") {
      await shot("public/og.jpg", "1200x630", 84);
      const stops = await page.evaluate(() => [...document.querySelectorAll("[data-hour]")].map((e) => e.getBoundingClientRect().top + scrollY));
      for (const [i, file, size] of [[4, "friends", "900x1000"], [5, "night", "900x1000"]]) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), stops[i] + 40);
        await wait(page, 4500);
        await page.screenshot({ path: "public/covers/x.png" });
        // The scene stands beside the text card, so cut that side out.
        execFileSync("magick", ["public/covers/x.png", "-gravity", i === 4 ? "east" : "west", "-crop", "810x900+60+0", "+repage", "-resize", `${size}^`, "-gravity", "center", "-extent", size, "-quality", "80", `public/covers/${file}.webp`]);
        rmSync("public/covers/x.png");
      }
    }
    await page.context().close();
  }
}

const jobs = [...Object.keys(GAMES), "home"].filter((id) => !only.length || only.includes(id));
let next = 0;
await Promise.all(Array.from({ length: 2 }, async () => {
  while (next < jobs.length) {
    const id = jobs[next++];
    await (id === "home" ? home() : game(id)).catch((e) => console.log(id, e.message.slice(0, 200)));
    console.log(id, "done");
  }
}));
await browser.close();
