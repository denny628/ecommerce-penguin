"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, apiUrl } from "../../shared/apiClient.mjs";
import { registerPageShowRefresh } from "../../shared/pageLifecycleRefresh.mjs";

interface OrderDto {
  orderID: string;
  totalAmount: number;
  status: string;
  shippingAddress: string;
  createdAt: string;
  receiverName: string;
  receiverPhone: string;
  logisticsType: string;
  storeName: string;
  bankLastFive?: string;
  paymentProofImageUrl?: string;
  items: { productName: string; sellerName: string; imageUrl: string; quantity: number; unitPrice: number; size: string; color: string }[];
}

interface CategoryDto { categoryID: number; name: string; }

const ORDER_STATUSES = ["待付款", "確認中", "已付款", "已出貨", "完成", "退款"];

export default function AdminOrderListPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingOrderIDs, setSavingOrderIDs] = useState<string[]>([]);
  const [selectedOrderIDs, setSelectedOrderIDs] = useState<string[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>({});
  const [bulkStatus, setBulkStatus] = useState(ORDER_STATUSES[0]);
  
  // 🟢 訂單過濾條件
  const [searchCategory, setSearchCategory] = useState(0);
  const [searchProdName, setSearchProdName] = useState("");
  const [searchSellerName, setSearchSellerName] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        categoryID: String(searchCategory),
        productName: searchProdName,
        sellerName: searchSellerName,
      });

      const res = await apiFetch(`/api/admin/orders?${params.toString()}`);
      if (res.ok) {
        const data: OrderDto[] = await res.json();
        setOrders(data);
        setDraftStatuses(Object.fromEntries(data.map((order) => [order.orderID, order.status])));
        setSelectedOrderIDs([]);
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [searchCategory, searchProdName, searchSellerName]);

  const saveOrderStatuses = async (orderIDs: string[], status: string) => {
    const cleanOrderIDs = Array.from(new Set(orderIDs)).filter(Boolean);
    if (cleanOrderIDs.length === 0) {
      alert("請先選取要更新的訂單。");
      return;
    }

    setSavingOrderIDs((currentIDs) => Array.from(new Set([...currentIDs, ...cleanOrderIDs])));

    try {
      const res = await apiFetch("/api/admin/orders/status", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderIds: cleanOrderIDs, status }),
      });

      if (!res.ok) {
        const result = await res.json().catch(() => null);
        alert(result?.message ?? "儲存訂單狀態失敗。");
        return;
      }

      setOrders((currentOrders) =>
        currentOrders.map((order) =>
          cleanOrderIDs.includes(order.orderID) ? { ...order, status } : order
        )
      );
      setDraftStatuses((currentStatuses) => ({
        ...currentStatuses,
        ...Object.fromEntries(cleanOrderIDs.map((orderID) => [orderID, status])),
      }));
      setSelectedOrderIDs((currentIDs) =>
        currentIDs.filter((orderID) => !cleanOrderIDs.includes(orderID))
      );
    } catch (error) {
      console.error(error);
      alert("儲存訂單狀態時發生通訊異常。");
    } finally {
      setSavingOrderIDs((currentIDs) =>
        currentIDs.filter((orderID) => !cleanOrderIDs.includes(orderID))
      );
    }
  };

  const toggleOrderSelection = (orderID: string) => {
    setSelectedOrderIDs((currentIDs) =>
      currentIDs.includes(orderID)
        ? currentIDs.filter((currentID) => currentID !== orderID)
        : [...currentIDs, orderID]
    );
  };

  const toggleAllVisibleOrders = () => {
    const visibleOrderIDs = orders.map((order) => order.orderID);
    const isAllSelected = visibleOrderIDs.length > 0 && visibleOrderIDs.every((orderID) => selectedOrderIDs.includes(orderID));

    setSelectedOrderIDs(isAllSelected ? [] : visibleOrderIDs);
  };

  useEffect(() => {
    const fetchCategories = async () => {
      const res = await apiFetch("/api/products/categories");
      if (res.ok) setCategories(await res.json());
    };
    fetchCategories();
    fetchOrders();
  }, [searchCategory]); // 切換大類下拉選單時即時重撈

  useEffect(() => {
    return registerPageShowRefresh(window, fetchOrders);
  }, [fetchOrders]);

  return (
    <div className="bg-white rounded-2xl shadow-md border p-6 text-xs space-y-6">
      <div>
        <h1 className="text-xl font-black text-gray-950">🛒 實體訂單流水帳 (後台管理)</h1>
        <p className="text-gray-400 mt-0.5">追蹤買家結帳提交的物資訂單，支援跨表格大類、品名與賣家過濾</p>
      </div>

      {/* 🟢 訂單多條件篩選控制列 */}
      <form onSubmit={(e) => { e.preventDefault(); fetchOrders(); }} className="flex flex-wrap items-center gap-4 bg-gray-50 p-4 rounded-xl border">
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-600">過濾商品大類：</span>
          <select value={searchCategory} onChange={(e) => setSearchCategory(Number(e.target.value))} className="bg-white border rounded-lg px-2.5 py-1.5">
            <option value={0}>全部大類項目</option>
            {categories.map(c => <option key={c.categoryID} value={c.categoryID}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="font-bold text-gray-600">內含品名搜尋：</span>
          <input type="text" value={searchProdName} onChange={(e) => setSearchProdName(e.target.value)} placeholder="輸入訂單中購買的商品名稱模糊查詢..." className="bg-white border rounded-lg px-3 py-1.5 flex-1 focus:outline-none" />
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <span className="font-bold text-gray-600">賣家名稱：</span>
          <input type="text" value={searchSellerName} onChange={(e) => setSearchSellerName(e.target.value)} placeholder="輸入賣家名稱或 Email..." className="bg-white border rounded-lg px-3 py-1.5 flex-1 focus:outline-none" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-gray-900 text-white font-bold rounded-lg shadow">過濾查詢 🔍</button>
      </form>

      <div className="flex flex-wrap items-center gap-3 bg-blue-50/60 border border-blue-100 rounded-xl p-3 text-xs">
        <label className="flex items-center gap-2 font-bold text-gray-700">
          <input
            type="checkbox"
            checked={orders.length > 0 && orders.every((order) => selectedOrderIDs.includes(order.orderID))}
            onChange={toggleAllVisibleOrders}
          />
          全選目前列表
        </label>
        <span className="text-gray-500">已選取 {selectedOrderIDs.length} 筆</span>
        <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="bg-white border rounded px-2 py-1 font-bold text-gray-700 focus:outline-none">
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => saveOrderStatuses(selectedOrderIDs, bulkStatus)}
          disabled={selectedOrderIDs.length === 0 || selectedOrderIDs.some((orderID) => savingOrderIDs.includes(orderID))}
          className="px-4 py-1.5 bg-blue-600 disabled:bg-gray-300 text-white font-bold rounded-lg shadow"
        >
          批量儲存
        </button>
      </div>

      {loading ? ( <div className="text-center py-12 text-gray-400">正在查閱 SQL Server 訂單主檔...</div> ) : orders.length === 0 ? (
        <div className="text-center py-12 text-gray-400 font-medium">查無符合此篩選條件的買家訂單紀錄。</div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.orderID} className="bg-white border rounded-xl shadow-xs overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b flex justify-between items-center flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedOrderIDs.includes(order.orderID)}
                    onChange={() => toggleOrderSelection(order.orderID)}
                  />
                  <span className="font-black text-gray-900">訂單號：{order.orderID}</span>
                  <span className="text-gray-400 mx-2">|</span>
                  <span className="text-gray-500 font-mono">{new Date(order.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={draftStatuses[order.orderID] ?? order.status}
                    disabled={savingOrderIDs.includes(order.orderID)}
                    onChange={(e) => setDraftStatuses((currentStatuses) => ({ ...currentStatuses, [order.orderID]: e.target.value }))}
                    className="bg-white border rounded px-2 py-1 font-bold text-[11px] text-gray-700 focus:outline-none disabled:opacity-50"
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => saveOrderStatuses([order.orderID], draftStatuses[order.orderID] ?? order.status)}
                    disabled={savingOrderIDs.includes(order.orderID) || (draftStatuses[order.orderID] ?? order.status) === order.status}
                    className="px-3 py-1 bg-gray-900 disabled:bg-gray-300 text-white font-bold rounded text-[11px]"
                  >
                    儲存
                  </button>
                  <span className="text-sm font-black text-blue-600">應付：NT$ {order.totalAmount}</span>
                </div>
              </div>
              <div className="p-4 grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-2 space-y-2 lg:border-r lg:pr-4">
                  <span className="font-bold text-gray-500 block text-[11px]">📦 購買明細物資</span>
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between items-center gap-3 bg-gray-50/50 p-2 rounded border">
                      <div className="w-14 h-14 bg-white border rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" /> : <span className="text-xl">📦</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-900">{item.productName}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">規格：{item.color} / {item.size} × {item.quantity} 件</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">賣家：{item.sellerName || "未命名賣家"}</p>
                      </div>
                      <span className="font-bold text-gray-600 shrink-0">單價 NT$ {item.unitPrice}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5 text-gray-600">
                  <span className="font-bold text-gray-500 block text-[11px]">📋 收件人與物流資訊</span>
                  <p><span className="font-bold">收件姓名：</span>{order.receiverName}</p>
                  <p><span className="font-bold">聯絡電話：</span>{order.receiverPhone}</p>
                  <p><span className="font-bold">配送物流：</span>{order.logisticsType} ({order.storeName || order.shippingAddress})</p>
                </div>
                <div className="space-y-2 text-gray-600">
                  <span className="font-bold text-gray-500 block text-[11px]">💳 匯款紀錄截圖</span>
                  {order.bankLastFive ? <p><span className="font-bold">末五碼：</span>{order.bankLastFive}</p> : <p className="text-gray-400">尚未填寫匯款末五碼</p>}
                  {order.paymentProofImageUrl ? (
                    <a href={apiUrl(order.paymentProofImageUrl)} target="_blank" rel="noreferrer" className="block bg-gray-50 border rounded-lg overflow-hidden h-36">
                      <img src={apiUrl(order.paymentProofImageUrl)} alt={`${order.orderID} 匯款紀錄截圖`} className="w-full h-full object-contain" />
                    </a>
                  ) : (
                    <div className="h-36 border rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 font-medium">
                      尚未上傳截圖
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
