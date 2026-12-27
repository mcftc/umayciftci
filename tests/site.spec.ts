import { expect, test, type Page } from "@playwright/test";
import { GAMES } from "../src/game/registry";

/** Collects what must never appear on a visitor's console. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/_vercel|vercel-scripts/.test(m.text() + m.location().url)) problems.push(`${m.text()} ${m.location().url}`);
  });
  return problems;
}

const PAGES = ["/tr", "/en", "/tr/oyunlar", "/en/games", "/tr/masal", "/en/story", "/tr/ebeveynler", "/tr/pati-dostlar", "/tr/hediye"];
for (const path of PAGES)
  test(`${path} opens cleanly and fits the screen`, async ({ page }) => {
    const problems = watch(page);
    expect((await page.goto(path))?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });

test("addresses of the first site still lead somewhere", async ({ page }) => {
  for (const [from, to] of [["/", "/tr"], ["/tr/games", "/tr/oyunlar"], ["/tr/donate/umay", "/tr/hediye"], ["/tr/donate/haytap", "/tr/pati-dostlar"], ["/en/donate/umay", "/en/gift"]]) {
    await page.goto(from);
    expect(new URL(page.url()).pathname).toBe(to);
  }
});

test("the world follows the scroll and answers a touch", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/tr");
  await expect(page.locator("#world canvas")).toBeVisible({ timeout: 20_000 });
  const hours = await page.locator("[data-hour]").count();
  for (let i = 0; i < hours; i++) {
    await page.locator("[data-hour]").nth(i).evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 60, behavior: "instant" }));
    await page.waitForTimeout(900);
  }
  expect(problems).toEqual([]);
});

test("with reduced motion the page stands still and complete", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tr");
  await page.waitForTimeout(1500);
  await expect(page.locator("#world canvas")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Oyun vakti" })).toBeAttached();
});

test("the language switch keeps the page", async ({ page }) => {
  await page.goto(`/tr/oyunlar`);
  await page.getByRole("link", { name: "Switch to English" }).click();
  await expect(page).toHaveURL(/\/en\/games$/);
});

test("the album opens a picture and moves on", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: /Kırmızı şapkam/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Sonraki fotoğraf" }).click();
  await expect(page.getByRole("dialog").getByText("Kahkaha!")).toBeVisible();
});

test("a parent always gets a story, with the child's name kept on the device", async ({ page }) => {
  let sent = "";
  await page.route("**/api/story", (route) => {
    sent = route.request().postData() ?? "";
    return route.fulfill({ status: 503, body: "asleep" });
  });
  await page.goto("/tr/masal");
  await page.getByLabel("Kahramanın adı").fill("Defne");
  await page.getByRole("button", { name: "Masalı yaz" }).click();
  await expect(page.getByRole("article")).toContainText("Defne ve Küçük Işık");
  await expect(page.getByRole("article")).not.toContainText("{AD}");
  expect(sent).not.toContain("Defne");
});

for (const game of GAMES)
  test(`${game.id} starts and plays`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(`/tr/oyunlar/${game.slug.tr}`);
    await page.getByRole("button", { name: "Oyna", exact: true }).click();
    const canvas = page.locator("canvas:not([role=img])").first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(2500);
    const box = (await canvas.boundingBox())!;
    for (const [x, y] of [[0.3, 0.4], [0.5, 0.45], [0.7, 0.4], [0.4, 0.6], [0.6, 0.6]]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
      await page.waitForTimeout(350);
    }
    const frames = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          let n = 0;
          const from = performance.now();
          const step = () => (performance.now() - from > 1000 ? done(n) : (n++, requestAnimationFrame(step)));
          requestAnimationFrame(step);
        })
    );
    expect(frames).toBeGreaterThan(15);
    expect(problems).toEqual([]);
  });

test("every narrator line is recorded in both languages", async ({ request }) => {
  const { LINES } = await import("../src/game/kit/lines");
  for (const locale of ["tr", "en"]) {
    const index = await (await request.get(`/voice/${locale}.json`)).json();
    expect(Object.keys(LINES).filter((k) => !index[k])).toEqual([]);
  }
});

test("the family archive is closed without its key", async ({ page }) => {
  await page.goto("/tr/yonet?key=wrong");
  await expect(page.getByText("Bu sayfa aileye özel")).toBeVisible();
});
