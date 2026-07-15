import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCategoryTagMenuItems,
  buildProductMenuItems,
  getActiveStorefrontProducts,
  getCategoryEnglishName,
  getWeightedHeroProductCandidates,
  normalizeStorefrontCategories,
  paginateProducts,
  pickHeroProducts,
} from "./homePagePresentation.mjs";

test("uses only active top-level product categories for storefront category controls", () => {
  const categories = [
    { categoryID: 1, name: "鞋款", isActive: true, parentCategoryID: null },
    { categoryID: 2, name: "鞋帶", isActive: true, parentCategoryID: 1 },
    { categoryID: 3, name: "停用分類", isActive: false, parentCategoryID: null },
    { categoryID: 4, name: "服飾", isActive: true },
  ];

  const storefrontCategories = normalizeStorefrontCategories(categories);
  const menuItems = buildProductMenuItems(storefrontCategories);

  assert.deepEqual(storefrontCategories, [
    { categoryID: 1, name: "鞋款", isActive: true, parentCategoryID: null },
    { categoryID: 4, name: "服飾", isActive: true },
  ]);
  assert.deepEqual(menuItems, [
    { categoryID: null, label: "全部商品" },
    { categoryID: 1, label: "鞋款" },
    { categoryID: 4, label: "服飾" },
  ]);
});

test("falls back to penguin storefront labels without legacy brand wording", () => {
  assert.equal(getCategoryEnglishName("未知分類", 0), "PENGUIN SELECT");
  assert.equal(getCategoryEnglishName("未知分類", 4), "PENGUIN PICK");
});

test("builds category dropdown children from active product tags inside each major category", () => {
  const categories = [
    { categoryID: 1, name: "鞋款" },
    { categoryID: 2, name: "服飾" },
  ];
  const products = [
    { productID: 1, categoryID: 1, tagID: 10, isActive: true },
    { productID: 2, categoryID: 1, tagID: 11, isActive: true },
    { productID: 3, categoryID: 1, tagID: 12, isActive: false },
    { productID: 4, categoryID: 2, tagID: 10, isActive: true },
  ];
  const tags = [
    { tagID: 10, name: "現貨", isActive: true },
    { tagID: 11, name: "雨天", isActive: true },
    { tagID: 12, name: "隱藏標籤", isActive: true },
  ];

  assert.deepEqual(buildCategoryTagMenuItems(categories, products, tags), [
    {
      categoryID: 1,
      label: "鞋款",
      tags: [
        { tagID: 10, label: "現貨" },
        { tagID: 11, label: "雨天" },
      ],
    },
    {
      categoryID: 2,
      label: "服飾",
      tags: [{ tagID: 10, label: "現貨" }],
    },
  ]);
});

test("hero candidates use active products with usable images and favor newer products", () => {
  const products = [
    { productID: 1, name: "舊商品", imageUrl: "/old.jpg", isActive: true, createdAt: "2026-07-01T10:00:00" },
    { productID: 2, name: "無照片", imageUrl: "📦", isActive: true, createdAt: "2026-07-05T10:00:00" },
    { productID: 3, name: "下架商品", imageUrl: "/inactive.jpg", isActive: false, createdAt: "2026-07-06T10:00:00" },
    { productID: 4, name: "新商品", imageUrl: "/new.jpg", isActive: true, createdAt: "2026-07-06T11:00:00" },
  ];

  assert.deepEqual(getActiveStorefrontProducts(products).map((product) => product.productID), [1, 2, 4]);
  assert.deepEqual(getWeightedHeroProductCandidates(products), [
    { product: products[3], weight: 2 },
    { product: products[0], weight: 1 },
  ]);
  assert.deepEqual(
    pickHeroProducts(products, { limit: 3, random: () => 0 }).map((product) => product.productID),
    [4, 1],
  );
});

test("paginates mobile products two at a time", () => {
  const products = [1, 2, 3, 4, 5].map((productID) => ({ productID }));

  assert.deepEqual(paginateProducts(products, 2, 2), {
    items: [products[2], products[3]],
    page: 2,
    totalPages: 3,
  });
});

test("clamps the mobile product page when filtered results shrink", () => {
  const products = [{ productID: 1 }, { productID: 2 }, { productID: 3 }];

  assert.deepEqual(paginateProducts(products, 99, 2), {
    items: [products[2]],
    page: 2,
    totalPages: 2,
  });
  assert.deepEqual(paginateProducts([], 3, 2), {
    items: [],
    page: 1,
    totalPages: 1,
  });
});
