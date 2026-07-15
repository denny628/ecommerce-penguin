# Admin Order Ledger Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the admin order ledger with seller-name filtering, payment proof display, status maintenance, and product thumbnails.

**Architecture:** Keep the work inside the existing admin orders route and page. The backend remains the source of truth for order data and allowed status transitions, while the frontend renders the returned DTO and sends status updates through a dedicated admin endpoint.

**Tech Stack:** ASP.NET Core controllers, Entity Framework Core, Next.js App Router, TypeScript, Tailwind CSS.

---

### Task 1: Backend Contract

**Files:**
- Modify: `Backend/ECommerce.API.Tests/Program.cs`

- [ ] Add checks that `GET api/admin/orders` accepts `sellerName`.
- [ ] Add checks that `PUT api/admin/orders/{orderId}/status` exists.
- [ ] Add checks that the order status allow-list contains `待付款`, `已付款`, `代購中`, `已出貨`, `已到貨`, `完成`.
- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj` and confirm it fails before implementation.

### Task 2: Backend Implementation

**Files:**
- Modify: `Backend/ECommerce.API/Controllers/AdminController.cs`

- [ ] Include `Product.Seller` and `Product.ProductImages` in the admin order query.
- [ ] Filter orders by seller name or seller email when `sellerName` is provided.
- [ ] Return each line item's `sellerName` and first-priority `imageUrl`.
- [ ] Return `paymentProofImageUrl` as an absolute backend URL when available.
- [ ] Add `PUT api/admin/orders/{orderId}/status` with a strict status allow-list.

### Task 3: Frontend UI

**Files:**
- Modify: `frontend/app/admin/orders/page.tsx`

- [ ] Add a seller-name search input to the filter form.
- [ ] Add item thumbnail display for each order detail.
- [ ] Add a status dropdown that calls the admin status endpoint and updates local state.
- [ ] Add a right-side payment proof area with an uploaded screenshot link/image or an empty state.

### Task 4: Verification

- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests/ECommerce.API.Tests.csproj` and confirm it passes.
- [ ] Run `npm run build` from `frontend` and confirm it passes.
- [ ] If the backend dev server is running, restart it before manual browser verification.
