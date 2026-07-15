const accountMenuItems = [
  { id: "account", label: "帳號資料", route: "/profile/settings" },
  { id: "address", label: "收貨地址", route: "/profile/settings" },
  { id: "orders", label: "訂購紀錄", route: "/profile/orders" },
  { id: "logout", label: "登出", action: "logout" },
];

const storefrontAccountMenuItems = [
  { id: "account", label: "帳號資訊", route: "/profile/settings" },
  { id: "orders", label: "訂購紀錄", route: "/profile/orders" },
  { id: "logout", label: "登出", action: "logout" },
];

export function getAccountMenuItems({ storefront = false } = {}) {
  return storefront ? storefrontAccountMenuItems : accountMenuItems;
}
