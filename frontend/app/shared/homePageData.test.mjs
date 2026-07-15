import test from "node:test";
import assert from "node:assert/strict";

import { refreshHomePageData } from "./homePageData.mjs";

test("loads storefront products without waiting for cart data", async () => {
  const loadingStates = [];
  let isLoggedIn = false;
  let categories = [];
  let products = [];
  let tags = [];
  let cartItems = ["unchanged"];

  await refreshHomePageData({
    session: { userID: 1, role: "Buyer" },
    fetchCartItems: () => new Promise(() => {}),
    fetchCategories: async () => [{ categoryID: 1, name: "現場連線" }],
    fetchProducts: async () => [{ productID: 7, categoryID: 1, name: "小隊外套" }],
    fetchTags: async () => [{ tagID: 3, name: "現貨", isActive: true }],
    setIsLoggedIn: (value) => {
      isLoggedIn = value;
    },
    setCategories: (value) => {
      categories = value;
    },
    setProducts: (value) => {
      products = value;
    },
    setTags: (value) => {
      tags = value;
    },
    setCartItems: (value) => {
      cartItems = value;
    },
    setLoading: (value) => {
      loadingStates.push(value);
    },
    onError: () => {},
  });

  assert.equal(isLoggedIn, true);
  assert.deepEqual(categories, [{ categoryID: 1, name: "現場連線" }]);
  assert.deepEqual(products, [{ productID: 7, categoryID: 1, name: "小隊外套" }]);
  assert.deepEqual(tags, [{ tagID: 3, name: "現貨", isActive: true }]);
  assert.deepEqual(cartItems, ["unchanged"]);
  assert.deepEqual(loadingStates, [true, false]);
});

test("clears cart state when no backend session exists", async () => {
  let cartItems = ["old cart"];

  await refreshHomePageData({
    session: null,
    fetchCartItems: async () => ["unused"],
    fetchCategories: async () => [],
    fetchProducts: async () => [],
    setIsLoggedIn: () => {},
    setCategories: () => {},
    setProducts: () => {},
    setCartItems: (value) => {
      cartItems = value;
    },
    setLoading: () => {},
    onError: () => {},
  });

  assert.deepEqual(cartItems, []);
});
