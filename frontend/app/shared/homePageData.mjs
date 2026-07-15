export async function refreshHomePageData({
  session,
  fetchCartItems,
  fetchCategories,
  fetchProducts,
  fetchTags = async () => [],
  setIsLoggedIn,
  setCategories,
  setProducts,
  setTags = (_tags) => {
    void _tags;
  },
  setCartItems,
  setLoading,
  onError = console.error,
}) {
  setLoading(true);
  setIsLoggedIn(Boolean(session));

  if (session) {
    void fetchCartItems()
      .then(setCartItems)
      .catch(onError);
  } else {
    setCartItems([]);
  }

  const dataRequests = [fetchCategories(), fetchProducts(), fetchTags()];

  const [categoryResult, productResult, tagResult] = await Promise.allSettled(dataRequests);

  if (categoryResult.status === "fulfilled") {
    setCategories(categoryResult.value);
  } else {
    onError(categoryResult.reason);
  }

  if (productResult.status === "fulfilled") {
    setProducts(productResult.value);
  } else {
    onError(productResult.reason);
  }

  if (tagResult.status === "fulfilled") {
    setTags(tagResult.value);
  } else {
    onError(tagResult.reason);
  }

  setLoading(false);
}
