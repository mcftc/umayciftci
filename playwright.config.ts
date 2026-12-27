import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3400);
/** Against a finished build by default; BASE_URL points it at a deployment instead. */
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const gpu = { channel: "chrome", launchOptions: { args: ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } };

export default defineConfig({
  testDir: "tests",
  workers: 2,
  fullyParallel: true,
  timeout: 45_000,
  reporter: "list",
  use: { baseURL: BASE_URL, locale: "tr-TR", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], ...gpu, locale: "tr-TR" } },
    { name: "phone", use: { ...devices["Pixel 7"], ...gpu, locale: "tr-TR" } },
  ],
  ...(process.env.BASE_URL ? {} : { webServer: { command: `npx next start -p ${PORT}`, url: `${BASE_URL}/tr`, reuseExistingServer: true, timeout: 60_000 } }),
});
