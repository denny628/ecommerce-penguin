# 公開商品可見性設計

## 背景

目前公開商店與後台商品管理共用匿名的 `GET /api/products`。後端會回傳上架與下架商品，公開首頁再於瀏覽器端過濾 `isActive === false`；因此直接呼叫 API 仍可取得下架商品、內部備註與精確庫存。另一方面，後台需要保留查看及重新上架下架商品的能力。

## 目標

- 公開呼叫 `GET /api/products` 時只回傳 `Product.IsActive == true` 的商品。
- `Admin` 與 `Seller` 可以明確傳入 `includeInactive=true` 取得完整商品清單。
- 未登入或一般買家要求 `includeInactive=true` 時回傳 `403 Forbidden`。
- 後台商品管理維持可查看、搜尋及編輯下架商品。
- 公開首頁、推薦商品及商品詳情不需要傳入新參數，因而自然看不到下架商品。

## API 設計

`GET /api/products` 新增可選 query parameter：

```text
includeInactive=false
```

處理順序：

1. 若 `includeInactive=true`，先確認目前使用者角色為 `Admin` 或 `Seller`；否則回傳 `403`。
2. 執行既有的逾期商品自動下架。
3. 預設將查詢限制為 `p.IsActive`；只有通過角色檢查的 `includeInactive=true` 才略過此條件。
4. 原有 `categoryID`、`tagID`、`name` 篩選與回傳格式維持不變。
5. 商品規格仍只回傳 `ProductVariant.IsActive == true` 的資料。

## 前端調整

只有 `frontend/app/admin/products/page.tsx` 的後台商品查詢固定加入 `includeInactive=true`。其他 storefront 呼叫維持 `/api/products`，不可要求查看下架商品。

## 錯誤處理

- 未授權的 `includeInactive=true` 使用 ASP.NET Core `Forbid()` 回傳 `403`，不降級成公開資料，避免呼叫端誤以為取得完整清單。
- 後台既有錯誤處理維持不變；登入逾期時會收到非成功回應，不更新商品清單。

## 測試

- Contract test 確認 `GET /api/products` 有預設為 `false` 的 `includeInactive` 參數。
- Contract test 確認公開查詢套用 `p.IsActive`，且 `includeInactive=true` 同時限制 `Admin`／`Seller`。
- Contract test 確認後台商品頁明確傳入 `includeInactive=true`。
- 重跑後端 contract runner、後端 Release build、前端測試、lint 與 production build。

## 非目標

- 本次不拆出新的 `/api/admin/products` endpoint。
- 本次不修改分類、標籤、商品資料表或 migration。
- 本次不處理其他 Code Review 項目。
