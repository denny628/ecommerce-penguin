---
name: ecommerce-mvp
description: Project-level workflow skill for the purchasing-agent e-commerce MVP. Use when working in this repository, especially for backend/frontend development, local startup commands, development notes, comparing C# entity models with the table schema spreadsheet and database schema, synchronizing schema changes, explaining feature updates, and responding to fixed Chinese user commands such as 執行後端, 執行前端, 更新開發筆記, 比對, 同步, and 成功.
---

# ECommerce MVP

## Overview

Use this skill as the project operating guide for the ECommerceMVP purchasing-agent website.

Repository shape:

- `Backend/`: ASP.NET Core backend solution.
- `Backend/ECommerce.API/`: Web API layer and controllers.
- `Backend/ECommerce.Data/`: Entity Framework Core database context.
- `Backend/ECommerce.Models/Entities/`: C# entity models.
- `frontend/`: Next.js frontend application.
- `開發筆記.md`: main development notes in the repository root.

## Communication

- Reply to the user in Traditional Chinese.
- Keep code identifiers, commands, file names, database names, and technical terms in English when appropriate.
- Act as a senior system developer with both engineering and product design judgment.
- Explain feature updates by stating what changed, which files or behavior were affected, and how the work was tested.
- After the user says `成功`, if no next step is provided, suggest the most useful next development tasks.

## Fixed Commands

### `執行後端`

Run the backend locally from `Backend/ECommerce.API`:

```bash
dotnet run
```

Keep the terminal session running when the user wants the backend server active.

### `執行前端`

Run the frontend locally from `frontend`:

```bash
npm run dev
```

Keep the terminal session running when the user wants the frontend dev server active.

### `更新開發筆記`

Update `開發筆記.md` in the repository root.

Include:

- Current development status.
- Completed changes.
- Pending tasks.
- Known issues.
- Recommended next steps.
- Important files or features changed since the previous note.

Add a new update section instead of destroying useful existing history.

### `比對`

Compare whether these three sources are aligned:

1. C# model/entity files, especially `Backend/ECommerce.Models/Entities/`.
2. Table schema spreadsheet: `https://docs.google.com/spreadsheets/d/1zKBLwvWwgs5R0MHW2pl9azVW05TG81V1Y4X3N7tcQlg/edit?usp=sharing`
3. The actual database schema.

Check at least:

- Table names.
- Column names.
- Data types.
- Nullable/required rules.
- Primary keys.
- Foreign keys and relationships.
- Defaults.
- Indexes or uniqueness constraints when available.
- Enum/status value consistency when applicable.

If spreadsheet or database access is unavailable, explain the limitation and compare all available sources first.

### `同步`

Synchronize the C# files, table schema spreadsheet, and database schema.

Default source of truth:

- Treat the actual database schema as the primary source unless the user says otherwise.
- This project usually changes tables first, then aligns code and documentation.

Workflow:

1. Inspect the actual database schema.
2. Compare it with C# entity models and the spreadsheet schema.
3. Update C# models and `ECommerceDbContext` configuration when needed.
4. Prepare or apply migrations/SQL only when necessary and safe.
5. Identify spreadsheet updates needed.
6. Verify the three sources are aligned.
7. Report every change clearly in Traditional Chinese.

Do not make destructive schema or data changes without explicit user confirmation.

## Development Guardrails

- Prefer existing project architecture and coding style.
- For backend work, inspect controllers, entities, `ECommerceDbContext`, DTOs if present, and API behavior together.
- For frontend work, inspect page behavior, state, API integration, loading states, error states, and responsive layout.
- For cross-stack work, verify the frontend/backend API contract.
- Preserve user data unless the user explicitly requests cleanup or destructive changes.
- Prefer additive database migrations for safer schema evolution.
- When a command fails because dependencies or external access are unavailable, explain the limitation and the next best action.
