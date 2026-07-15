"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { API_BASE_URL, apiFetch, apiUrl, getSession, logout } from "../shared/apiClient.mjs";
import StorefrontShell from "../shared/StorefrontShell";
import {
  getCanonicalLocalAppOrigin,
  getCanonicalLocalAppUrl,
} from "../shared/localAppUrl.mjs";
import { registerPageShowRefresh } from "../shared/pageLifecycleRefresh.mjs";
import { getCartItemDisplayName } from "./cartItemDisplay.mjs";
import {
  buildSevenElevenMapParams,
  getInteractiveSevenElevenMapConfig,
  getSevenElevenMapEndpoint,
  parseSevenElevenStoreSelection,
} from "./sevenElevenMap.mjs";

const CHECKOUT_DRAFT_KEY = "checkout_711_draft";
const CHECKOUT_CARD_CLASS =
  "rounded-[8px] border border-[#e6e1d2] bg-[#f2f0e7] p-5 shadow-sm sm:p-6";
const CHECKOUT_LABEL_CLASS =
  "mb-2 block text-[11px] font-black tracking-[0.14em] text-[#62664c]";
const CHECKOUT_INPUT_CLASS =
  "w-full rounded-xl border border-[#ddd8c8] bg-white px-3 py-2.5 text-sm font-bold text-[#42443a] outline-none transition placeholder:text-[#aaa88f] focus:border-[#c47a2c] focus:ring-2 focus:ring-[#c47a2c]/15";
const CHECKOUT_MUTED_TEXT_CLASS =
  "text-xs font-bold leading-6 tracking-[0.08em] text-[#8f907d]";
const SHIPPING_FEE = 60;

interface CartItemDto {
  cartItemID: number;
  productID: number;
  variantID: number;
  productName?: string;
  name?: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  imageUrl: string;
}

interface CreatedOrderDto {
  orderID: string;
  orderStatus: string;
  totalAmount: number;
  bankAccount: {
    bankName: string;
    bankCode: string;
    accountName: string;
    accountNumber: string;
  };
}

export default function CheckoutPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [cartUpdatingId, setCartUpdatingId] = useState<number | null>(null);

  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [receiverEmail, setReceiverEmail] = useState("");
  const [instagram, setInstagram] = useState("");

  const [storeId, setStoreId] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeTelephone, setStoreTelephone] = useState("");
  const [storeOutside, setStoreOutside] = useState("");

  const [createdOrder, setCreatedOrder] = useState<CreatedOrderDto | null>(null);
  const [bankLastFive, setBankLastFive] = useState("");
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [uploadingPayment, setUploadingPayment] = useState(false);
  const [paymentUploaded, setPaymentUploaded] = useState(false);

  const fetchCartData = useCallback(async () => {
    try {
      const res = await apiFetch(`${API_BASE_URL}/api/cart`);

      if (res.ok) {
        const data = await res.json();

        if (Array.isArray(data)) {
          setCartItems(data);
        } else if (data && Array.isArray(data.items)) {
          setCartItems(data.items);
        } else if (data && Array.isArray(data.data)) {
          setCartItems(data.data);
        } else {
          setCartItems([]);
        }
      }
    } catch (error) {
      console.error("購物車加載異常:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const canonicalUrl = getCanonicalLocalAppUrl(window.location.href);
    if (canonicalUrl) {
      window.location.replace(canonicalUrl);
      return;
    }

    getSession().then((session) => {
      if (!session) {
        window.location.href = "/login";
        return;
      }
      setReceiverEmail((current) => current || session.email || "");
      setReceiverName((current) => current || session.fullName || "");
      fetchCartData();
    });

    const draftString = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (draftString) {
      try {
        const draft = JSON.parse(draftString);
        setReceiverName(draft.receiverName || "");
        setReceiverPhone(draft.receiverPhone || "");
        setReceiverEmail(draft.receiverEmail || "");
        setInstagram(draft.instagram || "");
      } catch (e) {
        console.error("解析結帳草稿失敗:", e);
      }
    }

    const storeSelection = parseSevenElevenStoreSelection(
      new URLSearchParams(window.location.search)
    );

    if (storeSelection.storeId || storeSelection.storeName) {
      setStoreId(storeSelection.storeId);
      setStoreName(storeSelection.storeName);
      setStoreAddress(storeSelection.storeAddress);
      setStoreTelephone(storeSelection.storeTelephone);
      setStoreOutside(storeSelection.storeOutside);
      window.history.replaceState({}, "", "/checkout");
    }

    return registerPageShowRefresh(window, fetchCartData);
  }, [fetchCartData]);

  const subtotalAmount = Array.isArray(cartItems)
    ? cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    : 0;
  const totalAmount = subtotalAmount + SHIPPING_FEE;

  const cartQuantity = Array.isArray(cartItems)
    ? cartItems.reduce((sum, item) => sum + item.quantity, 0)
    : 0;

  const handleLogout = async () => {
    await logout();
    sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
    router.push("/");
  };

  const saveCheckoutDraft = () => {
    sessionStorage.setItem(
      CHECKOUT_DRAFT_KEY,
      JSON.stringify({
        receiverName,
        receiverPhone,
        receiverEmail,
        instagram,
      })
    );
  };

  const handleOpenSevenElevenMap = () => {
    const mapConfig = getInteractiveSevenElevenMapConfig({
      merchantId: process.env.NEXT_PUBLIC_ECPAY_LOGISTICS_MERCHANT_ID,
      environment: process.env.NEXT_PUBLIC_ECPAY_LOGISTICS_ENV,
    });

    if (!mapConfig.ok) {
      alert(`⚠️ 目前無法開啟正式 7-11 選店地圖：${mapConfig.reason}`);
      return;
    }

    const device = window.matchMedia("(max-width: 768px)").matches ? 1 : 0;
    const tradeNo = `M${Date.now()}${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const params = buildSevenElevenMapParams({
      merchantId: mapConfig.merchantId,
      origin: getCanonicalLocalAppOrigin(window.location.origin),
      tradeNo,
      device,
    });

    const form = document.createElement("form");

    saveCheckoutDraft();
    form.method = "POST";
    form.action = getSevenElevenMapEndpoint(mapConfig.environment);

    Object.entries(params).forEach(([name, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = String(value);
      form.appendChild(input);
    });

    document.body.appendChild(form);
    form.submit();
  };

  const handleUpdateCartItemQuantity = async (
    item: CartItemDto,
    deltaQuantity: number
  ) => {
    if (!item.productID) {
      alert("❌ 找不到商品編號，無法修改數量。");
      return;
    }

    try {
      setCartUpdatingId(item.cartItemID);

      const res = await apiFetch(`${API_BASE_URL}/api/cart/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productID: item.productID,
          quantity: deltaQuantity,
          size: item.size,
          color: item.color,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        alert(`❌ 修改失敗：${result.message || "伺服器拒絕修改購物車"}`);
        return;
      }

      await fetchCartData();
    } catch (error) {
      console.error("修改購物車數量異常:", error);
      alert("❌ 修改失敗：後端購物車 API 無回應。");
    } finally {
      setCartUpdatingId(null);
    }
  };

  const renderShell = (children: ReactNode) => (
    <StorefrontShell
      isLoggedIn={true}
      cartQuantity={cartQuantity}
      onLogout={handleLogout}
    >
      {children}
    </StorefrontShell>
  );

  const handleSubmitOrder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!receiverName.trim()) {
      alert("⚠️ 請填寫收件人姓名！");
      return;
    }

    if (!receiverPhone.trim()) {
      alert("⚠️ 請填寫收件人電話！");
      return;
    }

    if (!receiverEmail.trim()) {
      alert("⚠️ 請填寫通知信箱！");
      return;
    }

    if (!instagram.trim()) {
      alert("⚠️ 建立訂單失敗：請務必填寫您的 Instagram 帳號，以便連線現場私訊核對！");
      return;
    }

    if (!storeId.trim() || !storeName.trim()) {
      alert("⚠️ 建立訂單失敗：請填寫 7-11 門市店號與門市名稱！");
      return;
    }

    const sevenElevenAddress = storeAddress.trim()
      ? `7-11店到店：${storeName.trim()} (${storeId.trim()}) ${storeAddress.trim()}`
      : `7-11店到店：${storeName.trim()} (${storeId.trim()})`;

    const orderPayload = {
      receiverName: receiverName.trim(),
      receiverPhone: receiverPhone.trim(),
      receiverEmail: receiverEmail.trim(),
      instagram: instagram.trim(),
      logisticsType: "711",
      storeId: storeId.trim(),
      storeName: storeName.trim(),
      shippingAddress: sevenElevenAddress,
      totalAmount,
    };

    try {
      const res = await apiFetch(`${API_BASE_URL}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(orderPayload),
      });

      const result = await res.json();

      if (res.ok) {
        sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);

        setCreatedOrder({
          orderID: result.orderID,
          orderStatus: result.orderStatus || "待付款",
          totalAmount: result.totalAmount,
          bankAccount: result.bankAccount,
        });

        setCartItems([]);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        alert(`❌ 結帳失敗：${result.message || "伺服器拒絕此筆交易"}`);
      }
    } catch (error) {
      console.error("建立訂單通訊異常:", error);
      alert("❌ 結帳失敗：後端收銀台無回應，請稍後再試。");
    }
  };

  const handleUploadPaymentProof = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!createdOrder) {
      alert("找不到訂單資料。");
      return;
    }

    if (!/^\d{5}$/.test(bankLastFive)) {
      alert("⚠️ 請輸入 5 碼匯款帳號末五碼。");
      return;
    }

    if (!paymentProofFile) {
      alert("⚠️ 請上傳匯款截圖。");
      return;
    }

    try {
      setUploadingPayment(true);

      const formData = new FormData();
      formData.append("bankLastFive", bankLastFive);
      formData.append("screenshot", paymentProofFile);

      const res = await apiFetch(
        `${API_BASE_URL}/api/orders/${createdOrder.orderID}/payment-proof`,
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await res.json();

      if (res.ok) {
        setPaymentUploaded(true);
        setCreatedOrder((prev) =>
          prev
            ? {
                ...prev,
                orderStatus: result.orderStatus || "待確認付款",
              }
            : prev
        );
        alert("✅ 匯款資料已送出，請等待賣家確認。");
      } else {
        alert(`❌ 上傳失敗：${result.message || "伺服器拒絕此筆資料"}`);
      }
    } catch (error) {
      console.error("上傳匯款資料異常:", error);
      alert("❌ 上傳失敗：後端無回應，請稍後再試。");
    } finally {
      setUploadingPayment(false);
    }
  };

  const getImageSrc = (imageUrl: string) => {
    if (!imageUrl || imageUrl === "📦") return "";
    return apiUrl(imageUrl);
  };

  const payableAmount = createdOrder?.totalAmount ?? totalAmount;
  const payableSubtotalAmount = createdOrder
    ? Math.max(Number(createdOrder.totalAmount) - SHIPPING_FEE, 0)
    : subtotalAmount;
  const formattedPayableAmount = Number(payableAmount).toLocaleString();
  const formattedSubtotalAmount = Number(payableSubtotalAmount).toLocaleString();

  if (loading) {
    return renderShell(
      <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-6xl items-center justify-center px-4 py-16">
        <div className="rounded-[22px] border border-[#e6e1d2] bg-[#f2f0e7] px-8 py-6 text-center shadow-sm">
          <p className="text-[11px] font-black tracking-[0.24em] text-[#9a9b73]">
            CHECKOUT
          </p>
          <p className="mt-3 text-sm font-black tracking-[0.14em] text-[#62664c]">
            收銀台清點物資中...
          </p>
        </div>
      </main>
    );
  }

  if (!createdOrder && (!Array.isArray(cartItems) || cartItems.length === 0)) {
    return renderShell(
      <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-6xl flex-col items-center justify-center px-4 py-16 text-center">
        <div className="w-full max-w-xl rounded-[28px] border border-dashed border-[#c9c4b4] bg-white/45 px-6 py-14">
          <p className="text-[11px] font-black tracking-[0.24em] text-[#9a9b73]">
            EMPTY CART
          </p>
          <h1 className="mt-4 text-xl font-black tracking-[0.14em] text-[#5f6352]">
            收銀台目前空空如也
          </h1>
          <p className="mt-3 text-sm font-bold leading-7 tracking-[0.08em] text-[#8f907d]">
            還沒有任何待結帳的連線物資，先回首頁挑選商品吧。
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-6 rounded-full bg-[#62664c] px-6 py-3 text-xs font-black tracking-[0.16em] text-white transition hover:bg-[#c47a2c]"
          >
            返回連線大廳
          </button>
        </div>
      </main>
    );
  }

  return renderShell(
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 text-[#42443a] sm:px-6 lg:px-8">
      <section className="mb-8 text-center">
        <p className="text-[11px] font-black tracking-[0.24em] text-[#9a9b73]">
          CHECKOUT COUNTER
        </p>
        <h1 className="mt-3 text-2xl font-medium tracking-[0.16em] text-[#5f6352] sm:text-3xl">
          結帳
        </h1>
        <p className="mt-3 text-xs font-bold leading-6 tracking-[0.16em] text-[#9a9b73]">
          確認聯絡資料、7-11 取貨門市與付款資訊
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_380px] lg:items-start">
        <div className="space-y-6">
          <div className={CHECKOUT_CARD_CLASS}>
            {!createdOrder ? (
              <>
                <div className="mb-6 flex flex-col gap-3 border-b border-[#ddd8c8] pb-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-[11px] font-black tracking-[0.22em] text-[#9a9b73]">
                      STEP 01
                    </p>
                    <h2 className="mt-2 text-lg font-black tracking-[0.12em] text-[#42443a]">
                      收件與聯繫資料
                    </h2>
                  </div>
                  <span className="w-fit rounded-full bg-[#f8f7f1] px-4 py-2 text-[11px] font-black tracking-[0.14em] text-[#62664c]">
                    7-11 店到店
                  </span>
                </div>

                <form onSubmit={handleSubmitOrder} id="checkoutForm" className="space-y-7">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={CHECKOUT_LABEL_CLASS}>收件人姓名 *</label>
                      <input
                        type="text"
                        value={receiverName}
                        onChange={(e) => setReceiverName(e.target.value)}
                        required
                        placeholder="真實姓名"
                        className={CHECKOUT_INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className={CHECKOUT_LABEL_CLASS}>收件人聯絡電話 *</label>
                      <input
                        type="tel"
                        value={receiverPhone}
                        onChange={(e) => setReceiverPhone(e.target.value)}
                        required
                        placeholder="手機號碼"
                        className={CHECKOUT_INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={CHECKOUT_LABEL_CLASS}>通知電子信箱 *</label>
                      <input
                        type="email"
                        value={receiverEmail}
                        onChange={(e) => setReceiverEmail(e.target.value)}
                        required
                        placeholder="用於接收訂單狀態變更信件"
                        className={CHECKOUT_INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label className={CHECKOUT_LABEL_CLASS}>Instagram 帳號 *</label>
                      <input
                        type="text"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        required
                        placeholder="例: penguin_shop"
                        className={CHECKOUT_INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <section className="rounded-[8px] border border-[#ddd8c8] bg-[#f8f7f1] p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-[11px] font-black tracking-[0.2em] text-[#9a9b73]">
                          STEP 02
                        </p>
                        <h3 className="mt-2 text-base font-black tracking-[0.12em] text-[#42443a]">
                          配送方式
                        </h3>
                        <p className="mt-2 text-sm font-black tracking-[0.1em] text-[#62664c]">
                          7-11 店到店取貨
                        </p>
                        <p className={`mt-1 ${CHECKOUT_MUTED_TEXT_CLASS}`}>
                          目前可先手動輸入門市資訊，正式綠界 MerchantID 設定後可改用選店地圖。
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleOpenSevenElevenMap}
                        className="w-full rounded-full bg-[#62664c] px-4 py-3 text-[11px] font-black tracking-[0.14em] text-white transition hover:bg-[#c47a2c] sm:w-auto"
                      >
                        開啟 7-11 選店地圖
                      </button>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className={CHECKOUT_LABEL_CLASS}>門市店號 *</label>
                        <input
                          type="text"
                          placeholder="例：123456"
                          value={storeId}
                          onChange={(e) => setStoreId(e.target.value)}
                          required
                          className={`${CHECKOUT_INPUT_CLASS} text-center font-mono`}
                        />
                      </div>

                      <div>
                        <label className={CHECKOUT_LABEL_CLASS}>門市名稱 *</label>
                        <input
                          type="text"
                          placeholder="例：建盛門市"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          required
                          className={`${CHECKOUT_INPUT_CLASS} text-center`}
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className={CHECKOUT_LABEL_CLASS}>門市地址 選填</label>
                      <input
                        type="text"
                        placeholder="例：台北市信義區..."
                        value={storeAddress}
                        onChange={(e) => setStoreAddress(e.target.value)}
                        className={CHECKOUT_INPUT_CLASS}
                      />
                    </div>

                    {storeAddress ? (
                      <div className="mt-4 rounded-[18px] border border-[#cfd7b8] bg-white/70 p-4 text-xs font-bold leading-6 tracking-[0.06em] text-[#62664c]">
                        <p>
                          <span className="font-black text-[#5f6352]">已選取門市：</span>
                          {storeName} ({storeId})
                        </p>
                        <p>
                          <span className="font-black text-[#5f6352]">地址：</span>
                          {storeAddress}
                        </p>
                        {storeTelephone && (
                          <p>
                            <span className="font-black text-[#5f6352]">電話：</span>
                            {storeTelephone}
                          </p>
                        )}
                        {storeOutside === "1" && (
                          <p className="font-black text-[#c47a2c]">
                            此門市為離島門市，出貨時間可能較長。
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-4 rounded-[18px] border border-[#ead7b9] bg-[#fff8ea] px-4 py-3 text-xs font-black leading-6 tracking-[0.08em] text-[#a26f2b]">
                        請先手動填寫 7-11 門市店號與門市名稱。
                      </p>
                    )}
                  </section>
                </form>
              </>
            ) : (
              <div className="space-y-5">
                <div className="rounded-[20px] border border-[#cfd7b8] bg-[#f8f7f1] p-5">
                  <p className="text-[11px] font-black tracking-[0.22em] text-[#9a9b73]">
                    ORDER CREATED
                  </p>
                  <h2 className="mt-2 text-lg font-black tracking-[0.12em] text-[#42443a]">
                    訂單已建立
                  </h2>
                  <div className="mt-4 space-y-2 text-sm font-bold leading-6 tracking-[0.06em] text-[#62664c]">
                    <p>
                      訂單編號：
                      <span className="font-mono font-black text-[#42443a]">
                        {createdOrder.orderID}
                      </span>
                    </p>
                    <p>
                      訂單狀態：
                      <span className="ml-2 rounded-full bg-[#c47a2c]/10 px-3 py-1 text-xs font-black text-[#c47a2c]">
                        {createdOrder.orderStatus}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="rounded-[20px] border border-[#ddd8c8] bg-white/65 p-5">
                  <p className="text-[11px] font-black tracking-[0.22em] text-[#9a9b73]">
                    BANK TRANSFER
                  </p>
                  <h3 className="mt-2 text-base font-black tracking-[0.12em] text-[#42443a]">
                    匯款帳戶
                  </h3>
                  <div className="mt-4 grid gap-2 text-sm font-bold leading-6 tracking-[0.06em] text-[#62664c] sm:grid-cols-2">
                    <p>銀行：{createdOrder.bankAccount.bankName}</p>
                    <p>銀行代碼：{createdOrder.bankAccount.bankCode}</p>
                    <p>戶名：{createdOrder.bankAccount.accountName}</p>
                    <p className="font-mono text-lg font-black text-[#c47a2c] sm:col-span-2">
                      {createdOrder.bankAccount.accountNumber}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleUploadPaymentProof} className="space-y-4">
                  <div>
                    <p className="text-[11px] font-black tracking-[0.22em] text-[#9a9b73]">
                      PAYMENT PROOF
                    </p>
                    <h3 className="mt-2 text-base font-black tracking-[0.12em] text-[#42443a]">
                      上傳匯款資料
                    </h3>
                  </div>

                  <div>
                    <label className={CHECKOUT_LABEL_CLASS}>匯款帳號末五碼 *</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={bankLastFive}
                      onChange={(e) => setBankLastFive(e.target.value)}
                      required
                      placeholder="例：12345"
                      className={`${CHECKOUT_INPUT_CLASS} font-mono`}
                    />
                  </div>

                  <div>
                    <label className={CHECKOUT_LABEL_CLASS}>匯款截圖 *</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setPaymentProofFile(e.target.files?.[0] ?? null)}
                      required
                      className={`${CHECKOUT_INPUT_CLASS} file:mr-4 file:rounded-full file:border-0 file:bg-[#62664c] file:px-4 file:py-2 file:text-xs file:font-black file:text-white hover:file:bg-[#c47a2c]`}
                    />
                  </div>

                  {paymentUploaded && (
                    <p className="rounded-[18px] border border-[#cfd7b8] bg-white/70 px-4 py-3 text-xs font-black leading-6 tracking-[0.08em] text-[#62664c]">
                      匯款資料已送出，請等待賣家確認。
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={uploadingPayment || paymentUploaded}
                    className="w-full rounded-full bg-[#62664c] px-6 py-3 text-sm font-black tracking-[0.14em] text-white shadow-sm transition hover:bg-[#c47a2c] disabled:bg-[#c9c4b4]"
                  >
                    {uploadingPayment
                      ? "上傳中..."
                      : paymentUploaded
                        ? "已送出匯款資料"
                        : "送出匯款資料"}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-36">
          <div className={`${CHECKOUT_CARD_CLASS} flex flex-col gap-5`}>
            <div className="border-b border-[#ddd8c8] pb-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black tracking-[0.22em] text-[#9a9b73]">
                    ORDER SUMMARY
                  </p>
                  <h2 className="mt-2 text-base font-black tracking-[0.12em] text-[#42443a]">
                    待結帳清單
                  </h2>
                </div>
                <span className="shrink-0 rounded-full bg-[#f8f7f1] px-3 py-1.5 text-[10px] font-black tracking-[0.12em] text-[#62664c]">
                  共 {cartItems.length} 項
                </span>
              </div>
            </div>

            {createdOrder ? (
              <div className="rounded-[18px] border border-[#ddd8c8] bg-white/65 p-4 text-sm font-bold leading-7 tracking-[0.08em] text-[#8f907d]">
                訂單已建立，購物車已清空。
              </div>
            ) : (
              <div className="max-h-[22rem] space-y-3 overflow-y-auto pr-1">
                {cartItems.map((item) => {
                  const displayName = getCartItemDisplayName(item);
                  const imageSrc = getImageSrc(item.imageUrl);
                  const isUpdating = cartUpdatingId === item.cartItemID;

                  return (
                    <div
                      key={item.cartItemID}
                      className="rounded-[8px] border border-[#e6e1d2] bg-white/65 p-3 transition hover:bg-white"
                    >
                      <div className="flex gap-3">
                        {imageSrc ? (
                          <Image
                            src={imageSrc}
                            alt={displayName}
                            width={56}
                            height={56}
                            unoptimized
                            className="h-14 w-14 shrink-0 rounded-[6px] border border-[#ddd8c8] bg-[#f8f7f1] object-cover"
                          />
                        ) : (
                          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[6px] border border-[#ddd8c8] bg-[#f8f7f1] text-[10px] font-black tracking-[0.14em] text-[#9a9b73]">
                            ITEM
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-2">
                          <h4 className="truncate text-sm font-black tracking-[0.06em] text-[#42443a]">
                            {displayName}
                          </h4>
                          <p className="text-[11px] font-bold tracking-[0.08em] text-[#8f907d]">
                            規格：{item.color} / {item.size}
                          </p>

                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-sm font-black text-[#42443a]">
                              NT$ {(item.price * item.quantity).toLocaleString()}
                            </p>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  item.quantity <= 1
                                    ? handleUpdateCartItemQuantity(item, -item.quantity)
                                    : handleUpdateCartItemQuantity(item, -1)
                                }
                                className="grid h-7 w-7 place-items-center rounded-full border border-[#ddd8c8] bg-[#f8f7f1] font-black text-[#62664c] transition hover:border-[#c47a2c] hover:text-[#c47a2c] disabled:opacity-50"
                              >
                                -
                              </button>

                              <span className="w-8 text-center font-mono text-xs font-black text-[#42443a]">
                                {item.quantity}
                              </span>

                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() => handleUpdateCartItemQuantity(item, 1)}
                                className="grid h-7 w-7 place-items-center rounded-full bg-[#62664c] font-black text-white transition hover:bg-[#c47a2c] disabled:opacity-50"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleUpdateCartItemQuantity(item, -item.quantity)}
                            className="text-[11px] font-black tracking-[0.08em] text-[#b75a3c] transition hover:text-[#c47a2c] disabled:opacity-50"
                          >
                            移除此項
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="border-t border-dashed border-[#c9c4b4] pt-5">
              <div className="space-y-3 text-xs font-bold tracking-[0.08em] text-[#8f907d]">
                <div className="flex justify-between gap-4">
                  <span>物資小計</span>
                  <span className="font-mono font-black text-[#42443a]">
                    NT$ {formattedSubtotalAmount}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>7-11 店到店物流費</span>
                  <span className="font-mono font-black text-[#62664c]">
                    NT$ {SHIPPING_FEE.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-baseline justify-between gap-4">
                <span className="text-sm font-black tracking-[0.1em] text-[#42443a]">
                  最終應付總計
                </span>
                <span className="font-mono text-xl font-black text-[#c47a2c]">
                  NT$ {formattedPayableAmount}
                </span>
              </div>

              {!createdOrder && (
                <button
                  type="submit"
                  form="checkoutForm"
                  className="mt-5 w-full rounded-full bg-[#c47a2c] px-6 py-3 text-sm font-black tracking-[0.14em] text-white shadow-sm transition hover:bg-[#ad6823] active:scale-[0.99]"
                >
                  確認送出代購訂單
                </button>
              )}
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}
