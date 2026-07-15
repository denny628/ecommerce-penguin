# Public Product Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 公開商品 API 預設只回傳上架商品，同時讓已授權的 Admin／Seller 後台保留查看下架商品的能力。

**Architecture:** 在既有 `GET /api/products` 新增 `includeInactive=false` query parameter，並由 API 在允許略過 `IsActive` 篩選前執行角色授權。後台商品頁是唯一傳入 `includeInactive=true` 的 consumer；storefront 保持原 URL，因此安全預設不依賴 client-side 過濾。

**Tech Stack:** ASP.NET Core 8、Entity Framework Core、Next.js 16、TypeScript、既有 C# contract runner。

## Global Constraints

- 公開 `GET /api/products` 只能回傳 `Product.IsActive == true`。
- 只有 `Admin` 或 `Seller` 可以使用 `includeInactive=true`。
- 未登入或一般買家使用 `includeInactive=true` 必須得到 `403 Forbidden`。
- 不新增 endpoint、不修改資料庫、不改變既有商品 DTO 欄位。
- 只修改與本問題直接相關的程式和測試。

---

### Task 1: 建立公開商品可見性的回歸契約

**Files:**
- Modify: `Backend/ECommerce.API.Tests/Program.cs`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: `ProductController.GetAllProducts(...)` reflection metadata，以及 `ProductController.cs`、`frontend/app/admin/products/page.tsx` 原始碼。
- Produces: 會在缺少公開篩選、角色限制或後台參數時回報失敗的 contract runner。

- [ ] **Step 1: 寫入失敗測試**

在既有 `productsMethod` contract 後加入：

```csharp
var includeInactiveParameter = productsMethod?.GetParameters()
    .FirstOrDefault(parameter => parameter.Name == "includeInactive");

if (includeInactiveParameter?.ParameterType != typeof(bool) ||
    includeInactiveParameter.DefaultValue is not false)
{
    failures.Add("GET api/products must default includeInactive to false.");
}

if (!productControllerSource.Contains("if (includeInactive && !User.IsInRole(\"Admin\") && !User.IsInRole(\"Seller\"))") ||
    !productControllerSource.Contains("query = query.Where(p => p.IsActive)"))
{
    failures.Add("GET api/products must hide inactive products publicly and authorize full catalog access.");
}

var adminProductsPageFile = Path.Combine(
    repositoryRoot,
    "frontend",
    "app",
    "admin",
    "products",
    "page.tsx");

if (!File.Exists(adminProductsPageFile) ||
    !File.ReadAllText(adminProductsPageFile).Contains("includeInactive", StringComparison.Ordinal))
{
    failures.Add("Admin product management must explicitly request inactive products.");
}
```

- [ ] **Step 2: 執行測試並確認以預期原因失敗**

Run:

```bash
dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj -c Release
```

Expected: `FAIL`，並包含三項新契約中至少一項訊息；失敗原因是 API 尚無 `includeInactive` 與 server-side `IsActive` 篩選。

### Task 2: 實作授權的完整商品查詢

**Files:**
- Modify: `Backend/ECommerce.API/Controllers/ProductController.cs:39-60`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: optional query parameter `bool includeInactive = false` 與目前 `ClaimsPrincipal` roles。
- Produces: 公開預設只含上架商品；授權的 Admin／Seller 可取得完整商品清單。

- [ ] **Step 1: 加入最小後端實作**

將 method signature 與 query 建立區段調整為：

```csharp
public async Task<IActionResult> GetAllProducts(
    [FromQuery] int? categoryID = null,
    [FromQuery] int? tagID = null,
    [FromQuery] string? name = null,
    [FromQuery] bool includeInactive = false)
{
    try
    {
        if (includeInactive && !User.IsInRole("Admin") && !User.IsInRole("Seller"))
            return Forbid();

        await ProductAvailabilityService.AutoUnpublishExpiredAsync(_context, DateTime.Now);

        var query = _context.Set<Product>()
            .Include(p => p.ProductImages)
            .Include(p => p.ProductVariants)
            .AsQueryable();

        if (!includeInactive)
            query = query.Where(p => p.IsActive);
```

- [ ] **Step 2: 執行 contract runner，確認後端契約只剩後台 consumer 尚未通過**

Run:

```bash
dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj -c Release
```

Expected: API 的參數、角色限制及 `IsActive` 篩選契約通過；後台頁面仍因未傳參數而失敗。

### Task 3: 讓後台明確要求完整商品清單

**Files:**
- Modify: `frontend/app/admin/products/page.tsx:89-101`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: `GET /api/products?includeInactive=true`，透過既有 `apiFetch` 自動攜帶 HttpOnly session cookie。
- Produces: 後台仍能查看及管理上架、下架商品。

- [ ] **Step 1: 修改後台 query string**

將 query 初始化調整為：

```tsx
const query = new URLSearchParams({ includeInactive: "true" });
```

保留原有 category、tag、name append 邏輯及 `apiFetch(`/api/products?${query}`)`。

- [ ] **Step 2: 執行 contract runner，確認回歸契約通過**

Run:

```bash
dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj -c Release
```

Expected: `PASS`。

### Task 4: 完整驗證

**Files:**
- Verify: `Backend/ECommerce.API/Controllers/ProductController.cs`
- Verify: `Backend/ECommerce.API.Tests/Program.cs`
- Verify: `frontend/app/admin/products/page.tsx`

**Interfaces:**
- Consumes: 完成後的 API、contract runner 與 Next.js app。
- Produces: 可建置、可測試且不破壞 storefront／admin 的修改。

- [ ] **Step 1: 執行後端 Release build**

Run:

```bash
dotnet build Backend/ECommerce.sln -c Release --no-restore --disable-build-servers -m:1 /p:UseSharedCompilation=false
```

Expected: `0 Warning(s)`、`0 Error(s)`。

- [ ] **Step 2: 執行完整前端測試**

Run:

```bash
cd frontend && npm test
```

Expected: 全部測試通過。

- [ ] **Step 3: 執行前端 lint**

Run:

```bash
cd frontend && npm run lint
```

Expected: exit code `0`；既有 warning 數量不得增加。

- [ ] **Step 4: 執行前端 production build**

Run:

```bash
cd frontend && npm run build
```

Expected: Next.js production build 成功。

- [ ] **Step 5: 檢查最終 diff**

Run:

```bash
git diff -- Backend/ECommerce.API/Controllers/ProductController.cs Backend/ECommerce.API.Tests/Program.cs frontend/app/admin/products/page.tsx docs/superpowers/specs/2026-07-14-public-product-visibility-design.md docs/superpowers/plans/2026-07-14-public-product-visibility.md
```

Expected: 只有本計畫描述的可見性、授權、測試及文件修改，沒有秘密或無關重構。
