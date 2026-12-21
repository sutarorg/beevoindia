import assert from "node:assert/strict";
import test from "node:test";
import { articles, articlePlainText } from "../lib/blog";
import { faqGroups } from "../lib/content";
import { submitContactMessage } from "../lib/integrations/contact";
import { legalDocuments } from "../lib/legal";
import { plans, planFeatures } from "../lib/site";
import { useCases } from "../lib/use-cases";
import { readingTime } from "../lib/utils";
import sitemap from "../app/sitemap";

test("fixed plan configuration matches the product truth", () => {
  assert.deepEqual(plans.map((plan) => [plan.term, plan.price]), [["1 month", 299], ["3 months", 799], ["12 months", 2499]]);
  assert.equal(planFeatures.length, 8);
  assert.ok(plans.every((plan) => plan.price > 0));
});

test("use cases cover four physical-product audiences with substantial unique content", () => {
  assert.deepEqual(useCases.map((item) => item.slug), ["clothes", "jewellery", "instagram-sellers", "small-business"]);
  assert.equal(new Set(useCases.map((item) => item.heroTitle)).size, 4);
  for (const item of useCases) {
    assert.ok(item.painPoints.length >= 3);
    assert.ok(item.catalogue.length >= 3);
    assert.ok(item.whatsappSteps.length >= 3);
    assert.ok(item.gettingStarted.length >= 4);
    assert.ok(item.faqs.length >= 4);
  }
});

test("articles have valid related links and reading time based on actual text", () => {
  assert.equal(articles.length, 6);
  const slugs = new Set(articles.map((article) => article.slug));
  for (const article of articles) {
    assert.equal(article.publishedAt, undefined, `${article.slug} has an unverified publication date`);
    assert.equal(article.updatedAt, undefined, `${article.slug} has an unverified update date`);
    assert.ok(readingTime(articlePlainText(article)) >= 2);
    for (const related of article.relatedSlugs) assert.ok(slugs.has(related), `${article.slug} has invalid related slug ${related}`);
  }
});

test("FAQ and legal content cover all requested groups", () => {
  assert.deepEqual(faqGroups.map((group) => group.id), ["getting-started", "products", "orders-whatsapp", "plans-payments", "store-management", "account-security"]);
  assert.deepEqual(legalDocuments.map((document) => document.slug), ["terms", "privacy", "refund-policy", "acceptable-use"]);
  for (const document of legalDocuments) assert.ok(document.sections.length >= 7);
  assert.match(legalDocuments.find((document) => document.slug === "privacy")?.sections.find((section) => section.id === "dpdp-commencement")?.paragraphs.join(" ") ?? "", /13 May 2027/);
});

test("contact boundary reports acceptance only after a real server response", async (t) => {
  let mode: "network" | "unavailable" | "accepted" = "network";
  t.mock.method(globalThis, "fetch", async () => {
    if (mode === "network") throw new Error("offline");
    const body = mode === "accepted" ? { ok: true, data: { accepted: true } } : { ok: false, code: "not_configured", message: "Not connected" };
    return new Response(JSON.stringify(body), { status: mode === "accepted" ? 201 : 503, headers: { "Content-Type": "application/json" } });
  });
  const input = { name: "Test", email: "test@example.com", category: "General question", message: "A valid test message" };
  const offline = await submitContactMessage(input);
  assert.equal(offline.ok, false);
  assert.equal(offline.reason, "network");
  mode = "unavailable";
  const unavailable = await submitContactMessage(input);
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.reason, "not_configured");
  mode = "accepted";
  assert.deepEqual(await submitContactMessage(input), { ok: true, accepted: true });
});

test("sitemap excludes auth, legacy digital products, and private routes", () => {
  const urls = sitemap().map((entry) => entry.url);
  assert.ok(urls.includes("https://beevo.in"));
  assert.ok(!urls.some((url) => url.includes("/signup") || url.includes("/login") || url.includes("/admin") || url.includes("digital-products") || url.includes("/api/")));
});
