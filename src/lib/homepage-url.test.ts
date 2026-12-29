import { test } from "node:test";
import assert from "node:assert/strict";
import { homepageRedirect } from "./homepage-url";

test("The published link with an invisible word joiner returns to the homepage", () => {
  assert.equal(homepageRedirect("https://zambia-talent-connect.lovable.app/%E2%81%A0", "GET"), "/");
});
test("Repair preserves homepage search parameters and works for HEAD", () => {
  assert.equal(homepageRedirect("https://zambia-talent-connect.lovable.app/%E2%80%8B?view=workers", "HEAD"), "/?view=workers");
});
test("The correct homepage and existing routes are unchanged", () => {
  for (const path of ["/", "/auth", "/dashboard", "/worker/3b10e5d1-1e6d-4065-acb3-16502133ab9f", "/zambia-talent-connect/"]) {
    assert.equal(homepageRedirect(`https://zambia-talent-connect.lovable.app${path}`, "GET"), null);
  }
});
test("Genuine missing pages, malformed encodings and writes are not redirected", () => {
  for (const path of ["/missing", "/missing%E2%81%A0", "/%ZZ", "/%E2%81%A0//example.com"]) {
    assert.equal(homepageRedirect(`https://zambia-talent-connect.lovable.app${path}`, "GET"), null);
  }
  assert.equal(homepageRedirect("https://zambia-talent-connect.lovable.app/%E2%81%A0", "POST"), null);
});