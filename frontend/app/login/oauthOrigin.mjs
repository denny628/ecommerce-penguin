import { getCanonicalLocalAppUrl } from "../shared/localAppUrl.mjs";

export function getGoogleOAuthSafeUrl(currentHref) {
  return getCanonicalLocalAppUrl(currentHref);
}
