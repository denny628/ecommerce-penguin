"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL, apiFetch, getSession, logout } from "../../shared/apiClient.mjs";
import StorefrontShell from "../../shared/StorefrontShell";

interface ProfileDto {
  userID?: number;
  email: string;
  fullName?: string | null;
  phone?: string | null;
  address?: string | null;
  instagram?: string | null;
  role?: string;
}

interface CartItemDto {
  quantity: number;
}

export default function ProfileSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [storeId, setStoreId] = useState("");
  const [cartQuantity, setCartQuantity] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogout = useCallback(async () => {
    await logout();
    router.push("/");
  }, [router]);

  const hydrateProfileForm = useCallback((user: ProfileDto) => {
    setProfile(user);
    setFullName(user.fullName || "");
    setPhone(user.phone || "");
    setInstagram(user.instagram || "");
    setStoreId(user.address || "");
  }, []);

  const loadSettings = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      alert("請先登入後再維護帳號資料。");
      router.push("/login");
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const [profileRes, cartRes] = await Promise.all([
        apiFetch(`${API_BASE_URL}/api/profile`, { cache: "no-store" }),
        apiFetch(`${API_BASE_URL}/api/cart`, { cache: "no-store" }),
      ]);

      if (!profileRes.ok) {
        throw new Error("帳號資料讀取失敗。");
      }

      const profileData = await profileRes.json();
      hydrateProfileForm(profileData.user);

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
      console.error("讀取帳號維護資料失敗:", error);
      setErrorMessage("目前無法讀取帳號資料，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }, [hydrateProfileForm, router]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const session = await getSession();
    if (!session) {
      router.push("/login");
      return;
    }

    setSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      const res = await apiFetch(`${API_BASE_URL}/api/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          phone,
          instagram,
          address: storeId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "帳號資料儲存失敗。");
      }

      hydrateProfileForm(data.user);

      setMessage("帳號資料與 7-11 門市店號已儲存。");
    } catch (error) {
      console.error("儲存帳號資料失敗:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "帳號資料儲存失敗。"
      );
    } finally {
      setSaving(false);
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
      <main className="mx-auto max-w-4xl px-4 py-10 text-[13px] text-gray-800 md:px-8">
        <header className="space-y-8">
          <h1 className="text-5xl font-black tracking-tight text-[#62695f] md:text-6xl">
            帳號資料
          </h1>

          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="text-2xl font-black text-gray-900 underline underline-offset-4"
          >
            ← 返回
          </button>
        </header>

        {(message || errorMessage) && (
          <div
            className={`mt-8 border px-4 py-3 font-bold ${
              errorMessage
                ? "border-red-100 bg-red-50 text-red-600"
                : "border-green-100 bg-green-50 text-green-700"
            }`}
          >
            {errorMessage || message}
          </div>
        )}

        <form
          onSubmit={handleSaveProfile}
          className="mt-10 border border-gray-200 bg-white p-6 md:p-8"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <label className="space-y-2 md:col-span-2">
              <span className="block text-lg font-black text-gray-600">
                Email
              </span>
              <input
                type="email"
                value={profile?.email || ""}
                readOnly
                className="w-full border border-gray-200 bg-gray-50 px-4 py-3 font-bold text-gray-500 outline-none"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-lg font-black text-gray-600">
                姓名
              </span>
              <input
                type="text"
                value={fullName}
                maxLength={50}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="請輸入姓名"
                className="w-full border border-gray-300 bg-white px-4 py-3 font-bold text-gray-900 outline-none focus:border-gray-600"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-lg font-black text-gray-600">
                電話
              </span>
              <input
                type="tel"
                value={phone}
                maxLength={255}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="請輸入電話"
                className="w-full border border-gray-300 bg-white px-4 py-3 font-bold text-gray-900 outline-none focus:border-gray-600"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-lg font-black text-gray-600">
                Instagram
              </span>
              <input
                type="text"
                value={instagram}
                maxLength={100}
                onChange={(event) => setInstagram(event.target.value)}
                placeholder="例：penguin_shop"
                className="w-full border border-gray-300 bg-white px-4 py-3 font-bold text-gray-900 outline-none focus:border-gray-600"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-lg font-black text-gray-600">
                常用 7-11 門市店號
              </span>
              <input
                type="text"
                value={storeId}
                maxLength={20}
                onChange={(event) => setStoreId(event.target.value)}
                placeholder="例：123456"
                className="w-full border border-gray-300 bg-white px-4 py-3 font-mono font-black text-gray-900 outline-none focus:border-gray-600"
              />
            </label>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => router.push("/profile")}
              className="border border-gray-300 bg-white px-6 py-3 font-black text-gray-700 transition hover:bg-gray-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-gray-900 px-8 py-3 font-black text-white transition hover:bg-gray-800 disabled:bg-gray-300"
            >
              {saving ? "儲存中..." : "儲存"}
            </button>
          </div>
        </form>
      </main>
    </StorefrontShell>
  );
}
