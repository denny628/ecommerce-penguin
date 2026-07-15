import test from "node:test";
import assert from "node:assert/strict";

import { completeGoogleLogin } from "./googleLoginFlow.mjs";

test("completeGoogleLogin relies on the HttpOnly backend session and redirects home", async () => {
  const fetchCalls = [];
  let redirectedTo = "";

  const result = await completeGoogleLogin({
    credential: "google-id-token",
    apiBaseUrl: "http://api.example",
    fetcher: async (url, options) => {
      fetchCalls.push({ url, options });

      return {
        ok: true,
        async json() {
          return {
            token: "backend-jwt",
            user: {
              userID: 12,
              email: "buyer@example.com",
              fullName: "Penguin Buyer",
              role: "Buyer",
            },
          };
        },
      };
    },
    redirect: (path) => {
      redirectedTo = path;
    },
  });

  assert.equal(fetchCalls[0].url, "http://api.example/api/auth/google-login");
  assert.equal(fetchCalls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(fetchCalls[0].options.body), { idToken: "google-id-token" });
  assert.equal(fetchCalls[0].options.credentials, "include");
  assert.equal(redirectedTo, "/");
  assert.deepEqual(result, { ok: true });
});

test("completeGoogleLogin does not redirect when backend verification fails", async () => {
  let redirectedTo = "";

  await assert.rejects(
    () =>
      completeGoogleLogin({
        credential: "bad-google-id-token",
        apiBaseUrl: "http://api.example",
        fetcher: async () => ({
          ok: false,
          async json() {
            return { message: "Google Token 驗證失敗，無效的憑證。" };
          },
        }),
        redirect: (path) => {
          redirectedTo = path;
        },
      }),
    /Google Token 驗證失敗/,
  );

  assert.equal(redirectedTo, "");
});
