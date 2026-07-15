import test from "node:test";
import assert from "node:assert/strict";

import {
  getAvailableColors,
  getAvailableSizes,
  getNextSelection,
  getSelectedVariantStock,
  isProductSoldOut,
} from "./inventorySelection.mjs";

const mixedVariants = [
  { size: "S", color: "黑", stock: 0 },
  { size: "M", color: "黑", stock: 2 },
  { size: "M", color: "白", stock: 0 },
  { size: "L", color: "白", stock: 5 },
];

test("only exposes size and color choices that have stock", () => {
  assert.deepEqual(getAvailableSizes(mixedVariants), ["M", "L"]);
  assert.deepEqual(getAvailableColors(mixedVariants), ["黑", "白"]);
});

test("selects an in-stock combination and switches the paired option when required", () => {
  assert.deepEqual(getNextSelection(mixedVariants), { size: "M", color: "黑" });
  assert.deepEqual(
    getNextSelection(mixedVariants, {
      size: "L",
      color: "黑",
      changedDimension: "size",
    }),
    { size: "L", color: "白" },
  );
});

test("reports the selected SKU stock and only marks fully unavailable products as sold out", () => {
  assert.equal(getSelectedVariantStock(mixedVariants, "M", "黑"), 2);
  assert.equal(getSelectedVariantStock(mixedVariants, "S", "黑"), 0);
  assert.equal(isProductSoldOut(mixedVariants), false);
  assert.equal(isProductSoldOut([{ size: "M", color: "黑", stock: 0 }]), true);
  assert.equal(isProductSoldOut([]), true);
});
