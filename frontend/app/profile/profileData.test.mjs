import test from "node:test";
import assert from "node:assert/strict";
import {
  BUYER_ORDER_TABS,
  buildSevenElevenShippingAddress,
  canUploadPaymentProof,
  filterOrdersByBuyerTab,
  getAccountMenuItems,
  getLatestOrder,
  getProfileShortcutItems,
  getBuyerOrderTabId,
  getPaymentProofImageSrc,
} from "./profileData.mjs";

test("account menu uses my account items without coupons", () => {
  const labels = getAccountMenuItems().map((item) => item.label);

  assert.deepEqual(labels, ["帳號資料", "收貨地址", "訂購紀錄", "登出"]);
  assert.equal(labels.includes("優惠券"), false);
});

test("account menu opens buyer order history as a page", () => {
  const orderMenuItem = getAccountMenuItems().find((item) => item.id === "orders");

  assert.equal(orderMenuItem.route, "/profile/orders");
});

test("storefront account dropdown removes shipping address but keeps orders and logout", () => {
  const storefrontItems = getAccountMenuItems({ storefront: true });

  assert.deepEqual(storefrontItems, [
    { id: "account", label: "帳號資訊", route: "/profile/settings" },
    { id: "orders", label: "訂購紀錄", route: "/profile/orders" },
    { id: "logout", label: "登出", action: "logout" },
  ]);
  assert.equal(storefrontItems.some((item) => item.id === "address"), false);
});

test("profile shortcut items keep account and address on one maintenance page", () => {
  const shortcuts = getProfileShortcutItems();

  assert.deepEqual(
    shortcuts.map((item) => item.label),
    ["帳號資料", "收貨地址", "訂購紀錄"]
  );
  assert.equal(shortcuts.find((item) => item.id === "account").route, "/profile/settings");
  assert.equal(shortcuts.find((item) => item.id === "address").route, "/profile/settings");
  assert.equal(shortcuts.find((item) => item.id === "orders").route, "/profile/orders");
});

test("formats saved 7-11 store into existing shipping address field", () => {
  const shippingAddress = buildSevenElevenShippingAddress({
    storeId: "123456",
    storeName: "建盛門市",
    storeAddress: "台北市信義區市府路1號",
  });

  assert.equal(
    shippingAddress,
    "7-11店到店：建盛門市 (123456) 台北市信義區市府路1號"
  );
});

test("formats saved 7-11 store without optional address", () => {
  const shippingAddress = buildSevenElevenShippingAddress({
    storeId: "123456",
    storeName: "建盛門市",
    storeAddress: "",
  });

  assert.equal(shippingAddress, "7-11店到店：建盛門市 (123456)");
});

test("buyer order tabs use requested labels", () => {
  assert.deepEqual(
    BUYER_ORDER_TABS.map((tab) => tab.label),
    ["待付款", "已付款", "出貨中", "完成"]
  );
});

test("maps backend order statuses into buyer tabs", () => {
  assert.equal(getBuyerOrderTabId("待付款"), "pendingPayment");
  assert.equal(getBuyerOrderTabId("確認中"), "paid");
  assert.equal(getBuyerOrderTabId("待確認付款"), "paid");
  assert.equal(getBuyerOrderTabId("已付款"), "paid");
  assert.equal(getBuyerOrderTabId("代購中"), "shipping");
  assert.equal(getBuyerOrderTabId("已出貨"), "shipping");
  assert.equal(getBuyerOrderTabId("已到貨"), "shipping");
  assert.equal(getBuyerOrderTabId("完成"), "completed");
});

test("filters orders by buyer tab", () => {
  const orders = [
    { orderID: "A", status: "待付款" },
    { orderID: "B", status: "確認中" },
    { orderID: "C", status: "已出貨" },
    { orderID: "D", status: "完成" },
  ];

  assert.deepEqual(
    filterOrdersByBuyerTab(orders, "pendingPayment").map((order) => order.orderID),
    ["A"]
  );
  assert.deepEqual(
    filterOrdersByBuyerTab(orders, "paid").map((order) => order.orderID),
    ["B"]
  );
  assert.deepEqual(
    filterOrdersByBuyerTab(orders, "shipping").map((order) => order.orderID),
    ["C"]
  );
  assert.deepEqual(
    filterOrdersByBuyerTab(orders, "completed").map((order) => order.orderID),
    ["D"]
  );
});

test("only pending payment orders can upload payment proof", () => {
  assert.equal(canUploadPaymentProof({ status: "待付款" }), true);
  assert.equal(canUploadPaymentProof({ status: "確認中" }), false);
  assert.equal(canUploadPaymentProof({ status: "已付款" }), false);
});

test("gets latest order by created date", () => {
  const latestOrder = getLatestOrder([
    { orderID: "OLD", createdAt: "2026-07-01T10:00:00" },
    { orderID: "NEW", createdAt: "2026-07-05T10:00:00" },
  ]);

  assert.equal(latestOrder.orderID, "NEW");
});

test("payment proof image source is displayable without a text link", () => {
  assert.equal(
    getPaymentProofImageSrc(
      "/uploads/payment-proofs/sample.jpg",
      "http://localhost:5237"
    ),
    "http://localhost:5237/uploads/payment-proofs/sample.jpg"
  );
});
