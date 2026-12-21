import { test } from "@playwright/test";
import { SHOWCASE_STORES } from "../../lib/store/showcase";
import { cartStorageKey } from "../../lib/store/cart";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

const TOKEN = "screenshot-token-12345678901234567890";

for (const store of SHOWCASE_STORES) {
  test(`storefront full-page captures ${store.slug}`, async ({ page }, testInfo) => {
    test.skip(!process.env.STOREFRONT_CAPTURES, "Set STOREFRONT_CAPTURES=1 to generate the storefront capture set");
    testInfo.setTimeout(600_000);
    const collection = store.collections[0];
    const product = store.products[0];
    const variant = product.variants[0];
    const routes = [
      { name: "store", path: `/store/${store.slug}` },
      { name: "collection", path: `/store/${store.slug}/collection/${collection.slug}` },
      { name: "product", path: `/store/${store.slug}/product/${product.slug}` },
      { name: "cart", path: `/store/${store.slug}/cart` },
      { name: "checkout", path: `/store/${store.slug}/checkout` },
      // The real disconnected API renders an honest error, never a fabricated receipt.
      { name: "confirmation", path: `/store/${store.slug}/order/${TOKEN}?reference=BEV-AAAAAAAAAAAA` },
      { name: "tracking", path: `/store/${store.slug}/track` },
    ];
    const snapshot = {
      version: 1 as const,
      storeSlug: store.slug,
      items: [{
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        variantId: variant.id,
        variantLabel: variant.label,
        image: product.images[0] ?? null,
        quantity: 1,
        priceMinor: variant.priceMinor,
        serverBacked: false,
      }],
    };
    for (const viewport of VIEWPORTS) {
      const capturePage = await page.context().newPage();
      await capturePage.setViewportSize({ width: viewport.width, height: viewport.height });
      await capturePage.addInitScript(({ key, value }) => {
        window.localStorage.setItem(key, JSON.stringify(value));
      }, { key: cartStorageKey(store.slug), value: snapshot });
      for (const route of routes) {
        await capturePage.goto(`http://127.0.0.1:3000${route.path}`, { waitUntil: "networkidle" });
        await capturePage.evaluate(() => window.scrollTo(0, 0));
        await capturePage.waitForTimeout(100);
        const path = `qa/screenshots/storefront/${store.slug}-${route.name}-${viewport.name}.png`;
        await capturePage.screenshot({ path, fullPage: true, animations: "disabled" });
      }
      await capturePage.close();
    }
  });
}
