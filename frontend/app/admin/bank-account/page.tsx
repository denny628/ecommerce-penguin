"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../shared/apiClient.mjs";
import { validateBankAccountForm } from "./bankAccountForm.mjs";

interface BankAccountFormState {
  bankName: string;
  bankCode: string;
  accountName: string;
  accountNumber: string;
}

interface BankAccountResponse extends BankAccountFormState {
  configured: boolean;
  updatedAt?: string | null;
  message?: string;
}

const emptyForm: BankAccountFormState = {
  bankName: "",
  bankCode: "",
  accountName: "",
  accountNumber: "",
};

export default function AdminBankAccountPage() {
  const [form, setForm] = useState<BankAccountFormState>(emptyForm);
  const [configured, setConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadBankAccount = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/admin/bank-account", {
        cache: "no-store",
      });
      const data: BankAccountResponse = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "銀行資料讀取失敗。");
      }

      setConfigured(Boolean(data.configured));
      setForm({
        bankName: data.bankName || "",
        bankCode: data.bankCode || "",
        accountName: data.accountName || "",
        accountNumber: data.accountNumber || "",
      });
      setUpdatedAt(data.updatedAt || null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "銀行資料讀取失敗。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBankAccount();
  }, [loadBankAccount]);

  const updateField = (field: keyof BankAccountFormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const validation = validateBankAccountForm(form);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSaving(true);
    try {
      const response = await apiFetch("/api/admin/bank-account", {
        method: "PUT",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.values),
      });
      const data: BankAccountResponse = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "銀行資料儲存失敗。");
      }

      setConfigured(true);
      setForm({
        bankName: data.bankName,
        bankCode: data.bankCode,
        accountName: data.accountName,
        accountNumber: data.accountNumber,
      });
      setUpdatedAt(data.updatedAt || null);
      setMessage("銀行資料已安全更新。");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "銀行資料儲存失敗。");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-xs font-bold text-gray-400">讀取銀行資料中...</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 text-xs text-gray-800">
      <header className="rounded-xl bg-gray-900 p-5 text-white shadow">
        <h1 className="text-lg font-black">🏦 銀行資料維護</h1>
        <p className="mt-1 text-gray-400">
          戶名與帳號會加密保存；管理員頁面會顯示解密後的完整資料。
        </p>
      </header>

      {!configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-bold text-amber-700">
          尚未設定收款帳戶。完成設定前，買家無法建立新訂單。
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border bg-white p-6 shadow-md">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="space-y-1.5 font-bold text-gray-600">
            <span>銀行名稱</span>
            <input
              value={form.bankName}
              onChange={(event) => updateField("bankName", event.target.value)}
              maxLength={100}
              required
              className="w-full rounded-lg border bg-gray-50 px-3 py-2.5 text-gray-900 outline-none focus:border-blue-500"
            />
          </label>

          <label className="space-y-1.5 font-bold text-gray-600">
            <span>銀行代碼</span>
            <input
              value={form.bankCode}
              onChange={(event) => updateField("bankCode", event.target.value)}
              inputMode="numeric"
              maxLength={3}
              required
              placeholder="例：004"
              className="w-full rounded-lg border bg-gray-50 px-3 py-2.5 font-mono text-gray-900 outline-none focus:border-blue-500"
            />
          </label>

          <label className="space-y-1.5 font-bold text-gray-600">
            <span>戶名</span>
            <input
              value={form.accountName}
              onChange={(event) => updateField("accountName", event.target.value)}
              maxLength={100}
              required
              autoComplete="off"
              className="w-full rounded-lg border bg-gray-50 px-3 py-2.5 text-gray-900 outline-none focus:border-blue-500"
            />
          </label>

          <label className="space-y-1.5 font-bold text-gray-600">
            <span>帳號</span>
            <input
              value={form.accountNumber}
              onChange={(event) => updateField("accountNumber", event.target.value)}
              inputMode="numeric"
              maxLength={24}
              required
              autoComplete="off"
              className="w-full rounded-lg border bg-gray-50 px-3 py-2.5 font-mono text-gray-900 outline-none focus:border-blue-500"
            />
            <span className="block text-[10px] font-normal text-gray-400">可輸入空格或連字號，儲存時會自動移除。</span>
          </label>
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 font-bold text-red-600">{error}</p>}
        {message && <p className="rounded-lg bg-green-50 px-3 py-2 font-bold text-green-700">{message}</p>}

        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-gray-400">
            {updatedAt ? `最後更新：${new Date(updatedAt).toLocaleString("zh-TW")}` : "尚無更新紀錄"}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-600 px-6 py-2.5 font-black text-white shadow transition hover:bg-blue-700 disabled:bg-gray-300"
          >
            {saving ? "安全儲存中..." : "儲存銀行資料"}
          </button>
        </div>
      </form>
    </div>
  );
}
