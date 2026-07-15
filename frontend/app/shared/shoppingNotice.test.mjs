import test from "node:test";
import assert from "node:assert/strict";

import {
  SHOPPING_NOTICE_STORAGE_KEY,
  markShoppingNoticeConfirmed,
  shouldShowShoppingNotice,
} from "./shoppingNotice.mjs";

function createStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("shopping notice shows once per browser tab or session", () => {
  const storage = createStorage();

  assert.equal(shouldShowShoppingNotice(storage), true);

  markShoppingNoticeConfirmed(storage);

  assert.equal(storage.getItem(SHOPPING_NOTICE_STORAGE_KEY), "confirmed");
  assert.equal(shouldShowShoppingNotice(storage), false);
  assert.equal(shouldShowShoppingNotice(createStorage()), true);
});

test("shopping notice falls back to visible when storage is unavailable", () => {
  assert.equal(shouldShowShoppingNotice(undefined), true);
  assert.doesNotThrow(() => markShoppingNoticeConfirmed(undefined));
});
