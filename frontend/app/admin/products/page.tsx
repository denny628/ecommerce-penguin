"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../shared/apiClient.mjs";
import { registerPageShowRefresh } from "../../shared/pageLifecycleRefresh.mjs";
import { buildSearchQuery } from "../searchQuery.mjs";

// 補齊規格明細型態定義
interface ProductVariantDto {
  variantID?: number;
  size: string;
  color: string;
  stock: number;
  price: number;
}

interface ProductDto {
  productID: number;
  categoryID: number;
  tagID: number | null;
  name: string;
  description: string;
  price: number;
  jpyPrice: number | null;
  stock: number;
  salesType: string;
  size: string;
  colors: string;
  notes: string;
  isActive: boolean;
  autoUnpublishAt: string | null;
  imageUrl: string;
  imageUrls: string[]; 
  variants: ProductVariantDto[]; // 引入 V3.0 SKU 清單
}

interface CategoryDto { categoryID: number; name: string; }
interface TagDto { tagID: number; name: string; isActive: boolean; }

function toDateTimeLocalValue(value: string | null) {
  if (!value) return "";
  return value.slice(0, 16);
}

export default function AdminProductListPage() {
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchName, setSearchName] = useState("");
  const [searchCategory, setSearchCategory] = useState(0);
  const [searchTag, setSearchTag] = useState(0);

  // 批量勾選與單件編輯狀態
  const [selectedIDs, setSelectedIDs] = useState<number[]>([]);
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [currentImgIndex, setCurrentImgIndex] = useState(0); 
  const [appendFiles, setAppendFiles] = useState<File[]>([]); 

  // 彈窗內本地 SKU 變體暫存緩衝區
  const [localVariants, setLocalVariants] = useState<ProductVariantDto[]>([]);

  // 🟢 項目 3：追加全新單個規格所需的獨立前端輸入狀態
  const [newSize, setNewSize] = useState("");
  const [newColor, setNewColor] = useState("");
  const [newStock, setNewStock] = useState(0);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const handleDragStart = (index: number) => {
    setDraggedIdx(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); 
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIdx === null || draggedIdx === targetIndex || !editingProduct) return;
    const updatedUrls = [...editingProduct.imageUrls];
    const [draggedItem] = updatedUrls.splice(draggedIdx, 1);
    updatedUrls.splice(targetIndex, 0, draggedItem);

    setEditingProduct({
      ...editingProduct,
      imageUrls: updatedUrls
    });
    setDraggedIdx(null); 
  };

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const query = buildSearchQuery({
        includeInactive: true,
        categoryID: searchCategory,
        tagID: searchTag,
        name: searchName,
      });
      const res = await apiFetch(`/api/products?${query}`);
      if (res.ok) setProducts(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [searchCategory, searchName, searchTag]);

  useEffect(() => {
    const fetchCategories = async () => {
      const res = await apiFetch("/api/products/categories");
      if (res.ok) setCategories(await res.json());

      const tagRes = await apiFetch("/api/products/tags");
      if (tagRes.ok) setTags((await tagRes.json()).filter((tag: TagDto) => tag.isActive));
    };
    fetchCategories();
    fetchProducts();
  }, [searchCategory, searchTag]);

  useEffect(() => {
    return registerPageShowRefresh(window, fetchProducts);
  }, [fetchProducts]);

  // 當切換編輯商品時（點選上一項/下一項），同步載入最新的規格緩衝區並清空新增輸入框
  useEffect(() => {
    if (editingProduct) {
      setLocalVariants(editingProduct.variants || []);
    } else {
      setLocalVariants([]);
    }
    setNewSize("");
    setNewColor("");
    setNewStock(0);
  }, [editingProduct]);

  // 切換到「上一項商品」
  const handlePrevProduct = () => {
    const currentIdx = products.findIndex(p => p.productID === editingProduct?.productID);
    if (currentIdx > 0) {
      setEditingProduct(products[currentIdx - 1]);
      setCurrentImgIndex(0);
      setAppendFiles([]);
    } else {
      alert("ℹ️ 已經是目前清單的第一項商品囉！");
    }
  };

  // 切換到「下一項商品」
  const handleNextProduct = () => {
    const currentIdx = products.findIndex(p => p.productID === editingProduct?.productID);
    if (currentIdx < products.length - 1 && currentIdx !== -1) {
      setEditingProduct(products[currentIdx + 1]);
      setCurrentImgIndex(0);
      setAppendFiles([]);
    } else {
      alert("ℹ️ 已經是目前清單的最後一項商品囉！");
    }
  };

  // 微調個別規格數量
  const handleVariantStockChange = (idx: number, newStock: number) => {
    const updated = [...localVariants];
    updated[idx].stock = newStock;
    setLocalVariants(updated);
  };

  // 刪除單個特定尺寸花色
  const handleRemoveSingleVariant = (idx: number) => {
    if (!window.confirm("確定要完全剔除並刪除此項規格組合嗎？同步更新資料庫後將實體抹除。")) return;
    setLocalVariants(localVariants.filter((_, i) => i !== idx));
  };

  // 🟢 項目 3 新增：在前端清單內直接追加/新增回去一組規格組合（免連資料庫，純 React 運算）
  const handleAddSingleVariant = () => {
    if (!newSize.trim() || !newColor.trim()) {
      alert("⚠️ 追加失敗：請務必填寫尺寸與提供款式顏色！");
      return;
    }

    // 檢查前端快照內是否有完全一模一樣的組合，防範重複主鍵衝突
    const isDuplicate = localVariants.some(
      v => v.size.trim().toLowerCase() === newSize.trim().toLowerCase() &&
           v.color.trim().toLowerCase() === newColor.trim().toLowerCase()
    );

    if (isDuplicate) {
      alert("⚠️ 追加失敗：清單中已存在完全相同的【款式顏色 / 尺寸】組合！");
      return;
    }

    const appendedVariant: ProductVariantDto = {
      size: newSize.trim(),
      color: newColor.trim(),
      stock: newStock,
      price: editingProduct?.price || 0 // 價格預設隨主商品基準價，保持一致
    };

    setLocalVariants(prev => [...prev, appendedVariant]);
    setNewSize("");
    setNewColor("");
    setNewStock(0);
  };

  // 核取控制
  const handleSelectOne = (id: number, checked: boolean) => {
    if (checked) { setSelectedIDs(prev => [...prev, id]); } 
    else { setSelectedIDs(prev => prev.filter(item => item !== id)); }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) { setSelectedIDs(products.map(p => p.productID)); } 
    else { setSelectedIDs([]); }
  };

  // 批量一鍵上下架
  const handleBatchActiveUpdate = async (activeStatus: boolean) => {
    if (selectedIDs.length === 0) return;
    try {
      const res = await apiFetch("/api/products/batch-active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIDs: selectedIDs, isActive: activeStatus })
      });
      if (res.ok) {
        alert(`🎉 批量優化成功！已將選定項目切換為 ${activeStatus ? "上架" : "下架"}。`);
        setSelectedIDs([]); 
        fetchProducts(); 
      }
    } catch (e) { console.error(e); }
  };

  const handleDeleteSingleImage = async (targetUrl: string) => {
    if (!editingProduct) return;
    if (!window.confirm("⚠️ 警告：確定要相片刪除執行嗎？")) return;

    if (!targetUrl.includes("/")) {
      setEditingProduct({
        ...editingProduct,
        imageUrls: editingProduct.imageUrls.filter(url => url !== targetUrl)
      });
      setCurrentImgIndex(0);
      return;
    }

    try {
      const res = await apiFetch(`/api/products/images/by-name?fileName=${encodeURIComponent(targetUrl)}`, {
        method: "DELETE"
      });

      if (!res.ok) {
        alert("❌ 圖片刪除失敗，圖片仍保留，請稍後再試。");
        return;
      }

      alert("🗑️ 圖片已從商品資料中刪除。");
      setEditingProduct({
        ...editingProduct,
        imageUrls: editingProduct.imageUrls.filter(url => url !== targetUrl)
      });
      setCurrentImgIndex(0);
    } catch (error) {
      console.error(error);
      alert("❌ 圖片刪除失敗，圖片仍保留，請檢查網路連線後再試。");
    }
  };

  // 送出維護異動表單
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      const formData = new FormData();
      formData.append("CategoryID", editingProduct.categoryID.toString());
      if (editingProduct.tagID) formData.append("TagID", editingProduct.tagID.toString());
      formData.append("Name", editingProduct.name);
      formData.append("Description", editingProduct.description || "");
      formData.append("Price", editingProduct.price.toString());
      if (editingProduct.jpyPrice) formData.append("JpyPrice", editingProduct.jpyPrice.toString());
      formData.append("SalesType", editingProduct.salesType);
      formData.append("Size", editingProduct.size || "");
      formData.append("Colors", editingProduct.colors || "");
      formData.append("Notes", editingProduct.notes || "");
      formData.append("IsActive", editingProduct.isActive.toString());
      formData.append("AutoUnpublishAt", editingProduct.autoUnpublishAt ?? "");

      // 同步送出經增刪修改調整後的真實 SKU 規格數據 JSON
      formData.append("VariantsJson", JSON.stringify(localVariants));
      formData.append("SortedImages", JSON.stringify(editingProduct.imageUrls));

      appendFiles.forEach(file => formData.append("Images", file));

      const res = await apiFetch(`/api/products/${editingProduct.productID}`, {
        method: "PUT",
        body: formData
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        alert(`❌ 商品儲存失敗：${payload?.message ?? "請重新整理後再試。"}`);
        return;
      }

      alert("🎉 商品主檔、狀態與規格庫存明細已完美同步更新至資料庫！");
      setEditingProduct(null);
      setAppendFiles([]);
      fetchProducts(); 
    } catch (error) {
      console.error(error);
      alert("❌ 商品儲存失敗，請檢查網路連線後再試。");
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-md border p-4 md:p-6 text-xs relative">
      {/* 標題與批量控制面板 */}
      <div className="border-b pb-4 mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-lg md:text-xl font-black text-gray-950">後台物資總覽 (查詢全部商品)</h1>
          <p className="text-gray-400 mt-0.5">即時連線實體資料庫，支援精密單品細節維護</p>
        </div>
        {selectedIDs.length > 0 && (
          <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 rounded-xl border border-blue-200 w-full sm:w-auto justify-between sm:justify-start">
            <span className="font-bold text-blue-800">已選 {selectedIDs.length} 項：</span>
            <div className="flex gap-1.5">
              <button onClick={() => handleBatchActiveUpdate(true)} className="px-2.5 py-1 bg-green-600 text-white font-bold rounded">上架 🟢</button>
              <button onClick={() => handleBatchActiveUpdate(false)} className="px-2.5 py-1 bg-red-600 text-white font-bold rounded">下架 🔴</button>
            </div>
          </div>
        )}
      </div>

      {/* 搜尋條件過濾表單 */}
      <form onSubmit={(e) => { e.preventDefault(); fetchProducts(); }} className="mb-6 bg-gray-50 p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-600 shrink-0">大類：</span>
          <select value={searchCategory} onChange={(e) => setSearchCategory(Number(e.target.value))} className="bg-white border rounded-lg px-2 py-1.5 text-gray-700 w-full focus:outline-none">
            <option value={0}>顯示全部大類</option>
            {categories.map(c => <option key={c.categoryID} value={c.categoryID}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-600 shrink-0">名稱：</span>
          <input type="text" value={searchName} onChange={(e) => setSearchName(e.target.value)} placeholder="模糊查詢..." className="bg-white border rounded-lg px-3 py-1.5 text-gray-700 w-full focus:outline-none" />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-600 shrink-0">標籤：</span>
          <select value={searchTag} onChange={(e) => setSearchTag(Number(e.target.value))} className="bg-white border rounded-lg px-2 py-1.5 text-gray-700 w-full focus:outline-none">
            <option value={0}>顯示全部標籤</option>
            {tags.map(tag => <option key={tag.tagID} value={tag.tagID}>{tag.name}</option>)}
          </select>
        </div>
        <button type="submit" className="w-full bg-gray-900 hover:bg-gray-800 text-white font-bold py-1.5 rounded-lg transition shadow-sm">過濾查詢 🔍</button>
      </form>

      {loading ? ( <div className="text-center py-12 text-gray-400">正在讀取商品主檔...</div> ) : (
        <>
          {/* 桌機大螢幕表格版 */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-gray-500 font-bold border-b">
                  <th className="p-3 w-12"><input type="checkbox" checked={selectedIDs.length === products.length && products.length > 0} onChange={(e) => handleSelectAll(e.target.checked)} className="w-3.5 h-3.5" /></th>
                  <th className="p-3">縮圖</th>
                  <th className="p-3">商品名稱</th>
                  <th className="p-3">台幣售價</th>
                  <th className="p-3">總庫存</th>
                  <th className="p-3">架上狀態</th>
                  <th className="p-3 text-center">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y text-gray-700">
                {products.map((p) => (
                  <tr key={p.productID} className={`hover:bg-gray-50 transition ${selectedIDs.includes(p.productID) ? "bg-blue-50/30" : ""}`}>
                    <td className="p-3"><input type="checkbox" checked={selectedIDs.includes(p.productID)} onChange={(e) => handleSelectOne(p.productID, e.target.checked)} className="w-3.5 h-3.5" /></td>
                    <td className="p-3">
                      <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center overflow-hidden">
                        {p.imageUrl.startsWith("http") ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : p.imageUrl}
                      </div>
                    </td>
                    <td className="p-3 font-bold text-gray-900">{p.name}</td>
                    <td className="p-3 font-extrabold text-blue-600">NT$ {p.price}</td>
                    <td className="p-3">{p.stock} 件</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${p.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{p.isActive ? "架上中" : "倉庫隱藏"}</span>
                    </td>
                    <td className="p-3 text-center">
                      <button onClick={() => setEditingProduct(p)} className="px-3 py-1 bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-600 hover:text-white rounded-lg font-bold transition">維護</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 手機行動版字卡流 */}
          <div className="block md:hidden space-y-4">
            {products.map((p) => (
              <div key={p.productID} className={`bg-white border rounded-xl p-4 shadow-sm space-y-3 relative ${selectedIDs.includes(p.productID) ? "border-blue-400 bg-blue-50/10" : ""}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={selectedIDs.includes(p.productID)} onChange={(e) => handleSelectOne(p.productID, e.target.checked)} className="w-4 h-4" />
                    <span className="font-mono text-gray-400 font-bold"># {p.productID}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${p.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{p.isActive ? "上架中" : "已下架"}</span>
                </div>
                <div className="flex gap-3">
                  <div className="w-12 h-12 bg-gray-50 border rounded-lg flex items-center justify-center overflow-hidden text-xl shrink-0">
                    {p.imageUrl.startsWith("http") ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : p.imageUrl}
                  </div>
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <h3 className="font-bold text-gray-900 truncate">{p.name}</h3>
                    <p className="text-blue-600 font-black">NT$ {p.price}</p>
                  </div>
                </div>
                <button onClick={() => { setEditingProduct(p); setCurrentImgIndex(0); setAppendFiles([]); }} className="w-full py-2 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 rounded-lg font-bold text-center text-xs transition">⚙️ 進入維護細節表單</button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 彈出式精密維護大表單彈窗 */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex justify-center items-center p-3 md:p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl p-5 md:p-6 overflow-y-auto max-h-[92vh]">
            
            {/* 加入最頂部的商品快速「上一項 / 下一項」導覽切換控制列 */}
            <div className="flex justify-between items-center bg-gray-100 p-2 rounded-xl border mb-4">
              <button type="button" onClick={handlePrevProduct} className="px-3 py-1 bg-white border rounded-md font-bold text-gray-700 hover:bg-gray-50 transition">
                ⬅️ 上一項商品
              </button>
              <span className="font-bold text-gray-800 font-mono">快速翻頁點貨</span>
              <button type="button" onClick={handleNextProduct} className="px-3 py-1 bg-white border rounded-md font-bold text-gray-700 hover:bg-gray-50 transition">
                ➡️ 下一項商品
              </button>
            </div>

            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <h3 className="text-sm font-black text-gray-900">🛠️ 商品維護 (# {editingProduct.productID})</h3>
              <button onClick={() => { setEditingProduct(null); setAppendFiles([]); }} className="text-gray-400 font-bold text-lg">✕</button>
            </div>

            {/* 相片移除排除管理牆 */}
            {editingProduct.imageUrls && editingProduct.imageUrls.length > 0 && (
              <div className="mb-3">
                <label className="block text-gray-500 font-bold text-[10px] mb-1">
                  🖼️ 現有縮圖快照牆 (💡 智慧功能：滑鼠左鍵按住「可直接左右拖曳照片調整輪播排序」)
                </label>
                <div className="grid grid-cols-4 gap-2 bg-gray-50 p-2 rounded-xl border">
                  {editingProduct.imageUrls.map((url, index) => (
                    <div 
                      key={index} 
                      draggable 
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={handleDragOver}
                      onDrop={() => handleDrop(index)}
                      className={`group relative w-full h-12 bg-white border rounded-lg overflow-hidden cursor-move transition-all duration-200 ${
                        draggedIdx === index ? "opacity-30 scale-95 border-amber-500" : "border-gray-200 hover:border-blue-400 shadow-2xs"
                      }`}
                      title="按住左鍵可拖曳排序，點擊右上角排除鈕可刪除"
                    >
                      {url.startsWith("http") ? (
                        <img src={url} alt="" className="w-full h-full object-cover pointer-events-none" />
                      ) : (
                        <span className="text-lg flex justify-center items-center h-full pointer-events-none">{url}</span>
                      )}
                      <div 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleDeleteSingleImage(url); 
                        }} 
                        className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-600/90 text-white flex items-center justify-center rounded-full font-bold text-[8px] opacity-70 group-hover:opacity-100 transition cursor-pointer"
                        title="排除此張相片"
                      >
                        ✕
                      </div>
                      <div className="absolute bottom-0 inset-x-0 bg-black/40 text-white text-[8px] text-center py-0.5 font-mono pointer-events-none">
                        順序 {index + 1}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 實體相片輪播器 */}
            <div className="w-full h-36 bg-gray-100 rounded-xl mb-4 relative flex items-center justify-center overflow-hidden border">
              {editingProduct.imageUrls && editingProduct.imageUrls.length > 0 ? (
                <>
                  {editingProduct.imageUrls[currentImgIndex]?.startsWith("http") ? <img src={editingProduct.imageUrls[currentImgIndex]} className="w-full h-full object-contain" /> : <span className="text-3xl">{editingProduct.imageUrls[currentImgIndex]}</span>}
                  {editingProduct.imageUrls.length > 1 && (
                    <div className="absolute inset-x-2 flex justify-between">
                      <button type="button" onClick={() => setCurrentImgIndex(prev => (prev === 0 ? editingProduct.imageUrls.length - 1 : prev - 1))} className="w-5 h-5 bg-black/60 text-white rounded-full flex items-center justify-center font-black">‹</button>
                      <button type="button" onClick={() => setCurrentImgIndex(prev => (prev === editingProduct.imageUrls.length - 1 ? 0 : prev + 1))} className="w-5 h-5 bg-black/60 text-white rounded-full flex items-center justify-center font-black">›</button>
                    </div>
                  )}
                </>
              ) : <span className="text-gray-400 text-xs">此商品無相片</span>}
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-3.5 text-xs">
              
              {/* 加入多規格 SKU 現場分配輸入、數量微調、單個刪除與新增返回面板 */}
              <div className="bg-gray-800 text-gray-100 p-3 rounded-xl space-y-2">
                <span className="font-bold text-amber-400 block border-b border-gray-700 pb-1 text-[10px] tracking-wider">🛠️ 各型號規格庫存獨立微調與線路異動</span>
                {localVariants.length === 0 ? (
                  <div className="text-center py-2 text-gray-500 text-[11px]">⚠️ 目前無規格數據。</div>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                    {localVariants.map((v, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-gray-700/50 px-2.5 py-1.5 rounded-lg text-[11px]">
                        <span className="font-bold text-gray-200">【{v.color} / {v.size}】</span>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <span className="text-gray-400">數量:</span>
                            <input 
                              type="number"
                              value={v.stock}
                              onChange={(e) => handleVariantStockChange(idx, Number(e.target.value))}
                              className="w-14 bg-gray-900 border border-gray-600 text-center rounded font-mono font-bold text-green-400 focus:outline-none"
                            />
                          </div>
                          <button 
                            type="button"
                            onClick={() => handleRemoveSingleVariant(idx)}
                            className="text-gray-400 hover:text-red-400 font-bold transition"
                            title="刪除此項規格"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 🟢 項目 3 核心優化：彈窗內置追加/新增回去單個 SKU 規格的小工具列 (免連資料庫，純 React 緩衝區增加) */}
                <div className="border-t border-gray-700/80 pt-2 mt-1 space-y-1.5">
                  <span className="font-bold text-blue-400 text-[10px] block">➕ 快速追加新花色尺寸組合 (填好後點擊追加鈕加入緩衝清單)</span>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <input 
                      type="text" 
                      placeholder="尺寸 (如: XL)" 
                      value={newSize} 
                      onChange={(e) => setNewSize(e.target.value)}
                      className="bg-gray-900 border border-gray-700 text-center rounded py-1 px-2 font-bold text-white placeholder-gray-500 focus:outline-none text-[11px]"
                    />
                    <input 
                      type="text" 
                      placeholder="款式/顏色 (如: 耀黑)" 
                      value={newColor} 
                      onChange={(e) => setNewColor(e.target.value)}
                      className="bg-gray-900 border border-gray-700 text-center rounded py-1 px-2 font-bold text-white placeholder-gray-500 focus:outline-none text-[11px]"
                    />
                    <div className="flex gap-1.5">
                      <input 
                        type="number" 
                        placeholder="數量" 
                        value={newStock || ""} 
                        onChange={(e) => setNewStock(Number(e.target.value))}
                        className="w-12 bg-gray-900 border border-gray-700 text-center rounded py-1 font-mono font-bold text-green-400 focus:outline-none text-[11px]"
                      />
                      <button 
                        type="button"
                        onClick={handleAddSingleVariant}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded py-1 text-[10px] tracking-wider transition cursor-pointer"
                      >
                        追加
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">🗂️ 所屬商品大類 *</label>
                <select
                  value={editingProduct.categoryID}
                  onChange={(e) => setEditingProduct({ ...editingProduct, categoryID: Number(e.target.value) })}
                  className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 font-bold focus:outline-none"
                >
                  {categories.map(c => <option key={c.categoryID} value={c.categoryID}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">🏷️ 商品標籤類別</label>
                <select
                  value={editingProduct.tagID ?? ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, tagID: e.target.value ? Number(e.target.value) : null })}
                  className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 font-bold focus:outline-none"
                >
                  <option value="">未設定標籤</option>
                  {tags.map(tag => <option key={tag.tagID} value={tag.tagID}>{tag.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">商品名稱 *</label>
                <input type="text" value={editingProduct.name} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} required className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">💰 台幣售價 (NTD) *</label>
                  <input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })} required className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">💴 日本原價 (JPY)</label>
                  <input type="number" value={editingProduct.jpyPrice || 0} onChange={(e) => setEditingProduct({ ...editingProduct, jpyPrice: e.target.value ? Number(e.target.value) : null })} className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">🗓️ 自動下架時間 *</label>
                <input
                  type="datetime-local"
                  value={toDateTimeLocalValue(editingProduct.autoUnpublishAt)}
                  onChange={(e) => setEditingProduct({ ...editingProduct, autoUnpublishAt: e.target.value || null })}
                  required
                  className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">📈 剩餘總參考庫存 (自動算)</label>
                  <input type="number" value={localVariants.reduce((sum, v) => sum + v.stock, 0)} disabled className="w-full bg-gray-100 border rounded-lg px-3 py-2 text-gray-500 font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">🏷️ 販售類型 *</label>
                  <select
                    value={editingProduct.salesType}
                    onChange={(e) => setEditingProduct({ ...editingProduct, salesType: e.target.value })}
                    className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none"
                  >
                    <option value="InStock">現貨供應 (InStock)</option>
                    <option value="PreOrder">限時預購 (PreOrder)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div><label className="block font-bold text-gray-600 mb-1">可選尺寸規格</label><input type="text" value={editingProduct.size || ""} onChange={(e) => setEditingProduct({ ...editingProduct, size: e.target.value })} className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" /></div>
                <div><label className="block font-bold text-gray-600 mb-1">提供款式顏色</label><input type="text" value={editingProduct.colors || ""} onChange={(e) => setEditingProduct({ ...editingProduct, colors: e.target.value })} className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" /></div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">📝 商品詳細圖文描述</label>
                <textarea 
                  value={editingProduct.description || ""} 
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} 
                  rows={3} 
                  placeholder="請輸入商品描述細節..."
                  className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" 
                />
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">📸 追加上傳新連線現場實拍照片</label>
                <input type="file" multiple accept="image/*" onChange={(e) => e.target.files && setAppendFiles(Array.from(e.target.files))} className="w-full bg-gray-50 border rounded-lg px-2 py-1.5 text-[10px]" />
              </div>

              <div className="bg-blue-50/50 border p-3 rounded-lg flex items-center justify-between">
                <span className="font-bold text-gray-800">目前貨架上架狀態</span>
                <input type="checkbox" checked={editingProduct.isActive} onChange={(e) => setEditingProduct({ ...editingProduct, isActive: e.target.checked })} className="w-4 h-4 cursor-pointer" />
              </div>

              <div className="flex gap-3 pt-3 border-t">
                <button type="button" onClick={() => { setEditingProduct(null); setAppendFiles([]); }} className="w-1/3 py-2 bg-gray-100 text-gray-600 font-bold rounded-xl">取消</button>
                <button type="submit" className="w-2/3 py-2 bg-blue-600 text-white font-bold rounded-xl shadow">同步更新資料庫 🚀</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
