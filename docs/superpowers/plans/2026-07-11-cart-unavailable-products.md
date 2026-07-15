# Cart Unavailable Products Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show unavailable cart products and prevent checkout until buyers remove them.

**Architecture:** `CartController` exposes authoritative availability and permits removal-only updates for unavailable products. The cart page derives a single `hasUnavailableItems` flag to render warnings, disable quantity increases, and guard checkout navigation.

**Tech Stack:** ASP.NET Core, Entity Framework Core, Next.js, React, TypeScript, Node test runner

## Global Constraints

- Do not delete unavailable cart items automatically.
- Do not change the database schema.
- Preserve the existing server-side order availability check.
- Unavailable products must remain removable.

---

### Task 1: Add Failing Contract Tests

**Files:**
- Modify: `Backend/ECommerce.API.Tests/Program.cs`
- Modify: `frontend/app/shared/clientNavigation.test.mjs`

**Interfaces:**
- Produces: source assertions for `isAvailable`, negative removal, item warning, and guarded checkout.

- [ ] Add backend assertions requiring `isAvailable` and an availability check limited to positive quantities.
- [ ] Add frontend assertions requiring `isAvailable`, `hasUnavailableItems`, `該商品已下架`, and `請先移除該商品才能結帳`.
- [ ] Run both targeted test commands and confirm they fail for missing behavior.

### Task 2: Implement Availability Flow

**Files:**
- Modify: `Backend/ECommerce.API/Controllers/CartController.cs`
- Modify: `frontend/app/cart/page.tsx`

**Interfaces:**
- Backend produces: `isAvailable: boolean` on each cart item.
- Frontend consumes: `CartItem.isAvailable: boolean`.

- [ ] Auto-unpublish expired products before the cart query and project `isAvailable`.
- [ ] Move the existing-item lookup before availability rejection and reject only positive quantity changes.
- [ ] Render the unavailable warning, disable increase, derive `hasUnavailableItems`, and guard checkout click with an inline button message.

### Task 3: Verify

**Files:**
- Test: `Backend/ECommerce.API.Tests/Program.cs`
- Test: `frontend/app/shared/clientNavigation.test.mjs`

**Interfaces:**
- Produces: test, lint, and build evidence.

- [ ] Run backend tests from `Backend/ECommerce.API.Tests`.
- [ ] Run targeted frontend tests and ESLint.
- [ ] Run the frontend production build.
