"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import StorefrontShell from "../shared/StorefrontShell";
import { registerPageShowRefresh } from "../shared/pageLifecycleRefresh.mjs";
import { apiFetch, getSession, logout } from "../shared/apiClient.mjs";

const SHIPPING_FEE = 60;

interface CartItem {
  cartItemID: number;
  productID: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  size: string;
  color: string;
  salesType: string;
  isAvailable: boolean;
}

export default function CartDetailsPage() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [orderNotes, setOrderNotes] = useState("");
  const [checkoutBlocked, setCheckoutBlocked] = useState(false);

  const fetchCartData = useCallback(async () => {
    try {
      const res = await apiFetch("/api/cart");
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
        setCartTotal(data.totalAmount || 0);
      }
    } catch (error) {
      console.error("讀取購物車明細失敗:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getSession().then((session) => {
      setIsLoggedIn(Boolean(session));
      if (session) fetchCartData();
      else setLoading(false);
    });
    return registerPageShowRefresh(window, fetchCartData);
  }, [fetchCartData]);

  const handleUpdateQuantity = async (item: CartItem, delta: number) => {
    if (delta === -1 && item.quantity <= 1) {
      handleRemoveItem(item);
      return;
    }
    try {
      const res = await apiFetch("/api/cart/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          productID: item.productID, 
          quantity: delta, 
          size: item.size, 
          color: item.color 
        }),
      });

      if (res.ok) {
        fetchCartData();
      } else {
        const errorData = await res.json();
        alert(errorData.message || "❌ 變更數量失敗，已達該規格現場可用庫存上限。");
      }
    } catch (error) { 
      console.error("更新數量通訊異常:", error); 
      alert("❌ 網路連線發生異常，請稍後再試。");
    }
  };

  const handleRemoveItem = async (item: CartItem) => {
    const confirmDelete = window.confirm("確定要將此項規格商品完全從購物車中移除嗎？");
    if (!confirmDelete) return;
    try {
      const res = await apiFetch("/api/cart/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          productID: item.productID, 
          quantity: -item.quantity, 
          size: item.size, 
          color: item.color 
        }),
      });

      if (res.ok) {
        fetchCartData();
      } else {
        const errorData = await res.json();
        alert(errorData.message || "❌ 移除購物車商品失敗。");
      }
    } catch (error) { 
      console.error("完全移除商品通訊異常:", error); 
    }
  };

  const handleLogout = async () => {
    await logout();
    setIsLoggedIn(false);
    router.push("/");
  };

  const cartQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const hasUnavailableItems = cartItems.some((item) => !item.isAvailable);
  const estimatedTotal = cartTotal + SHIPPING_FEE;

  if (loading) {
    return (
      <StorefrontShell
        isLoggedIn={isLoggedIn}
        cartQuantity={cartQuantity}
        onLogout={handleLogout}
      >
        <main className="mx-auto flex min-h-[calc(100vh-220px)] max-w-6xl items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-[22px] border border-[#e6e1d2] bg-[#f2f0e7] px-8 py-7 text-center shadow-sm">
            <p className="text-xs font-black tracking-[0.18em] text-[#62664c]">
              正在備妥您的代購清單...
            </p>
            <div className="mx-auto mt-5 h-2 w-40 overflow-hidden rounded-full bg-[#ddd8c8]">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#c47a2c]" />
            </div>
          </div>
        </main>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell
      isLoggedIn={isLoggedIn}
      cartQuantity={cartQuantity}
      onLogout={handleLogout}
    >
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 text-[#42443a] sm:px-6 sm:pb-20 sm:pt-10 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-[#ddd8c8] pb-5 sm:mb-10 sm:pb-8">
          <div>
            <p className="hidden text-xs font-black uppercase tracking-[0.24em] text-[#9a9b73] sm:block">
              Penguin Cart
            </p>
            <h1 className="text-2xl font-black tracking-[0.14em] text-[#62664c] sm:mt-3 sm:text-4xl">
              購物清單
            </h1>
            <p className="mt-4 hidden max-w-xl text-sm font-bold leading-7 tracking-[0.08em] text-[#8f907d] sm:block">
              確認想帶回家的選物、調整數量，再把備註留給企鵝小隊。
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-fit shrink-0 rounded-full border border-[#c47a2c] bg-white px-4 py-2.5 text-xs font-black tracking-[0.12em] text-[#c47a2c] transition hover:bg-[#c47a2c] hover:text-white sm:px-5 sm:py-3 sm:tracking-[0.16em]"
          >
            繼續選購
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-[#c9c4b4] bg-white/45 px-6 py-20 text-center">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-[#9a9b73]">
              Empty Cart
            </p>
            <h2 className="mt-3 text-2xl font-black tracking-[0.16em] text-[#62664c]">
              購物車目前是空的
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm font-bold leading-7 tracking-[0.08em] text-[#8f907d]">
              還沒有加入任何連線周邊物資，可以回首頁看看最新的日本選物、韓國選物與客訂代購。
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mt-8 rounded-full bg-[#62664c] px-7 py-3 text-xs font-black tracking-[0.16em] text-white transition hover:bg-[#c47a2c]"
            >
              回首頁逛逛
            </button>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            <section aria-label="購物車商品">
              <div className="flex items-center justify-between text-xs font-black tracking-[0.16em] text-[#9a9b73]">
                <span className="sm:hidden">商品</span>
                <span className="sm:hidden">小計</span>
                <span className="hidden sm:inline">商品明細</span>
                <span className="hidden sm:inline">{cartQuantity} 件商品</span>
              </div>

              <div className="mt-4 border-t border-[#ddd8c8] sm:space-y-4 sm:border-t-0">
                {cartItems.map((item, idx) => (
                  <article
                    key={`${item.cartItemID}-${idx}`}
                    className="border-b border-[#ddd8c8] bg-transparent py-5 sm:rounded-lg sm:border sm:border-[#e6e1d2] sm:bg-[#f2f0e7] sm:p-5 sm:shadow-sm sm:transition sm:duration-300 sm:hover:-translate-y-1 sm:hover:bg-[#f6f3ea] sm:hover:shadow-xl"
                  >
                    <div className="grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-3 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-5">
                      <div className="relative aspect-square w-[88px] overflow-hidden rounded-[6px] bg-[#c5cab7] sm:w-28">
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={item.name}
                            fill
                            sizes="(min-width: 640px) 112px, 88px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#aeb396] to-[#e6e1d2] text-[10px] font-black tracking-[0.2em] text-white">
                            PENGUIN
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2 sm:gap-4">
                          <div className="min-w-0">
                            <p
                              className={`text-[10px] font-black tracking-[0.14em] sm:text-[11px] ${
                                item.isAvailable ? "text-[#9a9b73]" : "text-[#b75a3c]"
                              }`}
                            >
                              {item.isAvailable
                                ? item.salesType === "PreOrder"
                                  ? "預購"
                                  : "現貨"
                                : "該商品已下架"}
                            </p>
                            <h3 className="mt-1 line-clamp-2 text-sm font-black leading-5 tracking-[0.06em] text-[#42443a] sm:text-base sm:leading-6 sm:tracking-[0.08em]">
                              {item.name}
                            </h3>
                          </div>
                          <p className="shrink-0 text-right text-sm font-black leading-5 tracking-[0.04em] text-[#42443a] sm:tracking-[0.08em]">
                            <span className="sm:hidden">
                              NT$ {(item.price * item.quantity).toLocaleString()}
                            </span>
                            <span className="hidden sm:inline">
                              NT$ {item.price.toLocaleString()}
                            </span>
                          </p>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold tracking-[0.06em] text-[#8f907d] sm:mt-3 sm:tracking-[0.08em]">
                          <span>尺寸 {item.size || "未指定"}</span>
                          <span>款式 {item.color || "未指定"}</span>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-3 sm:mt-5 sm:border-t sm:border-[#ddd8c8] sm:pt-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 items-center overflow-hidden rounded-full border border-[#ddd8c8] bg-white sm:h-10">
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item, -1)}
                                className="grid h-full w-9 place-items-center text-lg font-black text-[#62664c] transition hover:bg-[#f8f7f1] hover:text-[#c47a2c] sm:w-10"
                                aria-label={`減少 ${item.name} 數量`}
                              >
                                -
                              </button>
                              <span className="min-w-9 px-1 text-center text-sm font-black text-[#42443a] sm:min-w-10 sm:px-2">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item, 1)}
                                disabled={!item.isAvailable}
                                className="grid h-full w-9 place-items-center text-lg font-black text-[#62664c] transition hover:bg-[#f8f7f1] hover:text-[#c47a2c] disabled:cursor-not-allowed disabled:opacity-35 sm:w-10"
                                aria-label={`增加 ${item.name} 數量`}
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item)}
                              className="px-1 py-2 text-xs font-black tracking-[0.08em] text-[#9a9b73] transition hover:text-[#c47a2c] sm:px-3 sm:tracking-[0.12em] sm:hover:bg-white"
                            >
                              移除
                            </button>
                          </div>

                          <div className="hidden text-right sm:block">
                            <p className="text-[11px] font-black tracking-[0.16em] text-[#9a9b73]">
                              商品小計
                            </p>
                            <p className="mt-1 text-lg font-black tracking-[0.08em] text-[#c47a2c]">
                              NT$ {(item.price * item.quantity).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside className="rounded-lg border border-[#e6e1d2] bg-[#f2f0e7] p-5 shadow-sm lg:mt-8 lg:sticky lg:top-36">
              <div data-testid="desktop-cart-summary" className="hidden sm:block">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-[#9a9b73]">
                  Order Summary
                </p>
                <h2 className="mt-2 text-xl font-black tracking-[0.14em] text-[#62664c]">
                  訂單摘要
                </h2>

                <div className="mt-6 space-y-3 border-y border-[#ddd8c8] py-5 text-sm font-bold tracking-[0.08em] text-[#62664c]">
                  <div className="flex items-center justify-between gap-4">
                    <span>商品數量</span>
                    <span>{cartQuantity} 件</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span>商品小計</span>
                    <span>NT$ {cartTotal.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span>運費</span>
                    <span>NT$ {SHIPPING_FEE.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <label className="block text-[11px] font-black tracking-[0.14em] text-[#62664c] sm:mt-6">
                訂單備註
              </label>
              <div className="mt-2">
                <textarea
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="有什麼想對企鵝代購小隊說的話，都可以寫在這裡。"
                  rows={3}
                  className="w-full resize-none rounded-xl border border-[#ddd8c8] bg-white px-3 py-3 text-sm font-bold leading-6 text-[#42443a] outline-none transition placeholder:text-[#aaa88f] focus:border-[#c47a2c] focus:ring-2 focus:ring-[#c47a2c]/15"
                />
              </div>

              <div
                data-testid="mobile-cart-totals"
                className="mt-6 space-y-3 border-t border-[#ddd8c8] pt-5 text-sm font-bold tracking-[0.08em] text-[#62664c] sm:hidden"
              >
                <div className="flex items-center justify-between gap-4">
                  <span>商品數量</span>
                  <span>{cartQuantity} 件</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span>運費</span>
                  <span>NT$ {SHIPPING_FEE.toLocaleString()}</span>
                </div>
              </div>

              <div className="mt-6 flex items-end justify-between gap-4">
                <span className="text-sm font-black tracking-[0.12em] text-[#62664c]">
                  總金額
                </span>
                <span className="text-2xl font-black tracking-[0.08em] text-[#42443a]">
                  TWD ${estimatedTotal.toLocaleString()}
                </span>
              </div>
              <p className="mt-3 text-xs font-bold leading-6 tracking-[0.08em] text-[#8f907d]">
                付款資訊將於結帳頁面確認。
              </p>
              <button
                type="button"
                onClick={() => {
                  if (hasUnavailableItems) {
                    setCheckoutBlocked(true);
                    return;
                  }
                  sessionStorage.setItem("checkout_notes", orderNotes);
                  router.push("/checkout");
                }}
                aria-live="polite"
                className={`mt-6 w-full rounded-full px-6 py-3.5 text-xs font-black tracking-[0.18em] text-white transition ${
                  checkoutBlocked && hasUnavailableItems
                    ? "bg-[#b75a3c]"
                    : "bg-[#62664c] hover:bg-[#c47a2c]"
                }`}
              >
                {checkoutBlocked && hasUnavailableItems
                  ? "請先移除該商品才能結帳"
                  : "前往結帳"}
              </button>
            </aside>
          </div>
        )}
      </main>
    </StorefrontShell>
  );
}
