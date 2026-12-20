import { expect, test, type Route } from "@playwright/test";

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

test("an incomplete product confirmation preserves entries and never claims success", async ({ page }) => {
  await page.route("**/api/seller/products", async (route) => {
    if (route.request().method() === "POST") await fulfillJson(route, { ok: true, data: {} });
    else await fulfillJson(route, { ok: false, code: "not_configured", message: "Seller API is not connected." }, 503);
  });
  await page.goto("/dashboard/products/new");
  await page.getByLabel("Product name").fill("Draft kurta");
  await page.getByRole("spinbutton", { name: "Price (INR)", exact: true }).fill("899");
  await page.getByRole("button", { name: "Save core draft" }).click();
  await expect(page.getByText("Not saved.", { exact: false })).toBeVisible();
  await expect(page.getByText("The server confirmed this change.")).toHaveCount(0);
  await expect(page.getByLabel("Product name")).toHaveValue("Draft kurta");
  await expect(page.getByRole("spinbutton", { name: "Price (INR)", exact: true })).toHaveValue("899");
});

test("discount rules require bounded targets and a positive usage limit", async ({ page }) => {
  await page.goto("/dashboard/discounts/new");
  await page.getByLabel("Code").fill("BOUNDED");
  await page.getByLabel("Internal name").fill("Bounded test rule");
  await page.getByLabel("Starts at").fill("2026-12-01T10:00");
  await page.getByLabel("Ends at").fill("2026-12-31T10:00");
  await page.getByLabel("Usage limit").fill("2");
  await page.locator("form").evaluate((form) => { (form as HTMLFormElement).noValidate = true; });
  await page.getByRole("button", { name: "Save discount" }).click();
  await expect(page.getByText(/Enter at least one existing product ID/)).toBeVisible();
  await page.getByLabel("Target product IDs").fill("product-1");
  await page.getByLabel("Usage limit").fill("");
  await page.getByRole("button", { name: "Save discount" }).click();
  await expect(page.getByText(/positive whole-number usage limit/)).toBeVisible();
  await expect(page.getByText("The server confirmed this change.")).toHaveCount(0);
});

test("a confirmed order transition refreshes the record and next valid statuses", async ({ page }) => {
  const order = {
    id: "example", reference: "ORD-1", customerName: "Test Customer", phone: "+919999999999", email: null,
    deliveryAddress: "Test address", notes: "", itemCount: 1, requestedTotal: 100, createdAt: "2026-12-01T10:00:00Z",
    status: "new", sellerReportedAmount: 0, outstandingBalance: 100,
    items: [{ id: "item-1", productId: "product-1", productName: "Test product", variantId: null, variantLabel: null, quantity: 1, unitPrice: 100, lineTotal: 100, imageUrl: null }],
    statusHistory: [{ id: "event-1", status: "new", note: "Received", createdAt: "2026-12-01T10:00:00Z" }], payments: [],
  };
  let currentStatus = "new";
  let reads = 0;
  await page.route("**/api/seller/orders/example**", async (route) => {
    const request = route.request();
    if (request.method() === "PATCH" && new URL(request.url()).pathname.endsWith("/status")) {
      const body = JSON.parse(request.postData() ?? "{}") as { status: string };
      currentStatus = body.status;
      await fulfillJson(route, { ok: true, data: { ...order, status: currentStatus } });
      return;
    }
    reads += 1;
    await fulfillJson(route, { ok: true, data: { ...order, status: currentStatus } });
  });
  await page.goto("/dashboard/orders/example/edit");
  await expect(page.getByRole("heading", { name: "Edit ORD-1" })).toBeVisible();
  await page.getByLabel("New status").selectOption("confirmed");
  await page.getByRole("button", { name: "Save status" }).click();
  await expect.poll(() => reads).toBe(2);
  await expect(page.getByLabel("New status")).toHaveValue("processing");
});

test("a local store logo preview is not sent as a saved media URL", async ({ page }) => {
  let payload: Record<string, unknown> = {};
  await page.route("**/api/seller/store", async (route) => {
    if (route.request().method() === "PUT") {
      payload = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
      await fulfillJson(route, { ok: false, code: "service_unavailable", message: "Test save was not confirmed." }, 503);
    } else {
      await fulfillJson(route, { ok: true, data: null });
    }
  });
  await page.goto("/dashboard/store/branding");
  await page.locator("#store-logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from("test-image") });
  await expect(page.getByText(/This is a local preview only/)).toBeVisible();
  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.getByText("Not saved.", { exact: false })).toBeVisible();
  expect(payload.logoUrl).toBeNull();
});
