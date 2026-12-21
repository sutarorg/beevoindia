import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET } from "../app/api/seller/[...path]/route";

const configKeys = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;

test("seller route fallback distinguishes unavailable analytics from unknown paths", async () => {
  const previous = Object.fromEntries(configKeys.map((key) => [key, process.env[key]]));
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const request = (path: string[]) => new NextRequest(`http://test.local/api/seller/${path.join("/")}`);
  const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
  try {
    for (const path of [["analytics", "traffic"], ["analytics", "conversion"]]) {
      const response = await GET(request(path), context(path));
      assert.equal(response.status, 503);
      assert.equal((await response.json()).code, "not_configured");
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    }
    for (const path of [["overview", "unknown"], ["subscription", "unknown"], ["analytics", "unknown"]]) {
      const response = await GET(request(path), context(path));
      assert.equal(response.status, 404);
      assert.equal((await response.json()).code, "not_found");
    }
  } finally {
    for (const key of configKeys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
