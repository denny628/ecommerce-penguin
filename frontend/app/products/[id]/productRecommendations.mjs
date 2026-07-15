function getSalesTypeRank(salesType) {
  if (salesType === "PreOrder") return 0;
  if (salesType === "InStock") return 1;
  return 2;
}

export function getRecommendedProducts(products = [], currentProduct, limit = 4) {
  if (!currentProduct || limit <= 0) return [];

  const currentTagID = Number(currentProduct.tagID);
  const hasCurrentTag = Number.isFinite(currentTagID) && currentTagID > 0;

  return products
    .filter((product) => {
      return (
        product &&
        product.productID !== currentProduct.productID &&
        product.isActive !== false
      );
    })
    .map((product, originalIndex) => ({ product, originalIndex }))
    .sort((left, right) => {
      const leftSameTag = hasCurrentTag && Number(left.product.tagID) === currentTagID ? 0 : 1;
      const rightSameTag = hasCurrentTag && Number(right.product.tagID) === currentTagID ? 0 : 1;
      if (leftSameTag !== rightSameTag) return leftSameTag - rightSameTag;

      const leftSameCategory = left.product.categoryID === currentProduct.categoryID ? 0 : 1;
      const rightSameCategory = right.product.categoryID === currentProduct.categoryID ? 0 : 1;
      if (leftSameCategory !== rightSameCategory) return leftSameCategory - rightSameCategory;

      const salesTypeDiff =
        getSalesTypeRank(left.product.salesType) - getSalesTypeRank(right.product.salesType);
      if (salesTypeDiff !== 0) return salesTypeDiff;

      return left.originalIndex - right.originalIndex;
    })
    .slice(0, limit)
    .map(({ product }) => product);
}
