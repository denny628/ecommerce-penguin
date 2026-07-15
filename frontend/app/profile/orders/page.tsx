"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL, apiFetch, getSession, logout } from "../../shared/apiClient.mjs";
import StorefrontShell from "../../shared/StorefrontShell";
import { shouldShowBankAccount } from "./bankAccountPresentation.mjs";
import {
  BUYER_ORDER_TABS,
  canUploadPaymentProof,
  filterOrdersByBuyerTab,
} from "../profileData.mjs";

interface CartItemDto {
  quantity: number;
}

interface OrderHistoryItem {
  orderID: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  storeId?: string | null;
  storeName?: string | null;
  shippingAddress: string;
  items: {
    detailID: number;
    productName: string;
    size: string;
    color: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
}

interface PaymentFormState {
  bankLastFive: string;
  file: File | null;
  uploading: boolean;
  message: string;
  error: string;
}

interface BankAccountDto {
  bankName: string;
  bankCode: string;
  accountName: string;
  accountNumber: string;
}

const emptyPaymentForm: PaymentFormState = {
  bankLastFive: "",
  file: null,
  uploading: false,
  message: "",
  error: "",
};

function formatDate(dateString?: string | null) {
  if (!dateString) return "-";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function EmptyOrderState({ onContinueShopping }: { onContinueShopping: () => void }) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center border border-gray-200 bg-white px-6 py-16 text-center">
      <div className="relative mb-8 h-32 w-36">
        <div className="absolute bottom-0 left-1/2 h-5 w-32 -translate-x-1/2 rounded-full bg-gray-100" />
        <div className="absolute bottom-5 left-1/2 h-24 w-24 -translate-x-1/2 bg-gray-200" />
        <div className="absolute bottom-[86px] left-7 h-10 w-12 rotate-[-38deg] bg-gray-100" />
        <div className="absolute bottom-[86px] right-7 h-10 w-12 rotate-[38deg] bg-gray-100" />
        <div className="absolute left-1/2 top-0 h-8 w-1 -translate-x-1/2 rounded-full bg-gray-200" />
        <div className="absolute left-[58px] top-2 h-8 w-1 rotate-[-24deg] rounded-full bg-gray-200" />
        <div className="absolute right-[58px] top-2 h-8 w-1 rotate-[24deg] rounded-full bg-gray-200" />
      </div>

      <p className="text-2xl font-black text-gray-400">
        噢……您的訂單列表為空。
      </p>
      <button
        type="button"
        onClick={onContinueShopping}
        className="mt-8 rounded-full bg-[#ca691c] px-10 py-4 text-xl font-black text-white transition hover:bg-[#ad5714]"
      >
        繼續購物
      </button>
    </div>
  );
}

export default function BuyerOrderHistoryPage() {
  const router = useRouter();
  const [activeTabId, setActiveTabId] = useState("pendingPayment");
  const [orders, setOrders] = useState<OrderHistoryItem[]>([]);
  const [bankAccount, setBankAccount] = useState<BankAccountDto | null>(null);
  const [cartQuantity, setCartQuantity] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [paymentForms, setPaymentForms] = useState<Record<string, PaymentFormState>>({});

  const handleLogout = useCallback(async () => {
    await logout();
    router.push("/");
  }, [router]);

  const loadOrderData = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      alert("請先登入後再查看訂購紀錄。");
      router.push("/login");
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const [ordersRes, cartRes] = await Promise.all([
        apiFetch(`${API_BASE_URL}/api/orders/my`, { cache: "no-store" }),
        apiFetch(`${API_BASE_URL}/api/cart`, { cache: "no-store" }),
      ]);

      if (!ordersRes.ok) {
        throw new Error("訂購紀錄讀取失敗。");
      }

      const ordersData = await ordersRes.json();
      setOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
      setBankAccount(ordersData.bankAccount || null);

      if (cartRes.ok) {
        const cartData = await cartRes.json();
        const cartItems: CartItemDto[] = Array.isArray(cartData.items)
          ? cartData.items
          : [];
        setCartQuantity(
          cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0)
        );
      }
    } catch (error) {
      console.error("讀取訂購紀錄失敗:", error);
      setErrorMessage("目前無法讀取訂購紀錄，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadOrderData();
  }, [loadOrderData]);

  const visibleOrders = useMemo(
    () => filterOrdersByBuyerTab(orders, activeTabId) as OrderHistoryItem[],
    [orders, activeTabId]
  );

  const getPaymentForm = (orderID: string) =>
    paymentForms[orderID] || emptyPaymentForm;

  const updatePaymentForm = (
    orderID: string,
    patch: Partial<PaymentFormState>
  ) => {
    setPaymentForms((current) => ({
      ...current,
      [orderID]: {
        ...(current[orderID] || emptyPaymentForm),
        ...patch,
      },
    }));
  };

  const handleUploadPaymentProof = async (
    event: FormEvent<HTMLFormElement>,
    order: OrderHistoryItem
  ) => {
    event.preventDefault();

    const session = await getSession();
    if (!session) {
      router.push("/login");
      return;
    }

    const form = getPaymentForm(order.orderID);

    if (!/^\d{5}$/.test(form.bankLastFive)) {
      updatePaymentForm(order.orderID, {
        error: "請輸入 5 碼匯款帳號末五碼。",
        message: "",
      });
      return;
    }

    if (!form.file) {
      updatePaymentForm(order.orderID, {
        error: "請選擇付款截圖。",
        message: "",
      });
      return;
    }

    try {
      updatePaymentForm(order.orderID, {
        uploading: true,
        error: "",
        message: "",
      });

      const formData = new FormData();
      formData.append("bankLastFive", form.bankLastFive);
      formData.append("screenshot", form.file);

      const res = await apiFetch(
        `${API_BASE_URL}/api/orders/${order.orderID}/payment-proof`,
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || "付款截圖上傳失敗。");
      }

      setOrders((currentOrders) =>
        currentOrders.map((currentOrder) =>
          currentOrder.orderID === order.orderID
            ? {
                ...currentOrder,
                status: result.orderStatus || "確認中",
                bankLastFive: result.bankLastFive,
                paymentProofImageUrl: result.paymentProofImageUrl,
                paymentSubmittedAt: new Date().toISOString(),
              }
            : currentOrder
        )
      );

      updatePaymentForm(order.orderID, {
        uploading: false,
        message: "付款截圖已送出，狀態已改為確認中。",
        error: "",
      });
      setActiveTabId("paid");
    } catch (error) {
      console.error("上傳付款截圖失敗:", error);
      updatePaymentForm(order.orderID, {
        uploading: false,
        error: error instanceof Error ? error.message : "付款截圖上傳失敗。",
        message: "",
      });
    }
  };

  if (loading) {
    return (
      <StorefrontShell
        isLoggedIn={true}
        cartQuantity={cartQuantity}
        onLogout={handleLogout}
      >
        <main className="flex min-h-[calc(100vh-220px)] items-center justify-center text-gray-400">
          正在整理您的訂購紀錄...
        </main>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell
      isLoggedIn={true}
      cartQuantity={cartQuantity}
      onLogout={handleLogout}
    >
      <main className="mx-auto max-w-6xl px-4 py-10 text-[13px] text-gray-800 md:px-8">
        <header className="space-y-8">
          <h1 className="text-5xl font-black tracking-tight text-[#62695f] md:text-6xl">
            訂購紀錄
          </h1>

          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="text-2xl font-black text-gray-900 underline underline-offset-4"
          >
            ← 返回
          </button>
        </header>

        <div className="mt-16 flex flex-col gap-4 border-b border-gray-200 md:flex-row md:items-center md:justify-center">
          {BUYER_ORDER_TABS.map((tab) => {
            const count = filterOrdersByBuyerTab(orders, tab.id).length;
            const isActive = activeTabId === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className={`min-w-36 border-b-4 px-6 py-4 text-2xl font-black transition ${
                  isActive
                    ? "border-[#62695f] text-[#62695f]"
                    : "border-transparent text-gray-400 hover:text-[#62695f]"
                }`}
              >
                {tab.label}
                <span className="ml-2 text-sm font-black">({count})</span>
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <div className="mt-8 border border-red-100 bg-red-50 px-4 py-3 font-bold text-red-600">
            {errorMessage}
          </div>
        )}

        <section className="mt-8">
          {visibleOrders.length === 0 ? (
            <EmptyOrderState onContinueShopping={() => router.push("/")} />
          ) : (
            <div className="space-y-5">
              {visibleOrders.map((order) => {
                const paymentForm = getPaymentForm(order.orderID);
                const showPaymentSection = canUploadPaymentProof(order);
                const showBankAccount = shouldShowBankAccount(order.status, bankAccount);
                const showSideSection = showPaymentSection;

                return (
                  <article
                    key={order.orderID}
                    className="border border-gray-200 bg-white p-5"
                  >
                    <div className="flex flex-col gap-4 border-b border-gray-100 pb-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-gray-400">
                          Order
                        </p>
                        <h2 className="mt-1 font-mono text-xl font-black text-gray-950">
                          {order.orderID}
                        </h2>
                        <p className="mt-2 font-bold text-gray-500">
                          {formatDate(order.createdAt)}
                          {order.storeName
                            ? ` ｜ ${order.storeName} (${order.storeId || "-"})`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 md:justify-end">
                        <span className="bg-blue-50 px-3 py-1 text-sm font-black text-blue-600">
                          {order.status}
                        </span>
                        <span className="font-mono text-lg font-black text-gray-950">
                          NT$ {Number(order.totalAmount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`grid grid-cols-1 gap-5 pt-4 ${
                        showSideSection ? "lg:grid-cols-5" : ""
                      }`}
                    >
                      <div
                        className={`space-y-4 ${
                          showSideSection ? "lg:col-span-3" : ""
                        }`}
                      >
                        <div>
                          <p className="font-black text-gray-400">收貨地址</p>
                          <p className="mt-1 font-bold text-gray-700">
                            {order.shippingAddress}
                          </p>
                        </div>

                        {order.items.length > 0 && (
                          <div className="divide-y divide-gray-100 border border-gray-100">
                            {order.items.map((item) => (
                              <div
                                key={item.detailID}
                                className="flex justify-between gap-3 px-3 py-2 text-sm"
                              >
                                <span className="min-w-0 font-bold text-gray-700">
                                  {item.productName}｜{item.color} / {item.size} x{" "}
                                  {item.quantity}
                                </span>
                                <span className="shrink-0 font-mono font-black text-gray-900">
                                  NT$ {Number(item.subtotal || 0).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {showSideSection && (
                        <div className="space-y-3 lg:col-span-2">
                          {showBankAccount && bankAccount && (
                            <div className="border border-blue-100 bg-blue-50 p-4 text-sm text-gray-700">
                              <h3 className="text-lg font-black text-blue-700">匯款帳號</h3>
                              <p className="mt-2 font-bold">銀行：{bankAccount.bankName}（{bankAccount.bankCode}）</p>
                              <p className="font-bold">戶名：{bankAccount.accountName}</p>
                              <p className="font-mono text-base font-black text-gray-950">帳號：{bankAccount.accountNumber}</p>
                            </div>
                          )}

                          {showPaymentSection && (
                          <form
                            onSubmit={(event) =>
                              handleUploadPaymentProof(event, order)
                            }
                            className="space-y-3 border border-amber-100 bg-amber-50 p-4"
                          >
                            <h3 className="text-lg font-black text-amber-700">
                              上傳付款截圖
                            </h3>

                            <label className="block space-y-1">
                              <span className="font-black text-gray-600">
                                匯款帳號末五碼
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={5}
                                value={paymentForm.bankLastFive}
                                onChange={(event) =>
                                  updatePaymentForm(order.orderID, {
                                    bankLastFive: event.target.value,
                                  })
                                }
                                placeholder="例：12345"
                                className="w-full border border-gray-300 bg-white px-3 py-2 font-mono font-black text-gray-900 outline-none focus:border-gray-600"
                              />
                            </label>

                            <label className="block space-y-1">
                              <span className="font-black text-gray-600">
                                付款截圖
                              </span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(event) =>
                                  updatePaymentForm(order.orderID, {
                                    file: event.target.files?.[0] ?? null,
                                  })
                                }
                                className="w-full border border-gray-300 bg-white px-3 py-2 text-gray-900"
                              />
                            </label>

                            {paymentForm.error && (
                              <p className="font-bold text-red-600">
                                {paymentForm.error}
                              </p>
                            )}
                            {paymentForm.message && (
                              <p className="font-bold text-green-700">
                                {paymentForm.message}
                              </p>
                            )}

                            <button
                              type="submit"
                              disabled={paymentForm.uploading}
                              className="w-full bg-gray-900 px-4 py-3 font-black text-white transition hover:bg-gray-800 disabled:bg-gray-300"
                            >
                              {paymentForm.uploading ? "上傳中..." : "送出付款截圖"}
                            </button>
                          </form>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </StorefrontShell>
  );
}
