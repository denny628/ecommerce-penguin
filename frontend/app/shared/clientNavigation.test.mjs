import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function readAppFile(relativePath) {
  return await readFile(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

function extractProductDropdownPanelClass(source) {
  const productMenuIndex = source.indexOf("所有商品⌄");
  assert.notEqual(productMenuIndex, -1);

  const panelClassMatch = source.slice(productMenuIndex).match(/<div className="([^"]+)"/);
  assert.ok(panelClassMatch);

  return panelClassMatch[1];
}

function extractProductSubmenuPanelClass(source) {
  const submenuClassMatch = source.match(/<div className="([^"]*absolute left-full top-0[^"]*)"/);
  assert.ok(submenuClassMatch);

  return submenuClassMatch[1];
}

test("buyer cart entry uses App Router navigation instead of hard page navigation", async () => {
  const homePage = await readAppFile("app/page.tsx");
  const productDetailPage = await readAppFile("app/products/[id]/page.tsx");
  const checkoutPage = await readAppFile("app/checkout/page.tsx");

  assert.equal(homePage.includes('window.location.href = "/cart"'), false);
  assert.equal(productDetailPage.includes('window.location.href = "/cart"'), false);
  assert.equal(checkoutPage.includes('window.location.href = "/cart"'), false);
});

test("checkout entry uses App Router navigation instead of hard page navigation", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");
  const productDetailPage = await readAppFile("app/products/[id]/page.tsx");

  assert.equal(cartPage.includes('window.location.href = "/checkout"'), false);
  assert.equal(productDetailPage.includes("window.location.href = `/checkout"), false);
});

test("cart page uses storefront card styling that matches the homepage", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");

  assert.equal(cartPage.includes("bg-[#f2f0e7]"), true);
  assert.equal(cartPage.includes("border-[#e6e1d2]"), true);
  assert.equal(cartPage.includes("text-[#62664c]"), true);
  assert.equal(cartPage.includes("text-[#c47a2c]"), true);
  assert.equal(cartPage.includes("rounded-[22px]"), true);
  assert.equal(cartPage.includes("aspect-square"), true);
  assert.equal(cartPage.includes("商品小計"), true);
  assert.equal(cartPage.includes("前往結帳"), true);
});

test("cart page keeps mobile rows compact and renders product metadata without pills", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");

  assert.equal(cartPage.includes("grid-cols-[88px_minmax(0,1fr)]"), true);
  assert.equal(cartPage.includes("sm:grid-cols-[112px_minmax(0,1fr)]"), true);
  assert.equal(cartPage.includes("sm:rounded-lg"), true);
  assert.equal(cartPage.includes("sm:bg-[#f2f0e7]"), true);
  assert.equal(cartPage.includes('item.salesType === "PreOrder"'), true);
  assert.equal(cartPage.includes('"預購"'), true);
  assert.equal(cartPage.includes('"現貨"'), true);
  assert.equal(
    cartPage.includes('rounded-full border border-[#ddd8c8] bg-white px-3 py-1'),
    false,
  );
  assert.equal(cartPage.includes("販售類型：中長期預購"), false);
  assert.equal(cartPage.includes("販售類型：現貨供應"), false);
});

test("cart summary hides redundant mobile details and adds fixed shipping to checkout totals", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");
  const checkoutPage = await readAppFile("app/checkout/page.tsx");

  assert.equal(cartPage.includes("const SHIPPING_FEE = 60;"), true);
  assert.equal(cartPage.includes("const estimatedTotal = cartTotal + SHIPPING_FEE;"), true);
  assert.equal(cartPage.includes('data-testid="desktop-cart-summary"'), true);
  assert.equal(cartPage.includes('data-testid="mobile-cart-totals"'), true);
  assert.equal(cartPage.includes("TWD ${estimatedTotal.toLocaleString()}"), true);
  assert.equal(checkoutPage.includes("const SHIPPING_FEE = 60;"), true);
  assert.equal(checkoutPage.includes("const totalAmount = subtotalAmount + SHIPPING_FEE;"), true);
  assert.equal(checkoutPage.includes("7-11 店到店物流費"), true);
  assert.equal(checkoutPage.includes(">免運<"), false);
});

test("desktop cart summary aligns with the first product card", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");

  assert.equal(cartPage.includes("lg:mt-8 lg:sticky lg:top-36"), true);
});

test("cart product cards, images, and order summary use tighter corner radii", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");

  assert.equal(cartPage.includes("sm:rounded-lg sm:border sm:border-[#e6e1d2]"), true);
  assert.equal(cartPage.includes("w-[88px] overflow-hidden rounded-[6px]"), true);
  assert.equal(
    cartPage.includes('aside className="rounded-lg border border-[#e6e1d2]'),
    true,
  );
  assert.equal(cartPage.includes("sm:rounded-[22px]"), false);
  assert.equal(cartPage.includes("sm:rounded-xl"), false);
});

test("cart marks unavailable products and blocks checkout until they are removed", async () => {
  const cartPage = await readAppFile("app/cart/page.tsx");

  assert.equal(cartPage.includes("isAvailable: boolean;"), true);
  assert.equal(cartPage.includes("const hasUnavailableItems = cartItems.some"), true);
  assert.equal(cartPage.includes("該商品已下架"), true);
  assert.equal(cartPage.includes("請先移除該商品才能結帳"), true);
  assert.equal(cartPage.includes("if (hasUnavailableItems)"), true);
  assert.equal(cartPage.includes("disabled={!item.isAvailable}"), true);
});

test("checkout product cards and images use compact corner radii on mobile and desktop", async () => {
  const checkoutPage = await readAppFile("app/checkout/page.tsx");

  assert.equal(
    checkoutPage.includes('className="rounded-[8px] border border-[#e6e1d2]'),
    true,
  );
  assert.equal(
    checkoutPage.includes('className="h-14 w-14 shrink-0 rounded-[6px] border'),
    true,
  );
  assert.equal(
    checkoutPage.includes('className="grid h-14 w-14 shrink-0 place-items-center rounded-[6px] border'),
    true,
  );
});

test("checkout recipient, shipping, and pending order sections use eight pixel corners", async () => {
  const checkoutPage = await readAppFile("app/checkout/page.tsx");

  assert.equal(
    checkoutPage.includes(
      'const CHECKOUT_CARD_CLASS =\n  "rounded-[8px] border border-[#e6e1d2]',
    ),
    true,
  );
  assert.equal(
    checkoutPage.includes(
      '<section className="rounded-[8px] border border-[#ddd8c8] bg-[#f8f7f1]',
    ),
    true,
  );
  assert.equal(
    checkoutPage.includes(
      'const CHECKOUT_CARD_CLASS =\n  "rounded-[22px] border border-[#e6e1d2]',
    ),
    false,
  );
  assert.equal(
    checkoutPage.includes(
      '<section className="rounded-[20px] border border-[#ddd8c8] bg-[#f8f7f1]',
    ),
    false,
  );
});

test("buyer pages share the my account dropdown navigation", async () => {
  const buyerPages = [
    "app/products/[id]/page.tsx",
    "app/cart/page.tsx",
    "app/checkout/page.tsx",
    "app/profile/page.tsx",
  ];

  for (const pagePath of buyerPages) {
    const page = await readAppFile(pagePath);

    assert.equal(page.includes("StorefrontShell"), true, pagePath);
    assert.equal(page.includes("個人資訊"), false, pagePath);
  }

  const shell = await readAppFile("app/shared/StorefrontShell.tsx");

  assert.equal(shell.includes("BuyerTopNavActions"), true);
});

test("homepage uses the shared storefront header and footer without the non-home shell wrapper", async () => {
  const homePage = await readAppFile("app/page.tsx");

  assert.equal(homePage.includes("<StorefrontShell"), false);
  assert.equal(homePage.includes("<StorefrontHeader"), true);
  assert.equal(homePage.includes("<StorefrontFooter"), true);
});

test("homepage fills a fixed-height mobile hero without blank space", async () => {
  const homePage = await readAppFile("app/page.tsx");

  assert.equal(homePage.includes('className="relative h-[219px]'), true);
  assert.equal(homePage.includes('className="absolute inset-0 h-full w-full object-cover"'), true);
});

test("homepage product cards use compact corner radii on mobile and desktop", async () => {
  const homePage = await readAppFile("app/page.tsx");

  assert.equal(homePage.includes('className="group rounded-[8px] border'), true);
  assert.equal(homePage.includes('className="relative aspect-square overflow-hidden rounded-[6px]'), true);
});

test("storefront my account trigger navigates to buyer profile page", async () => {
  const topNav = await readAppFile("app/shared/BuyerTopNav.tsx");

  assert.equal(topNav.includes('router.push("/profile");'), true);
  assert.equal(topNav.includes("getAccountMenuItems({ storefront: isStorefront })"), true);
});

test("storefront nav renders cart before my account controls", async () => {
  const topNav = await readAppFile("app/shared/BuyerTopNav.tsx");
  const cartIndex = topNav.indexOf("renderCartButton()");
  const accountIndex = topNav.indexOf("renderAccountMenu()");

  assert.notEqual(cartIndex, -1);
  assert.notEqual(accountIndex, -1);
  assert.equal(cartIndex < accountIndex, true);
});

test("storefront nav does not render a standalone logout button", async () => {
  const topNav = await readAppFile("app/shared/BuyerTopNav.tsx");

  assert.equal(topNav.includes("renderLogoutButton"), false);
});

test("storefront header omits contact us nav item", async () => {
  const homePage = await readAppFile("app/page.tsx");

  assert.equal(homePage.includes("CONTACT US"), false);
});

test("non-home storefront pages share the storefront header and footer shell", async () => {
  const storefrontPages = [
    "app/products/[id]/page.tsx",
    "app/cart/page.tsx",
    "app/checkout/page.tsx",
    "app/profile/page.tsx",
    "app/profile/settings/page.tsx",
    "app/profile/orders/page.tsx",
    "app/login/page.tsx",
  ];

  for (const pagePath of storefrontPages) {
    const page = await readAppFile(pagePath);

    assert.equal(page.includes("StorefrontShell"), true, pagePath);
  }

  const shell = await readAppFile("app/shared/StorefrontShell.tsx");

  assert.equal(shell.includes("function StorefrontHeader"), true);
  assert.equal(shell.includes("function StorefrontFooter"), true);
  assert.equal(shell.includes("fetchStorefrontHeaderData"), true);
  assert.equal(shell.includes("flex min-h-screen flex-col"), true);
  assert.equal(shell.includes("flex-1"), true);
  assert.equal(shell.includes("MAIL"), true);
  assert.equal(shell.includes("IG"), true);
});

test("storefront product dropdown panels size to their content", async () => {
  const shell = await readAppFile("app/shared/StorefrontShell.tsx");
  const productDropdownClass = extractProductDropdownPanelClass(shell);
  const productSubmenuClass = extractProductSubmenuPanelClass(shell);

  assert.equal(productDropdownClass.includes("left-0 top-full"), true);
  assert.equal(shell.includes("inset-x-0 top-full"), false);
  assert.equal(productDropdownClass.includes("w-max"), true);
  assert.equal(productDropdownClass.includes("min-w-max"), true);
  assert.equal(productSubmenuClass.includes("w-max"), true);
  assert.equal(productSubmenuClass.includes("min-w-max"), true);
  assert.equal(productDropdownClass.includes("w-36"), false);
  assert.equal(productDropdownClass.includes("w-72"), false);
  assert.equal(productSubmenuClass.includes("w-56"), false);
  assert.equal(productDropdownClass.includes("mt-"), false);
  assert.equal(productDropdownClass.includes("translate-y-"), false);
  assert.equal(productDropdownClass.includes("bg-[#f8f7f1]/95"), true);
  assert.equal(productSubmenuClass.includes("bg-[#f8f7f1]/95"), true);
  assert.equal(productDropdownClass.includes("bg-white/95"), false);
  assert.equal(productSubmenuClass.includes("bg-white/95"), false);
  assert.equal(shell.includes("whitespace-nowrap"), true);
});

test("storefront product dropdown first layer lists only major categories", async () => {
  const shell = await readAppFile("app/shared/StorefrontShell.tsx");

  assert.equal(shell.includes("<span>全部商品</span>"), false);
  assert.equal(shell.includes("normalizeStorefrontCategories"), true);
  assert.equal(shell.includes("categoryTagMenuItems.map"), true);
});

test("non-home category and tag navigation carries filters into the homepage", async () => {
  const homePage = await readAppFile("app/page.tsx");
  const shell = await readAppFile("app/shared/StorefrontShell.tsx");

  assert.equal(shell.includes("buildStorefrontFilterUrl"), true);
  assert.equal(
    shell.includes("router.push(buildStorefrontFilterUrl(categoryID, null))"),
    true,
  );
  assert.equal(
    shell.includes("router.push(buildStorefrontFilterUrl(categoryID, tagID))"),
    true,
  );
  assert.equal(homePage.includes("readStorefrontFilterParams(window.location.search)"), true);
  assert.equal(homePage.includes("window.history.replaceState"), true);
});

test("homepage and StorefrontShell use the same storefront header and footer source", async () => {
  const homePage = await readAppFile("app/page.tsx");
  const shell = await readAppFile("app/shared/StorefrontShell.tsx");

  assert.equal(homePage.includes("<StorefrontHeader"), true);
  assert.equal(homePage.includes("<StorefrontFooter"), true);
  assert.equal(shell.includes("<StorefrontHeader"), true);
  assert.equal(shell.includes("<StorefrontFooter"), true);
});
