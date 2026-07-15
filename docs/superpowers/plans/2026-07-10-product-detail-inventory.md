# 商品詳細頁庫存與售完狀態 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在商品詳細頁提供規格別庫存顯示、缺貨規格停用、全商品售完狀態與受庫存上限限制的數量控制。

**Architecture:** 維持既有 `GET /api/products` 資料契約，從每個商品的 `variants` 陣列在前端計算可選規格、所選庫存與全商品售完狀態。將純庫存判斷放入獨立的 `.mjs` helper，以 Node 內建測試先驗證；商品頁只負責套用選擇結果並渲染介面，`POST /api/cart/add` 仍為最終庫存防線。

**Tech Stack:** Next.js 16 App Router、React 19、TypeScript、Tailwind CSS、Node.js `node:test`。

## Global Constraints

- 僅調整 `frontend/app/products/[id]/page.tsx`、其相鄰庫存 helper 與測試檔；不變更資料庫、後端 API 或結帳流程。
- 商品只有在所有 `variants` 庫存都小於等於 0 時才視為售完；沒有 `variants` 時也視為售完。
- 尺寸或顏色按鈕只有在該選項完全沒有任何庫存大於 0 的組合時才停用。
- 切換尺寸或顏色時，優先保留另一個規格；不可組成有貨 SKU 時，改選該選項的第一個有貨組合。
- 正常商品只保留全寬「加入購物車」；不保留「直接購買」。
- 以 `node --test` 執行 `.test.mjs`，不新增測試套件或 npm dependency。

---

## File Structure

- Create: `frontend/app/products/[id]/inventorySelection.mjs` — 從 variant 資料導出可用尺寸、顏色、下一組有效選擇、所選庫存與商品售完狀態。
- Create: `frontend/app/products/[id]/inventorySelection.test.mjs` — 直接測試庫存 helper 的混合庫存、選擇回退與全售完行為。
- Create: `frontend/app/products/[id]/productDetailInventory.test.mjs` — 依專案既有 source-level Node test 模式，確認商品頁接入 helper、庫存文案、按鈕停用與移除直接購買。
- Modify: `frontend/app/products/[id]/page.tsx` — 讀取 `variants`，同步有效 SKU 選擇，並渲染庫存／售完 UI。

### Task 1: 建立可測試的規格庫存選擇 helper

**Files:**
- Create: `frontend/app/products/[id]/inventorySelection.mjs`
- Create: `frontend/app/products/[id]/inventorySelection.test.mjs`

**Interfaces:**
- Consumes: API variant entries with `size: string`、`color: string`、`stock: number`。
- Produces: `getAvailableSizes(variants)`, `getAvailableColors(variants)`, `getNextSelection(variants, selection)`, `getSelectedVariantStock(variants, size, color)`, `isProductSoldOut(variants)`。

- [ ] **Step 1: 新增會失敗的庫存 helper 測試**

建立 `frontend/app/products/[id]/inventorySelection.test.mjs`：

```js
import test from "node:test";
import assert from "node:assert/strict";

import {
  getAvailableColors,
  getAvailableSizes,
  getNextSelection,
  getSelectedVariantStock,
  isProductSoldOut,
} from "./inventorySelection.mjs";

const mixedVariants = [
  { size: "S", color: "黑", stock: 0 },
  { size: "M", color: "黑", stock: 2 },
  { size: "M", color: "白", stock: 0 },
  { size: "L", color: "白", stock: 5 },
];

test("lists only sizes and colors that have at least one in-stock variant", () => {
  assert.deepEqual(getAvailableSizes(mixedVariants), ["M", "L"]);
  assert.deepEqual(getAvailableColors(mixedVariants), ["黑", "白"]);
});

test("uses the first in-stock variant initially and preserves a valid exact selection", () => {
  assert.deepEqual(getNextSelection(mixedVariants), { size: "M", color: "黑" });
  assert.deepEqual(
    getNextSelection(mixedVariants, { size: "L", color: "白" }),
    { size: "L", color: "白" },
  );
});

test("switches the other option to an in-stock pairing when the chosen option changes", () => {
  assert.deepEqual(
    getNextSelection(mixedVariants, {
      size: "L",
      color: "黑",
      changedDimension: "size",
    }),
    { size: "L", color: "白" },
  );
  assert.deepEqual(
    getNextSelection(mixedVariants, {
      size: "M",
      color: "白",
      changedDimension: "color",
    }),
    { size: "L", color: "白" },
  );
});

test("returns selected SKU stock and marks only completely unavailable products as sold out", () => {
  assert.equal(getSelectedVariantStock(mixedVariants, "M", "黑"), 2);
  assert.equal(getSelectedVariantStock(mixedVariants, "S", "黑"), 0);
  assert.equal(isProductSoldOut(mixedVariants), false);
  assert.equal(isProductSoldOut([{ size: "M", color: "黑", stock: 0 }]), true);
  assert.equal(isProductSoldOut([]), true);
});
```

- [ ] **Step 2: 執行測試並確認它因 helper 不存在而失敗**

Run from `frontend`:

```bash
node --test 'app/products/[id]/inventorySelection.test.mjs'
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `inventorySelection.mjs`.

- [ ] **Step 3: 實作最小庫存選擇 helper**

建立 `frontend/app/products/[id]/inventorySelection.mjs`：

```js
function getInStockVariants(variants = []) {
  return variants.filter((variant) => Number(variant?.stock) > 0);
}

function toSelection(variant) {
  return {
    size: variant?.size ?? "",
    color: variant?.color ?? "",
  };
}

export function getAvailableSizes(variants = []) {
  return [...new Set(getInStockVariants(variants).map((variant) => variant.size))];
}

export function getAvailableColors(variants = []) {
  return [...new Set(getInStockVariants(variants).map((variant) => variant.color))];
}

export function getNextSelection(
  variants = [],
  { size = "", color = "", changedDimension = "" } = {},
) {
  const inStockVariants = getInStockVariants(variants);
  const exactMatch = inStockVariants.find(
    (variant) => variant.size === size && variant.color === color,
  );

  if (exactMatch) return toSelection(exactMatch);

  const changedMatch = inStockVariants.find((variant) =>
    changedDimension === "size"
      ? variant.size === size
      : changedDimension === "color"
        ? variant.color === color
        : false,
  );

  return toSelection(changedMatch ?? inStockVariants[0]);
}

export function getSelectedVariantStock(variants = [], size = "", color = "") {
  return Number(
    variants.find((variant) => variant.size === size && variant.color === color)?.stock ?? 0,
  );
}

export function isProductSoldOut(variants = []) {
  return getInStockVariants(variants).length === 0;
}
```

- [ ] **Step 4: 再次執行 helper 測試並確認通過**

Run from `frontend`:

```bash
node --test 'app/products/[id]/inventorySelection.test.mjs'
```

Expected: PASS, 4 tests and 0 failures.

- [ ] **Step 5: 提交可獨立驗證的 helper**

```bash
git add 'frontend/app/products/[id]/inventorySelection.mjs' 'frontend/app/products/[id]/inventorySelection.test.mjs'
git commit -m "feat: add product variant inventory selection"
```

### Task 2: 將庫存狀態接入商品詳細頁

**Files:**
- Modify: `frontend/app/products/[id]/page.tsx:1-345`
- Create: `frontend/app/products/[id]/productDetailInventory.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 five helper exports 與商品 API 的 `variants` 陣列。
- Produces: 缺貨規格不可點、所選 SKU 庫存、受庫存上限控制的數量按鈕、全商品售完標示與單一購物車按鈕。

- [ ] **Step 1: 新增會失敗的商品頁整合測試**

建立 `frontend/app/products/[id]/productDetailInventory.test.mjs`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function readProductDetailPage() {
  return readFile(new URL("./page.tsx", import.meta.url), "utf8");
}

test("product detail renders variant inventory controls and removes direct checkout", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("./inventorySelection.mjs"), true);
  assert.equal(source.includes("目前庫存量：{selectedStock}件"), true);
  assert.equal(source.includes("disabled={isSoldOut || qty >= selectedStock}"), true);
  assert.equal(source.includes("Math.min(selectedStock, prev + 1)"), true);
  assert.equal(source.includes('isSoldOut ? "售完" : "加入購物車"'), true);
  assert.equal(source.includes("直接購買"), false);
});

test("product detail disables size and color choices that have no stock", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("disabled={!availableSizes.has(s)}"), true);
  assert.equal(source.includes("disabled={!availableColors.has(c)}"), true);
  assert.equal(source.includes("getNextSelection(variants"), true);
});
```

- [ ] **Step 2: 執行整合測試並確認現有頁面未符合新 UI**

Run from `frontend`:

```bash
node --test 'app/products/[id]/productDetailInventory.test.mjs'
```

Expected: FAIL on the absent inventory helper import and absent `目前庫存量` assertion.

- [ ] **Step 3: 在商品頁加入 variant 型別、衍生庫存狀態與選擇同步**

在 `frontend/app/products/[id]/page.tsx` 的 imports 加入：

```ts
import {
  getAvailableColors,
  getAvailableSizes,
  getNextSelection,
  getSelectedVariantStock,
  isProductSoldOut,
} from "./inventorySelection.mjs";
```

在 `Product` 前加入型別，並為 `Product` 加入 `variants`：

```ts
interface ProductVariant {
  variantID: number;
  size: string;
  color: string;
  stock: number;
  price: number;
}

interface Product {
  productID: number;
  categoryID: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  imageUrls: string[];
  sizes: string[];
  colors: string[];
  variants: ProductVariant[];
}
```

在 `activeTab` state 後加入衍生狀態與選擇函式：

```ts
  const variants = product?.variants ?? [];
  const isSoldOut = isProductSoldOut(variants);
  const selectedStock = getSelectedVariantStock(variants, selectedSize, selectedColor);
  const availableSizes = new Set(getAvailableSizes(variants));
  const availableColors = new Set(getAvailableColors(variants));

  const applySelection = (
    size: string,
    color: string,
    changedDimension: "size" | "color",
  ) => {
    const selection = getNextSelection(variants, { size, color, changedDimension });
    setSelectedSize(selection.size);
    setSelectedColor(selection.color);
    setQty(1);
  };
```

在 `refreshDetailData` 找到商品的區塊，將既有的預設 `setSelectedSize`、`setSelectedColor` 替換為：

```ts
        const selection = getNextSelection(found.variants);
        setProduct(found);
        setSelectedSize(selection.size);
        setSelectedColor(selection.color);
        setQty(1);
```

將 `handleAddToCart` 的開頭替換為：

```ts
  const handleAddToCart = async () => {
    if (!product || isSoldOut || selectedStock <= 0) return;
    const token = Cookies.get("auth_token");
```

- [ ] **Step 4: 用 helper 驅動規格按鈕、庫存量與購物車按鈕**

將尺寸按鈕的 `map` 內容替換為：

```tsx
                {product.sizes.map((s) => {
                  const isAvailable = availableSizes.has(s);

                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!availableSizes.has(s)}
                      onClick={() => applySelection(s, selectedColor, "size")}
                      className={`py-1.5 border rounded-lg text-center font-bold text-[11px] transition-all ${
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                          : s === selectedSize
                            ? "bg-gray-800 text-white border-gray-800"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
```

將顏色按鈕的 `map` 內容替換為：

```tsx
                {product.colors.map((c) => {
                  const isAvailable = availableColors.has(c);

                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!availableColors.has(c)}
                      onClick={() => applySelection(selectedSize, c, "color")}
                      className={`px-3 py-1.5 border rounded-lg font-bold text-[11px] transition-all ${
                        !isAvailable
                          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50"
                          : c === selectedColor
                            ? "bg-gray-800 text-white border-gray-800"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
```

將售價、數量控制器與核心行動按鈕區分別替換為：

```tsx
            <div className="flex items-center justify-between gap-3 text-base font-extrabold text-gray-900 border-b pb-3">
              <span>NT$ {product.price.toLocaleString()}</span>
              {isSoldOut && <span className="text-sm text-red-600">售完</span>}
            </div>
```

```tsx
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center bg-gray-50 border border-gray-200 rounded-lg overflow-hidden h-8">
                  <button
                    type="button"
                    disabled={isSoldOut || qty <= 1}
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    className="px-3 text-gray-400 hover:bg-gray-200 font-black h-full text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-4 font-bold text-gray-800 text-xs min-w-[32px] text-center">{qty}</span>
                  <button
                    type="button"
                    disabled={isSoldOut || qty >= selectedStock}
                    onClick={() => setQty((prev) => Math.min(selectedStock, prev + 1))}
                    className="px-3 text-gray-400 hover:bg-gray-200 font-black h-full text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
                <span className="text-[11px] font-bold text-gray-500">目前庫存量：{selectedStock}件</span>
              </div>
```

```tsx
            <div className="pt-2">
              <button
                type="button"
                disabled={isSoldOut}
                onClick={handleAddToCart}
                className={`w-full py-2.5 font-black rounded-xl transition shadow-xs tracking-wider text-center ${
                  isSoldOut
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-[#ca691c] hover:bg-[#b05a16] text-white"
                }`}
              >
                {isSoldOut ? "售完" : "加入購物車"}
              </button>
            </div>
```

這個替換會移除原本包住「直接購買」與「加入購物車」的雙欄 grid，且不再使用 `router.push` 前往 `directProdID` checkout。

- [ ] **Step 5: 執行新整合測試並確認通過**

Run from `frontend`:

```bash
node --test 'app/products/[id]/productDetailInventory.test.mjs'
```

Expected: PASS, 2 tests and 0 failures.

- [ ] **Step 6: 提交商品頁庫存介面**

```bash
git add 'frontend/app/products/[id]/page.tsx' 'frontend/app/products/[id]/productDetailInventory.test.mjs'
git commit -m "feat: show inventory on product detail"
```

### Task 3: 執行完整前端驗證與手動情境檢查

**Files:**
- Verify: `frontend/app/products/[id]/inventorySelection.test.mjs`
- Verify: `frontend/app/products/[id]/productDetailInventory.test.mjs`
- Verify: `frontend/app/shared/clientNavigation.test.mjs`
- Verify: `frontend/app/products/[id]/page.tsx`

**Interfaces:**
- Consumes: Tasks 1–2 的 helper、商品頁與既有 navigation regression tests。
- Produces: 可重複執行的自動驗證與四個買家可見行為的手動確認。

- [ ] **Step 1: 執行庫存與既有商品頁導覽測試**

Run from `frontend`:

```bash
node --test 'app/products/[id]/inventorySelection.test.mjs' 'app/products/[id]/productDetailInventory.test.mjs' app/shared/clientNavigation.test.mjs
```

Expected: PASS, 0 failures; `clientNavigation.test.mjs` 仍確認商品詳情頁沒有硬式跳轉購物車或 checkout。

- [ ] **Step 2: 執行 lint 與 production build**

Run from `frontend`:

```bash
npm run lint
npm run build
```

Expected: both commands exit 0 with no TypeScript, ESLint, or Next.js build errors.

- [ ] **Step 3: 以兩筆 SKU 組合手動驗證買家體驗**

Run from `frontend`:

```bash
npm run dev
```

在瀏覽器確認：

1. 開啟一個同時存在有貨與缺貨 SKU 的商品，缺貨尺寸／顏色呈灰色且不可點擊，有貨的選項仍可切換。
2. 選擇庫存為 2 的 SKU，看到「目前庫存量：2件」，連按 `+` 後數量停在 2。
3. 開啟一個所有 SKU 庫存均為 0 的商品，價格右側顯示「售完」，數量控制停用，唯一的主要按鈕顯示「售完」且不可點擊。
4. 開啟有貨商品，確認沒有「直接購買」按鈕，並加入購物車；後端若因其他買家已購買而拒絕，既有錯誤提示仍會出現。
