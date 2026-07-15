const UNSAFE_LOCAL_HOST = "0.0.0.0";
const CANONICAL_LOCAL_HOST = "localhost";

function normalizeLocalUrl(value) {
  const url = new URL(value);

  if (url.hostname === UNSAFE_LOCAL_HOST) {
    url.hostname = CANONICAL_LOCAL_HOST;
  }

  return url;
}

export function getCanonicalLocalAppUrl(currentHref) {
  const url = new URL(currentHref);

  if (url.hostname !== UNSAFE_LOCAL_HOST) {
    return "";
  }

  return normalizeLocalUrl(currentHref).toString();
}

export function getCanonicalLocalAppOrigin(currentOrigin) {
  return normalizeLocalUrl(currentOrigin).origin;
}
