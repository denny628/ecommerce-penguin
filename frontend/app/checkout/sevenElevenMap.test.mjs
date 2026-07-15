import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSevenElevenMapParams,
  getInteractiveSevenElevenMapConfig,
  parseSevenElevenStoreSelection,
} from "./sevenElevenMap.mjs";

test("builds ECPay map params for 7-ELEVEN C2C pickup", () => {
  const params = buildSevenElevenMapParams({
    merchantId: "2000933",
    origin: "http://localhost:3000",
    tradeNo: "MAP20260705001",
    device: 1,
  });

  assert.deepEqual(params, {
    MerchantID: "2000933",
    MerchantTradeNo: "MAP20260705001",
    LogisticsType: "CVS",
    LogisticsSubType: "UNIMARTC2C",
    IsCollection: "N",
    ServerReplyURL: "http://localhost:3000/checkout/711-callback",
    ExtraData: "711",
    Device: "1",
  });
});

test("normalizes store selection returned from ECPay callback", () => {
  const params = new URLSearchParams({
    CVSStoreID: "123456",
    CVSStoreName: "企鵝門市",
    CVSAddress: "台北市信義區企鵝路1號",
    CVSTelephone: "0212345678",
    CVSOutSide: "0",
  });

  assert.deepEqual(parseSevenElevenStoreSelection(params), {
    storeId: "123456",
    storeName: "企鵝門市",
    storeAddress: "台北市信義區企鵝路1號",
    storeTelephone: "0212345678",
    storeOutside: "0",
  });
});

test("normalizes store selection from checkout redirect query", () => {
  const params = new URLSearchParams({
    storeId: "654321",
    storeName: "小隊門市",
    storeAddress: "台中市西區代購路2號",
    storeTelephone: "0423456789",
    storeOutside: "1",
  });

  assert.deepEqual(parseSevenElevenStoreSelection(params), {
    storeId: "654321",
    storeName: "小隊門市",
    storeAddress: "台中市西區代購路2號",
    storeTelephone: "0423456789",
    storeOutside: "1",
  });
});

test("blocks ECPay stage map because it returns a fixed test store", () => {
  const config = getInteractiveSevenElevenMapConfig({
    merchantId: "2000933",
    environment: "stage",
  });

  assert.equal(config.ok, false);
  assert.match(config.reason, /測試環境/);
  assert.match(config.reason, /固定門市/);
});

test("requires production merchant id before opening interactive map", () => {
  const config = getInteractiveSevenElevenMapConfig({
    merchantId: "",
    environment: "production",
  });

  assert.equal(config.ok, false);
  assert.match(config.reason, /MerchantID/);
});

test("allows interactive map only with production merchant id", () => {
  const config = getInteractiveSevenElevenMapConfig({
    merchantId: " 1234567 ",
    environment: "production",
  });

  assert.deepEqual(config, {
    ok: true,
    merchantId: "1234567",
    environment: "production",
  });
});
