import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sellerDashboardRoutes } from "@/lib/seller/routes";

export const dashboardRoutes = sellerDashboardRoutes.map(({ path: route }) => {
  const concrete = route.replaceAll("[id]", "example");
  return concrete === "/dashboard/subscription/payment" ? `${concrete}?plan=month` : concrete;
});

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test("all 35 dashboard routes have one H1 and no 320px overflow", async ({ page }, testInfo) => {
  testInfo.setTimeout(300_000);
  await page.setViewportSize({ width: 320, height: 800 });
  for (const route of dashboardRoutes) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1"), route).toHaveCount(1);
    const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    expect(dimensions.scrollWidth, `${route} overflows at 320px`).toBeLessThanOrEqual(dimensions.width);
  }
});

test("mobile seller drawer supports Escape, focus return, and close-after-navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  const open = page.getByRole("button", { name: "Open seller navigation" });
  await open.click();
  const drawer = page.getByRole("dialog", { name: "Seller navigation drawer" });
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  await drawer.getByRole("link", { name: "Orders", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/orders$/);
  await expect(page.getByRole("dialog", { name: "Seller navigation drawer" })).toHaveCount(0);
});

test("desktop seller sidebar collapses and restores accessibly", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  const collapse = page.getByRole("button", { name: "Collapse seller sidebar" });
  await collapse.click();
  const expand = page.getByRole("button", { name: "Expand seller sidebar" });
  await expect(expand).toBeVisible();
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expand.click();
  await expect(page.getByRole("button", { name: "Collapse seller sidebar" })).toBeVisible();
});

test("failed product draft save preserves entered information", async ({ page }) => {
  await page.goto("/dashboard/products/new");
  await page.getByLabel("Product name").fill("Draft kurta");
  await page.getByRole("spinbutton", { name: "Price (INR)", exact: true }).fill("899");
  await page.getByLabel("Description", { exact: true }).fill("Entered details must survive a failed save.");
  await page.getByRole("button", { name: "Save core draft" }).click();
  await expect(page.getByText("Not saved.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Product name")).toHaveValue("Draft kurta");
  await expect(page.getByRole("spinbutton", { name: "Price (INR)", exact: true })).toHaveValue("899");
  await expect(page.getByText("The server confirmed this change.")).toHaveCount(0);
});

test("dashboard routes pass automated WCAG checks at mobile and representative desktop sizes", async ({ page }, testInfo) => {
  testInfo.setTimeout(420_000);
  const failures: unknown[] = [];
  for (const viewport of [{ name: "mobile", width: 390, height: 844 }, { name: "desktop", width: 1440, height: 900 }]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const routes = viewport.name === "mobile" ? dashboardRoutes : dashboardRoutes.filter((route) => ["/dashboard", "/dashboard/orders", "/dashboard/products/new", "/dashboard/store", "/dashboard/analytics", "/dashboard/subscription/plans", "/dashboard/account"].includes(route));
    for (const route of routes) {
      await page.goto(route);
      const results = await new AxeBuilder({ page }).withTags(axeTags).analyze();
      if (results.violations.length) failures.push({ viewport: viewport.name, route, violations: results.violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })) });
    }
  }
  await testInfo.attach("dashboard-axe-results.json", { body: JSON.stringify(failures, null, 2), contentType: "application/json" });
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});

test("capture every dashboard route at mobile, tablet, and desktop", async ({ page }, testInfo) => {
  testInfo.setTimeout(900_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const route of dashboardRoutes) {
      await page.goto(route, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      const name = route.replace(/^\/dashboard\/?/, "") || "overview";
      const directory = path.join("qa", "screenshots", "dashboard", viewport.name, name.replace(/[^a-z0-9]+/gi, "-"));
      await mkdir(directory, { recursive: true });
      await page.screenshot({ path: path.join(directory, "viewport.jpg"), type: "jpeg", quality: 72, animations: "disabled" });
      await page.screenshot({ path: path.join(directory, "full-page.jpg"), type: "jpeg", quality: 72, fullPage: true, animations: "disabled" });
      const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
      expect(dimensions.scrollWidth, `${route} overflows at ${viewport.name}`).toBeLessThanOrEqual(dimensions.width);
      console.log(`captured dashboard ${viewport.name} ${route}`);
    }
  }
});
