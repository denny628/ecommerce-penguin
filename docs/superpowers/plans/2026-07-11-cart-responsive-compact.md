# Cart Responsive Compact Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make mobile cart items compact and remove decorative metadata containers on all screen sizes.

**Architecture:** Keep the existing cart component and data handlers. Change only responsive Tailwind classes and metadata copy, guarded by the existing source-level storefront test.

**Tech Stack:** Next.js 16, React, TypeScript, Tailwind CSS, Node test runner

## Global Constraints

- Preserve all cart API calls and checkout behavior.
- Show sales type only as `預購` or `現貨`.
- Keep the desktop two-column layout and order summary.

---

### Task 1: Responsive Cart Product Rows

**Files:**
- Modify: `frontend/app/shared/clientNavigation.test.mjs`
- Modify: `frontend/app/cart/page.tsx`

**Interfaces:**
- Consumes: Existing `CartItem`, `handleUpdateQuantity`, and `handleRemoveItem` implementations.
- Produces: Responsive cart markup with unchanged event-handler signatures.

- [ ] **Step 1: Write the failing test**

Add assertions that the cart source includes mobile compact-grid classes, `預購` and `現貨`, and excludes the old metadata pill classes and long fulfillment text.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test app/shared/clientNavigation.test.mjs`

Expected: FAIL because the current cart still renders bordered metadata pills and long sales descriptions.

- [ ] **Step 3: Write minimal implementation**

Update the product article and its inner responsive grid so mobile uses a fixed thumbnail, compact content, right-aligned subtotal, and lower quantity controls. Render size, color, and sales type as plain text; shorten sales type to `預購` or `現貨`.

- [ ] **Step 4: Run focused verification**

Run: `node --test app/shared/clientNavigation.test.mjs`

Expected: all tests PASS.

Run: `npx eslint app/cart/page.tsx app/shared/clientNavigation.test.mjs`

Expected: exit code 0.

- [ ] **Step 5: Run production and visual verification**

Run: `npm run build`

Expected: production build exits with code 0.

Open `/cart` at mobile and desktop widths and confirm no overlap, compact mobile rows, and plain desktop metadata.

### Task 2: Align Desktop Order Summary

**Files:**
- Modify: `frontend/app/shared/clientNavigation.test.mjs`
- Modify: `frontend/app/cart/page.tsx`

**Interfaces:**
- Consumes: the existing desktop two-column cart grid and sticky summary aside.
- Produces: a desktop-only top offset matching the product heading row plus list spacing.

- [ ] Add a failing source assertion for the desktop-only summary offset.
- [ ] Add `lg:mt-8` to the sticky summary aside without adding mobile margin.
- [ ] Run the targeted test, ESLint, production build, and desktop visual check.
