"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { refreshHomePageData } from "./shared/homePageData.mjs";
import {
  PENGUIN_BRAND_ENGLISH,
  PENGUIN_BRAND_NAME,
  fallbackCategories,
  getActiveStorefrontProducts,
  hasUsableProductImage,
  normalizeStorefrontCategories,
  paginateProducts,
  pickHeroProducts,
} from "./shared/homePagePresentation.mjs";
import { registerPageShowRefresh } from "./shared/pageLifecycleRefresh.mjs";
import { StorefrontFooter, StorefrontHeader } from "./shared/StorefrontShell";
import {
  buildStorefrontFilterUrl,
  readStorefrontFilterParams,
} from "./shared/storefrontFilterNavigation.mjs";
import { API_BASE_URL, apiFetch, getSession, logout } from "./shared/apiClient.mjs";
import {
  markShoppingNoticeConfirmed,
  shouldShowShoppingNotice,
} from "./shared/shoppingNotice.mjs";

interface Product {
  productID: number;
  categoryID: number;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  tagID?: number | null;
  salesType?: string;
  isActive?: boolean;
  createdAt?: string;
  stock?: number;
  totalStock?: number;
  isSoldOut?: boolean;
}

interface CartItem {
  cartItemID: number;
  productID: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  size: string;
  color: string;
}

interface Category {
  categoryID: number;
  name: string;
  slug?: string;
  isActive?: boolean;
  parentCategoryID?: number | null;
  heroImageUrl?: string | null;
  cardImageUrl?: string | null;
}

interface Tag {
  tagID: number;
  name: string;
  isActive?: boolean;
}

interface HomeSlide {
  productID: number;
  alt: string;
  imageUrl: string;
}

function normalizeImageUrl(imageUrl?: string | null) {
  if (!imageUrl) return "";
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://") || imageUrl.startsWith("/")) {
    return imageUrl;
  }
  return `${API_BASE_URL}/${imageUrl}`;
}

function getCategoryName(categories: Category[], categoryID: number) {
  return categories.find((category) => category.categoryID === categoryID)?.name ?? "現場連線周邊";
}

function getTagName(tags: Tag[], tagID?: number | null) {
  if (!tagID) return "";
  return tags.find((tag) => tag.tagID === tagID)?.name ?? "";
}

function scrollToProducts() {
  document.getElementById("product-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function HomePage() {
  const router = useRouter();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeCategoryID, setActiveCategoryID] = useState<number | null>(null);
  const [activeTagID, setActiveTagID] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  const [mobileProductPage, setMobileProductPage] = useState(1);
  const [showShoppingNotice, setShowShoppingNotice] = useState(false);

  const fetchCartItems = useCallback(async () => {
    const res = await apiFetch(`${API_BASE_URL}/api/cart`);
    if (!res.ok) return [];

    const data = await res.json();
    return data.items || [];
  }, []);

  const fetchCategories = useCallback(async () => {
    const res = await apiFetch(`${API_BASE_URL}/api/products/categories`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  }, []);

  const fetchProducts = useCallback(async () => {
    const res = await apiFetch(`${API_BASE_URL}/api/products`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  }, []);

  const fetchTags = useCallback(async () => {
    const res = await apiFetch(`${API_BASE_URL}/api/products/tags`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  }, []);

  const refreshPageData = useCallback(async () => {
    const session = await getSession();
    await refreshHomePageData({
      session,
      fetchCartItems,
      fetchCategories,
      fetchProducts,
      fetchTags,
      setIsLoggedIn,
      setCategories,
      setProducts,
      setTags,
      setCartItems,
      setLoading,
      onError: (error: unknown) => console.error("首頁資料載入失敗:", error),
    });
  }, [fetchCartItems, fetchCategories, fetchProducts, fetchTags]);

  useEffect(() => {
    refreshPageData();
    return registerPageShowRefresh(window, refreshPageData);
  }, [refreshPageData]);

  useEffect(() => {
    const { categoryID, tagID } = readStorefrontFilterParams(window.location.search);
    if (categoryID === null && tagID === null) return;

    const frame = window.requestAnimationFrame(() => {
      setActiveCategoryID(categoryID);
      setActiveTagID(tagID);
      setMobileProductPage(1);
      scrollToProducts();
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowShoppingNotice(shouldShowShoppingNotice(window.sessionStorage));
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const displayCategories = useMemo(() => {
    return normalizeStorefrontCategories(categories, fallbackCategories);
  }, [categories]);

  const activeProducts = useMemo(() => {
    return getActiveStorefrontProducts(products);
  }, [products]);

  const heroSlides = useMemo<HomeSlide[]>(() => {
    return pickHeroProducts(activeProducts, { limit: 3 }).map((product) => ({
      productID: product.productID,
      alt: product.name,
      imageUrl: normalizeImageUrl(product.imageUrl),
    }));
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();

    return activeProducts.filter((product) => {
      const matchedCategoryName = getCategoryName(categories, product.categoryID).toLowerCase();
      const matchedTagName = getTagName(tags, product.tagID).toLowerCase();
      const matchesCategory = activeCategoryID === null || product.categoryID === activeCategoryID;
      const matchesTag = activeTagID === null || product.tagID === activeTagID;
      const matchesKeyword =
        keyword.length === 0 ||
        product.name.toLowerCase().includes(keyword) ||
        matchedCategoryName.includes(keyword) ||
        matchedTagName.includes(keyword) ||
        (product.description ?? "").toLowerCase().includes(keyword);

      return matchesCategory && matchesTag && matchesKeyword;
    });
  }, [activeCategoryID, activeProducts, activeTagID, categories, searchKeyword, tags]);

  const mobileProducts = useMemo(() => {
    return paginateProducts(filteredProducts, mobileProductPage, 2);
  }, [filteredProducts, mobileProductPage]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;

    const timer = window.setInterval(() => {
      setHeroIndex((current) => (current + 1) % heroSlides.length);
    }, 5200);

    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  useEffect(() => {
    if (!showShoppingNotice) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showShoppingNotice]);

  const handleLogout = async () => {
    await logout();
    setIsLoggedIn(false);
    router.push("/");
  };

  const handleCategoryPick = (categoryID: number | null) => {
    setActiveCategoryID(categoryID);
    setActiveTagID(null);
    setMobileProductPage(1);
    window.history.replaceState(
      window.history.state,
      "",
      buildStorefrontFilterUrl(categoryID, null),
    );
    scrollToProducts();
  };

  const handleTagPick = (categoryID: number | null, tagID: number) => {
    setActiveCategoryID(categoryID);
    setActiveTagID(tagID);
    setMobileProductPage(1);
    window.history.replaceState(
      window.history.state,
      "",
      buildStorefrontFilterUrl(categoryID, tagID),
    );
    scrollToProducts();
  };

  const handleSearchKeywordChange = (keyword: string) => {
    setSearchKeyword(keyword);
    setMobileProductPage(1);
  };

  const handleShoppingNoticeConfirm = () => {
    markShoppingNoticeConfirmed(window.sessionStorage);
    setShowShoppingNotice(false);
  };

  const cartQuantity = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const activeHeroIndex = heroSlides.length > 0 ? Math.min(heroIndex, heroSlides.length - 1) : 0;

  return (
    <div className="min-h-screen bg-[#f8f7f1] text-[#42443a] antialiased">
      <StorefrontHeader
        isLoggedIn={isLoggedIn}
        cartQuantity={cartQuantity}
        categories={displayCategories}
        products={activeProducts}
        tags={tags}
        searchKeyword={searchKeyword}
        onSearchKeywordChange={handleSearchKeywordChange}
        onLogout={handleLogout}
        onCategoryPick={handleCategoryPick}
        onTagPick={handleTagPick}
      />

      {showShoppingNotice && (
        <ShoppingNoticeModal onConfirm={handleShoppingNoticeConfirm} />
      )}

      <HeroCarousel
        slides={heroSlides}
        activeIndex={activeHeroIndex}
        onSlideChange={setHeroIndex}
      />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-14 sm:px-6 lg:px-8">
        <section className="mb-12 text-center">
          <h1 className="text-2xl font-medium tracking-[0.16em] text-[#5f6352] sm:text-4xl">
            企鵝小隊選物集合
          </h1>
          <p className="mt-4 text-xs font-bold tracking-[0.2em] text-[#9a9b73]">
            {PENGUIN_BRAND_ENGLISH}・日本選物・韓國選物・客訂代購
          </p>
        </section>

        <FeatureCategoryCards
          products={activeProducts}
        />

        <section id="product-section" className="scroll-mt-40">
          <ProductTabs
            categories={displayCategories}
            activeCategoryID={activeCategoryID}
            onCategoryPick={handleCategoryPick}
          />

          {loading ? (
            <LoadingGrid />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              hasProducts={activeProducts.length > 0}
              onClearFilters={() => {
                setActiveCategoryID(null);
                setActiveTagID(null);
                setSearchKeyword("");
                setMobileProductPage(1);
              }}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-5 md:hidden">
                {mobileProducts.items.map((product: Product) => (
                  <ProductCard
                    key={product.productID}
                    product={product}
                    categoryName={getCategoryName(categories, product.categoryID)}
                    onClick={() => router.push(`/products/${product.productID}`)}
                  />
                ))}
              </div>

              <div className="mt-6 flex items-center justify-center gap-5 md:hidden" aria-label="商品分頁">
                <button
                  type="button"
                  disabled={mobileProducts.page === 1}
                  onClick={() => setMobileProductPage(mobileProducts.page - 1)}
                  className="rounded-full border border-[#c9c4b4] px-4 py-2 text-xs font-black tracking-[0.12em] transition hover:border-[#62664c] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  上一張
                </button>
                <span className="min-w-16 text-center text-sm font-black tracking-[0.12em] text-[#62664c]">
                  {mobileProducts.page} / {mobileProducts.totalPages}
                </span>
                <button
                  type="button"
                  disabled={mobileProducts.page === mobileProducts.totalPages}
                  onClick={() => setMobileProductPage(mobileProducts.page + 1)}
                  className="rounded-full border border-[#c9c4b4] px-4 py-2 text-xs font-black tracking-[0.12em] transition hover:border-[#62664c] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  下一張
                </button>
              </div>

              <div className="hidden gap-5 md:grid md:grid-cols-3 lg:grid-cols-4">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.productID}
                    product={product}
                    categoryName={getCategoryName(categories, product.categoryID)}
                    onClick={() => router.push(`/products/${product.productID}`)}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      <StorefrontFooter />
    </div>
  );
}

function ShoppingNoticeModal({
  onConfirm,
}: {
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#42443a]/45 px-4 py-6 backdrop-blur-[2px]">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shopping-notice-title"
        className="flex max-h-[92vh] w-full max-w-[min(92vw,560px)] flex-col overflow-hidden rounded-[28px] border border-white/70 bg-[#fbfaf6] shadow-2xl"
      >
        <div className="px-6 pb-4 pt-6 text-center">
          <h2
            id="shopping-notice-title"
            className="text-lg font-black tracking-[0.2em] text-[#42443a] sm:text-2xl"
          >
            請詳閱購物須知
          </h2>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          <Image
            src="/shopping-notice.jpg"
            alt="購物須知"
            width={1053}
            height={1404}
            priority
            className="mx-auto h-auto w-full rounded-[18px] object-contain"
          />
        </div>

        <div className="flex justify-center px-6 pb-6 pt-5">
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[#B8E1FF] px-12 py-3 text-sm font-black tracking-[0.18em] text-[#42443a] shadow-sm transition hover:bg-[#9ed4fb]"
          >
            確認
          </button>
        </div>
      </section>
    </div>
  );
}

function HeroCarousel({
  slides,
  activeIndex,
  onSlideChange,
}: {
  slides: HomeSlide[];
  activeIndex: number;
  onSlideChange: (index: number) => void;
}) {
  const slide = slides[activeIndex] ?? slides[0];

  return (
    <section
      className="relative h-[219px] overflow-hidden bg-gradient-to-br from-[#a6a784] via-[#d8d2bf] to-[#f8f7f1] transition-all duration-700 md:h-[80vh] md:min-h-[720px]"
      aria-label={slide ? `商品照片輪播：${slide.alt}` : "商品照片輪播"}
    >
      {slide?.imageUrl && (
        <img
          src={slide.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {slides.length > 1 && (
        <>
          <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
            {slides.map((item, index) => (
              <button
                key={`${item.productID}-${index}`}
                type="button"
                aria-label={`切換到第 ${index + 1} 張輪播`}
                onClick={() => onSlideChange(index)}
                className={`h-2 rounded-full transition-all ${
                  activeIndex === index ? "w-7 bg-white" : "w-2 bg-white/60"
                }`}
              />
            ))}
          </div>

          <div className="absolute bottom-5 right-6 hidden gap-3 sm:flex">
            <button
              type="button"
              onClick={() => onSlideChange((activeIndex - 1 + slides.length) % slides.length)}
              className="grid h-11 w-11 place-items-center rounded-full bg-[#c47a2c]/90 text-2xl text-white transition hover:bg-[#c47a2c]"
              aria-label="上一張"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => onSlideChange((activeIndex + 1) % slides.length)}
              className="grid h-11 w-11 place-items-center rounded-full bg-[#c47a2c]/90 text-2xl text-white transition hover:bg-[#c47a2c]"
              aria-label="下一張"
            >
              ›
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function FeatureCategoryCards({
  products,
}: {
  products: Product[];
}) {
  const cards = [
    {
      label: "代購商品",
      salesType: "PreOrder",
      description: "日本現場、期間限定與預購品項，先幫你收進願望清單。",
    },
    {
      label: "現貨商品",
      salesType: "InStock",
      description: "已在小隊基地的商品，適合想快一點收到的日常補給。",
    },
  ];
  const fallbackImageUrl = products.find(hasUsableProductImage)?.imageUrl;

  return (
    <section className="mb-16 grid gap-5 md:grid-cols-2" aria-label="販售類型">
      {cards.map((card) => {
        const cardImageUrl =
          products.find((product) => product.salesType === card.salesType && hasUsableProductImage(product))?.imageUrl ??
          fallbackImageUrl;
        const imageUrl = normalizeImageUrl(cardImageUrl);
        const backgroundImage = imageUrl
          ? `linear-gradient(90deg, rgba(92,98,69,.88), rgba(92,98,69,.18)), url("${imageUrl}")`
          : "linear-gradient(135deg, #8d926c 0%, #bcc0a1 100%)";

        return (
          <article
            key={card.salesType}
            className="group relative min-h-48 overflow-hidden rounded-[22px] bg-cover bg-center p-8 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl md:min-h-56"
            style={{ backgroundImage }}
          >
            <div className="max-w-xs text-white">
              <h2 className="text-2xl font-black tracking-[0.22em] sm:text-3xl">{card.label}</h2>
              <p className="mt-3 text-sm font-bold leading-7 tracking-[0.14em]">
                {card.description}
              </p>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function ProductTabs({
  categories,
  activeCategoryID,
  onCategoryPick,
}: {
  categories: Category[];
  activeCategoryID: number | null;
  onCategoryPick: (categoryID: number | null) => void;
}) {
  return (
    <div className="mb-8 flex gap-7 overflow-x-auto border-b border-[#ddd8c8] text-xs font-black tracking-[0.18em] text-[#9c9e93]">
      <button
        type="button"
        onClick={() => onCategoryPick(null)}
        className={`shrink-0 border-b-2 pb-4 transition ${
          activeCategoryID === null ? "border-[#c47a2c] text-[#62664c]" : "border-transparent hover:text-[#62664c]"
        }`}
      >
        所有商品
      </button>

      {categories.map((category) => (
        <button
          key={category.categoryID}
          type="button"
          onClick={() => onCategoryPick(category.categoryID > 0 ? category.categoryID : null)}
          className={`shrink-0 border-b-2 pb-4 transition ${
            activeCategoryID === category.categoryID ? "border-[#c47a2c] text-[#62664c]" : "border-transparent hover:text-[#62664c]"
          }`}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}

function ProductCard({
  product,
  categoryName,
  onClick,
}: {
  product: Product;
  categoryName: string;
  onClick: () => void;
}) {
  const imageUrl = normalizeImageUrl(product.imageUrl);
  const isSoldOut = product.isSoldOut === true || product.stock === 0 || product.totalStock === 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group rounded-[8px] border border-[#e6e1d2] bg-[#f2f0e7] p-3 text-left transition duration-300 hover:-translate-y-1.5 hover:bg-[#f6f3ea] hover:shadow-xl"
    >
      <div className="relative aspect-square overflow-hidden rounded-[6px] bg-[#c5cab7]">
        {isSoldOut && (
          <span className="absolute left-0 top-0 z-10 bg-white px-2 py-2 text-xs font-black tracking-[0.18em] [writing-mode:vertical-rl]">
            售完
          </span>
        )}

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#aeb396] to-[#e6e1d2] text-xs font-black tracking-[0.2em] text-white">
            {PENGUIN_BRAND_NAME}
          </div>
        )}

        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[10px] font-black tracking-[0.18em] text-white/80 drop-shadow">
          {PENGUIN_BRAND_NAME}
        </span>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-black uppercase leading-5 tracking-[0.14em] text-[#62664c]">
          💧｜{categoryName}
        </p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-black leading-5 tracking-[0.12em] text-[#42443a] transition group-hover:text-[#c47a2c]">
          {product.name}
        </h3>
        <p className="mt-2 text-sm font-extrabold tracking-[0.08em] text-[#42443a]">
          NT$ {Number(product.price ?? 0).toLocaleString()}
        </p>
      </div>
    </button>
  );
}

function LoadingGrid() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="rounded-[8px] border border-[#e6e1d2] bg-[#f2f0e7] p-3">
          <div className="aspect-square animate-pulse rounded-[6px] bg-[#ddd8c8]" />
          <div className="mt-4 h-3 w-2/3 animate-pulse rounded bg-[#ddd8c8]" />
          <div className="mt-3 h-4 w-full animate-pulse rounded bg-[#ddd8c8]" />
          <div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-[#ddd8c8]" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({
  hasProducts,
  onClearFilters,
}: {
  hasProducts: boolean;
  onClearFilters: () => void;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-[#c9c4b4] bg-white/45 px-6 py-14 text-center">
      <p className="text-sm font-black tracking-[0.16em] text-[#62664c]">
        {hasProducts ? "目前沒有符合條件的商品" : "目前還沒有上架商品"}
      </p>
      {hasProducts && (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-5 rounded-full bg-[#62664c] px-6 py-3 text-xs font-black tracking-[0.16em] text-white transition hover:bg-[#c47a2c]"
        >
          清除篩選
        </button>
      )}
    </div>
  );
}
