import { defineConfig } from "@playwright/test";
import chromium from "@sparticuz/chromium";

// The packaged Linux browser's software-GPU flags corrupt long screenshots.
// QA does not need WebGL, so use its CPU-only rendering path.
const qaBrowserArgs = [
  ...chromium.args.filter((argument) => ![
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--in-process-gpu",
    "--ignore-gpu-blocklist",
  ].includes(argument)),
  "--disable-gpu",
];

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
    viewport: { width: 390, height: 844 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: qaBrowserArgs,
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm start -- --port 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  reporter: "list",
});
