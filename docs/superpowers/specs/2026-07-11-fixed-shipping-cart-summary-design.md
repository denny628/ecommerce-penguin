# Fixed Shipping Cart Summary Design

## Goal

Simplify the mobile cart summary and apply a fixed NT$60 shipping fee consistently from cart through order creation.

## Design

- On mobile, hide the order-summary heading and the bordered quantity/subtotal block shown in the reference image.
- On mobile, show product quantity immediately above the estimated total.
- On desktop, retain the existing order-summary heading and quantity/subtotal block.
- Show a shipping row of `NT$ 60` and calculate the total as product subtotal plus shipping on cart and checkout.
- The backend remains the source of truth and adds `60m` when creating the order, so payment and stored order totals match the UI.
- Empty carts do not display or charge shipping because the summary is rendered only for non-empty carts.

## Verification

- Source regression tests cover responsive visibility and fixed-fee calculations.
- Run frontend targeted tests, frontend ESLint and build, plus backend tests/build.

