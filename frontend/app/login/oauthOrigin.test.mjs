import test from "node:test";
import assert from "node:assert/strict";

import { getGoogleOAuthSafeUrl } from "./oauthOrigin.mjs";

test("rewrites 0.0.0.0 login origin to localhost for Google OAuth", () => {
  assert.equal(
    getGoogleOAuthSafeUrl("http://0.0.0.0:3000/login?next=%2Fcheckout#signin"),
    "http://localhost:3000/login?next=%2Fcheckout#signin",
  );
});

test("keeps localhost unchanged for Google OAuth", () => {
  assert.equal(getGoogleOAuthSafeUrl("http://localhost:3000/login"), "");
});
