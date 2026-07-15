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
