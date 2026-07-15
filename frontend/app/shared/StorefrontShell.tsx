"use client";

import { ReactNode, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "./apiClient.mjs";
import { BuyerTopNavActions } from "./BuyerTopNav";
import {
  PENGUIN_BRAND_NAME,
  PENGUIN_LOGO_SRC,
  buildCategoryTagMenuItems,
  fallbackCategories,
  normalizeStorefrontCategories,
} from "./homePagePresentation.mjs";
import { buildStorefrontFilterUrl } from "./storefrontFilterNavigation.mjs";

interface StorefrontCategory {
  categoryID: number;
  name: string;
}

interface StorefrontProduct {
  categoryID?: number;
  tagID?: number | null;
  isActive?: boolean;
}

interface StorefrontTag {
  tagID: number;
  name: string;
  isActive?: boolean;
}

interface StorefrontShellProps {
  children: ReactNode;
  isLoggedIn: boolean;
  cartQuantity?: number;
  categories?: StorefrontCategory[];
  products?: StorefrontProduct[];
  tags?: StorefrontTag[];
  searchKeyword?: string;
  onSearchKeywordChange?: (value: string) => void;
  onLogout?: () => void;
  onCategoryPick?: (categoryID: number | null) => void;
  onTagPick?: (categoryID: number | null, tagID: number) => void;
}

export async function fetchStorefrontHeaderData({
  apiBaseUrl = API_BASE_URL,
  fetcher = fetch,
} = {}) {
  const [categoryResult, productResult, tagResult] = await Promise.allSettled([
    fetcher(`${apiBaseUrl}/api/products/categories`, { cache: "no-store" }),
    fetcher(`${apiBaseUrl}/api/products`, { cache: "no-store" }),
    fetcher(`${apiBaseUrl}/api/products/tags`, { cache: "no-store" }),
  ]);

  const readJson = async (result: PromiseSettledResult<Response>, fallback: unknown[]) => {
    if (result.status !== "fulfilled" || !result.value.ok) return fallback;
    const data = await result.value.json();
    return Array.isArray(data) ? data : fallback;
  };

  const categories = await readJson(categoryResult, fallbackCategories);

  return {
    categories: normalizeStorefrontCategories(categories as StorefrontCategory[], fallbackCategories),
    products: await readJson(productResult, []),
    tags: await readJson(tagResult, []),
  };
}

export default function StorefrontShell({
  children,
  isLoggedIn,
  cartQuantity = 0,
  categories,
  products,
  tags,
  searchKeyword,
  onSearchKeywordChange,
  onLogout,
  onCategoryPick,
  onTagPick,
}: StorefrontShellProps) {
  const shouldFetchHeaderData =
    categories === undefined || products === undefined || tags === undefined;
  const [headerData, setHeaderData] = useState({
    categories: fallbackCategories,
    products: [] as StorefrontProduct[],
    tags: [] as StorefrontTag[],
  });

  useEffect(() => {
    if (!shouldFetchHeaderData) return;

    let isMounted = true;

    fetchStorefrontHeaderData()
      .then((data) => {
        if (!isMounted) return;
        setHeaderData(data as {
          categories: StorefrontCategory[];
          products: StorefrontProduct[];
          tags: StorefrontTag[];
        });
      })
      .catch((error) => {
        console.error("讀取共用商品選單資料失敗:", error);
      });

    return () => {
      isMounted = false;
    };
  }, [shouldFetchHeaderData]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f7f1] text-[#42443a] antialiased">
      <StorefrontHeader
        isLoggedIn={isLoggedIn}
        cartQuantity={cartQuantity}
        categories={categories ?? headerData.categories}
        products={products ?? headerData.products}
        tags={tags ?? headerData.tags}
        searchKeyword={searchKeyword}
        onSearchKeywordChange={onSearchKeywordChange}
        onLogout={onLogout}
        onCategoryPick={onCategoryPick}
        onTagPick={onTagPick}
      />
      <div className="flex-1">{children}</div>
      <StorefrontFooter />
    </div>
  );
}

export function StorefrontHeader({
  isLoggedIn,
  cartQuantity,
  categories,
  products,
  tags,
  searchKeyword,
  onSearchKeywordChange,
  onLogout,
  onCategoryPick,
  onTagPick,
}: {
  isLoggedIn: boolean;
  cartQuantity: number;
  categories: StorefrontCategory[];
  products: StorefrontProduct[];
  tags: StorefrontTag[];
  searchKeyword?: string;
  onSearchKeywordChange?: (value: string) => void;
  onLogout?: () => void;
  onCategoryPick?: (categoryID: number | null) => void;
  onTagPick?: (categoryID: number | null, tagID: number) => void;
}) {
  const router = useRouter();
  const [localSearchKeyword, setLocalSearchKeyword] = useState("");
  const [openCategoryKey, setOpenCategoryKey] = useState<string | null>(null);
  const categoryTagMenuItems = buildCategoryTagMenuItems(categories, products, tags);
  const currentSearchKeyword = searchKeyword ?? localSearchKeyword;

  const goToStorefront = () => {
    router.push("/#product-section");
  };

  const handleSearchChange = (value: string) => {
    if (onSearchKeywordChange) {
      onSearchKeywordChange(value);
      return;
    }

    setLocalSearchKeyword(value);
  };

  const handleCategoryPick = (categoryID: number | null) => {
    if (onCategoryPick) {
      onCategoryPick(categoryID);
      return;
    }

    router.push(buildStorefrontFilterUrl(categoryID, null));
  };

  const handleTagPick = (categoryID: number | null, tagID: number) => {
    if (onTagPick) {
      onTagPick(categoryID, tagID);
      return;
    }

    router.push(buildStorefrontFilterUrl(categoryID, tagID));
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#ddd8c8] bg-[#f8f7f1]/95 backdrop-blur-xl">
      <div className="mx-auto grid max-w-7xl grid-cols-2 items-center gap-4 px-4 py-4 sm:px-6 md:grid-cols-[180px_minmax(240px,460px)_1fr] md:py-6 lg:px-8">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="flex w-fit flex-col items-center gap-1 text-[#62664c]"
          aria-label="回首頁"
        >
          <Image
            src={PENGUIN_LOGO_SRC}
            alt={PENGUIN_BRAND_NAME}
            width={56}
            height={56}
            className="h-14 w-14 rounded-full border border-[#ddd8c8] bg-white object-cover shadow-sm"
          />
          <span className="text-[11px] font-black tracking-[0.2em]">{PENGUIN_BRAND_NAME}</span>
        </button>

        <label className="order-3 col-span-2 flex h-12 items-center gap-3 rounded-full border border-[#777865] bg-white px-5 md:order-none md:col-span-1">
          <input
            type="search"
            value={currentSearchKeyword}
            onChange={(event) => handleSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (!onSearchKeywordChange && event.key === "Enter") {
                event.preventDefault();
                goToStorefront();
              }
            }}
            placeholder="搜尋"
            className="w-full bg-transparent text-sm font-medium tracking-[0.14em] outline-none placeholder:text-[#9a9b73]"
          />
          <span className="text-2xl text-[#62664c]">⌕</span>
        </label>

        <div className="justify-self-end text-sm font-black tracking-[0.12em] text-[#42443a]">
          <BuyerTopNavActions
            isLoggedIn={isLoggedIn}
            cartQuantity={cartQuantity}
            onLogout={onLogout}
            variant="storefront"
          />
        </div>
      </div>

      <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-7 gap-y-2 px-4 pb-4 text-sm font-black tracking-[0.16em] text-[#42443a] sm:px-6 lg:px-8">
        <button type="button" onClick={() => handleCategoryPick(null)} className="shrink-0 transition hover:text-[#c47a2c]">
          首頁
        </button>

        <div className="group relative shrink-0 py-1">
          <button type="button" className="transition hover:text-[#c47a2c]">
            所有商品⌄
          </button>

          <div className="invisible pointer-events-none absolute left-0 top-full z-50 w-max min-w-max border border-[#ddd8c8] bg-[#f8f7f1]/95 p-4 opacity-0 shadow-2xl transition duration-200 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100">
            {categoryTagMenuItems.map((item) => {
              const categoryKey = `${item.categoryID ?? "fallback"}-${item.label}`;

              return (
                <div
                  key={categoryKey}
                  className="relative"
                  onMouseEnter={() => setOpenCategoryKey(categoryKey)}
                  onMouseLeave={() => setOpenCategoryKey(null)}
                  onFocus={() => setOpenCategoryKey(categoryKey)}
                >
                  <button
                    type="button"
                    onClick={() => handleCategoryPick(item.categoryID)}
                    className="flex w-full min-w-max items-center justify-between gap-8 whitespace-nowrap border-b border-[#eee9d9] py-3 text-left transition hover:text-[#c47a2c]"
                  >
                    <span>{item.label}</span>
                    <span>{item.tags.length > 0 ? "›" : ""}</span>
                  </button>

                  {item.tags.length > 0 && openCategoryKey === categoryKey && (
                    <div className="absolute left-full top-0 z-50 w-max min-w-max border border-[#ddd8c8] bg-[#f8f7f1]/95 p-4 shadow-2xl">
                      {item.tags.map((tag) => (
                        <button
                          key={`${categoryKey}-${tag.tagID}`}
                          type="button"
                          onClick={() => handleTagPick(item.categoryID, tag.tagID)}
                          className="block w-full min-w-max whitespace-nowrap border-b border-[#eee9d9] py-3 text-left text-xs transition last:border-0 hover:text-[#c47a2c]"
                        >
                          {tag.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button type="button" onClick={() => handleCategoryPick(null)} className="shrink-0 transition hover:text-[#c47a2c]">
          關於企鵝小隊⌄
        </button>
      </nav>
    </header>
  );
}

export function StorefrontFooter() {
  return (
    <footer id="storefront-footer" className="bg-[#B8E1FF] px-6 py-14 text-center text-[#3f4548]">
      <div className="mx-auto grid max-w-3xl gap-10 sm:grid-cols-2 sm:items-start">
        <div>
          <h2 className="text-sm font-black uppercase tracking-[0.28em]">MAIL</h2>
          <p className="mt-4 text-sm font-semibold tracking-[0.08em]">teampenguin9527@gmail.com</p>
        </div>

        <div>
          <h2 className="text-sm font-black uppercase tracking-[0.28em]">IG</h2>
          <p className="mt-4 text-sm font-semibold tracking-[0.08em]">teampenguin9527</p>
        </div>
      </div>

      <p className="mt-12 text-xs font-semibold tracking-[0.12em]">© 2026 Penguin</p>
    </footer>
  );
}
