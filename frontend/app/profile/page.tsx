"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL, apiFetch, apiUrl, getSession, logout } from "../shared/apiClient.mjs";
import StorefrontShell from "../shared/StorefrontShell";
import { getLatestOrder, getProfileShortcutItems } from "./profileData.mjs";

interface ProfileDto {
  email: string;
  fullName?: string | null;
}

interface CartItemDto {
  quantity: number;
}

interface OrderHistoryItem {
  orderID: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  items: {
    detailID: number;
    productName: string;
    imageUrl?: string;
    size: string;
    color: string;
    quantity: number;
    subtotal: number;
  }[];
}

function AccountIcon() {
  return (
    <svg
      aria-hidden="true"
      className="mx-auto h-8 w-8 md:h-10 md:w-10"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M20 21a8 8 0 0 0-16 0" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function AddressIcon() {
  return (
    <svg
      aria-hidden="true"
      className="mx-auto h-8 w-8 md:h-10 md:w-10"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M8 6h13" />
      <path d="M8 12h13" />
      <path d="M8 18h13" />
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
    </svg>
  );
}

function OrderIcon() {
  return (
    <svg
      aria-hidden="true"
      className="mx-auto h-8 w-8 md:h-10 md:w-10"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M6 7h12l1 14H5L6 7Z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
    </svg>
  );
}

function getShortcutIcon(id: string) {
  if (id === "account") return <AccountIcon />;
  if (id === "address") return <AddressIcon />;
  return <OrderIcon />;
}

function formatDate(dateString?: string) {
  if (!dateString) return "-";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function normalizeImageUrl(imageUrl?: string) {
  if (!imageUrl || imageUrl === "📦") return "";
  if (imageUrl.startsWith("http")) return imageUrl;
  return apiUrl(imageUrl);
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [orders, setOrders] = useState<OrderHistoryItem[]>([]);
  const [cartQuantity, setCartQuantity] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogout = useCallback(async () => {
    await logout();
    router.push("/");
  }, [router]);

  const loadProfileSummary = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      alert("請先登入後再進入我的帳號。");
      router.push("/login");
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const [profileRes, cartRes, ordersRes] = await Promise.all([
        apiFetch(`${API_BASE_URL}/api/profile`, { cache: "no-store" }),
        apiFetch(`${API_BASE_URL}/api/cart`, { cache: "no-store" }),
        apiFetch(`${API_BASE_URL}/api/orders/my`, { cache: "no-store" }),
      ]);

      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setProfile(profileData.user);
      }

      if (cartRes.ok) {
        const cartData = await cartRes.json();
        const cartItems: CartItemDto[] = Array.isArray(cartData.items)
          ? cartData.items
          : [];
        setCartQuantity(
          cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0)
        );
      }

      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
      }

      if (!profileRes.ok || !ordersRes.ok) {
        setErrorMessage("部分帳號資料暫時無法讀取，請稍後重新整理。");
      }
    } catch (error) {
      console.error("讀取我的帳號總覽失敗:", error);
      setErrorMessage("後端目前沒有回應，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfileSummary();
  }, [loadProfileSummary]);

  const latestOrder = getLatestOrder(orders) as OrderHistoryItem | null;
  const firstItem = latestOrder?.items?.[0];
  const firstItemImage = normalizeImageUrl(firstItem?.imageUrl);
  const displayName = profile?.fullName || profile?.email || "會員";

  if (loading) {
    return (
      <StorefrontShell
        isLoggedIn={true}
        cartQuantity={cartQuantity}
        onLogout={handleLogout}
      >
        <main className="flex min-h-[calc(100vh-220px)] items-center justify-center text-gray-400">
          正在整理您的帳號資料...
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
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 text-[13px] text-gray-800 md:px-8">
        <header className="space-y-8">
          <h1 className="text-[2.4rem] font-black tracking-tight text-[#62695f] md:text-6xl">
            我的帳號
          </h1>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-3 text-[1.2rem] font-black text-gray-900 underline underline-offset-4 md:text-2xl"
          >
            <span aria-hidden="true">↪</span>
            登出
          </button>
        </header>

        <section className="space-y-6">
          <h2 className="text-[1.8rem] font-black tracking-tight text-[#62695f] md:text-4xl">
            您好，{displayName}．
          </h2>

          <div className="grid grid-cols-3 border border-gray-200 bg-white">
            {getProfileShortcutItems().map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => router.push(item.route)}
                className="border-r border-gray-100 px-2 py-6 text-center text-[#62695f] transition last:border-r-0 hover:bg-gray-50 md:px-6 md:py-10"
              >
                {getShortcutIcon(item.id)}
                <span className="mt-3 block text-sm font-black md:mt-4 md:text-xl">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {errorMessage && (
          <div className="border border-red-100 bg-red-50 px-4 py-3 font-bold text-red-600">
            {errorMessage}
          </div>
        )}

        <section className="space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[1.8rem] font-black tracking-tight text-[#62695f] md:text-4xl">
              近期訂購紀錄
            </h2>
            <button
              type="button"
              onClick={() => router.push("/profile/orders")}
              className="text-2xl font-black text-gray-900 underline underline-offset-4"
            >
              查看全部
            </button>
          </div>

          {!latestOrder ? (
            <div className="border border-gray-200 bg-white px-6 py-16 text-center text-xl font-black text-gray-400">
              目前還沒有訂購紀錄。
            </div>
          ) : (
            <article className="min-h-64 border border-gray-200 bg-white p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-4">
                    <h3 className="font-mono text-2xl font-black text-[#62695f] md:text-3xl">
                      #{latestOrder.orderID.replace(/^ORD-/, "")}
                    </h3>
                    <span className="font-mono text-sm font-black text-gray-400 md:text-2xl">
                      {formatDate(latestOrder.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-black text-blue-600 md:px-6 md:py-2 md:text-lg">
                    {latestOrder.status}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex min-h-36 flex-col justify-between gap-6 md:flex-row">
                <div className="flex gap-5">
                  <div className="flex h-[4.8rem] w-[4.8rem] shrink-0 items-center justify-center overflow-hidden bg-gray-50 md:h-24 md:w-24">
                    {firstItemImage ? (
                      <img
                        src={firstItemImage}
                        alt={firstItem?.productName || "訂單商品"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-3xl">📦</span>
                    )}
                  </div>

                  {firstItem && (
                    <div className="space-y-2">
                      <p className="text-lg font-black text-gray-800">
                        {firstItem.productName}
                      </p>
                      <p className="font-bold text-gray-400">
                        {firstItem.color} / {firstItem.size} x{" "}
                        {firstItem.quantity}
                      </p>
                    </div>
                  )}
                </div>

                <p className="self-end font-mono text-[1.2rem] font-black text-[#62695f] md:text-2xl">
                  總共: NT$ {Number(latestOrder.totalAmount || 0).toLocaleString()}
                </p>
              </div>
            </article>
          )}
        </section>
      </main>
    </StorefrontShell>
  );
}
