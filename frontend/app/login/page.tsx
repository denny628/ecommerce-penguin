"use client";

import { useEffect, useState } from "react";
import { GoogleOAuthProvider, GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import Image from "next/image";
import { useRouter } from "next/navigation";
import StorefrontShell from "../shared/StorefrontShell";
import {
  PENGUIN_BRAND_ENGLISH,
  PENGUIN_BRAND_NAME,
  PENGUIN_LOGO_SRC,
} from "../shared/homePagePresentation.mjs";
import { completeGoogleLogin } from "./googleLoginFlow.mjs";
import { getGoogleOAuthSafeUrl } from "./oauthOrigin.mjs";
import { API_BASE_URL } from "../shared/apiClient.mjs";

export default function LoginPage() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    const safeUrl = getGoogleOAuthSafeUrl(window.location.href);
    if (safeUrl) {
      window.location.replace(safeUrl);
    }
  }, []);

  const handleSuccess = async (credentialResponse: CredentialResponse) => {
    setErrorMessage("");
    setIsSigningIn(true);

    try {
      await completeGoogleLogin({
        credential: credentialResponse.credential,
        apiBaseUrl: API_BASE_URL,
        fetcher: fetch,
        redirect: (path: string) => {
          router.replace(path);
        },
      });
    } catch (error) {
      console.error("Google 登入失敗:", error);
      setIsSigningIn(false);
      setErrorMessage(error instanceof Error ? error.message : "無法連線至伺服器，請確認後端已啟動。");
    }
  };

  return (
    <StorefrontShell isLoggedIn={false} cartQuantity={0}>
      <main className="mx-auto grid min-h-[calc(100vh-270px)] w-full max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <section className="order-2 lg:order-1">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-[#9a9b73]">
            {PENGUIN_BRAND_ENGLISH}
          </p>
          <h1 className="mt-4 text-3xl font-medium leading-tight tracking-[0.16em] text-[#5f6352] sm:text-5xl">
            會員登入
          </h1>
          <p className="mt-6 max-w-xl text-sm font-bold leading-8 tracking-[0.14em] text-[#777865]">
            用 Google 帳號快速登入，第一次登入會自動建立會員資料。
          </p>

          {/* <div className="mt-9 grid gap-4 sm:grid-cols-3">
            {["Google 認證", "自動建檔", "安心結帳"].map((label) => (
              <div
                key={label}
                className="border border-[#ddd8c8] bg-[#f2f0e7] px-5 py-4 text-xs font-black tracking-[0.16em] text-[#62664c]"
              >
                {label}
              </div>
            ))}
          </div> */}
        </section>

        <section className="order-1 border border-[#ddd8c8] bg-white/65 p-5 shadow-sm sm:p-9 lg:order-2">
          <div className="flex items-center gap-4">
            <Image
              src={PENGUIN_LOGO_SRC}
              alt={PENGUIN_BRAND_NAME}
              width={72}
              height={72}
              className="h-[72px] w-[72px] rounded-full border border-[#ddd8c8] bg-white object-cover shadow-sm"
              priority
            />
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#9a9b73]">
                Sign in
              </p>
              <h2 className="mt-1 text-xl font-black tracking-[0.16em] text-[#42443a]">
                {PENGUIN_BRAND_NAME}會員
              </h2>
            </div>
          </div>

          <div className="mt-8 border-y border-[#eee9d9] py-8">
            <p className="mb-5 text-xs font-black tracking-[0.18em] text-[#62664c]">
              選擇 Google 帳號繼續
            </p>

            {clientId ? (
              <GoogleOAuthProvider clientId={clientId}>
                <GoogleLogin
                  onSuccess={handleSuccess}
                  onError={() => {
                    setIsSigningIn(false);
                    setErrorMessage("Google 登入視窗已關閉或發生錯誤，請再試一次。");
                  }}
                  shape="pill"
                  text="continue_with"
                  theme="outline"
                  width="280"
                />
              </GoogleOAuthProvider>
            ) : (
              <p className="text-sm font-bold leading-7 tracking-[0.08em] text-[#9a4d2c]">
                尚未設定 Google Client ID，請先設定 NEXT_PUBLIC_GOOGLE_CLIENT_ID。
              </p>
            )}

            {isSigningIn && (
              <p className="mt-5 text-xs font-black tracking-[0.16em] text-[#c47a2c]">
                登入中，正在帶你回首頁...
              </p>
            )}

            {errorMessage && (
              <p className="mt-5 text-sm font-bold leading-7 tracking-[0.08em] text-[#9a4d2c]">
                {errorMessage}
              </p>
            )}
          </div>

          <p className="mt-6 text-xs font-bold leading-6 tracking-[0.12em] text-[#8b8d7d]">
            目前僅開放 Google 登入；我們會使用 Google 已驗證的 Email 建立會員，不另外發送註冊驗證信。
          </p>
        </section>
      </main>
    </StorefrontShell>
  );
}
