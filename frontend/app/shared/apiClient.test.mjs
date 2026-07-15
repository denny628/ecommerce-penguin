import test from "node:test";
import assert from "node:assert/strict";

import { apiFetch, apiUrl } from "./apiClient.mjs";

test("apiUrl joins one configured API base URL with relative paths", () => {
  assert.equal(apiUrl("/api/products", "https://api.example.com/"), "https://api.example.com/api/products");
  assert.equal(apiUrl("https://cdn.example.com/item.jpg", "https://api.example.com"), "https://cdn.example.com/item.jpg");
});

test("apiFetch always includes the HttpOnly session cookie", async () => {
  const calls = [];
  await apiFetch("/api/auth/me", {}, async (url, options) => {
    calls.push({ url, options });
    return { ok: true };
  }, "https://api.example.com");

  assert.equal(calls[0].url, "https://api.example.com/api/auth/me");
  assert.equal(calls[0].options.credentials, "include");
});
