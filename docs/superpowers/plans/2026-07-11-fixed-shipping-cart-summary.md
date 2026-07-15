# Fixed Shipping Cart Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove redundant mobile cart summary content and add a fixed NT$60 shipping fee to every non-empty checkout total.

**Architecture:** The cart and checkout pages each define a fixed numeric shipping constant for immediate display. `OrderController` independently applies the same decimal fee when persisting the order, keeping the backend authoritative.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, ASP.NET Core, C#, Node test runner

## Global Constraints

- Shipping fee is exactly `NT$ 60`.
- Product subtotal remains unchanged.
- Mobile hides only the redundant summary heading and summary block; desktop retains them.
- Stored order total equals product subtotal plus shipping.

---

### Task 1: Add Failing Shipping And Responsive Tests

**Files:**
- Modify: `frontend/app/shared/clientNavigation.test.mjs`
- Modify: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: source files for cart, checkout, and order creation.
- Produces: regression failures until all three layers apply the fee.

- [ ] Add assertions for `SHIPPING_FEE = 60`, mobile-hidden summary classes, mobile quantity placement, checkout fee display, and backend `ShippingFee = 60m`.
- [ ] Run `node --test --test-name-pattern="cart summary" app/shared/clientNavigation.test.mjs` and backend tests; expect failures caused by missing fee logic.

### Task 2: Implement Fixed Shipping And Mobile Summary

**Files:**
- Modify: `frontend/app/cart/page.tsx`
- Modify: `frontend/app/checkout/page.tsx`
- Modify: `Backend/ECommerce.API/Controllers/OrderController.cs`

**Interfaces:**
- Consumes: `cartTotal`, `cartQuantity`, checkout cart items, and order cart items.
- Produces: UI and persisted totals equal to subtotal plus `60`.

- [ ] Add fixed shipping constants and total calculations.
- [ ] Hide the cart summary heading and bordered detail block below `sm`, then render product quantity and shipping immediately above estimated total on mobile.
- [ ] Change checkout's former free-shipping row to `NT$ 60`, and keep subtotal separate from final payable total.
- [ ] Add `ShippingFee` to the server-calculated order total.

### Task 3: Verify

**Files:**
- Test: `frontend/app/shared/clientNavigation.test.mjs`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: completed implementation.
- Produces: verification evidence.

- [ ] Run targeted frontend tests and ESLint.
- [ ] Run backend tests and builds.
- [ ] Run `npm run build` and inspect responsive cart layout at mobile and desktop widths.
