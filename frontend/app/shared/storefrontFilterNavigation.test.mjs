import test from "node:test";
import assert from "node:assert/strict";

let filterNavigation = {};

try {
  filterNavigation = await import("./storefrontFilterNavigation.mjs");
} catch {
  // The first TDD run intentionally reaches this branch before the module exists.
}

test("builds a storefront URL that preserves category and tag filters", () => {
  assert.equal(typeof filterNavigation.buildStorefrontFilterUrl, "function");
  assert.equal(
    filterNavigation.buildStorefrontFilterUrl(12, 34),
    "/?categoryID=12&tagID=34#product-section",
  );
  assert.equal(
    filterNavigation.buildStorefrontFilterUrl(12, null),
    "/?categoryID=12#product-section",
  );
  assert.equal(
    filterNavigation.buildStorefrontFilterUrl(null, null),
    "/#product-section",
  );
});

test("reads valid storefront filters and ignores invalid URL values", () => {
  assert.equal(typeof filterNavigation.readStorefrontFilterParams, "function");
  assert.deepEqual(
    filterNavigation.readStorefrontFilterParams("?categoryID=12&tagID=34"),
    { categoryID: 12, tagID: 34 },
  );
  assert.deepEqual(
    filterNavigation.readStorefrontFilterParams("?categoryID=bad&tagID=-1"),
    { categoryID: null, tagID: null },
  );
});
