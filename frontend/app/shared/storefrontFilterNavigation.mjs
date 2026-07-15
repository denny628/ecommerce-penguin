function toPositiveInteger(value) {
  const parsedValue = Number(value);
  return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : null;
}

export function buildStorefrontFilterUrl(categoryID, tagID) {
  const params = new URLSearchParams();
  const safeCategoryID = toPositiveInteger(categoryID);
  const safeTagID = toPositiveInteger(tagID);

  if (safeCategoryID !== null) params.set("categoryID", String(safeCategoryID));
  if (safeTagID !== null) params.set("tagID", String(safeTagID));

  const query = params.toString();
  return query ? `/?${query}#product-section` : "/#product-section";
}

export function readStorefrontFilterParams(search = "") {
  const params = new URLSearchParams(search);

  return {
    categoryID: toPositiveInteger(params.get("categoryID")),
    tagID: toPositiveInteger(params.get("tagID")),
  };
}
