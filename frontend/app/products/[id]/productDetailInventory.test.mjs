import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function readProductDetailPage() {
  return readFile(new URL("./page.tsx", import.meta.url), "utf8");
}

test("product detail shows selected SKU inventory and removes direct checkout", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("./inventorySelection.mjs"), true);
  assert.equal(source.includes("目前庫存量：{selectedStock}件"), true);
  assert.equal(source.includes("disabled={isSoldOut || qty >= selectedStock}"), true);
  assert.equal(source.includes("Math.min(selectedStock, prev + 1)"), true);
  assert.equal(source.includes('isSoldOut ? "售完" : "加入購物車"'), true);
  assert.equal(source.includes("直接購買"), false);
});

test("product detail disables out-of-stock sizes and colors", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("disabled={!availableSizes.has(s)}"), true);
  assert.equal(source.includes("disabled={!availableColors.has(c)}"), true);
  assert.equal(source.includes("getNextSelection(variants"), true);
});

test("cart stock errors render as plain text above the add-to-cart button", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("const [cartError, setCartError]"), true);
  assert.equal(source.includes(">不可加入</p>"), false);
  assert.equal(source.includes("border-red-200 bg-red-50"), false);
  assert.equal(
    source.includes("該規格物資目前庫存不足，無法再追加更多數量。"),
    true,
  );
  assert.equal(source.includes('alert(`${data.message'), false);
});

test("order notice changes by sales type and omits the size guide", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes('salesType === "PreOrder"'), true);
  assert.equal(source.includes("版型建議"), false);
  assert.equal(
    source.includes("目前商品皆為預購，實際等待時間約下單後14～30天（不含假日）"),
    true,
  );
  assert.equal(source.includes("代購商品不適用於「七天鑑賞期」"), true);
  assert.equal(source.includes("現貨商品確認匯款後2天內出貨"), true);
  assert.equal(source.match(/<p>• /g)?.length, 10);
});

test("mobile product gallery shows one image with previous and next controls", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("const [activeImageIndex, setActiveImageIndex]"), true);
  assert.equal(source.includes('aria-label="上一張商品圖片"'), true);
  assert.equal(source.includes('aria-label="下一張商品圖片"'), true);
  assert.equal(source.includes("{activeImageIndex + 1} / {displayImages.length}"), true);
  assert.equal(source.includes("md:hidden"), true);
  assert.equal(source.includes("md:block"), true);
});

test("product detail renders recommendations on every screen size", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("getRecommendedProducts(products, product, 4)"), true);
  assert.equal(source.includes('aria-label="推薦商品"'), true);
  assert.equal(source.includes(">推薦</h2>"), true);
  assert.equal(source.includes("grid-cols-2"), true);
  assert.equal(source.includes("lg:grid-cols-4"), true);
});

test("mobile recommendations use previous and next controls with two visible cards", async () => {
  const source = await readProductDetailPage();

  assert.equal(
    source.includes("const [activeRecommendationIndex, setActiveRecommendationIndex]"),
    true,
  );
  assert.equal(source.includes('aria-label="上一組推薦商品"'), true);
  assert.equal(source.includes('aria-label="下一組推薦商品"'), true);
  assert.equal(
    source.includes("recommendedProducts.slice(activeRecommendationIndex, activeRecommendationIndex + 2)"),
    true,
  );
  assert.equal(source.includes('className="hidden gap-5 md:grid'), true);
});

test("recommendation cards use compact corner radii on every screen size", async () => {
  const source = await readProductDetailPage();

  assert.equal(source.includes("group h-full rounded-[8px]"), true);
  assert.equal(source.includes("aspect-square overflow-hidden rounded-[6px]"), true);
});

test("product gallery and detail panel use compact corner radii on every screen size", async () => {
  const source = await readProductDetailPage();

  assert.equal(
    source.includes(
      "flex aspect-square w-full items-center justify-center overflow-hidden rounded-[6px]",
    ),
    true,
  );
  assert.equal(
    source.includes(
      "flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[6px]",
    ),
    true,
  );
  assert.equal(
    source.includes(
      "flex items-center justify-center overflow-hidden rounded-[6px] border border-gray-100",
    ),
    true,
  );
  assert.equal(
    source.includes(
      "border border-gray-200 rounded-[8px] overflow-hidden bg-white shadow-2xs",
    ),
    true,
  );
});
