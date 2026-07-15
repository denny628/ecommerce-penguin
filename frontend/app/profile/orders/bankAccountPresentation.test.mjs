import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowBankAccount } from "./bankAccountPresentation.mjs";

const bankAccount = {
  bankName: "臺灣銀行",
  bankCode: "004",
  accountName: "企鵝小隊",
  accountNumber: "123456789",
};

test("shows the latest bank account only for unpaid workflow statuses", () => {
  assert.equal(shouldShowBankAccount("待付款", bankAccount), true);
  assert.equal(shouldShowBankAccount("確認中", bankAccount), true);
  assert.equal(shouldShowBankAccount("已付款", bankAccount), false);
  assert.equal(shouldShowBankAccount("已出貨", bankAccount), false);
  assert.equal(shouldShowBankAccount("完成", bankAccount), false);
  assert.equal(shouldShowBankAccount("退款", bankAccount), false);
});

test("does not show an incomplete bank account", () => {
  assert.equal(shouldShowBankAccount("待付款", null), false);
  assert.equal(
    shouldShowBankAccount("待付款", { ...bankAccount, accountNumber: "" }),
    false
  );
});
