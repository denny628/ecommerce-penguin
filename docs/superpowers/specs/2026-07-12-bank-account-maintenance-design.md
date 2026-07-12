# 銀行資料維護功能設計

## 目標

在管理後台提供一組台灣收款銀行帳戶的查詢與維護功能。資料庫只保存加密後的戶名與帳號；Admin 後台可解密查看完整資料。買家建立訂單後，以及查看仍需付款的訂單時，皆取得目前最新的銀行資料。

## 已確認需求

- 系統只維護一組收款帳戶。
- 建立獨立資料表 `BankAccountSettings`。
- 欄位包含銀行名稱、三碼銀行代碼、戶名及帳號。
- 僅 `AccountName` 與 `AccountNumber` 使用 ASP.NET Core Data Protection 加密。
- Admin 查詢 API 回傳解密後的完整戶名與完整帳號，不使用遮罩。
- 所有未付款訂單讀取目前最新帳戶，不保存訂單建立當下的銀行帳戶快照。
- 「我的訂單」對 `待付款` 與 `確認中` 訂單顯示最新銀行資料；其他狀態不顯示。
- 同步 C# Entity、`ECommerceDbContext`、EF migration、版本化 SQL、實際 SQL Server 與 Google Sheets table schema。

## 資料模型

`BankAccountSettings` 固定只允許主鍵值 `1`：

| 欄位 | SQL 型別 | 規則 |
| --- | --- | --- |
| `BankAccountSettingID` | `int` | PK、不可自動遞增、固定為 1，CHECK constraint |
| `BankName` | `nvarchar(100)` | NOT NULL |
| `BankCode` | `char(3)` | NOT NULL、三碼數字 CHECK constraint |
| `AccountNameEncrypted` | `nvarchar(max)` | NOT NULL、Data Protection ciphertext |
| `AccountNumberEncrypted` | `nvarchar(max)` | NOT NULL、Data Protection ciphertext |
| `UpdatedAt` | `datetime2` | NOT NULL、UTC |
| `UpdatedByUserID` | `int` | NOT NULL、FK 到 `Users.UserID`、NoAction |

資料表不保存帳號末五碼。需要遮罩時可由應用程式解密後計算，但本功能的 Admin API 依需求回傳完整帳號。

## 加密與金鑰

- 建立專責 `IBankAccountProtector`，內部用 `IDataProtectionProvider.CreateProtector("ECommerceMVP.BankAccountSettings.v1")`。
- 戶名及帳號分別呼叫 `Protect`／`Unprotect`，Controller 與 Entity 不直接操作 cryptography。
- 正式環境繼續使用既有 `DataProtection__KeysPath`；金鑰路徑不得位於公開目錄，且必須納入安全備份。
- 資料庫外洩時不會直接暴露戶名與帳號；若應用主機與 Data Protection keys 同時外洩，攻擊者仍可能解密。
- API、log、錯誤訊息與稽核資料均不得記錄完整銀行帳號。

## 後端元件與 API

建立 `IBankAccountService`／`BankAccountService`，集中負責：讀取 singleton、驗證、正規化、加解密及 upsert。

### Admin API

- `GET /api/admin/bank-account`
  - 僅 `Admin`。
  - 已設定時回傳 `configured: true`、完整 `bankName`、`bankCode`、`accountName`、`accountNumber`、`updatedAt`。
  - 未設定時回傳 `configured: false` 與空欄位，HTTP 200。
  - 回應加入 `Cache-Control: no-store`。
- `PUT /api/admin/bank-account`
  - 僅 `Admin`。
  - 驗證成功後新增或更新 ID 1，並記錄 JWT 中的 Admin `UserID`。
  - 回傳更新後的解密資料，但不回傳密文。
  - 回應加入 `Cache-Control: no-store`。

### Buyer API

- `POST /api/orders` 建立訂單前必須取得已設定的銀行資料；未設定時回傳 HTTP 503，成功回應沿用現有 `bankAccount` 結構，但來源改成資料庫。
- `GET /api/orders/my` 在使用者至少有一張 `待付款` 或 `確認中` 訂單時，在 response root 加入最新 `bankAccount`；沒有需付款訂單時為 `null`。
- 買家必須登入，且無法透過訂單 API 查詢其他買家的訂單。

## 驗證與正規化

- `BankName`、`AccountName`：Trim 後必填，最多 100 字元。
- `BankCode`：Trim 後必須符合 `^[0-9]{3}$`。
- `AccountNumber`：先移除空白與半形連字號 `-`，再驗證 `^[0-9]{6,16}$`。
- 驗證失敗回傳 HTTP 400 與不包含敏感值的繁體中文訊息。
- Data Protection 解密失敗視為伺服器設定或金鑰異常：記錄不含 ciphertext 的錯誤，API 回傳 HTTP 500 通用訊息。

## 前端

- 後台側欄新增「銀行資料維護」。
- 新增 `/admin/bank-account` 頁面，載入完整原始資料，提供銀行名稱、銀行代碼、戶名與帳號輸入；送出成功後重新顯示伺服器回傳值與最後更新時間。
- 後台頁面使用 `cache: "no-store"`，提供 loading、尚未設定、欄位錯誤、API 錯誤及儲存中狀態。
- 「我的訂單」在 `待付款` 與 `確認中` 訂單卡片中顯示 response root 的最新銀行資料，並清楚標示「請以目前顯示的最新帳戶為準」。
- 結帳成功畫面維持現有呈現，資料來源改由後端資料表提供。

## Schema 與部署同步

- 新增 EF migration 與 `Database/Migrations/V002__bank_account_settings.sql`；兩者 schema 必須一致。
- V002 SQL 必須具備 idempotent table/constraint 建立邏輯，避免重複執行破壞資料。
- 實際 SQL Server 建表後，查詢 `sys.tables`、`sys.columns`、`sys.check_constraints`、`sys.foreign_keys` 驗證。
- Google Sheets 新增 `銀行帳戶設定 (BankAccountSettings)` tab，沿用既有五欄 schema 格式並回讀驗證。
- 資料表初始為空；管理員需先在新後台頁面填入資料，之後才能建立新訂單。
- 移除 `Payment__BankName`、`Payment__BankCode`、`Payment__AccountName`、`Payment__AccountNumber` 的正式環境啟動必填檢查與 `PaymentOptions` 使用，資料庫成為唯一來源。

## 測試

- 後端 contract tests：Entity、singleton constraint、Admin GET/PUT route、Admin authorization、buyer response contract。
- 後端單元測試：帳號正規化、三碼銀行代碼、長度邊界、Data Protection round trip、密文不等於明文。
- 前端測試：銀行表單正規化與驗證、需付款狀態判斷、銀行資料顯示條件。
- 驗證命令：`dotnet run --project Backend/ECommerce.API.Tests`、`dotnet build Backend/ECommerce.sln`、`npm test --prefix frontend`、`npm run build --prefix frontend`。

## 不在範圍內

- 多組銀行帳戶、啟用／停用切換。
- 訂單銀行帳戶快照。
- 顯示／修改歷史版本。
- 金鑰輪替 UI 或外部 KMS 整合。
