"use client";

import React, { useState, useEffect } from "react";
import { getSession } from "../shared/apiClient.mjs";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // 控制手機版側邊欄的收折狀態
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  // 門禁防線：進入後台的第一秒，率先在 Layout 層發動身分核對
  useEffect(() => {
    let active = true;
    getSession()
      .then((user) => {
        if (!active) return;
        if (!user) {
          window.location.href = "/login";
          return;
        }
        if (user.role !== "Admin") {
          window.location.href = "/";
          return;
        }
        setAuthChecked(true);
      })
      .catch(() => { window.location.href = "/login"; });

    return () => { active = false; };
  }, []);

  if (!authChecked) {
    return <div className="min-h-screen bg-gray-100 flex items-center justify-center text-xs text-gray-400">正在驗證後台安全憑證...</div>;
  }

  const menuItems = [
    { name: "📋 查詢全部商品", url: "/admin/products" },
    { name: "🚀 連線商品上架", url: "/admin/products/new" },
    { name: "🗂️ 商品大類維護", url: "/admin/categories" },
    { name: "🛒 實體訂單流水帳", url: "/admin/orders" },
    { name: "🏦 銀行資料維護", url: "/admin/bank-account" },
    { name: "👥 註冊人員總覽", url: "/admin/users" },
  ];

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row relative">
      
      {/* 📱 手機端專屬：頂部固定導覽條 (TopBar) - md 以下才會浮現 */}
      <header className="w-full bg-gray-900 text-white p-4 flex justify-between items-center md:hidden sticky top-0 z-40 shadow-md">
        <div className="flex items-center gap-2">
          <span className="text-xl">🐧</span>
          <span className="font-black text-xs tracking-wider">企鵝代購後台</span>
        </div>
        {/* 漢堡按鈕 */}
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-1.5 bg-gray-800 hover:bg-gray-700 rounded-lg text-white font-bold text-sm focus:outline-none"
        >
          {isSidebarOpen ? "✕" : "☰"}
        </button>
      </header>

      {/* 📱 手機端半透明薄紗遮罩：當抽屜打開時，點擊空白處可收回 */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 md:hidden"
        />
      )}

      {/* 🟢 核心側邊導覽選單 (Sidebar) - 完美支援桌機固定、手機滑出 */}
      <aside className={`
        fixed md:sticky top-0 left-0 h-screen w-64 bg-gray-900 text-gray-200 flex flex-col justify-between p-6 shadow-xl z-50 transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
      `}>
        <div className="space-y-8">
          <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
            <span className="text-2xl">🐧</span>
            <div>
              <h2 className="text-sm font-black text-white tracking-wider">企鵝代購管理後台</h2>
              <p className="text-[10px] text-gray-500 mt-0.5">Admin Workspace</p>
            </div>
          </div>

          <nav className="space-y-1">
            {menuItems.map((item, idx) => (
              <button 
                key={idx}
                onClick={() => {
                  setIsSidebarOpen(false);
                  window.location.href = item.url;
                }} 
                className="w-full text-left px-4 py-3 text-xs font-bold rounded-xl hover:bg-gray-800 hover:text-white transition flex items-center gap-2"
              >
                {item.name}
              </button>
            ))}
          </nav>
        </div>

        <button 
          onClick={() => window.location.href = "/"} 
          className="w-full text-center py-2.5 bg-gray-800 hover:bg-blue-600 hover:text-white text-xs font-bold rounded-xl transition"
        >
          ↩️ 返回買家前台首頁
        </button>
      </aside>

      {/* 右側核心內容顯示區 */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto w-full max-w-full">
        {children}
      </main>
    </div>
  );
}
