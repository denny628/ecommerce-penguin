import test from "node:test";
import assert from "node:assert/strict";

import { buildSearchQuery } from "./searchQuery.mjs";

test("encodes special characters without creating extra query parameters", () => {
  const query = buildSearchQuery({
    categoryID: 0,
    tagID: 0,
    name: "鞋&包#限定=1",
  });
  const params = new URLSearchParams(query);

  assert.equal(params.get("categoryID"), "0");
  assert.equal(params.get("tagID"), "0");
  assert.equal(params.get("name"), "鞋&包#限定=1");
  assert.deepEqual([...params.keys()], ["categoryID", "tagID", "name"]);
});

test("normalizes nullish search values to empty strings", () => {
  const params = new URLSearchParams(
    buildSearchQuery({ keyword: undefined, name: null }),
  );

  assert.equal(params.get("keyword"), "");
  assert.equal(params.get("name"), "");
});
