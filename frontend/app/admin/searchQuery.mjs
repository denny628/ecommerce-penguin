export function buildSearchQuery(values) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    params.set(key, String(value ?? ""));
  }

  return params.toString();
}
