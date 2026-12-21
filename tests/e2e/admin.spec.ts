import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

function adminRequests(requests: { method: string; path: string }[], request: { method: () => string; url: () => string }) {
  const url = new URL(request.url());
  if (url.pathname.startsWith("/api/admin/")) requests.push({ method: request.method(), path: url.pathname });
}

test("admin login makes no admin API request before a session", async ({ page }) => {
  const requests: { method: string; path: string }[] = [];
  page.on("request", (request) => adminRequests(requests, request));
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Sign in to the admin workspace" })).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: "Sign in to admin" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  expect(requests).toEqual([]);
});

test("admin login uses the real disconnected boundary without account enumeration", async ({ page }) => {
  const requests: { method: string; path: string }[] = [];
  page.on("request", (request) => adminRequests(requests, request));
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  await page.locator("#email").fill("invalid@example.com");
  await page.locator("#password").fill("not-a-real-password");
  await page.getByRole("button", { name: "Sign in to admin" }).click();
  await expect(page.getByText("The secure admin service is temporarily unavailable.")).toBeVisible();
  expect(requests).toEqual([{ method: "POST", path: "/api/admin/login" }]);
  await expect(page.getByText("invalid@example.com")).toHaveCount(0);
});

test("admin protected route denies by default without requesting operational data", async ({ page }) => {
  const requests: { method: string; path: string }[] = [];
  page.on("request", (request) => adminRequests(requests, request));
  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Admin access is temporarily unavailable" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Return to admin login" })).toHaveAttribute("href", "/admin/login?next=/admin");
  expect(requests).toEqual([]);
});

test("admin disconnected pages pass axe and reflow at required widths", async ({ browser }) => {
  for (const width of [390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 } });
    const page = await context.newPage();
    for (const path of ["/admin/login", "/admin"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations).toEqual([]);
    }
    await context.close();
  }
});
