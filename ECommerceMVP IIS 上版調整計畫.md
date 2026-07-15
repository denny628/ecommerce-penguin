# ECommerceMVP IIS 上版調整計畫

## 掃描結論

目前**不能直接上正式環境，也不能直接執行 `git add .`**。

- `main` 尚無任何 commit，幾乎整個專案都是 untracked；目前有一份設計文件處於 staged 後又修改的 `AM` 狀態。
- 後端正式設定尚未完成，Development 設定包含真實 DB、JWT、Google OAuth 資訊。
- Google OAuth `client_secret_*.json` 位於專案內；目前登入流程不需要這個 Client Secret。
- `wwwroot/uploads` 有 18 個檔案、約 60 MB，其中 2 個是付款證明，不能公開部署或上 GitHub。
- 前端與後端仍有大量 `localhost:5237`、`localhost:3000`、區網 IP 寫死。
- 前端 Production build 成功，但 Next.js 16.2.1 警告 `next.config.ts` 的 `serverActions` 設定無效。
- 前端 63 個測試通過；後端自訂測試通過，但執行時依賴正確工作目錄。
- `JpyPrice` precision 已經設定完成，舊的 decimal 警告可移出待辦。

## 第一階段：GitHub 安全基線

- 建立根目錄 `.gitignore`，統一排除：
  - `.env*`，只保留 `.env.example`
  - `appsettings.Development.json`、`appsettings.Production.json`、`appsettings.Staging.json`
  - `**/bin/`、`**/obj/`、`node_modules/`、`.next/`、coverage、`*.tsbuildinfo`
  - `.DS_Store`、log、IDE 暫存檔
  - `wwwroot/uploads/`、`payment-proofs/`
  - `client_secret*.json`、`*.pem`、`*.key`、`*.pfx`、`*.p12`
  - `代購檔案/`、未去識別化的 `*.xlsx`
  - 36 MB 的 `suiyou_home_canvas_mock.html`
- `README.md` 移除目前 DB IP、Port、帳號與 Tailscale 細節，改成環境變數說明。
- `appsettings.json` 只保留無秘密的預設結構；SMTP 收件人、帳號、密碼改由環境變數提供。
- 將 OAuth Client Secret 移出 Repository；若曾傳給別人或上傳過其他位置，至 Google Console 撤銷並重建。
- 初次 commit 前執行 `git add . --dry-run`、秘密掃描與 staged 清單人工確認，禁止直接盲目 `git add .`。
- Repository 採 Private；秘密即使在 Private Repository 也只能放 GitHub Secrets 或 IIS 環境設定。

## 第二階段：Local／Test／Prod 單一程式碼

不建立三份程式碼副本，維持同一套 Source Code，以 Branch 和環境設定區分：

- `feature/*`：日常開發。
- `develop`：合併後自動建置並部署 Test。
- `main`：正式版來源，通過 Test 後以 PR 合併；Prod 部署需人工核准。
- Git tag：正式部署完成後建立 `v1.0.0`、`v1.0.1` 等版本，供回滾辨識。
- SQL Server 同一台 Windows Server 建立：
  - 現有 `ECommerceDB` 保留，不直接覆蓋。
  - `ECommerceDB_Test` 使用假會員、假訂單、假付款資料。
  - `ECommerceDB_Prod` 只匯入核准的商品／分類資料，不複製測試會員、訂單與付款證明。
- Test 與 Prod 使用不同 Google OAuth Origin、ECPay 設定、物件儲存 Bucket/Prefix、JWT Key、SMTP 與 DB 帳號。

## 第三階段：後端正式環境安全

- 將設定集中為 IIS Environment Variables：
  - `ConnectionStrings__DefaultConnection`
  - `Jwt__Key`、`Jwt__Issuer`、`Jwt__Audience`
  - `GoogleAuth__ClientId`
  - `Cors__AllowedOrigins`
  - `App__PublicBaseUrl`
  - `OrderNotificationEmail__*`
  - `Payment__BankName`、`Payment__BankCode`、`Payment__AccountName`、`Payment__AccountNumber`
  - `Storage__Endpoint`、`Storage__Bucket`、`Storage__AccessKey`、`Storage__SecretKey`
- 移除訂單完成後回傳的假銀行資料，例如 `000-000-000000`。
- CORS 改為 Test／Prod 精確網址清單，不允許任意 Origin。
- 啟用 HTTPS redirect、HSTS、IIS forwarded headers；Production 不開 Swagger。
- `/api/test/db-check` 在 Production 關閉；另建不回傳人數或 DB 錯誤的 `/health/live`、`/health/ready`。
- Production API 不回傳 `ex.Message`、SQL 錯誤或內部路徑，只寫入 Server log。
- 停止啟動時自動執行 `DatabaseSchemaPatcher`；改為部署前執行版本化、可重複執行的 SQL migration，並在 Prod migration 前自動備份。
- 訂單狀態統一為：`待付款`、`確認中`、`已付款`、`已出貨`、`完成`、`退款`。
- Admin 訂單、會員查詢、角色修改、訂單狀態修改全部限定 `Admin`；`Seller` 不可查看所有會員、跨賣家訂單與付款資料。
- Role 只能從 `Buyer`、`Seller`、`Admin` allow-list 選擇，禁止任意字串寫入。
- 商品與付款圖片限制大小、Content-Type、實際檔案格式及副檔名，檔名完全由 Server 產生。

## 第四階段：登入與檔案保護

- Google 登入成功後由後端設定 `HttpOnly + Secure + SameSite` JWT Cookie。
- 前端不再使用 JavaScript 可讀取的 `auth_token`、`user_info` Cookie 判斷權限。
- 增加 `GET /api/auth/me` 與 `POST /api/auth/logout`；所有前端 API 呼叫使用 `credentials: "include"`。
- 前端選單可以隱藏功能，但真正權限一律由 Backend `[Authorize]` 驗證。
- 商品圖存放公開 Object Storage；付款證明存放 Private Bucket。
- 付款證明不再經 `/uploads/payment-proofs/...` 公開存取，改由授權 API 驗證「訂單本人或 Admin」後串流或產生短效 Signed URL。
- Test 與 Prod 使用不同 Bucket 或隔離 Prefix，避免測試檔案污染正式資料。

## 第五階段：IIS 部署設計

- Backend 使用 `.NET publish`，部署至獨立 IIS Site 與 App Pool：
  - `ECommerce-API-Test`
  - `ECommerce-API-Prod`
- Next.js 因包含動態商品頁與 `/checkout/711-callback`，不能改成單純 static export。
- `next.config.ts` 移除無效 `serverActions`，啟用 `output: "standalone"`。
- Test／Prod Next standalone 各自作為 Windows Service 常駐，再由 IIS ARR／URL Rewrite 反向代理。
- 建議網址結構：
  - Prod：`shop.<domain>`、`api.shop.<domain>`
  - Test：`test.shop.<domain>`、`api-test.shop.<domain>`
- IIS 綁定正式憑證；若家中網路沒有固定公網 IP，預設使用 Cloudflare Tunnel 對接 IIS，不直接公開 SQL Server、Node 或 Kestrel Port。
- 每次部署放入帶版本號的 release 目錄，健康檢查通過才切換；保留上一版程式與 DB 備份供回滾。

## CI/CD 與驗收

- GitHub Actions 在 PR 執行：
  - Backend restore、build、自訂 API tests。
  - Frontend install、63 個 Node tests、lint、Production build。
  - 秘密掃描、禁止 uploads／env／client secret／build artifacts 進入 commit。
- `develop` 通過後由 Test runner 部署 Test；完成登入、商品、購物車、下單、付款證明、Admin 權限測試。
- `main` 只接受 PR；Prod 使用 GitHub Environment approval，核准後才由 Windows self-hosted runner 部署 IIS。
- Prod 驗收必須確認 HTTPS、CORS、Google OAuth、ECPay、Email、物件儲存、DB backup、健康檢查與回滾。
- 正式發布前做一次 Seller 越權、付款證明未授權存取、竄改 Role、錯誤訊息外洩及上傳偽造檔案測試。

## 採用假設

- Server 為目前的 Windows 11 + IIS + SQL Server。
- Test／Prod 使用同一 SQL Server、不同 Database。
- GitHub Repository 使用 Private。
- 檔案使用 S3-compatible Object Storage；預設可採 Cloudflare R2。
- 家中 Server 沒有可靠固定 IP 時使用 Cloudflare Tunnel；若已有正式網域、固定 IP 與 IIS HTTPS，沿用現有入口即可。
- 本輪只完成重新掃描與計畫，未修改、刪除、unstage 或 commit 任何檔案。
