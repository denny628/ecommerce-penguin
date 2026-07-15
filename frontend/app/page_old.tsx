"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getSession, logout } from "./shared/apiClient.mjs";
import BuyerTopNav from "./shared/BuyerTopNav";
import { refreshHomePageData } from "./shared/homePageData.mjs";
import { registerPageShowRefresh } from "./shared/pageLifecycleRefresh.mjs";

interface Product {
  productID: number;
  categoryID: number; 
  name: string;
  description: string;
  price: number;
  imageUrl: string;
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
}

export default function HomePage() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]); 
  const [loading, setLoading] = useState(true);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const fetchCartItems = useCallback(async () => {
    const res = await apiFetch("/api/cart");
    if (!res.ok) return [];

    const data = await res.json();
    return data.items || [];
  }, []);

  const fetchCategories = useCallback(async () => {
    const res = await apiFetch("/api/products/categories", { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  }, []);

  const fetchProducts = useCallback(async () => {
    const res = await apiFetch("/api/products", { cache: "no-store" });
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
      setIsLoggedIn,
      setCategories,
      setProducts,
      setCartItems,
      setLoading,
      onError: (error: unknown) => console.error("首頁資料載入失敗:", error),
    });
  }, [fetchCartItems, fetchCategories, fetchProducts]);

  useEffect(() => {
    refreshPageData();
    return registerPageShowRefresh(window, refreshPageData);
  }, [refreshPageData]);

  const handleLogout = async () => {
    await logout();
    setIsLoggedIn(false);
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-gray-50 relative text-xs text-gray-800 antialiased">
      <BuyerTopNav
        isLoggedIn={isLoggedIn}
        cartQuantity={cartItems.reduce((acc, item) => acc + item.quantity, 0)}
        onLogout={handleLogout}
      />

      {/* 商品展示大廳 */}
      <main className="max-w-4xl mx-auto mt-8 px-4 pb-24">
        {loading ? (
          <div className="text-center py-12 text-gray-400 font-medium">正在下載連線物資清單...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            {products.map((product) => {
              const matchedCategory = categories.find(c => c.categoryID === product.categoryID)?.name || "現場連線周邊";

              return (
                /* 🟢 核心改動：點擊直接路由跳往獨立新頁面 */
                <div 
                  key={product.productID} 
                  onClick={() => router.push(`/products/${product.productID}`)}
                  className="bg-white rounded-2xl shadow-2xs border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-300 cursor-pointer flex flex-col group"
                >
                  <div className="w-full h-64 bg-gray-50 flex items-center justify-center overflow-hidden">
                    <img src={product.imageUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-1">
                    <div>
                      <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase block mb-1">{matchedCategory}</span>
                      <h3 className="text-sm font-black text-gray-900 tracking-tight group-hover:text-[#ca691c] transition-colors">{product.name}</h3>
                    </div>
                    <div className="pt-2 border-t flex justify-between items-center">
                      <span className="text-sm font-extrabold text-gray-900">NT$ {product.price.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
