# Storefront Compact Corner Radii Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply `8px` container and `6px` image corner radii to the requested storefront surfaces on mobile and desktop.

**Architecture:** Preserve the existing page components and Tailwind styling structure. Lock the expected classes with source-level regression tests, then make the smallest class substitutions in the product detail and checkout pages.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Node test runner

## Global Constraints

- Product and checkout cards use `rounded-[8px]`.
- Product images use `rounded-[6px]`.
- Apply the same radius values on mobile and desktop.
- Do not change unrelated controls, pills, buttons, or responsive layout.

---

### Task 1: Product Detail Surfaces

**Files:**
- Modify: `frontend/app/products/[id]/productDetailInventory.test.mjs`
- Modify: `frontend/app/products/[id]/page.tsx`

**Interfaces:**
- Consumes: Existing product detail markup and source-file test helper.
- Produces: Compact image frames and product information panel on all screen sizes.

- [ ] **Step 1: Add failing assertions**

Assert that mobile, desktop primary, desktop secondary image frames use `rounded-[6px]`, and the detail panel uses `rounded-[8px]`.

- [ ] **Step 2: Verify the focused test fails**

Run: `node 'app/products/[id]/productDetailInventory.test.mjs'`

Expected: FAIL because the current page still contains `rounded-2xl` for these surfaces.

- [ ] **Step 3: Apply the minimal class substitutions**

Replace only the four named `rounded-2xl` utilities with `rounded-[6px]` for images and `rounded-[8px]` for the detail panel.

- [ ] **Step 4: Verify the focused test passes**

Run: `node 'app/products/[id]/productDetailInventory.test.mjs'`

Expected: PASS.

### Task 2: Checkout Major Sections

**Files:**
- Modify: `frontend/app/shared/clientNavigation.test.mjs`
- Modify: `frontend/app/checkout/page.tsx`

**Interfaces:**
- Consumes: `CHECKOUT_CARD_CLASS` and the nested shipping method section.
- Produces: `8px` recipient/contact, shipping method, and pending checkout list containers while preserving `8px` item cards and `6px` images.

- [ ] **Step 1: Add failing assertions**

Assert that `CHECKOUT_CARD_CLASS` and the shipping method section use `rounded-[8px]`, and that the old `22px` and `20px` values are absent from those definitions.

- [ ] **Step 2: Verify the focused test fails**

Run: `node app/shared/clientNavigation.test.mjs`

Expected: FAIL because the current outer cards use `22px` and shipping method uses `20px`.

- [ ] **Step 3: Apply the minimal class substitutions**

Update `CHECKOUT_CARD_CLASS` and the shipping method section to `rounded-[8px]`.

- [ ] **Step 4: Verify all focused tests pass**

Run: `node --test app/shared/clientNavigation.test.mjs 'app/products/[id]/productDetailInventory.test.mjs'`

Expected: PASS.

- [ ] **Step 5: Verify the production build**

Run: `npm run build`

Expected: Build completes successfully.
