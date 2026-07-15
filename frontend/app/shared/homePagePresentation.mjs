export const PENGUIN_BRAND_NAME = "企鵝小隊";
export const PENGUIN_BRAND_ENGLISH = "WEIRD PENGUIN CLUB";
export const PENGUIN_LOGO_SRC = "/penguin-squad-logo.jpg";

export const fallbackCategories = [
  { categoryID: -1, name: "WATER PROOF" },
  { categoryID: -2, name: "JAPAN SELECT" },
  { categoryID: -3, name: "KOREA SELECT" },
  { categoryID: -4, name: "配件" },
];

export function normalizeStorefrontCategories(categories = [], fallback = fallbackCategories) {
  const usableCategories = (Array.isArray(categories) ? categories : []).filter((category) => {
    if (!category || category.isActive === false) return false;
    if (typeof category.categoryID !== "number" || category.categoryID <= 0) return false;
    return category.parentCategoryID === null || category.parentCategoryID === undefined;
  });

  return usableCategories.length > 0 ? usableCategories : fallback;
}

export function buildProductMenuItems(categories = []) {
  return [
    { categoryID: null, label: "全部商品" },
    ...categories.map((category) => ({
      categoryID: category.categoryID > 0 ? category.categoryID : null,
      label: category.name,
    })),
  ];
}

export function getActiveStorefrontProducts(products = []) {
  return (Array.isArray(products) ? products : []).filter((product) => product && product.isActive !== false);
}

export function paginateProducts(products = [], requestedPage = 1, pageSize = 2) {
  const items = Array.isArray(products) ? products : [];
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage)), totalPages);
  const startIndex = (page - 1) * safePageSize;

  return {
    items: items.slice(startIndex, startIndex + safePageSize),
    page,
    totalPages,
  };
}

export function hasUsableProductImage(product) {
  const imageUrl = String(product?.imageUrl ?? "").trim();
  return imageUrl.length > 0 && imageUrl !== "📦" && imageUrl !== "null" && imageUrl !== "undefined";
}

function getProductFreshnessValue(product) {
  const createdTime = Date.parse(product?.createdAt ?? "");
  if (Number.isFinite(createdTime)) return createdTime;

  return typeof product?.productID === "number" ? product.productID : 0;
}

export function getWeightedHeroProductCandidates(products = []) {
  const candidates = getActiveStorefrontProducts(products)
    .filter(hasUsableProductImage)
    .sort((a, b) => {
      const freshnessDiff = getProductFreshnessValue(b) - getProductFreshnessValue(a);
      if (freshnessDiff !== 0) return freshnessDiff;
      return (b.productID ?? 0) - (a.productID ?? 0);
    });

  return candidates.map((product, index) => ({
    product,
    weight: candidates.length - index,
  }));
}

export function pickHeroProducts(products = [], { limit = 3, random = Math.random } = {}) {
  const pool = getWeightedHeroProductCandidates(products);
  const selectedProducts = [];

  while (pool.length > 0 && selectedProducts.length < limit) {
    const totalWeight = pool.reduce((sum, candidate) => sum + candidate.weight, 0);
    let threshold = Math.min(Math.max(random() * totalWeight, 0), totalWeight - Number.EPSILON);
    let selectedIndex = pool.length - 1;

    for (let index = 0; index < pool.length; index += 1) {
      threshold -= pool[index].weight;
      if (threshold < 0) {
        selectedIndex = index;
        break;
      }
    }

    selectedProducts.push(pool[selectedIndex].product);
    pool.splice(selectedIndex, 1);
  }

  return selectedProducts;
}

export function buildCategoryTagMenuItems(categories = [], products = [], tags = []) {
  const activeProducts = getActiveStorefrontProducts(products);
  const activeTags = (Array.isArray(tags) ? tags : []).filter((tag) => {
    return tag && tag.isActive !== false && typeof tag.tagID === "number" && tag.tagID > 0;
  });
  const tagIDsByCategoryID = new Map();

  activeProducts.forEach((product) => {
    if (typeof product?.categoryID !== "number" || typeof product?.tagID !== "number") return;
    if (product.categoryID <= 0 || product.tagID <= 0) return;

    const tagIDs = tagIDsByCategoryID.get(product.categoryID) ?? new Set();
    tagIDs.add(product.tagID);
    tagIDsByCategoryID.set(product.categoryID, tagIDs);
  });

  return categories.map((category) => {
    const categoryID = category.categoryID > 0 ? category.categoryID : null;
    const tagIDs = categoryID === null ? new Set() : tagIDsByCategoryID.get(categoryID) ?? new Set();

    return {
      categoryID,
      label: category.name,
      tags: activeTags
        .filter((tag) => tagIDs.has(tag.tagID))
        .map((tag) => ({ tagID: tag.tagID, label: tag.name })),
    };
  });
}

export function getCategoryEnglishName(categoryName, index) {
  const lower = categoryName.toLowerCase();

  if (categoryName.includes("防水") || lower.includes("water")) return "WATER PROOF";
  if (categoryName.includes("日本") || lower.includes("japan") || lower.includes("keen")) return "JAPAN SELECT";
  if (categoryName.includes("韓") || lower.includes("korea")) return "KOREA SELECT";
  if (categoryName.includes("配件") || lower.includes("accessor")) return "ACCESSORIES";

  const defaults = ["PENGUIN SELECT", "JAPAN SELECT", "KOREA SELECT", "DAILY GOODS"];
  return defaults[index] ?? "PENGUIN PICK";
}
