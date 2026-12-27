// Pictures of the quiet pages: node scripts/pages.mjs <outPrefix> [base]
import { chromium } from "@playwright/test";
const [out, base = "http://localhost:3300"] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true });
const pages = { games: "/tr/oyunlar", story: "/tr/masal", parents: "/tr/ebeveynler", paws: "/tr/pati-dostlar", gift: "/tr/hediye", start: "/tr/oyunlar/kopuk-soleni", yonet: "/tr/yonet" };
await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
  const p = await b.newPage({ viewport: { width, height } });
  p.on("console", (m) => m.type() === "error" && !/eval\(\)|_vercel/.test(m.text() + m.location().url) && console.log(width, m.text().slice(0, 160), m.location().url.slice(-50)));
  for (const [name, path] of Object.entries(pages)) {
    await p.goto(base + path, { waitUntil: "load" });
    await p.waitForTimeout(500);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log(width, name, "scrolls sideways by", wide);
    await p.screenshot({ path: `${out}-${width}-${name}.jpg`, type: "jpeg", quality: 80, fullPage: width > 800 && name !== "start" });
  }
}));
await b.close();
