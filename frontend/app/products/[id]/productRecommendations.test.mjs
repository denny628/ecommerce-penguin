import test from "node:test";
import assert from "node:assert/strict";

import { getRecommendedProducts } from "./productRecommendations.mjs";

test("ranks recommendations by tag, category, preorder, then in-stock", () => {
  const currentProduct = {
    productID: 1,
    tagID: 10,
    categoryID: 20,
    salesType: "InStock",
  };
  const products = [
    currentProduct,
    { productID: 2, tagID: 10, categoryID: 99, salesType: "InStock" },
    { productID: 3, tagID: 11, categoryID: 20, salesType: "InStock" },
    { productID: 4, tagID: 11, categoryID: 20, salesType: "PreOrder" },
    { productID: 5, tagID: 12, categoryID: 30, salesType: "PreOrder" },
    { productID: 6, tagID: 12, categoryID: 30, salesType: "InStock" },
  ];

  assert.deepEqual(
    getRecommendedProducts(products, currentProduct, 5).map((product) => product.productID),
    [2, 4, 3, 5, 6],
  );
});

test("excludes the current and inactive products and respects the limit", () => {
  const currentProduct = { productID: 1, tagID: null, categoryID: 20, salesType: "InStock" };
  const products = [
    currentProduct,
    { productID: 2, tagID: null, categoryID: 20, salesType: "PreOrder", isActive: false },
    { productID: 3, tagID: null, categoryID: 30, salesType: "PreOrder", isActive: true },
    { productID: 4, tagID: null, categoryID: 30, salesType: "InStock", isActive: true },
  ];

  assert.deepEqual(
    getRecommendedProducts(products, currentProduct, 1).map((product) => product.productID),
    [3],
  );
});
