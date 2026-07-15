import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAccountNumber,
  validateBankAccountForm,
} from "./bankAccountForm.mjs";

test("normalizes spaces and hyphens from a bank account number", () => {
  assert.equal(normalizeAccountNumber(" 123-456 789 "), "123456789");
});

test("accepts a three digit bank code and 6 to 16 digit account", () => {
  const result = validateBankAccountForm({
    bankName: "臺灣銀行",
    bankCode: "004",
    accountName: "企鵝小隊",
    accountNumber: "123-456789",
  });

  assert.equal(result.valid, true);
  assert.equal(result.values.accountNumber, "123456789");
});

test("rejects invalid bank codes and account number boundaries", () => {
  assert.equal(
    validateBankAccountForm({
      bankName: "臺灣銀行",
      bankCode: "04",
      accountName: "企鵝小隊",
      accountNumber: "123456",
    }).valid,
    false
  );
  assert.equal(
    validateBankAccountForm({
      bankName: "臺灣銀行",
      bankCode: "004",
      accountName: "企鵝小隊",
      accountNumber: "12345",
    }).valid,
    false
  );
  assert.equal(
    validateBankAccountForm({
      bankName: "臺灣銀行",
      bankCode: "004",
      accountName: "企鵝小隊",
      accountNumber: "12345678901234567",
    }).valid,
    false
  );
});
