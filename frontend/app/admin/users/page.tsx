"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../shared/apiClient.mjs";
import { registerPageShowRefresh } from "../../shared/pageLifecycleRefresh.mjs";
import { buildSearchQuery } from "../searchQuery.mjs";

interface UserDto { userID: number; email: string; fullName: string; role: string; }

export default function AdminUserListPage() {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const query = buildSearchQuery({ keyword });
      const res = await apiFetch(`/api/admin/users?${query}`);
      if (res.ok) setUsers(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [keyword]);

  useEffect(() => { fetchUsers(); }, []);

  useEffect(() => {
    return registerPageShowRefresh(window, fetchUsers);
  }, [fetchUsers]);

  const handleUpdateRole = async (userID: number, newRole: string) => {
    try {
      const res = await apiFetch(`/api/admin/users/${userID}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }) // 只傳送 role 變更
      });

      if (res.ok) {
        fetchUsers(); // 成功後刷新名冊
      } else {
        const err = await res.json();
        alert(`❌ 操作失敗：${err.message || "您無權修改此階級人員"}`);
        fetchUsers();
      }
    } catch (e) { console.error(e); }
  };

  return (
    <div className="bg-white rounded-2xl shadow-md border p-6 text-xs space-y-6">
      <div>
        <h1 className="text-xl font-black text-gray-950">👥 註冊人員總覽</h1>
        <p className="text-gray-400 mt-0.5">角色僅允許 Buyer、Seller 與 Admin，所有變更由後端再次驗證。</p>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); fetchUsers(); }} className="flex items-center gap-3 bg-gray-50 p-4 rounded-xl border">
        <span className="font-bold text-gray-600">查詢人員：</span>
        <input type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="輸入姓名或電子信箱..." className="bg-white border rounded-lg px-3 py-1.5 flex-1 focus:outline-none" />
        <button type="submit" className="px-4 py-1.5 bg-gray-900 text-white font-bold rounded-lg shadow">執行過濾 🔍</button>
      </form>

      {loading ? ( <div className="text-center py-6 text-gray-400">連線讀取名冊中...</div> ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 text-gray-500 font-bold border-b">
                <th className="p-3">人員編號</th>
                <th className="p-3">姓名</th>
                <th className="p-3">電子信箱 (Email)</th>
                <th className="p-3">權限與黑名單狀態維護</th>
              </tr>
            </thead>
            <tbody className="divide-y text-gray-700">
              {users.map((u) => (
                <tr key={u.userID} className={`hover:bg-gray-50 transition ${u.role === "Blacklisted" ? "bg-red-50/40 text-red-900" : ""}`}>
                  <td className="p-3 font-mono text-gray-400"># {u.userID}</td>
                  <td className="p-3 font-bold">{u.fullName}</td>
                  <td className="p-3 font-mono">{u.email}</td>
                  
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleUpdateRole(u.userID, e.target.value)}
                      className={`border rounded px-2 py-1 font-bold focus:outline-none text-[11px] ${
                        u.role === "Blacklisted" ? "bg-red-600 text-white border-red-700" : "bg-white text-gray-700"
                      }`}
                    >
                      <option value="Buyer">Buyer (一般買家)</option>
                      <option value="Seller">Seller (連線賣家)</option>
                      <option value="Admin">Admin (最高管理)</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
