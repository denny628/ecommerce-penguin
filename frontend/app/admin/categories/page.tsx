"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../shared/apiClient.mjs";
import { registerPageShowRefresh } from "../../shared/pageLifecycleRefresh.mjs";
import { buildSearchQuery } from "../searchQuery.mjs";

interface CategoryDto { categoryID: number; name: string; sortOrder: number; isActive: boolean; }
interface TagDto { tagID: number; name: string; isActive: boolean; }

export default function AdminCategoryAndTagPage() {
  // 🟢 核心切換開關：'category' 代表大類管理, 'tag' 代表活動標籤管理
  const [mode, setMode] = useState<"category" | "tag">("category");
  
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  
  const [inputName, setInputName] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [editingID, setEditingID] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const query = buildSearchQuery({ name: searchQuery });
    const url = mode === "category" 
      ? `/api/products/categories?${query}`
      : `/api/products/tags?${query}`;
    try {
      const res = await apiFetch(url);
      if (res.ok) {
        if (mode === "category") setCategories(await res.json());
        else setTags(await res.json());
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [mode, searchQuery]);

  // 當模式切換或查詢條件異動時，重刷資料並重設表單
  useEffect(() => { 
    setInputName(""); setSortOrder(1); setIsActive(true); setEditingID(null);
    fetchData(); 
  }, [mode]);

  useEffect(() => {
    return registerPageShowRefresh(window, fetchData);
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputName.trim()) return;
    const isEdit = editingID !== null;
    
    // 依據 mode 智慧派發網址
    const baseUrl = mode === "category" ? "categories" : "tags";
    const url = isEdit 
      ? `/api/products/${baseUrl}/${editingID}`
      : `/api/products/${baseUrl}`;

    // 依據 mode 封裝 Body 封包 (Tag 不需要傳送 sortOrder)
    const bodyPayload = mode === "category" 
      ? { name: inputName, sortOrder: Number(sortOrder), isActive }
      : { name: inputName, isActive };

    try {
      const res = await apiFetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload)
      });
      if (res.ok) {
        alert(`🎉 ${mode === "category" ? "商品大類" : "行銷活動標籤"} 資料同步成功！`);
        setInputName(""); setSortOrder(1); setIsActive(true); setEditingID(null);
        fetchData();
      }
    } catch (error) { console.error(error); }
  };

  return (
    <div className="space-y-6 text-xs text-gray-800">
      {/* 🟢 頂部核心切換控制列 */}
      <div className="flex justify-between items-center bg-gray-900 text-white p-4 rounded-xl shadow">
        <div>
          <h1 className="text-sm font-black tracking-wide">🐧 企鵝後台運作核心面板</h1>
          <p className="text-[10px] text-gray-400 mt-0.5">目前處於：{mode === "category" ? "🗂️ 商品大類維護模式" : "🏷️ 行銷活動標籤維護模式"}</p>
        </div>
        <button 
          onClick={() => setMode(mode === "category" ? "tag" : "category")}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-lg shadow transition"
        >
          {mode === "category" ? "🔄 切換至活動標籤管理 (Tags)" : "🔄 切換至商品大類管理 (Categories)"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* 表單區 */}
        <div className="bg-white p-6 rounded-2xl shadow-md border h-fit space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-sm font-black text-gray-950 border-b pb-3">
              {editingID !== null ? "📝 變更異動內容" : `➕ 建立全新${mode === "category" ? "商品大類" : "活動標籤"}`}
            </h2>
            <div>
              <label className="block font-bold text-gray-500 mb-1">{mode === "category" ? "大類名稱" : "標籤活動名稱"} *</label>
              <input type="text" value={inputName} onChange={(e) => setInputName(e.target.value)} required className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
            </div>
            
            {mode === "category" && (
              <div>
                <label className="block font-bold text-gray-500 mb-1">選單排序權重</label>
                <input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
              </div>
            )}
            
            <div className="bg-blue-50/50 border p-3 rounded-xl flex items-center justify-between">
              <span className="font-bold text-gray-700">貨架啟用狀態</span>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 cursor-pointer" />
            </div>

            <button type="submit" className="w-full py-2 bg-blue-600 text-white font-bold rounded-xl shadow">確認送出 🚀</button>
          </form>
        </div>

        {/* 列表區 */}
        <div className="bg-white p-6 rounded-2xl shadow-md border md:col-span-2 space-y-4">
          <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border">
            <span className="font-bold text-gray-600">模糊搜尋過濾：</span>
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="輸入關鍵字..." className="bg-white border rounded-lg px-3 py-1 text-gray-700 flex-1 focus:outline-none" />
            <button onClick={fetchData} className="px-3 py-1 bg-gray-900 text-white rounded-lg font-bold">過濾 🔍</button>
          </div>

          {loading ? ( <div className="text-center py-6 text-gray-400">物資加載中...</div> ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-400 font-bold border-b">
                  <th className="p-2.5">流水代碼</th>
                  <th className="p-2.5">名稱</th>
                  <th className="p-2.5 text-center">狀態</th>
                  <th className="p-2.5 text-center">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y text-gray-700">
                {mode === "category" ? (
                  categories.map((c) => (
                    <tr key={c.categoryID} className="hover:bg-gray-50">
                      <td className="p-2.5 font-mono text-gray-400">Category_ID: {c.categoryID}</td>
                      <td className="p-2.5 font-bold text-gray-900">{c.name}</td>
                      <td className="p-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${c.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{c.isActive ? "已啟用" : "已隱藏"}</span>
                      </td>
                      <td className="p-2.5 text-center">
                        <button onClick={() => { setEditingID(c.categoryID); setInputName(c.name); setSortOrder(c.sortOrder); setIsActive(c.isActive); }} className="text-blue-600 hover:underline font-bold">修改</button>
                      </td>
                    </tr>
                  ))
                ) : (
                  tags.map((t) => (
                    <tr key={t.tagID} className="hover:bg-gray-50">
                      <td className="p-2.5 font-mono text-gray-400">Tag_ID: {t.tagID}</td>
                      <td className="p-2.5 font-bold text-gray-900">{t.name}</td>
                      <td className="p-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${t.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{t.isActive ? "進行中" : "已封存"}</span>
                      </td>
                      <td className="p-2.5 text-center">
                        <button onClick={() => { setEditingID(t.tagID); setInputName(t.name); setIsActive(t.isActive); }} className="text-blue-600 hover:underline font-bold">修改</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
