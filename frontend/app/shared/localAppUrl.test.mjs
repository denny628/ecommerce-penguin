import test from "node:test";
import assert from "node:assert/strict";

import {
  getCanonicalLocalAppOrigin,
  getCanonicalLocalAppUrl,
} from "./localAppUrl.mjs";

test("rewrites 0.0.0.0 page URLs to localhost", () => {
  assert.equal(
    getCanonicalLocalAppUrl("http://0.0.0.0:3000/checkout?storeId=123#top"),
    "http://localhost:3000/checkout?storeId=123#top",
  );
});

test("returns empty URL when current page already uses a safe host", () => {
  assert.equal(getCanonicalLocalAppUrl("http://localhost:3000/checkout"), "");
});

test("rewrites 0.0.0.0 origins to localhost for external callbacks", () => {
  assert.equal(
    getCanonicalLocalAppOrigin("http://0.0.0.0:3000"),
    "http://localhost:3000",
  );
});
