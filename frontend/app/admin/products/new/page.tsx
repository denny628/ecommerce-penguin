"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../../shared/apiClient.mjs";
import { registerPageShowRefresh } from "../../../shared/pageLifecycleRefresh.mjs";

interface CategoryDto {
  categoryID: number;
  name: string;
}

interface TagDto {
  tagID: number;
  name: string;
  isActive: boolean;
}

interface ProductVariantDto {
  size: string;
  color: string;
  stock: number;
  price: number;
}

export default function AdminProductPage() {
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [jpyPrice, setJpyPrice] = useState(0);
  const EXCHANGE_RATE = 0.28; 
  
  // 多規格 SKU 庫存控制核心狀態
  const [globalStock, setGlobalStock] = useState(10);          
  const [isUniformStock, setIsUniformStock] = useState(true);   
  const [customStocks, setCustomStocks] = useState<Record<string, number>>({}); 

  // 實時本地 SKU 暫存緩衝區
  const [localVariants, setLocalVariants] = useState<ProductVariantDto[]>([]);
  const [newSize, setNewSize] = useState("");
  const [newColor, setNewColor] = useState("");
  const [newStock, setNewStock] = useState(0);

  const [salesType, setSalesType] = useState("InStock");
  const [sizeStr, setSizeStr] = useState("S,M,L,XL");
  const [colorStr, setColorStr] = useState("官方原色,極致耀黑");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [autoUnpublishAt, setAutoUnpublishAt] = useState("");

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [selectedCategoryID, setSelectedCategoryID] = useState<number>(1);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [selectedTagID, setSelectedTagID] = useState<string>("");

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // 日幣台幣雙向自動連動
  const handleJpyPriceChange = (val: number) => {
    setJpyPrice(val);
    if (val > 0) setPrice(Math.round(val * EXCHANGE_RATE));
    else setPrice(0);
  };

  const handlePriceChange = (val: number) => {
    setPrice(val);
    if (val > 0) setJpyPrice(Math.round(val / EXCHANGE_RATE));
    else setJpyPrice(0);
  };

  // 核心連動機制：當打勾啟用連動時，自動依據上方字串交叉排列組合初始化 localVariants
  useEffect(() => {
    if (isUniformStock) {
      const sizes = sizeStr.split(",").map(s => s.trim()).filter(Boolean);
      const colors = colorStr.split(",").map(c => c.trim()).filter(Boolean);
      const list: ProductVariantDto[] = [];
      
      sizes.forEach(s => {
        colors.forEach(c => {
          list.push({
            size: s,
            color: c,
            stock: globalStock,
            price: price || 0
          });
        });
      });
      // This matrix is intentionally synchronized from the editable size/color controls.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalVariants(list);
    }
  }, [sizeStr, colorStr, globalStock, isUniformStock, price]);

  // 個別微調特定型號庫存數量
  const handleVariantStockChange = (idx: number, newStock: number) => {
    const updated = [...localVariants];
    updated[idx].stock = newStock;
    setLocalVariants(updated);
  };

  // 單個剔除/刪除特定尺寸或花色組合
  const handleRemoveSingleVariant = (idx: number) => {
    setLocalVariants(localVariants.filter((_, i) => i !== idx));
  };

  // 單個追加/新增回去特定的尺寸與花色組合
  const handleAddSingleVariant = () => {
    if (!newSize.trim() || !newColor.trim()) {
      alert("⚠️ 追加失敗：請填寫欲追加的尺寸與款式顏色！");
      return;
    }
    const isDuplicate = localVariants.some(
      v => v.size.trim().toLowerCase() === newSize.trim().toLowerCase() &&
           v.color.trim().toLowerCase() === newColor.trim().toLowerCase()
    );
    if (isDuplicate) {
      alert("⚠️ 追加失敗：清單中已存在相同的規格款式組合！");
      return;
    }

    setLocalVariants(prev => [...prev, {
      size: newSize.trim(),
      color: newColor.trim(),
      stock: newStock,
      price: price || 0
    }]);
    setNewSize("");
    setNewColor("");
    setNewStock(0);
  };

  const fetchInitialData = useCallback(async () => {
    try {
      const catRes = await apiFetch("/api/products/categories");
      if (catRes.ok) {
        const data = await catRes.json();
        setCategories(data);
        if (data.length > 0) setSelectedCategoryID(data[0].categoryID);
      }
      
      const tagRes = await apiFetch("/api/products/tags");
      if (tagRes.ok) {
        const tagData = await tagRes.json();
        setTags(tagData.filter((t: TagDto) => t.isActive));
      }
    } catch (error) { console.error("加載後台維護基礎資料失敗:", error); }
  }, []);

  // 同步加載大類分類與行銷活動標籤
  useEffect(() => {
    const timerID = window.setTimeout(() => {
      fetchInitialData();
    }, 0);

    const unregisterPageShowRefresh = registerPageShowRefresh(window, fetchInitialData);
    return () => {
      window.clearTimeout(timerID);
      unregisterPageShowRefresh();
    };
  }, [fetchInitialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (localVariants.length === 0) {
      alert("⚠️ 上架失敗：請至少保留或追加一組有效的商品規格與庫存！");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("CategoryID", selectedCategoryID.toString());
      if (selectedTagID) formData.append("TagID", selectedTagID);
      formData.append("Name", name);
      formData.append("Description", description);
      formData.append("Price", price.toString());
      if (jpyPrice) formData.append("JpyPrice", jpyPrice.toString());
      formData.append("SalesType", salesType);
      formData.append("Notes", notes);
      formData.append("AutoUnpublishAt", autoUnpublishAt);

      // 將前端經過增、刪、追加、微調後的最終明細陣列一次打包送出
      formData.append("VariantsJson", JSON.stringify(localVariants));
      formData.append("Size", sizeStr);   
      formData.append("Colors", colorStr); 

      selectedFiles.forEach((file) => { formData.append("Images", file); });

      const res = await apiFetch("/api/products", {
        method: "POST",
        body: formData
      });

      if (res.ok) {
        alert("🎉 恭喜！全新商品與活動標籤 SKU 庫存已成功發布上架！");
        
        // 🟢 核心修正：不跳回首頁，留在原地並清空輸入框，方便小幫手連續登錄新商品物資
        setName("");
        setPrice(0);
        setJpyPrice(0);
        setDescription("");
        setNotes("");
        setAutoUnpublishAt("");
        setSelectedFiles([]);
        setNewSize("");
        setNewColor("");
        setNewStock(0);
        
        // 重新觸發一次規格連動初始化，確保下一次輸入的乾淨初始化
        if (isUniformStock) {
          setIsUniformStock(false);
          setTimeout(() => setIsUniformStock(true), 10);
        }
      } else {
        const errorData = await res.json();
        alert(`❌ 上架失敗：${errorData.message || "伺服器拒絕操作"}`);
      }
    } catch (error) {
      alert("❌ 上架失敗：後端伺服器回傳了未知的異常錯誤。");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8 text-xs">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-xl border p-8">
        <div className="flex items-center gap-3 border-b pb-4 mb-6">
          <span className="text-3xl">🧑‍💻</span>
          <div>
            <h1 className="text-sm font-black text-gray-950">商品管理後台 (V2.2 SKU新增規格對齊版)</h1>
            <p className="text-[11px] text-gray-400 mt-0.5">支援大類 ➔ 行銷活動標籤 ➔ 多規格自由刪除與精確追加控制</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-gray-700">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-600 mb-1">🗂️ 選擇商品大類 *</label>
              <select value={selectedCategoryID} onChange={(e) => setSelectedCategoryID(Number(e.target.value))} className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none font-bold">
                {categories.map((cat) => <option key={cat.categoryID} value={cat.categoryID}>{cat.name} (ID: {cat.categoryID})</option>)}
              </select>
            </div>

            <div>
              <label className="block font-bold text-gray-600 mb-1">🏷️ 綁定同場行銷活動標籤 (選填)</label>
              <select 
                value={selectedTagID} 
                onChange={(e) => setSelectedTagID(e.target.value)} 
                className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-blue-700 focus:outline-none font-black"
              >
                <option value="">-- 📦 純單品獨立上架 (不歸屬特定活動) --</option>
                {tags.map(t => <option key={t.tagID} value={t.tagID}>{t.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-gray-600 mb-1">📦 商品名稱 *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="請輸入商品名稱" className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-600 mb-1">💰 台灣售價 (NTD) *</label>
              <input type="number" value={price || ""} onChange={(e) => handlePriceChange(Number(e.target.value))} required className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
            </div>
            <div>
              <label className="block font-bold text-gray-600 mb-1">💴 日本原價 (JPY)</label>
              <input type="number" value={jpyPrice || ""} onChange={(e) => handleJpyPriceChange(Number(e.target.value))} placeholder="輸入日幣自動換算台幣" className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-600 mb-1">📐 可選尺寸 (逗號隔開)</label>
              <input type="text" value={sizeStr} onChange={(e) => setSizeStr(e.target.value)} className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" />
            </div>
            <div>
              <label className="block font-bold text-gray-600 mb-1">🎨 可選款式顏色 (逗號隔開)</label>
              <input type="text" value={colorStr} onChange={(e) => setColorStr(e.target.value)} className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" />
            </div>
          </div>

          {/* 核心規格 UI 區塊 */}
          <div className="bg-gray-800 text-gray-100 p-4 rounded-xl border border-gray-700 space-y-3">
            <div className="grid grid-cols-2 gap-4 items-center border-b border-gray-700 pb-3">
              <div>
                <label className="block font-bold text-gray-400 mb-1">📈 初始參考庫存數量</label>
                <input type="number" value={globalStock} onChange={(e) => setGlobalStock(Number(e.target.value))} className="w-full text-sm bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-green-400 font-mono font-bold" />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input type="checkbox" id="uniformToggle" checked={isUniformStock} onChange={(e) => setIsUniformStock(e.target.checked)} className="w-4 h-4 cursor-pointer" />
                <label htmlFor="uniformToggle" className="font-bold text-blue-400 cursor-pointer select-none">連動：自動依上述字串生成規格</label>
              </div>
            </div>

            {/* SKU 變體現地預覽 */}
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              <span className="font-bold text-amber-400 block text-[11px] mb-1">📋 上架規格清單快照 ({localVariants.reduce((sum, v) => sum + v.stock, 0)} 件物資)：</span>
              {localVariants.length === 0 ? (
                <div className="text-center py-4 text-gray-500 text-[11px]">⚠️ 目前無任何上架型號，請在下方手動追加。</div>
              ) : (
                localVariants.map((v, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-gray-700/40 px-3 py-1.5 rounded-lg text-[11px] border border-gray-700/60">
                    <span className="font-bold text-gray-200">【{v.color} / {v.size}】</span>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        <span className="text-gray-400">初始量:</span>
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
                        className="text-gray-400 hover:text-red-400 font-bold text-xs transition cursor-pointer"
                        title="移除此項規格組合"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 追加單一特規組合工具列 */}
            <div className="border-t border-gray-700/80 pt-2.5 mt-1 space-y-1.5">
              <span className="font-bold text-blue-400 text-[10px] block">➕ 快速追加單一特規組合 (不干擾其他型號)</span>
              <div className="grid grid-cols-3 gap-2 items-center">
                <input 
                  type="text" 
                  placeholder="尺寸 (如: XXL)" 
                  value={newSize} 
                  onChange={(e) => setNewSize(e.target.value)}
                  className="bg-gray-900 border border-gray-700 text-center rounded py-1 px-2 font-bold text-white placeholder-gray-500 focus:outline-none text-[11px]"
                />
                <input 
                  type="text" 
                  placeholder="款式/顏色 (如: 限量色)" 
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
            <label className="block font-bold text-gray-600 mb-1">🎯 販售出貨類型 *</label>
            <select value={salesType} onChange={(e) => setSalesType(e.target.value)} className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none font-bold">
              <option value="InStock">現貨供應 (InStock)</option>
              <option value="PreOrder">限時預購 (PreOrder)</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-gray-600 mb-1">🗓️ 自動下架時間 *</label>
            <input
              type="datetime-local"
              value={autoUnpublishAt}
              onChange={(e) => setAutoUnpublishAt(e.target.value)}
              required
              className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-gray-600 mb-1">📸 上傳商品相片 (多選) *</label>
            <input type="file" multiple accept="image/*" onChange={(e) => e.target.files && setSelectedFiles(Array.from(e.target.files))} required className="w-full bg-gray-50 border rounded-lg px-3 py-2 text-gray-600" />
          </div>

          <div>
            <label className="block font-bold text-gray-600 mb-1">📝 商品圖文描述</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="請輸入現場連線代購的細節描述..." className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800 focus:outline-none" />
          </div>

          <div>
            <label className="block font-bold text-gray-600 mb-1">🔒 內部管理備註 (Notes)</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full text-sm bg-gray-50 border rounded-lg px-3 py-2 text-gray-800" />
          </div>

          <div className="flex gap-4 pt-4 border-t">
            <button type="button" onClick={() => { window.location.href = "/"; }} className="w-1/3 py-2 bg-gray-200 text-gray-700 font-bold rounded-xl text-sm">返回首頁</button>
            <button type="submit" className="w-2/3 py-2 bg-blue-600 text-white font-bold rounded-xl text-sm shadow">確認商品上架 🚀</button>
          </div>
        </form>
      </div>
    </div>
  );
}
