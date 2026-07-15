import test from "node:test";
import assert from "node:assert/strict";

import {
  createPageShowRefreshHandler,
  registerPageShowRefresh,
} from "./pageLifecycleRefresh.mjs";

test("refreshes data when browser restores a page from back-forward cache", () => {
  let refreshCount = 0;
  const handler = createPageShowRefreshHandler(() => {
    refreshCount += 1;
  });

  handler({ persisted: true });

  assert.equal(refreshCount, 1);
});

test("does not refresh on a normal first page show", () => {
  let refreshCount = 0;
  const handler = createPageShowRefreshHandler(() => {
    refreshCount += 1;
  });

  handler({ persisted: false });

  assert.equal(refreshCount, 0);
});

test("registers and cleans up the pageshow listener", () => {
  const listeners = new Map();
  const target = {
    addEventListener(eventName, listener) {
      listeners.set(eventName, listener);
    },
    removeEventListener(eventName, listener) {
      if (listeners.get(eventName) === listener) {
        listeners.delete(eventName);
      }
    },
  };

  const cleanup = registerPageShowRefresh(target, () => {});

  assert.equal(typeof listeners.get("pageshow"), "function");
  cleanup();
  assert.equal(listeners.has("pageshow"), false);
});
