export const ECPAY_LOGISTICS_MAP_ENDPOINTS = {
  stage: "https://logistics-stage.ecpay.com.tw/Express/map",
  production: "https://logistics.ecpay.com.tw/Express/map",
};

export function getSevenElevenMapEndpoint(environment = "stage") {
  return environment === "production"
    ? ECPAY_LOGISTICS_MAP_ENDPOINTS.production
    : ECPAY_LOGISTICS_MAP_ENDPOINTS.stage;
}

export function getInteractiveSevenElevenMapConfig({ merchantId, environment }) {
  const normalizedMerchantId = merchantId?.trim() || "";
  const normalizedEnvironment = environment === "production" ? "production" : "stage";

  if (!normalizedMerchantId) {
    return {
      ok: false,
      reason: "尚未設定綠界物流正式 MerchantID，無法開啟可自行選擇門市的 7-11 電子地圖。",
    };
  }

  if (normalizedEnvironment !== "production") {
    return {
      ok: false,
      reason: "綠界物流測試環境會固定門市回傳，不會跳出可自行選擇的 7-11 電子地圖。請切換為 production 正式環境。",
    };
  }

  return {
    ok: true,
    merchantId: normalizedMerchantId,
    environment: normalizedEnvironment,
  };
}

export function buildSevenElevenMapParams({
  merchantId,
  origin,
  tradeNo,
  device = 0,
}) {
  return {
    MerchantID: merchantId,
    MerchantTradeNo: tradeNo,
    LogisticsType: "CVS",
    LogisticsSubType: "UNIMARTC2C",
    IsCollection: "N",
    ServerReplyURL: `${origin.replace(/\/$/, "")}/checkout/711-callback`,
    ExtraData: "711",
    Device: String(device),
  };
}

export function parseSevenElevenStoreSelection(params) {
  return {
    storeId: (params.get("CVSStoreID") || params.get("storeId") || "").trim(),
    storeName: (params.get("CVSStoreName") || params.get("storeName") || "").trim(),
    storeAddress: (params.get("CVSAddress") || params.get("storeAddress") || "").trim(),
    storeTelephone: (params.get("CVSTelephone") || params.get("storeTelephone") || "").trim(),
    storeOutside: (params.get("CVSOutSide") || params.get("storeOutside") || "").trim(),
  };
}
