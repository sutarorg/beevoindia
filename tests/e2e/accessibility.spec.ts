import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  "/", "/about", "/features", "/how-it-works", "/pricing", "/use-cases",
  "/use-cases/clothes", "/use-cases/jewellery", "/use-cases/instagram-sellers", "/use-cases/small-business",
  "/blog", "/blog/product-photography-indian-sellers", "/blog/whatsapp-order-requests-without-confusion",
  "/blog/stock-and-variants-for-small-catalogues", "/blog/launch-your-first-online-store",
  "/blog/pricing-physical-products-in-india", "/blog/catalogue-copy-that-helps-customers-choose",
  "/faq", "/contact", "/terms", "/privacy", "/refund-policy", "/acceptable-use", "/signup", "/login",
  "/forgot-password", "/reset-password?state=expired", "/verify-email?state=missing", "/onboarding",
  "/onboarding/payment", "/dashboard",
];

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test("WCAG A/AA automated checks pass on every public route at mobile size", async ({ page }, testInfo) => {
  testInfo.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const failures: unknown[] = [];
  for (const route of routes) {
    await page.goto(route);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    if (results.violations.length > 0) {
      failures.push({
        route,
        violations: results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
        })),
      });
    }
  }
  await testInfo.attach("axe-mobile-results.json", { body: JSON.stringify(failures, null, 2), contentType: "application/json" });
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});

test("WCAG A/AA automated checks pass on representative desktop templates", async ({ page }, testInfo) => {
  testInfo.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const failures: unknown[] = [];
  for (const route of [
    "/", "/pricing", "/use-cases/clothes", "/blog", "/contact", "/terms", "/signup", "/login",
    "/forgot-password", "/reset-password?state=expired", "/verify-email?state=missing", "/onboarding",
    "/onboarding/payment", "/dashboard",
  ]) {
    await page.goto(route);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    if (results.violations.length > 0) {
      failures.push({
        route,
        violations: results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
        })),
      });
    }
  }
  await testInfo.attach("axe-desktop-results.json", { body: JSON.stringify(failures, null, 2), contentType: "application/json" });
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});
