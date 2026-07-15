# IIS Test / Production Runbook

## 1. Server prerequisites

- Install the .NET 8 Hosting Bundle, Node.js 24, IIS URL Rewrite, ARR, `sqlcmd`, Git, and PowerShell 7.
- Keep SQL Server bound to the private network only. Do not expose port 1433 to the Internet.
- Use a Private GitHub Repository and register the runner as a Windows Service.
- Add runner labels `ecom-test` and `ecom-production`. A single machine may carry both labels, but each GitHub Environment must have its own variables and secrets.

## 2. Sites and services

Create two API Sites and App Pools:

| Environment | IIS API Site | Database | Frontend Service | Frontend port |
|---|---|---|---|---|
| Test | `ECommerce-API-Test` | `ECommerceDB_Test` | `ECommerce-Frontend-Test` | `3011` |
| Production | `ECommerce-API-Prod` | `ECommerceDB_Prod` | `ECommerce-Frontend-Prod` | `3010` |

Point each API Site to `<DEPLOY_ROOT>\api-current`. Configure each frontend Windows Service to run `node server.js` with its working directory set to `<DEPLOY_ROOT>\frontend-current`; set `HOSTNAME=127.0.0.1` and the port above. IIS frontend Sites reverse proxy to the matching local port.

Keep `DataProtection__KeysPath` outside every release directory, use a different directory for Test and Production, and grant write access only to the matching App Pool identity. Losing these keys invalidates login cookies and prevents existing encrypted bank account values from being decrypted.

Recommended bindings:

- Production: `shop.<domain>` and `api.shop.<domain>`.
- Test: `test.shop.<domain>` and `api-test.shop.<domain>`.

Use IIS HTTPS certificates or Cloudflare Tunnel. Only IIS/Tunnel entry points may be publicly reachable.

## 3. IIS API environment variables

Configure these separately on the Test and Production App Pools. Never add their values to `web.config` in Git:

```text
ASPNETCORE_ENVIRONMENT=Staging|Production
ConnectionStrings__DefaultConnection
Jwt__Key
Jwt__Issuer
Jwt__Audience
GoogleAuth__ClientId
Cors__AllowedOrigins__0
App__PublicBaseUrl
DataProtection__KeysPath
OrderNotificationEmail__Enabled
OrderNotificationEmail__Recipient
OrderNotificationEmail__From
OrderNotificationEmail__FromName
OrderNotificationEmail__Host
OrderNotificationEmail__Port
OrderNotificationEmail__UserName
OrderNotificationEmail__Password
OrderNotificationEmail__EnableSsl
Storage__Endpoint
Storage__Bucket
Storage__AccessKey
Storage__SecretKey
Storage__ProductPrefix
Storage__PaymentProofPrefix
```

Use a private S3-compatible bucket. Product images are exposed only through `/api/media/products/...`; payment proofs are exposed only through the authorized order endpoint. Test and Production must use different buckets or prefixes.

## 4. Database initialization

Keep the existing `ECommerceDB` unchanged. Create empty `ECommerceDB_Test` and `ECommerceDB_Prod` databases, then run `scripts/database/Invoke-Migrations.ps1` against each. `V000` creates the complete baseline schema and `V001` records the post-baseline compatibility changes.

Do not run `V000` against an existing database that already contains the tables. Existing databases require a schema comparison and explicit baseline record first. Production deployment always creates a `COPY_ONLY, CHECKSUM` backup before applying migrations.

Only approved catalog/category/tag data may be copied to Production. Do not copy users, carts, orders, payment data, or payment screenshots from Local/Test.

## 5. GitHub configuration

Create GitHub Environments `test` and `production`. Add required reviewers to `production`.

Secrets:

```text
DB_SERVER
DB_USERNAME
DB_PASSWORD
```

Variables:

```text
API_BASE_URL
FRONTEND_BASE_URL
GOOGLE_CLIENT_ID
ECPAY_MERCHANT_ID
ECPAY_ENVIRONMENT
DEPLOY_ROOT
DB_BACKUP_DIRECTORY
```

`develop` deploys Test. `main` deploys Production after the Environment approval. Protect `main`, require a Pull Request and a passing `CI / verify` check, and block force pushes.

## 6. External console setup

- Google OAuth: register the exact Test and Production frontend origins. This project uses Google ID token verification and does not need the downloaded OAuth Client Secret JSON.
- ECPay: use stage values only in Test and the approved Production Merchant ID in Production.
- Object storage: create Test/Production credentials limited to their own bucket or prefix.
- Bank account: sign in as an authorized back-office user and maintain it through `/admin/bank-account`; it is encrypted in the environment database.
- Cloudflare Tunnel, when used: map the four public hostnames only to IIS HTTPS bindings.

## 7. Release and rollback

The deploy script copies artifacts to `releases\<git-sha>`, switches the `api-current` and `frontend-current` junctions, starts IIS/Windows Service, and checks `/health/ready`. A failed health check restores the previous junction targets.

After a successful Production release, create a semantic tag such as `v1.0.0`. Keep at least the previous release directory and the matching database backup until the next release is verified.

## 8. Acceptance checklist

- HTTPS redirect and HSTS work; Swagger and `/api/test/db-check` are unavailable in Production.
- Test and Production CORS allow only their matching frontend origin.
- Google login creates an `HttpOnly`, `Secure`, `SameSite=Strict` session cookie.
- Buyer, Seller, and anonymous users receive 401/403 from Admin endpoints.
- Payment proof for another buyer returns 403 and direct `/uploads/payment-proofs/...` returns 404.
- Product upload rejects files over 5 MB and files whose content does not match jpg/png/webp signatures.
- Order creation returns configured bank information and never placeholder values.
- Database backup, migration, ready health check, rollback, SMTP, ECPay and object storage are verified.
