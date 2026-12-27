// First-visit numbers on a slow phone (4× slower CPU, 1.6 Mbit/s, 150 ms): node scripts/speed.mjs <base> /tr /tr/oyunlar …
import { chromium } from "@playwright/test";
const [base, ...paths] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
for (const path of paths) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  const s = await c.newCDPSession(p);
  await s.send("Network.enable");
  await s.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
  await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const sizes = {};
  s.on("Network.responseReceived", (e) => (sizes[e.requestId] = { type: e.type, bytes: 0 }));
  s.on("Network.loadingFinished", (e) => sizes[e.requestId] && (sizes[e.requestId].bytes = e.encodedDataLength));
  await p.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, tbt: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { __m.lcp = e.startTime; __m.el = e.element?.tagName + " " + (e.url || "").split("/").pop(); })).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.hadRecentInput || (__m.cls += e.value))).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (__m.tbt += Math.max(0, e.duration - 50)))).observe({ type: "longtask", buffered: true });
  });
  await p.goto(base + path, { waitUntil: "load", timeout: 60000 });
  await p.waitForTimeout(6000);
  const m = await p.evaluate(() => ({ ...__m, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime }));
  const by = {};
  for (const { type, bytes } of Object.values(sizes)) by[type] = Math.round((by[type] ?? 0) + bytes / 1024);
  console.log(path, "FCP", Math.round(m.fcp), "LCP", Math.round(m.lcp), m.el, "CLS", m.cls.toFixed(3), "TBT", Math.round(m.tbt), JSON.stringify(by));
  await c.close();
}
await b.close();
