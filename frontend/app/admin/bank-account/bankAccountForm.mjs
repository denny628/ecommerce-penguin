export function normalizeAccountNumber(value) {
  return String(value || "").replace(/[\s-]/g, "");
}

export function validateBankAccountForm(input) {
  const values = {
    bankName: String(input?.bankName || "").trim(),
    bankCode: String(input?.bankCode || "").trim(),
    accountName: String(input?.accountName || "").trim(),
    accountNumber: normalizeAccountNumber(input?.accountNumber),
  };

  if (!values.bankName || values.bankName.length > 100) {
    return { valid: false, values, error: "銀行名稱為必填，且不可超過 100 個字元。" };
  }
  if (!/^\d{3}$/.test(values.bankCode)) {
    return { valid: false, values, error: "銀行代碼必須是 3 碼數字。" };
  }
  if (!values.accountName || values.accountName.length > 100) {
    return { valid: false, values, error: "戶名為必填，且不可超過 100 個字元。" };
  }
  if (!/^\d{6,16}$/.test(values.accountNumber)) {
    return { valid: false, values, error: "銀行帳號必須是 6 至 16 碼數字。" };
  }

  return { valid: true, values, error: "" };
}
