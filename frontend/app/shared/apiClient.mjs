const DEFAULT_API_BASE_URL = "http://localhost:5237";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

export function apiUrl(path, baseUrl = API_BASE_URL) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

export function apiFetch(path, options = {}, fetcher = fetch, baseUrl = API_BASE_URL) {
  return fetcher(apiUrl(path, baseUrl), {
    ...options,
    credentials: "include",
  });
}

export async function getSession(fetcher = fetch) {
  const response = await apiFetch("/api/auth/me", {}, fetcher);
  if (!response.ok) return null;
  const data = await response.json();
  return data?.user ?? null;
}

export async function logout(fetcher = fetch) {
  await apiFetch("/api/auth/logout", { method: "POST" }, fetcher);
}
