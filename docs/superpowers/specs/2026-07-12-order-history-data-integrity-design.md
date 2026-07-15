# 訂單歷史資料完整性設計

## 目標

商品規格維護不得刪除或改寫既有訂單的歷史內容。管理員從商品表單移除 SKU 後，該 SKU 應從新的購買流程退出，但過去訂單仍須保留建立訂單當下的商品名稱、尺寸、顏色、單價與數量。

## 問題

目前 `ProductController.UpdateProduct` 會實體刪除不在前端清單內的 `ProductVariant`。資料庫的 `OrderDetails.VariantID` 外鍵同時使用 `ON DELETE CASCADE`，因此刪除規格會連帶刪除歷史訂單明細。

即使規格未被刪除，訂單查詢仍從目前的 `Product` 與 `ProductVariant` 讀取商品名稱、尺寸及顏色。後續商品維護會因此改變舊訂單畫面，不符合歷史交易資料不可變的要求。

## 核准方案

採用三層資料保全：

1. `ProductVariant` 使用 `IsActive` 軟刪除，不再因管理表單移除 SKU 而實體刪除。
2. `OrderDetails` 保存建立訂單當下的商品快照。
3. `OrderDetails → Orders` 與 `OrderDetails → ProductVariants` 外鍵都改為 `ON DELETE NO ACTION`，由資料庫阻止意外連鎖刪除歷史明細。

## 資料模型

### ProductVariants

新增：

- `IsActive bit NOT NULL DEFAULT 1`

語意：

- `true`：可供目前商品維護、購物車及結帳流程使用。
- `false`：已退役，只保留給歷史訂單關聯，不得重新加入購物車或建立新訂單。

管理員再次新增相同尺寸與顏色時，復用原本的 SKU，更新庫存及價格並將 `IsActive` 恢復為 `true`，避免建立重複規格。

### OrderDetails

新增訂單快照欄位，與 C# model 及 Table Schema 試算表一致：

- `ProductName nvarchar(200) NOT NULL DEFAULT N''`
- `VariantSize nvarchar(100) NULL`
- `VariantColor nvarchar(100) NULL`

現有的 `UnitPrice` 與 `Quantity` 已是交易快照，繼續保留。

`VariantID` 保持不可為空，讓歷史資料仍可追溯原始 SKU；其外鍵刪除規則改為 `NO ACTION`。

## Migration 與既有資料

新增一個 additive-first migration：

1. 為 `ProductVariants.IsActive` 加入預設值 `1`，既有 SKU 全部視為有效。
2. 將 `ProductVariants.Price`、Size／Color／Stock／IsActive defaults 對齊最終規格；若既有值無法放入 `decimal(10,2)` 或欄位長度，migration 明確失敗。
3. 先以允許 null 的方式建立三個訂單快照欄位。
4. 使用目前 `OrderDetails → ProductVariants → Products` 關聯回填既有訂單。
5. 若存在無法回填的孤兒資料，migration 應明確失敗，不以「未知商品」靜默掩蓋資料問題。
6. 將 `ProductName` 改為 `NOT NULL` 並加入空字串預設值；尺寸與顏色保留 nullable，以容納沒有規格文字的商品。
7. 精準移除訂單明細的 `OrderID` 與 `VariantID` 外鍵，並以標準名稱重建為 `ON DELETE NO ACTION`。
8. 在 `dbo.__SchemaVersions` 記錄新版本，讓部署 SQL 可重複執行。

`Database/Migrations/V000__initial_schema.sql` 的新建資料庫 baseline 也同步採用新欄位與 `NO ACTION`；現有環境則由新的版本化 SQL migration 升級。

本次會在程式與 migration 驗證通過後，將對齊遷移套用到 `ECommerceDB`、`ECommerceDB_Test` 與 `ECommerceDB_Prod`。Test／Production 只建立與調整結構，不從開發環境複製任何資料。

目前開發資料庫可直接調整，不額外建立備份。migration 必須在 transaction 內執行，任何欄位回填、constraint 或外鍵調整失敗時都要 rollback，避免留下半完成 schema。

## 後端行為

### 商品查詢

- 公開商品 DTO 的 `stock`、`sizes`、`colors` 與 `variants` 只計算 `IsActive = true` 的 SKU。
- 後台商品維護同樣只顯示有效 SKU；已退役 SKU 保留在資料庫，不出現在一般編輯清單。

### 建立及更新商品

- 新 SKU 一律建立為 `IsActive = true`。
- 編輯商品時，前端清單中不存在的既有 SKU 改為 `IsActive = false` 且 `Stock = 0`，不呼叫 `Remove`。
- 傳入規格若與已退役 SKU 的尺寸、顏色相同，恢復該筆 SKU，避免重複資料。
- SKU 尺寸與顏色比較沿用目前清理後的精確字串規則。

### 購物車與結帳

- 加入購物車只能找到有效 SKU。
- 購物車中的退役 SKU 回傳 `isAvailable = false`。
- 結帳必須拒絕任何退役 SKU，即使該 SKU 仍有非零庫存。

### 訂單建立與查詢

- 建立 `OrderDetail` 時，同步寫入 `ProductName`、`VariantSize`、`VariantColor`。
- 買家訂單與後台訂單 DTO 優先且固定使用快照欄位，不再用目前商品名稱或目前規格覆蓋歷史內容。
- 圖片仍可透過目前 SKU／商品關聯顯示；圖片不是本次不可變交易快照的一部分，關聯缺失時沿用空白或既有 fallback。

## 錯誤處理與一致性

- 商品更新、SKU 退役及圖片／其他商品欄位更新維持在同一次 `SaveChangesAsync` 內完成。
- 資料庫 `NO ACTION` 是最後一道防線；若其他程式路徑嘗試實體刪除被訂單引用的 SKU，操作必須失敗，訂單資料保持不變。
- migration 回填失敗時整個 transaction rollback，不留下部分 nullable 快照欄位。

## 測試策略

後端 contract tests 必須新增以下回歸檢查：

- EF model 的 `OrderDetail → Order` 與 `OrderDetail → ProductVariant` delete behavior 都是 `NoAction`。
- `ProductVariant.IsActive` 存在且預設為有效。
- 商品更新不再呼叫 `Remove` 刪除規格，而是將遺漏 SKU 退役並歸零庫存。
- 已退役 SKU 不得加入購物車或結帳。
- 建立訂單會寫入三個快照欄位。
- 買家與後台訂單 DTO 使用快照欄位。
- migration 包含既有資料回填、最終長度／nullable 轉換與兩條 `NO ACTION` 外鍵。

完整驗證包含程式測試與實體資料庫檢查。套用 migration 後必須確認：

- `ProductVariants.IsActive` 已存在、不可為空且既有資料為 `1`。
- `OrderDetails.ProductName` 是 `nvarchar(200) NOT NULL`；`VariantSize`、`VariantColor` 是 `nvarchar(100) NULL`。
- 既有 `OrderDetails` 沒有空白快照。
- 兩條訂單明細外鍵的刪除動作都是 `NO_ACTION`。
- `dbo.__SchemaVersions` 已記錄本次版本。

程式驗證命令：

```text
dotnet run -p:UseSharedCompilation=false
dotnet build ECommerce.sln --no-restore --disable-build-servers -m:1
npm test
npm run lint
npm run build
bash scripts/ci/check-repository-safety.sh
```

## 非目標

- 不在本次保存商品圖片快照。
- 不改變訂單狀態、付款證明或銀行帳戶流程。
- 不實體清理已退役 SKU。
- 不將開發資料複製到 Test 或 Production。
