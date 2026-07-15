import { NextResponse } from "next/server";
import { parseSevenElevenStoreSelection } from "../sevenElevenMap.mjs";

function buildCheckoutRedirect(requestUrl: string, params: URLSearchParams) {
  const store = parseSevenElevenStoreSelection(params);
  const redirectUrl = new URL("/checkout", requestUrl);

  redirectUrl.searchParams.set("selectedStore", "1");
  redirectUrl.searchParams.set("storeId", store.storeId);
  redirectUrl.searchParams.set("storeName", store.storeName);
  redirectUrl.searchParams.set("storeAddress", store.storeAddress);
  redirectUrl.searchParams.set("storeTelephone", store.storeTelephone);
  redirectUrl.searchParams.set("storeOutside", store.storeOutside);

  return redirectUrl;
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const params = new URLSearchParams();

  formData.forEach((value, key) => {
    if (typeof value === "string") {
      params.set(key, value);
    }
  });

  return NextResponse.redirect(buildCheckoutRedirect(request.url, params), 303);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  return NextResponse.redirect(buildCheckoutRedirect(request.url, requestUrl.searchParams), 303);
}
