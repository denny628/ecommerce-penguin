# Cart Responsive Compact Design

## Goal

Shorten the mobile cart page and simplify product metadata on desktop while preserving all cart behavior.

## Responsive Design

- Mobile product rows use a compact, flat layout inspired by the supplied reference: fixed thumbnail on the left, product information in the middle, subtotal aligned to the right, and quantity/remove controls below the information.
- Mobile page introduction spacing and descriptive copy are reduced so products appear sooner.
- Desktop keeps the current product-card and two-column order-summary layout.
- On desktop, the order-summary card starts level with the top edge of the first product card, below the product-list heading row.
- Size, color, and sales type are plain text without pill borders or filled containers on every viewport.
- Sales type is displayed only as `預購` or `現貨`; the long fulfillment explanation is removed.

## Behavior

- Quantity increase, quantity decrease, item removal, notes, totals, and checkout navigation remain unchanged.
- Existing loading and empty-cart states remain unchanged.

## Verification

- Add a source regression test for compact responsive classes and plain metadata.
- Run the targeted Node test, targeted ESLint, and production build.
- Inspect `/cart` at mobile and desktop widths in the browser.
