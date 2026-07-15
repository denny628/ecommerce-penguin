export const SHOPPING_NOTICE_STORAGE_KEY = "penguin-shopping-notice:v1";
const CONFIRMED_VALUE = "confirmed";

export function shouldShowShoppingNotice(storage) {
  if (!storage || typeof storage.getItem !== "function") return true;

  try {
    return storage.getItem(SHOPPING_NOTICE_STORAGE_KEY) !== CONFIRMED_VALUE;
  } catch {
    return true;
  }
}

export function markShoppingNoticeConfirmed(storage) {
  if (!storage || typeof storage.setItem !== "function") return;

  try {
    storage.setItem(SHOPPING_NOTICE_STORAGE_KEY, CONFIRMED_VALUE);
  } catch {
    // Ignore unavailable storage so the confirmation button still closes the modal.
  }
}
