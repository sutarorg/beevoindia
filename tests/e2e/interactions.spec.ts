import { expect, test } from "@playwright/test";

const publicRoutes = [
  "/", "/about", "/features", "/how-it-works", "/pricing", "/use-cases",
  "/use-cases/clothes", "/use-cases/jewellery", "/use-cases/instagram-sellers", "/use-cases/small-business",
  "/blog", "/blog/product-photography-indian-sellers", "/blog/whatsapp-order-requests-without-confusion",
  "/blog/stock-and-variants-for-small-catalogues", "/blog/launch-your-first-online-store",
  "/blog/pricing-physical-products-in-india", "/blog/catalogue-copy-that-helps-customers-choose",
  "/faq", "/contact", "/terms", "/privacy", "/refund-policy", "/acceptable-use", "/signup", "/login",
  "/forgot-password", "/reset-password?state=expired", "/verify-email?state=missing", "/onboarding",
  "/onboarding/payment", "/dashboard",
];

test("mobile navigation opens, closes with Escape, and reaches a real route", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open navigation menu" });
  await toggle.click();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toHaveCount(0);
  await toggle.click();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Features", exact: true }).click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(page.locator("h1")).toBeVisible();
});

test("desktop Resources dropdown supports keyboard disclosure and Escape focus return", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Resources", exact: true });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#resources-dropdown")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator("#resources-dropdown").getByRole("link", { name: "Seller guides" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator("#resources-dropdown").getByRole("link", { name: "FAQs", exact: true }).click();
  await expect(page).toHaveURL(/\/faq$/);
});

test("skip link is the first keyboard stop and reaches main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("FAQ accordions expose state and expand/collapse controls work", async ({ page }) => {
  await page.goto("/faq");
  const first = page.locator(".faq-question").first();
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".faq-answer").first()).toBeVisible();
  await page.getByRole("button", { name: "Expand all" }).click();
  const questions = page.locator(".faq-question");
  for (let index = 0; index < await questions.count(); index += 1) await expect(questions.nth(index)).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(page.locator(".faq-answer:visible")).toHaveCount(0);
});

test("blog search, category filter, and empty state are functional", async ({ page }) => {
  await page.goto("/blog");
  await page.getByLabel("Search seller guides").fill("stock");
  await expect(page.locator(".blog-card")).toHaveCount(1);
  await page.getByLabel("Category").selectOption({ label: "Pricing & trust" });
  await expect(page.getByRole("heading", { name: "No guides match that search" })).toBeVisible();
  await page.getByRole("button", { name: "Show all guides" }).click();
  await expect(page.locator(".blog-card")).toHaveCount(6);
});

test("contact validation is real and a failed submission never fakes success", async ({ page }) => {
  let submissions = 0;
  await page.route("**/api/contact", async (route) => {
    submissions += 1;
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toMatchObject({ name: "Asha Seller", email: "asha@example.com" });
    await route.fulfill({ status: 503, json: { ok: false, code: "not_configured", message: "This secure service is not connected yet. No account, store, or payment change was made." } });
  });
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter your name using at least 2 characters.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address, like name@example.com.")).toBeVisible();
  expect(submissions).toBe(0);
  await page.getByLabel("Name").fill("Asha Seller");
  await page.getByLabel("Email").fill("asha@example.com");
  const message = "I need help setting up my physical clothing catalogue and variants.";
  await page.getByLabel("Message").fill(message);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("This secure service is not connected yet.");
  await expect(page.getByLabel("Message")).toHaveValue(message);
  await expect(page.getByText(/accepted\. BEEVO will use/)).toHaveCount(0);
  expect(submissions).toBe(1);
});

test("legal contents link updates the section and active state", async ({ page }) => {
  await page.goto("/terms");
  await page.locator(".legal-toc").getByRole("link", { name: /Fixed subscription terms/ }).click();
  await expect(page).toHaveURL(/#subscriptions$/);
  await expect(page.locator("#subscriptions")).toBeVisible();
  await expect(page.locator(".legal-toc-active")).toHaveAttribute("href", "#subscriptions");
});

test("legacy digital-products route is a permanent redirect", async ({ request }) => {
  const response = await request.get("/use-cases/digital-products", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/use-cases/small-business");
});

test("all rendered routes have one H1 and no horizontal overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const route of publicRoutes) {
    await page.goto(route);
    await expect(page.locator("h1")).toHaveCount(1);
    const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    expect(dimensions.scrollWidth, `${route} overflows at 320px`).toBeLessThanOrEqual(dimensions.width);
  }
});

test("internal links are meaningful and resolve without dead hash links", async ({ page, request }) => {
  const links = new Set<string>();
  for (const route of publicRoutes) {
    await page.goto(route);
    const hrefs = await page.locator("a[href]").evaluateAll((elements) => elements.map((element) => element.getAttribute("href") ?? ""));
    for (const href of hrefs) {
      expect(href, `empty or placeholder link on ${route}`).not.toBe("");
      expect(href, `placeholder hash link on ${route}`).not.toBe("#");
      if (href.startsWith("/") && !href.startsWith("//")) links.add(href.split("#")[0]);
    }
  }
  for (const href of links) {
    if (!href) continue;
    const response = await request.get(href);
    expect(response.status(), `${href} returned ${response.status()}`).toBeLessThan(400);
  }
});
