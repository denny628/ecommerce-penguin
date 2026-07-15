const LOGIN_PATH = "/api/auth/google-login";
const HOME_PATH = "/";

export async function completeGoogleLogin({
  credential,
  apiBaseUrl,
  fetcher = fetch,
  redirect,
}) {
  if (!credential) {
    throw new Error("Google 登入憑證遺失，請重新登入。");
  }

  const res = await fetcher(`${apiBaseUrl}${LOGIN_PATH}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ idToken: credential }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data?.message || "登入失敗，請稍後再試。");
  }

  redirect(HOME_PATH);

  return { ok: true };
}
