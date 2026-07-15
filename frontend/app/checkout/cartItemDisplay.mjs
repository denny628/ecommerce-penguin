export function getCartItemDisplayName(item) {
  const displayName = (item?.productName || item?.name || "").trim();
  return displayName || "未知商品";
}
