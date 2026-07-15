"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch, getSession, logout } from "../../shared/apiClient.mjs";
import StorefrontShell from "../../shared/StorefrontShell";
import { registerPageShowRefresh } from "../../shared/pageLifecycleRefresh.mjs";
import {
  getAvailableColors,
  getAvailableSizes,
  getNextSelection,
  getSelectedVariantStock,
  isProductSoldOut,
} from "./inventorySelection.mjs";
import { getRecommendedProducts } from "./productRecommendations.mjs";

interface ProductVariant {
  variantID: number;
  size: string;
  color: string;
  stock: number;
  price: number;
}

interface Product {
  productID: number;
  categoryID: number;
  tagID: number | null;
  name: string;
  description: string;
  price: number;
  salesType: string;
  imageUrl: string;
  imageUrls: string[];
  sizes: string[];
  colors: string[];
  variants: ProductVariant[];
  isActive?: boolean;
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

interface Category { categoryID: number; name: string; }

function RecommendedProductCard({
  product,
  categoryName,
  onClick,
}: {
  product: Product;
  categoryName: string;
  onClick: () => void;
}) {
  const soldOut = isProductSoldOut(product.variants);
  const hasImage = Boolean(product.imageUrl) && product.imageUrl !== "📦";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group h-full rounded-[8px] border border-[#e6e1d2] bg-[#f2f0e7] p-3 text-left transition duration-300 hover:-translate-y-1.5 hover:bg-[#f6f3ea] hover:shadow-xl"
    >
      <div className="relative aspect-square overflow-hidden rounded-[6px] bg-[#c5cab7]">
        {soldOut && (
          <span className="absolute left-0 top-0 z-10 bg-white px-2 py-2 text-xs font-black tracking-[0.18em] [writing-mode:vertical-rl]">
            售完
          </span>
        )}
        {hasImage ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#aeb396] to-[#e6e1d2] text-xs font-black tracking-[0.2em] text-white">
            企鵝小隊
          </div>
        )}
      </div>
      <div className="mt-4">
        <p className="text-[11px] font-black uppercase leading-5 tracking-[0.14em] text-[#62664c]">
          💧｜{categoryName}
        </p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-black leading-5 tracking-[0.12em] text-[#42443a] transition group-hover:text-[#c47a2c]">
          {product.name}
        </h3>
        <p className="mt-2 text-sm font-extrabold tracking-[0.08em] text-[#42443a]">
          NT$ {product.price.toLocaleString()}
        </p>
      </div>
    </button>
  );
}

export default function ProductDetailPage() {
  const router = useRouter();
  const { id } = useParams(); 
  const [product, setProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // 獨立頁面：全域使用者與購物車狀態管理
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false); 

  // 商品規格挑選狀態
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState("detail");
  const [cartError, setCartError] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [activeRecommendationIndex, setActiveRecommendationIndex] = useState(0);

  const variants = product?.variants ?? [];
  const isSoldOut = isProductSoldOut(variants);
  const isPreOrder = product?.salesType === "PreOrder";
  const selectedStock = getSelectedVariantStock(variants, selectedSize, selectedColor);
  const availableSizes = new Set(getAvailableSizes(variants));
  const availableColors = new Set(getAvailableColors(variants));
  const recommendedProducts = getRecommendedProducts(products, product, 4) as Product[];
  const mobileRecommendedProducts = recommendedProducts.slice(activeRecommendationIndex, activeRecommendationIndex + 2);

  const applySelection = (
    size: string,
    color: string,
    changedDimension: "size" | "color",
  ) => {
    const selection = getNextSelection(variants, { size, color, changedDimension });
    setSelectedSize(selection.size);
    setSelectedColor(selection.color);
    setQty(1);
    setCartError("");
  };

  const fetchCartData = useCallback(async () => {
    try {
      const res = await apiFetch("/api/cart");
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
      }
    } catch (error) {
      console.error(error);
    }
  }, []);

  const refreshDetailData = useCallback(async () => {
    setLoading(true);
    const session = await getSession();
    setIsLoggedIn(Boolean(session));
    if (session) {
      await fetchCartData();
    } else {
      setCartItems([]);
    }

    try {
      const catRes = await apiFetch("/api/products/categories");
      setCategories(await catRes.json());

      const prodRes = await apiFetch("/api/products");
      const prodData: Product[] = await prodRes.json();
      setProducts(prodData);
      const found = prodData.find((p: Product) => p.productID === Number(id));
      
      if (found) {
        const selection = getNextSelection(found.variants);
        setProduct(found);
        setSelectedSize(selection.size);
        setSelectedColor(selection.color);
        setQty(1);
        setCartError("");
        setActiveImageIndex(0);
        setActiveRecommendationIndex(0);
      } else {
        setProduct(null);
      }
    } catch (e) {
      console.error("下載詳情資料失敗:", e);
    } finally {
      setLoading(false);
    }
  }, [fetchCartData, id]);

  useEffect(() => {
    if (!id) return;
    refreshDetailData();
    return registerPageShowRefresh(window, refreshDetailData);
  }, [id, refreshDetailData]);

  const handleLogout = async () => {
    await logout();
    setIsLoggedIn(false);
    router.push("/");
  };

  const handleAddToCart = async () => {
    if (!product || isSoldOut || selectedStock <= 0) return;
    setCartError("");
    if (!isLoggedIn) {
      alert("⚠️ 您必須先登入，才能加入購物車喔！");
      window.location.href = "/login";
      return;
    }

    try {
      const res = await apiFetch("/api/cart/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          productID: product.productID, 
          quantity: qty,
          size: selectedSize,
          color: selectedColor
        }),
      });

      if (res.ok) {
        await fetchCartData();
        setCartError("");
        setIsCartOpen(true); // 彈出右上角便利貼
      } else {
        const data = await res.json();
        setCartError(
          data.message?.includes("庫存不足")
            ? "該規格物資目前庫存不足，無法再追加更多數量。"
            : data.message || "加入購物車失敗，請稍後再試。",
        );
      }
    } catch (e) {
      console.error(e);
      setCartError("加入購物車失敗，請稍後再試。");
    }
  };

  const cartQuantity = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  if (loading) {
    return (
      <StorefrontShell
        isLoggedIn={isLoggedIn}
        cartQuantity={cartQuantity}
        onLogout={handleLogout}
      >
        <main className="flex min-h-[calc(100vh-220px)] items-center justify-center text-xs text-gray-400">
          正在下載連線物資規格書...
        </main>
      </StorefrontShell>
    );
  }

  if (!product) {
    return (
      <StorefrontShell
        isLoggedIn={isLoggedIn}
        cartQuantity={cartQuantity}
        onLogout={handleLogout}
      >
        <main className="flex min-h-[calc(100vh-220px)] items-center justify-center text-xs text-gray-400">
          找不到該商品。
        </main>
      </StorefrontShell>
    );
  }

  // 確保照片庫陣列不為空
  const displayImages = product.imageUrls && product.imageUrls.length > 0 
    ? product.imageUrls 
    : [product.imageUrl];

  // 提取出「第一張大圖」以外的「其餘照片」
  const remainingImages = displayImages.slice(1);
  const activeImageUrl = displayImages[activeImageIndex] ?? displayImages[0];

  return (
    <StorefrontShell
      isLoggedIn={isLoggedIn}
      cartQuantity={cartQuantity}
      onLogout={handleLogout}
    >
    <div className="relative text-xs text-gray-800">
      
      {/* 🟢 修正二：點擊其他區域則自動關閉便利貼的「全螢幕隱形防護罩」 */}
      {isCartOpen && (
        <div 
          onClick={() => setIsCartOpen(false)} 
          className="fixed inset-0 z-40 bg-transparent cursor-default"
        />
      )}

      {/* 右上方懸浮彈出型便利貼小卡 (z-50 確保在防護罩上方) */}
      {isCartOpen && (
        <div className="fixed top-16 right-4 md:right-8 w-72 bg-white rounded-2xl shadow-2xl border p-4 z-50 space-y-4 animate-fade-in">
          <div className="flex justify-between items-center border-b pb-2">
            <span className="font-bold text-gray-800 text-[11px] flex items-center gap-1">
              <span className="text-green-600 font-black">✓</span> 已加入購物車
            </span>
            <button onClick={() => setIsCartOpen(false)} className="text-gray-400 font-bold text-sm">✕</button>
          </div>
          <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
            {cartItems.map((item, idx) => (
              <div key={idx} className="flex gap-3 items-center text-[11px] bg-gray-50/50 p-2 rounded-xl border">
                <div className="w-10 h-10 bg-white border rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                  <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-gray-900 truncate">{item.name}</h4>
                  <p className="text-gray-400 font-semibold text-[10px]">規格：{item.color} / {item.size}</p>
                  <p className="text-gray-500 font-bold">NT$ {item.price} × {item.quantity}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2 pt-2 border-t text-center">
          <button onClick={() => router.push("/cart")} className="w-full py-2 bg-[#ca691c] text-white font-black rounded-lg text-[11px] cursor-pointer">結帳</button>
            <button onClick={() => setIsCartOpen(false)} className="inline-block text-[10px] text-gray-400 font-bold underline pt-1">繼續購物</button>
          </div>
        </div>
      )}

      {/* 主工作容器 */}
      <main className="max-w-4xl mx-auto mt-8 px-4 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          
          {/* 商品圖片：手機單張切換，平板與桌面維持完整圖片排列 */}
          <div className="space-y-4">
            <div className="md:hidden">
              <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[6px] border border-gray-100 bg-white">
                <img src={activeImageUrl} alt={`${product.name} 商品圖片 ${activeImageIndex + 1}`} className="h-full w-full object-contain" />
              </div>
              <div className="flex items-center justify-center gap-12 py-4 text-[#7f8274]">
                <button
                  type="button"
                  aria-label="上一張商品圖片"
                  disabled={activeImageIndex === 0}
                  onClick={() => setActiveImageIndex((index) => Math.max(0, index - 1))}
                  className="grid h-9 w-9 place-items-center text-3xl font-light transition disabled:cursor-not-allowed disabled:opacity-25"
                >
                  ‹
                </button>
                <span className="min-w-12 text-center text-sm font-black tracking-[0.12em]">
                  {activeImageIndex + 1} / {displayImages.length}
                </span>
                <button
                  type="button"
                  aria-label="下一張商品圖片"
                  disabled={activeImageIndex === displayImages.length - 1}
                  onClick={() => setActiveImageIndex((index) => Math.min(displayImages.length - 1, index + 1))}
                  className="grid h-9 w-9 place-items-center text-3xl font-light transition disabled:cursor-not-allowed disabled:opacity-25"
                >
                  ›
                </button>
              </div>
            </div>

            <div className="hidden space-y-4 md:block">
              <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[6px] border border-gray-100 bg-white">
                <img src={displayImages[0]} alt="主要展示圖" className="h-full w-full object-contain" />
              </div>

              {remainingImages.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {remainingImages.map((url, index) => {
                    const isLast = index === remainingImages.length - 1;
                    const isOddTotal = remainingImages.length % 2 !== 0;

                    return (
                      <div
                        key={index}
                        className={`flex items-center justify-center overflow-hidden rounded-[6px] border border-gray-100 bg-white ${
                          isLast && isOddTotal ? "col-span-2 aspect-[21/10]" : "aspect-square"
                        }`}
                      >
                        <img src={url} alt="細節物資圖" className="h-full w-full object-cover" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 右側規格控制台 */}
          <div className="space-y-5">
            
            {/* 品名與右上大類標籤 */}
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1 flex-1">
                <span className="text-[10px] font-mono font-bold text-gray-400 uppercase tracking-widest block">Brand / Connect</span>
                <h2 className="text-base md:text-lg font-black text-gray-950 tracking-tight leading-tight">{product.name}</h2>
              </div>
              <span className="shrink-0 px-2.5 py-1 bg-gray-100 text-gray-600 font-extrabold rounded-md text-[10px] uppercase tracking-wider">
                {categories.find(c => c.categoryID === product.categoryID)?.name || "連線限定"}
              </span>
            </div>

            {/* 售價 */}
            <div className="flex items-center justify-between gap-3 text-base font-extrabold text-gray-900 border-b pb-3">
              <span>NT$ {product.price.toLocaleString()}</span>
              {isSoldOut && <span className="text-sm text-red-600">售完</span>}
            </div>

            {/* 尺寸字卡晶片 */}
            <div className="space-y-2">
              <span className="block font-bold text-gray-500 text-[11px]">尺寸 (Size)</span>
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {product.sizes.map((s) => {
                  const isAvailable = availableSizes.has(s);

                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!availableSizes.has(s)}
                      onClick={() => applySelection(s, selectedColor, "size")}
                      className={`py-1.5 border rounded-lg text-center font-bold text-[11px] transition-all ${
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                          : s === selectedSize
                            ? "bg-gray-800 text-white border-gray-800"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 款式顏色晶片 */}
            <div className="space-y-2">
              <span className="block font-bold text-gray-500 text-[11px]">款式顏色 (Color)</span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => {
                  const isAvailable = availableColors.has(c);

                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!availableColors.has(c)}
                      onClick={() => applySelection(selectedSize, c, "color")}
                      className={`px-3 py-1.5 border rounded-lg font-bold text-[11px] transition-all ${
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                          : c === selectedColor
                            ? "bg-gray-800 text-white border-gray-800"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 數量調節器 */}
            <div className="space-y-2">
              <span className="block font-bold text-gray-500 text-[11px]">數量 (Quantity)</span>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center bg-gray-50 border border-gray-200 rounded-lg overflow-hidden h-8">
                  <button
                    type="button"
                    disabled={isSoldOut || qty <= 1}
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    className="px-3 text-gray-400 hover:bg-gray-200 font-black h-full text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-4 font-bold text-gray-800 text-xs min-w-[32px] text-center">{qty}</span>
                  <button
                    type="button"
                    disabled={isSoldOut || qty >= selectedStock}
                    onClick={() => setQty((prev) => Math.min(selectedStock, prev + 1))}
                    className="px-3 text-gray-400 hover:bg-gray-200 font-black h-full text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
                <span className="text-[11px] font-bold text-gray-500">目前庫存量：{selectedStock}件</span>
              </div>
            </div>

            {/* 核心行動按鈕區 */}
            <div className="pt-2">
              {cartError && (
                <p className="mb-3 text-[11px] font-semibold text-red-600">{cartError}</p>
              )}
              <button
                type="button"
                disabled={isSoldOut}
                onClick={handleAddToCart}
                className={`w-full py-2.5 font-black rounded-xl transition shadow-xs tracking-wider text-center ${
                  isSoldOut
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-[#ca691c] hover:bg-[#b05a16] text-white"
                }`}
              >
                {isSoldOut ? "售完" : "加入購物車"}
              </button>
            </div>

            {/* 商品詳情、訂購須知 */}
            <div className="border border-gray-200 rounded-[8px] overflow-hidden bg-white shadow-2xs">
              <div className="flex bg-gray-100 border-b border-gray-200 text-[11px] font-bold text-gray-500">
                <button type="button" onClick={() => setActiveTab("detail")} className={`px-4 py-2.5 transition-all ${activeTab === "detail" ? "bg-white text-gray-900 font-black border-r border-gray-200" : "hover:text-gray-800"}`}>商品詳情</button>
                <button type="button" onClick={() => setActiveTab("notice")} className={`px-4 py-2.5 transition-all ${activeTab === "notice" ? "bg-white text-gray-900 font-black border-l border-gray-200" : "hover:text-gray-800"}`}>訂購須知</button>
              </div>

              <div className="p-4 min-h-[100px] text-gray-600 leading-relaxed text-[11px]">
                {activeTab === "detail" && <p className="whitespace-pre-line">{product.description || "尚無圖文文案。"}</p>}
                {activeTab === "notice" && (
                  isPreOrder ? (
                    <div className="space-y-2">
                      <p>• 目前商品皆為預購，實際等待時間約下單後14～30天（不含假日）</p>
                      <p>• 下單後請於24小時內完成匯款，匯款成功後需提供帳號後五碼或匯款成功截圖，才算訂單成立</p>
                      <p>• 提供貨到付款！不提供刷卡！</p>
                      <p>• 7-11店到店，運費60元</p>
                      <p>• 收件請務必「全程錄影」開箱，若無開箱影片恕無法接受任何瑕疵申訴</p>
                      <p>• 不承擔品牌方的售後問題及小瑕疵，若有任何小瑕疵、色差須由買家自行承擔吸收，煩請見諒。</p>
                      <p>• 可退換貨條件例如：大面積髒污、嚴重瑕疵，導致商品無法使用，亦或是寄錯尺寸、顏色</p>
                      <p>• 代購商品不適用於「七天鑑賞期」</p>
                      <p>• 不接受急單！</p>
                    </div>
                  ) : (
                    <p>• 現貨商品確認匯款後2天內出貨</p>
                  )
                )}
              </div>
            </div>

          </div>
        </div>

        {recommendedProducts.length > 0 && (
          <section className="mt-16 border-t border-[#ddd8c8] pt-10" aria-label="推薦商品">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-black tracking-[0.18em] text-[#42443a]">推薦</h2>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9c9e93]">
                Recommended
              </span>
            </div>
            <div className="relative md:hidden">
              <button
                type="button"
                aria-label="上一組推薦商品"
                disabled={activeRecommendationIndex === 0}
                onClick={() => setActiveRecommendationIndex((index) => Math.max(0, index - 1))}
                className="absolute -left-3 top-1/3 z-10 grid h-10 w-10 place-items-center text-4xl font-light text-[#7f8274] drop-shadow-sm transition disabled:cursor-not-allowed disabled:opacity-20"
              >
                ‹
              </button>
              <div className="grid grid-cols-2 gap-3 px-5">
                {mobileRecommendedProducts.map((recommendedProduct) => (
                  <RecommendedProductCard
                    key={recommendedProduct.productID}
                    product={recommendedProduct}
                    categoryName={
                      categories.find((category) => category.categoryID === recommendedProduct.categoryID)?.name ??
                      "連線限定"
                    }
                    onClick={() => router.push(`/products/${recommendedProduct.productID}`)}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="下一組推薦商品"
                disabled={activeRecommendationIndex >= Math.max(0, recommendedProducts.length - 2)}
                onClick={() =>
                  setActiveRecommendationIndex((index) =>
                    Math.min(Math.max(0, recommendedProducts.length - 2), index + 1),
                  )
                }
                className="absolute -right-3 top-1/3 z-10 grid h-10 w-10 place-items-center text-4xl font-light text-[#7f8274] drop-shadow-sm transition disabled:cursor-not-allowed disabled:opacity-20"
              >
                ›
              </button>
            </div>

            <div className="hidden gap-5 md:grid md:grid-cols-3 lg:grid-cols-4">
              {recommendedProducts.map((recommendedProduct) => (
                <RecommendedProductCard
                  key={recommendedProduct.productID}
                  product={recommendedProduct}
                  categoryName={
                    categories.find((category) => category.categoryID === recommendedProduct.categoryID)?.name ??
                    "連線限定"
                  }
                  onClick={() => router.push(`/products/${recommendedProduct.productID}`)}
                />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
    </StorefrontShell>
  );
}
