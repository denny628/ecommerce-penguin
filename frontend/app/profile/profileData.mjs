export { getAccountMenuItems } from "../shared/accountMenu.mjs";

export const PROFILE_STORE_KEY = "profile_711_store";

export const BUYER_ORDER_TABS = [
  { id: "pendingPayment", label: "待付款" },
  { id: "paid", label: "已付款" },
  { id: "shipping", label: "出貨中" },
  { id: "completed", label: "完成" },
];

export const PROFILE_SHORTCUT_ITEMS = [
  { id: "account", label: "帳號資料", route: "/profile/settings" },
  { id: "address", label: "收貨地址", route: "/profile/settings" },
  { id: "orders", label: "訂購紀錄", route: "/profile/orders" },
];

const ORDER_STATUS_TAB_MAP = {
  待付款: "pendingPayment",
  確認中: "paid",
  待確認付款: "paid",
  已付款: "paid",
  代購中: "shipping",
  已出貨: "shipping",
  已到貨: "shipping",
  出貨中: "shipping",
  完成: "completed",
};

export function buildSevenElevenShippingAddress({
  storeId = "",
  storeName = "",
  storeAddress = "",
} = {}) {
  const cleanStoreId = String(storeId).trim();
  const cleanStoreName = String(storeName).trim();
  const cleanStoreAddress = String(storeAddress).trim();

  if (!cleanStoreId || !cleanStoreName) return "";

  const baseAddress = `7-11店到店：${cleanStoreName} (${cleanStoreId})`;
  return cleanStoreAddress ? `${baseAddress} ${cleanStoreAddress}` : baseAddress;
}

export function getBuyerOrderTabId(status = "") {
  return ORDER_STATUS_TAB_MAP[String(status).trim()] || "paid";
}

export function filterOrdersByBuyerTab(orders = [], activeTabId = "pendingPayment") {
  return orders.filter((order) => getBuyerOrderTabId(order.status) === activeTabId);
}

export function canUploadPaymentProof(order = {}) {
  return String(order.status || "").trim() === "待付款";
}

export function getProfileShortcutItems() {
  return PROFILE_SHORTCUT_ITEMS;
}

export function getLatestOrder(orders = []) {
  return [...orders]
    .filter((order) => order && order.createdAt)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null;
}

export function getPaymentProofImageSrc(paymentProofImageUrl = "", apiBaseUrl = "") {
  const cleanUrl = String(paymentProofImageUrl || "").trim();
  if (!cleanUrl) return "";
  if (cleanUrl.startsWith("http")) return cleanUrl;
  return `${String(apiBaseUrl).replace(/\/$/, "")}${cleanUrl}`;
}
