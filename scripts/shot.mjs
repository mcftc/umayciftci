// Pictures of a page on the real graphics card: node scripts/shot.mjs <url> <out.jpg> [width] [height] [waitMs] [js to run first]
import { chromium } from "@playwright/test";
const [url, out, w = 1280, h = 720, ms = 2500, js] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const seen = new Set();
p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/eval\(\)|React DevTools|GPU stall|THREE.Clock/.test(m.text())) seen.add(m.text().slice(0, 300)); });
p.on("pageerror", (e) => seen.add("PAGE " + e.message.slice(0, 300)));
await p.goto(url, { waitUntil: "load", timeout: 40000 });
await p.waitForTimeout(+ms);
if (js) { console.log(await p.evaluate(js)); await p.waitForTimeout(900); }
await p.screenshot({ path: out, type: "jpeg", quality: 88 });
if (seen.size) console.log([...seen].join("\n"));
await b.close();
