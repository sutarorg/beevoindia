import { expect, test } from "@playwright/test";

const indexableRoutes = [
  "/", "/about", "/features", "/how-it-works", "/pricing", "/use-cases",
  "/use-cases/clothes", "/use-cases/jewellery", "/use-cases/instagram-sellers", "/use-cases/small-business",
  "/blog", "/blog/product-photography-indian-sellers", "/blog/whatsapp-order-requests-without-confusion",
  "/blog/stock-and-variants-for-small-catalogues", "/blog/launch-your-first-online-store",
  "/blog/pricing-physical-products-in-india", "/blog/catalogue-copy-that-helps-customers-choose",
  "/faq", "/contact", "/terms", "/privacy", "/refund-policy", "/acceptable-use",
];

test("indexable routes have canonical, unique metadata and resolvable social images", async ({ page, request }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const socialImages = new Set<string>();
  for (const route of indexableRoutes) {
    await page.goto(route);
    const metadata = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") ?? "",
      ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "",
      ogImageWidth: document.querySelector('meta[property="og:image:width"]')?.getAttribute("content") ?? "",
      ogImageHeight: document.querySelector('meta[property="og:image:height"]')?.getAttribute("content") ?? "",
      ogImageAlt: document.querySelector('meta[property="og:image:alt"]')?.getAttribute("content") ?? "",
      ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute("content") ?? "",
      twitterCard: document.querySelector('meta[name="twitter:card"]')?.getAttribute("content") ?? "",
      twitterImage: document.querySelector('meta[name="twitter:image"]')?.getAttribute("content") ?? "",
    }));
    expect(metadata.title, route).toBeTruthy();
    expect(metadata.description, route).toBeTruthy();
    expect(metadata.ogTitle, route).toBeTruthy();
    expect(metadata.canonical, route).toBe(route === "/" ? "https://beevo.in" : `https://beevo.in${route}`);
    expect(metadata.canonical, route).not.toContain("#");
    expect(metadata.ogImage, route).toMatch(/^https:\/\/beevo\.in\/images\/og-[a-z0-9-]+\.webp$/);
    expect(metadata.ogImageWidth, route).toBe("1200");
    expect(metadata.ogImageHeight, route).toBe("630");
    expect(metadata.ogImageAlt, route).toBeTruthy();
    expect(metadata.ogUrl, route).toBe(metadata.canonical);
    expect(metadata.twitterCard, route).toBe("summary_large_image");
    expect(metadata.twitterImage, route).toBe(metadata.ogImage);
    expect(titles.has(metadata.title), `duplicate title for ${route}`).toBe(false);
    expect(descriptions.has(metadata.description), `duplicate description for ${route}`).toBe(false);
    titles.add(metadata.title);
    descriptions.add(metadata.description);
    socialImages.add(metadata.ogImage);
  }
  for (const image of socialImages) {
    const response = await request.get(new URL(image).pathname);
    expect(response.status(), image).toBe(200);
  }
});

test("sitemap and robots use only canonical public URLs", async ({ request }) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.status()).toBe(200);
  const sitemap = await sitemapResponse.text();
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  expect(urls.length).toBe(indexableRoutes.length);
  for (const url of urls) {
    expect(url).not.toMatch(/\/signup|\/login|\/admin|digital-products|\/api\//);
    const path = new URL(url).pathname;
    expect(indexableRoutes).toContain(path);
    expect(url).toBe(path === "/" ? "https://beevo.in" : `https://beevo.in${path}`);
  }
  const robotsResponse = await request.get("/robots.txt");
  expect(robotsResponse.status()).toBe(200);
  const robots = await robotsResponse.text();
  expect(robots).toContain("https://beevo.in/sitemap.xml");
  expect(robots).toContain("Disallow: /signup");
  expect(robots).toContain("Disallow: /login");
  expect(robots).toContain("Disallow: /admin");
});

test("article JSON-LD does not invent unverified dates or authors", async ({ page }) => {
  await page.goto("/blog/product-photography-indian-sellers");
  const data = await page.evaluate(() => {
    const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
    return scripts.map((script) => script.textContent ? JSON.parse(script.textContent) : null);
  });
  const article = data.find((item) => item?.["@type"] === "BlogPosting");
  expect(article).toBeTruthy();
  expect(article.datePublished).toBeUndefined();
  expect(article.dateModified).toBeUndefined();
  expect(article.author).toBeUndefined();
  const byline = await page.locator(".article-byline").innerText();
  expect(byline).not.toContain("Published");
  await expect(page.getByText("BEEVO seller guide", { exact: true })).toBeVisible();
});
