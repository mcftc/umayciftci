// Pictures of the home page at every hour. node scripts/tour.mjs <outPrefix> [base] [WxH,...]
import { chromium } from "@playwright/test";
const [out, base = "http://localhost:3300", sizes = "1440x860,390x844"] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
await Promise.all(sizes.split(",").map(async (size) => {
  const [width, height] = size.split("x").map(Number);
  const p = await (await b.newContext({ viewport: { width, height }, hasTouch: width < 800 })).newPage();
  const seen = new Set();
  p.on("console", (m) => { if (m.type() === "error" && !/eval\(\)|_vercel/.test(m.text() + m.location().url)) seen.add(m.text().slice(0, 200) + " " + m.location().url.slice(-60)); });
  p.on("pageerror", (e) => seen.add("PAGE " + e.message.slice(0, 200)));
  await p.goto(`${base}/tr`, { waitUntil: "load", timeout: 40000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `${out}-${width}-0.jpg`, type: "jpeg", quality: 82 });
  const tops = await p.evaluate(() => [...document.querySelectorAll("[data-hour]")].map((e) => e.getBoundingClientRect().top + scrollY));
  for (let i = 1; i < tops.length; i++) {
    await p.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), tops[i] + (width > 800 ? height * 0.12 : 0));
    await p.waitForTimeout(3200);
    await p.screenshot({ path: `${out}-${width}-${i}.jpg`, type: "jpeg", quality: 82 });
  }
  await p.evaluate(() => window.scrollTo({ top: 1e6, behavior: "instant" })); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}-${width}-9.jpg`, type: "jpeg", quality: 82 });
  console.log(size, [...seen].join("\n") || "clean");
}));
await b.close();
