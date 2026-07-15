"use client";

import { usePathname, useRouter } from "next/navigation";
import { getAccountMenuItems } from "./accountMenu.mjs";

interface AccountMenuItem {
  id: string;
  label: string;
  href?: string;
  route?: string;
  action?: string;
}

interface BuyerTopNavProps {
  isLoggedIn: boolean;
  cartQuantity?: number;
  onLogout?: () => void;
}

interface BuyerTopNavActionsProps extends BuyerTopNavProps {
  variant?: "default" | "storefront";
}

function AccountIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-6 w-6 md:h-8 md:w-8"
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

function ShoppingBagIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-6 w-6 md:h-8 md:w-8"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M6 8h12l1 13H5L6 8Z" />
      <path d="M9 8a3 3 0 0 1 6 0" />
    </svg>
  );
}

export function BuyerTopNavActions({
  isLoggedIn,
  cartQuantity = 0,
  onLogout,
  variant = "default",
}: BuyerTopNavActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isStorefront = variant === "storefront";
  const accountMenuItems = getAccountMenuItems({ storefront: isStorefront }) as AccountMenuItem[];

  const scrollToProfileSection = (href?: string) => {
    if (!href) return;
    document.querySelector(href)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleAccountMenuClick = (item: AccountMenuItem) => {
    if (item.action === "logout") {
      onLogout?.();
      return;
    }

    if (item.route) {
      router.push(item.route);
      return;
    }

    if (!item.href) return;

    if (pathname === "/profile") {
      scrollToProfileSection(item.href);
      return;
    }

    router.push(`/profile${item.href}`);
  };

  const handleAccountTriggerClick = () => {
    if (isStorefront) {
      router.push("/profile");
    }
  };

  const renderAccountMenu = () => (
    <div className="group relative">
      <button
        type="button"
        onClick={handleAccountTriggerClick}
        className={
          isStorefront
            ? "py-1.5 transition hover:text-[#c47a2c]"
            : "flex items-center gap-2 py-1.5 text-sm font-black text-[#62695f] transition hover:text-gray-950 md:gap-3 md:text-xl"
        }
      >
        {!isStorefront && <AccountIcon />}
        <span>我的帳號</span>
      </button>

      <div
        className={
          isStorefront
            ? "invisible pointer-events-none absolute right-0 top-full z-50 w-56 translate-y-2 border border-[#ddd8c8] bg-white/95 p-4 text-left opacity-0 shadow-2xl transition duration-200 group-hover:pointer-events-auto group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100"
            : "invisible absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 border border-gray-200 bg-white p-6 text-left opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 md:left-0 md:w-80 md:translate-x-0"
        }
      >
        <div className={isStorefront ? "space-y-1" : "space-y-3"}>
          {accountMenuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleAccountMenuClick(item)}
              className={
                isStorefront
                  ? "block w-full px-3 py-2 text-left text-sm font-black tracking-[0.12em] text-[#62664c] transition hover:bg-[#f8f7f1] hover:text-[#c47a2c]"
                  : "block w-full px-3 py-2 text-left text-lg font-black text-[#62695f] transition hover:bg-gray-50 hover:text-gray-950 md:text-2xl"
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderCartButton = () => (
    <button
      type="button"
      onClick={() => router.push("/cart")}
      className={
        isStorefront
          ? "relative py-1.5 transition hover:text-[#c47a2c]"
          : "relative flex items-center gap-2 py-1.5 text-sm font-black text-[#62695f] transition hover:text-gray-950 md:gap-3 md:text-xl"
      }
    >
      {!isStorefront && <ShoppingBagIcon />}
      {(isStorefront || cartQuantity > 0) && (
        <span
          className={
            isStorefront
              ? "absolute -left-3 -top-3 grid min-h-5 min-w-5 place-items-center rounded-full bg-[#c47a2c] px-1 text-[10px] leading-none text-white"
              : "absolute -top-2 left-4 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#ca691c] px-1.5 text-xs font-black text-white md:left-5"
          }
        >
          {cartQuantity}
        </span>
      )}
      <span>購物車</span>
    </button>
  );

  return (
    <div className={isStorefront ? "flex items-center gap-4 sm:gap-7" : "flex items-center gap-3 md:gap-8"}>
      {isLoggedIn ? (
        isStorefront ? (
          <>
            {renderCartButton()}
            {renderAccountMenu()}
          </>
        ) : (
          <>
            {renderAccountMenu()}
            {renderCartButton()}
          </>
        )
      ) : (
        <button
          type="button"
          onClick={() => router.push("/login")}
          className={
            isStorefront
              ? "py-1.5 transition hover:text-[#c47a2c]"
              : "rounded-full bg-gray-900 px-5 py-2 text-sm font-black text-white transition hover:bg-gray-700"
          }
        >
          登入
        </button>
      )}
    </div>
  );
}

export default function BuyerTopNav({
  isLoggedIn,
  cartQuantity = 0,
  onLogout,
}: BuyerTopNavProps) {
  const router = useRouter();

  return (
    <nav className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-4 shadow-xs md:px-8">
      <h1
        className="cursor-pointer text-sm font-black tracking-wider text-gray-950 md:text-base"
        onClick={() => router.push("/")}
      >
        企鵝小隊代購商城 🐧
      </h1>

      <BuyerTopNavActions isLoggedIn={isLoggedIn} cartQuantity={cartQuantity} onLogout={onLogout} />
    </nav>
  );
}
