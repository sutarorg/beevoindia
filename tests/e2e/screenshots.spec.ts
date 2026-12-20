import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

const routes = [
  ["home", "/"], ["about", "/about"], ["features", "/features"], ["how-it-works", "/how-it-works"],
  ["pricing", "/pricing"], ["use-cases", "/use-cases"], ["use-cases-clothes", "/use-cases/clothes"],
  ["use-cases-jewellery", "/use-cases/jewellery"], ["use-cases-instagram-sellers", "/use-cases/instagram-sellers"],
  ["use-cases-small-business", "/use-cases/small-business"], ["blog", "/blog"],
  ["blog-product-photography", "/blog/product-photography-indian-sellers"],
  ["blog-whatsapp", "/blog/whatsapp-order-requests-without-confusion"],
  ["blog-stock", "/blog/stock-and-variants-for-small-catalogues"], ["blog-launch", "/blog/launch-your-first-online-store"],
  ["blog-pricing", "/blog/pricing-physical-products-in-india"], ["blog-catalogue-copy", "/blog/catalogue-copy-that-helps-customers-choose"],
  ["faq", "/faq"], ["contact", "/contact"], ["terms", "/terms"], ["privacy", "/privacy"],
  ["refund-policy", "/refund-policy"], ["acceptable-use", "/acceptable-use"], ["signup", "/signup"], ["login", "/login"],
  ["forgot-password", "/forgot-password"], ["reset-password", "/reset-password?state=expired"],
  ["verify-email", "/verify-email?state=missing"], ["onboarding", "/onboarding"],
  ["onboarding-payment", "/onboarding/payment"], ["dashboard", "/dashboard"],
] as const;

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

test("screenshots: every public route at mobile, tablet, and desktop", async ({ page }, testInfo) => {
  testInfo.setTimeout(600_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const [name, route] of routes) {
      await page.goto(route, { waitUntil: "networkidle" });
      await page.evaluate(() => {
        for (const image of document.images) image.loading = "eager";
      });
      await page.waitForFunction(
        () => [...document.images].every((image) => image.complete && image.naturalWidth > 0),
        undefined,
        { timeout: 30_000 },
      );
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      const directory = path.join("qa", "screenshots", viewport.name, name);
      await mkdir(directory, { recursive: true });
      await page.screenshot({ path: path.join(directory, "viewport.jpg"), type: "jpeg", quality: 72, animations: "disabled" });
      await page.screenshot({ path: path.join(directory, "full-page.jpg"), type: "jpeg", quality: 72, fullPage: true, animations: "disabled" });
      const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
      expect(dimensions.scrollWidth, `${route} overflows at ${viewport.name}`).toBeLessThanOrEqual(dimensions.width);
      console.log(`captured ${viewport.name} ${route}`);
    }
  }
});
