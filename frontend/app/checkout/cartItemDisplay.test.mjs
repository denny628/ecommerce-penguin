import test from "node:test";
import assert from "node:assert/strict";

import { getCartItemDisplayName } from "./cartItemDisplay.mjs";

test("uses productName when checkout cart item provides it", () => {
  assert.equal(getCartItemDisplayName({ productName: "企鵝徽章", name: "備用名稱" }), "企鵝徽章");
});

test("falls back to backend cart name when productName is missing", () => {
  assert.equal(getCartItemDisplayName({ name: "連線吊飾" }), "連線吊飾");
});

test("returns stable fallback when cart item name is empty", () => {
  assert.equal(getCartItemDisplayName({ productName: "   ", name: "" }), "未知商品");
});
