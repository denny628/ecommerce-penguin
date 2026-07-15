# Order History Data Integrity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent product variant maintenance from deleting or rewriting historical order details, and align `ECommerceDB`, `ECommerceDB_Test`, and `ECommerceDB_Prod` without copying data.

**Architecture:** Retire variants with `ProductVariant.IsActive` instead of deleting them, snapshot immutable product identity fields into `OrderDetail`, and configure both order-detail relationships as `DeleteBehavior.NoAction`. Keep EF model, EF migration, SQL baseline, versioned deployment SQL, APIs, and all three environment databases aligned.

**Tech Stack:** ASP.NET Core 8, Entity Framework Core 8, SQL Server, console contract tests, PowerShell/sqlcmd deployment migrations.

## Global Constraints

- Preserve all existing order details.
- Do not create a database backup before changing the current development database.
- Apply schema changes inside a transaction and rollback on failure.
- Do not copy seed or business data from Development into Test or Production.
- Do not physically delete retired product variants.
- Do not change payment, order-status, bank-account, or image-snapshot behavior.

---

### Task 1: Add failing order-history regression contracts

**Files:**
- Modify: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: `ECommerceDbContext.Model`, controller and migration source files.
- Produces: contract failures until soft retirement, snapshots, and `NoAction` are implemented.

- [ ] **Step 1: Add failing metadata and source checks**

Add reflection checks for `ProductVariant.IsActive` and `OrderDetail.ProductName`, `VariantSize`, and `VariantColor`. Build an `ECommerceDbContext` with `UseSqlServer` options, inspect the `OrderDetail` foreign key targeting `ProductVariant`, and require `DeleteBehavior.NoAction`.

Read `ProductController.cs`, `CartController.cs`, `OrderController.cs`, `V000__initial_schema.sql`, and `V003__preserve_order_history.sql`; require soft retirement, snapshot writes/reads, active-SKU checks, backfill SQL, and `ON DELETE NO ACTION`.

- [ ] **Step 2: Run the contract suite and verify RED**

Run from `Backend/ECommerce.API.Tests`:

```text
dotnet run -p:UseSharedCompilation=false
```

Expected: exit code `1` with failures for missing `IsActive`, missing snapshot properties, cascade delete behavior, physical `Remove`, and missing V003 migration.

---

### Task 2: Implement entity snapshots and safe EF relationships

**Files:**
- Modify: `Backend/ECommerce.Models/Entities/ProductVariant.cs`
- Modify: `Backend/ECommerce.Models/Entities/OrderDetail.cs`
- Modify: `Backend/ECommerce.Data/ECommerceDbContext.cs`
- Create: `Backend/ECommerce.Data/Migrations/20260713213000_AlignOrderHistorySchema.cs`
- Modify: `Backend/ECommerce.Data/Migrations/ECommerceDbContextModelSnapshot.cs`

**Interfaces:**
- Produces: `ProductVariant.IsActive`, immutable order snapshots, and a `NoAction` FK.

- [ ] **Step 1: Add entity fields**

Add `public bool IsActive { get; set; } = true;` to `ProductVariant`. Use `ProductName` as required max-length 200 with an empty-string default; use nullable `VariantSize` and `VariantColor` with max length 100.

- [ ] **Step 2: Configure the order-detail FK explicitly**

Configure both `OrderDetail.Order` and `OrderDetail.ProductVariant` with `OnDelete(DeleteBehavior.NoAction)`.

- [ ] **Step 3: Add the EF migration and snapshot metadata**

The migration aligns `ProductVariants` defaults and price precision, expands `ProductName` to 200 with an empty-string default, changes size/color snapshots to nullable length 100, and recreates the order FK with `ReferentialAction.NoAction`. Update the model snapshot to match.

- [ ] **Step 4: Run the contract suite**

Expected: entity and EF metadata checks pass; controller and SQL behavior checks remain RED.

---

### Task 3: Replace variant deletion and freeze order DTO identity

**Files:**
- Modify: `Backend/ECommerce.API/Controllers/ProductController.cs`
- Modify: `Backend/ECommerce.API/Controllers/CartController.cs`
- Modify: `Backend/ECommerce.API/Controllers/OrderController.cs`
- Modify: `Backend/ECommerce.API/Controllers/AdminController.cs`

**Interfaces:**
- Consumes: new entity fields from Task 2.
- Produces: active-only purchasing and immutable order identity output.

- [ ] **Step 1: Filter active variants from product output**

Use only `variant.IsActive` records for public product `stock`, `sizes`, `colors`, and `variants`.

- [ ] **Step 2: Retire omitted variants**

Replace physical `Remove` with `oldVariant.IsActive = false` and `oldVariant.Stock = 0`. If an incoming size/color matches a retired variant, reactivate and update it. Create new variants with `IsActive = true`.

- [ ] **Step 3: Block retired variants from carts and checkout**

Require `variant.IsActive` in `AddToCart`; include it in `GetCart.isAvailable`; reject inactive variants during order creation before stock deduction.

- [ ] **Step 4: Write and read order snapshots**

Assign `ProductName`, `VariantSize`, and `VariantColor` when creating each `OrderDetail`. Use those fields in buyer and admin order DTOs instead of current product and variant identity values.

- [ ] **Step 5: Run backend contracts and build**

Expected: contracts print `PASS`; build succeeds with zero errors.

---

### Task 4: Align deployment SQL and baseline

**Files:**
- Modify: `Database/Migrations/V000__initial_schema.sql`
- Create: `Database/Migrations/V003__preserve_order_history.sql`
- Modify: `Database/Seeds/TestSeed.sql`

**Interfaces:**
- Produces: identical schema for fresh databases and safe upgrades for the current database.

- [ ] **Step 1: Update the fresh baseline**

Add `ProductVariants.IsActive bit NOT NULL` with default `1`, use the final snapshot lengths/nullability on `OrderDetails`, and make both order-detail FKs `ON DELETE NO ACTION`.

- [ ] **Step 2: Add idempotent V003 migration**

Under `SET XACT_ABORT ON` and a transaction, guard on version `V003`, normalize `ProductVariants` precision/defaults, add or expand snapshot columns, backfill snapshots, throw if data cannot fit or FK targets cannot be recovered, discover and drop the two target order-detail FKs, recreate both canonical FKs with `ON DELETE NO ACTION`, and insert `V003`.

- [ ] **Step 3: Update seed order details**

Resolve the product name, size, and color and include them in the test `OrderDetails` insert.

- [ ] **Step 4: Re-run backend contracts and repository safety check**

Expected: both commands exit `0`.

---

### Task 5: Apply and verify all environment schemas

**Files:**
- No source files modified.

**Interfaces:**
- Consumes: `Database/Migrations/V003__preserve_order_history.sql`.
- Produces: aligned Development, Test, and Production schemas with no data copied between them.

- [ ] **Step 1: Inspect pre-migration schema**

Query `sys.columns`, `sys.foreign_keys`, `sys.foreign_key_columns`, and `dbo.__SchemaVersions` for the target tables and FK.

- [ ] **Step 2: Apply the EF alignment migration and V003 to all environments**

Run V003 first so legacy FK names are canonicalized, then apply the EF alignment migration against `ECommerceDB`, `ECommerceDB_Test`, and `ECommerceDB_Prod`. Do not run the test seed during this schema-only synchronization.

- [ ] **Step 3: Verify the physical schema**

Require `ProductVariants.IsActive` as non-null `bit` with default `1`; final snapshot lengths/nullability; no blank product-name snapshots; both canonical FK delete actions as `NO_ACTION`; and one `V003` schema-version row.

- [ ] **Step 4: Re-run V003 to prove idempotency**

Expected: exit code `0`, no duplicate columns or constraints, and one `V003` row.

---

### Task 6: Full verification

**Files:**
- Verify all files from Tasks 1–4.

- [ ] **Step 1: Run backend verification**

Run backend contracts and `dotnet build ECommerce.sln --no-restore --disable-build-servers -m:1 -v:minimal`.

- [ ] **Step 2: Run frontend regression verification**

Run `npm test`, `npm run lint`, and `npm run build` from `frontend`.

- [ ] **Step 3: Run repository checks**

Run the repository safety script, `git diff --check`, and `git status --short`.

- [ ] **Step 4: Report scope and evidence**

Report changed model/API/migration behavior, physical verification for all three databases, commands and outcomes, existing unrelated worktree changes, and confirm that no data was copied.
