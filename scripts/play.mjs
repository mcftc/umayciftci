// Opens a game, presses play, runs steps and takes pictures. node scripts/play.mjs <slug> <outPrefix> <WxH[,WxH]> '<steps js>' — steps get {page, shot, wait, tap(x%,y%)}
import { chromium } from "@playwright/test";
const [slug, out, sizes = "1280x720", steps = "", base = "http://localhost:3300"] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
await Promise.all(sizes.split(",").map(async (size) => {
  const [width, height] = size.split("x").map(Number);
  const page = await (await b.newContext({ viewport: { width, height }, hasTouch: width < 800 })).newPage();
  page.setDefaultTimeout(15000);
  const seen = new Set();
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/eval\(\)|React DevTools|GPU stall|THREE.Clock|covers\/|voice\/|_vercel/.test(m.text() + m.location().url)) seen.add(m.text().slice(0, 260)); });
  page.on("pageerror", (e) => seen.add("PAGE " + e.message.slice(0, 260)));
  await page.goto(`${base}/tr/oyunlar/${slug}`, { waitUntil: "load", timeout: 40000 });
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${out}-${width}-${n}.jpg`, type: "jpeg", quality: 85 });
  const tap = (x, y) => page.mouse.click(width * x / 100, height * y / 100);
  await page.evaluate(() => { window.__f = 0; const f = () => { window.__f++; requestAnimationFrame(f); }; f(); });
  await page.getByRole("button", { name: "Oyna", exact: true }).click();
  await page.locator("canvas").first().waitFor();
  await wait(2500);
  try { await (new Function("page", "shot", "wait", "tap", "width", "height", `return (async()=>{${steps}})()`))(page, shot, wait, tap, width, height); } catch (e) { console.log("STEP", e.message.slice(0, 300)); }
  const f0 = await page.evaluate(() => window.__f); await wait(1000); const fps = (await page.evaluate(() => window.__f)) - f0;
  console.log(size, "fps", fps, [...seen].join("\n") || "clean");
}));
await b.close();
