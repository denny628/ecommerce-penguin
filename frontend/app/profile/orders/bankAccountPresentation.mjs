export function shouldShowBankAccount(status, bankAccount) {
  return (
    ["待付款", "確認中"].includes(status) &&
    Boolean(
      bankAccount?.bankName &&
        bankAccount?.bankCode &&
        bankAccount?.accountName &&
        bankAccount?.accountNumber
    )
  );
}
