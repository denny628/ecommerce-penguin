# ECommerceMVP

代購電商 MVP，使用 Next.js、ASP.NET Core 8、Entity Framework Core 與 SQL Server。

## 本機啟動

1. 在 `Backend/ECommerce.API/appsettings.Development.json` 設定本機 DB、JWT 與 Google OAuth。此檔案不會進入 Git。
2. 由 `Backend/ECommerce.API` 執行 `dotnet run`。
3. 將 `frontend/.env.example` 複製為 `frontend/.env.local` 並填入本機值。
4. 由 `frontend` 執行 `npm run dev`。

## 環境

專案維持單一份程式碼，使用環境設定區分：

- Local：開發者電腦與既有 `ECommerceDB`。
- Test：`develop` Branch、IIS Test Site、`ECommerceDB_Test`。
- Production：`main` Branch、IIS Production Site、`ECommerceDB_Prod`。

ASP.NET Core 在 IIS 使用雙底線環境變數，例如：

```text
ConnectionStrings__DefaultConnection
Jwt__Key
Jwt__Issuer
Jwt__Audience
GoogleAuth__ClientId
Cors__AllowedOrigins__0
App__PublicBaseUrl
OrderNotificationEmail__Password
Storage__Endpoint
Storage__Bucket
Storage__AccessKey
Storage__SecretKey
```

正式設定、憑證、OAuth Client Secret、Excel 業務資料、runtime uploads 與付款證明都不可提交至 GitHub。

## 驗證

```bash
dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj
cd frontend && npm test
cd frontend && npm run lint
cd frontend && npm run build
```

IIS、資料庫 migration 與 GitHub Actions 操作請參考 `docs/deployment/iis-runbook.md`。
