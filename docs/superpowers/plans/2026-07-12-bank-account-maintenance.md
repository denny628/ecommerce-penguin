# Bank Account Maintenance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add secure single-account bank maintenance, expose the latest account to unpaid buyers, and synchronize code, SQL Server, and the schema spreadsheet.

**Architecture:** Store public bank metadata in plaintext and Data Protection ciphertext for account holder/name in a singleton `BankAccountSettings` row. A focused service owns normalization, encryption, persistence, and response mapping; Admin and Order controllers consume that service. The frontend adds one Admin form and reuses the buyer order response's root-level latest account.

**Tech Stack:** .NET 8, ASP.NET Core Data Protection, EF Core 8, SQL Server, Next.js 16, React 19, Node test runner, Google Sheets.

## Global Constraints

- Exactly one row is permitted and its primary key is `1`.
- Admin GET returns the decrypted full account number and must set `Cache-Control: no-store`.
- `AccountNameEncrypted` and `AccountNumberEncrypted` are the only encrypted columns.
- Bank code is exactly three digits; normalized account number is 6–16 digits.
- `待付款` and `確認中` orders use the latest account; no bank snapshot is stored on orders.
- Database, Entity/DbContext/migrations, versioned SQL, and Google Sheets schema must be synchronized.

---

### Task 1: Domain model, validation, and encryption

**Files:**
- Create: `Backend/ECommerce.Models/Entities/BankAccountSetting.cs`
- Create: `Backend/ECommerce.API/Services/BankAccountService.cs`
- Modify: `Backend/ECommerce.Data/ECommerceDbContext.cs`
- Modify: `Backend/ECommerce.API/Program.cs`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Produces: `BankAccountDto`, `UpdateBankAccountRequest`, `IBankAccountService.GetAsync`, `IBankAccountService.UpsertAsync`, and `BankAccountValidation.Normalize`.
- Consumes: `ECommerceDbContext`, `IDataProtectionProvider`, authenticated Admin user id.

- [ ] Add failing contract checks for the entity fields, singleton table mapping, normalization cases, and ciphertext round trip.
- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests` and confirm the new checks fail because the types do not exist.
- [ ] Implement the entity, explicit EF mapping/check constraints, validator, protector, and service. Register the service in `Program.cs`.
- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests` and confirm all checks pass.

### Task 2: Admin and buyer API contracts

**Files:**
- Modify: `Backend/ECommerce.API/Controllers/AdminController.cs`
- Modify: `Backend/ECommerce.API/Controllers/OrderController.cs`
- Modify: `Backend/ECommerce.API/Services/DeploymentOptions.cs`
- Modify: `Backend/ECommerce.API/Program.cs`
- Modify: `Backend/ECommerce.API/appsettings.json`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: `IBankAccountService` from Task 1.
- Produces: `GET/PUT api/admin/bank-account`, database-backed `POST api/orders` response, and root-level `bankAccount` on `GET api/orders/my`.

- [ ] Add failing reflection/source contract checks for both Admin routes, no-store response handling, removed `PaymentOptions`, and buyer response integration.
- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests` and confirm route/integration checks fail.
- [ ] Add Admin GET/PUT endpoints, validate JWT Admin id, and return full decrypted values without logging them.
- [ ] Replace `PaymentOptions` in `OrderController` with `IBankAccountService`; load the latest account for create-order and unpaid order history responses.
- [ ] Remove `Payment__*` startup requirements and obsolete configuration classes/JSON section.
- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests` and confirm all contract checks pass.

### Task 3: Admin and buyer frontend

**Files:**
- Create: `frontend/app/admin/bank-account/bankAccountForm.mjs`
- Create: `frontend/app/admin/bank-account/bankAccountForm.test.mjs`
- Create: `frontend/app/admin/bank-account/page.tsx`
- Modify: `frontend/app/admin/layout.tsx`
- Create: `frontend/app/profile/orders/bankAccountPresentation.mjs`
- Create: `frontend/app/profile/orders/bankAccountPresentation.test.mjs`
- Modify: `frontend/app/profile/orders/page.tsx`

**Interfaces:**
- Consumes: Admin and buyer API JSON from Task 2.
- Produces: `normalizeAccountNumber`, `validateBankAccountForm`, `shouldShowBankAccount` and responsive Admin/buyer UI.

- [ ] Write Node tests covering whitespace/hyphen normalization, invalid bank codes, 6/16-digit bounds, and only `待付款`/`確認中` display.
- [ ] Run `npm test --prefix frontend` and confirm the new tests fail because helper modules do not exist.
- [ ] Implement the minimal pure helpers and rerun `npm test --prefix frontend` until they pass.
- [ ] Implement `/admin/bank-account` with no-store reads, full account edit, loading/error/saving/empty states, then add the sidebar item.
- [ ] Parse response root `bankAccount` in buyer orders and display the latest data only for eligible cards.
- [ ] Run `npm test --prefix frontend` and confirm all frontend tests pass.

### Task 4: Versioned schemas and production synchronization

**Files:**
- Create: `Backend/ECommerce.Data/Migrations/20260712120000_AddBankAccountSettings.cs`
- Create: `Backend/ECommerce.Data/Migrations/20260712120000_AddBankAccountSettings.Designer.cs`
- Modify: `Backend/ECommerce.Data/Migrations/ECommerceDbContextModelSnapshot.cs`
- Create: `Database/Migrations/V002__bank_account_settings.sql`
- Test: `Backend/ECommerce.API.Tests/Program.cs`

**Interfaces:**
- Consumes: exact mapping from Task 1.
- Produces: matching EF/SQL schemas and a live `BankAccountSettings` table.

- [ ] Add failing contract checks that V002 contains the table, singleton/bank-code checks, and Users foreign key.
- [ ] Generate the EF migration from `Backend/ECommerce.Data` and inspect it against the entity mapping.
- [ ] Write idempotent V002 SQL using `IF OBJECT_ID(...) IS NULL`, named constraints, and `ON DELETE NO ACTION`.
- [ ] Run the backend contract tests and `dotnet build Backend/ECommerce.sln`.
- [ ] Apply V002 to `ECommerceDB` with `tsql` and verify table columns, nullability, PK, checks, and FK through `sys` catalog queries.
- [ ] Add the `銀行帳戶設定 (BankAccountSettings)` Google Sheets tab with the five existing schema columns and seven field rows.
- [ ] Re-read the new tab cells and verify every field/type/constraint matches SQL Server and C#.

### Task 5: Full verification and handoff

**Files:**
- Modify only files required to fix verification failures caused by this feature.

**Interfaces:**
- Consumes: completed Tasks 1–4.
- Produces: evidence that all local builds/tests and all three schema sources agree.

- [ ] Run `dotnet run --project Backend/ECommerce.API.Tests` and require exit code 0.
- [ ] Run `dotnet build Backend/ECommerce.sln` and require zero errors.
- [ ] Run `npm test --prefix frontend` and require zero failures.
- [ ] Run `npm run build --prefix frontend` and require a successful production build.
- [ ] Query the live database schema once more and re-read the Google Sheets tab.
- [ ] Confirm no plaintext bank account value appears in Entity fields, migrations, SQL scripts, logs, appsettings, or committed files.
