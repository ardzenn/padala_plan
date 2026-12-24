# PadalaPlan by ZENYX — Security Architecture & Production Checklist

## 1. Threat Model & Design Principles

PadalaPlan is designed around **bank-free privacy**:
- Users **never** enter Wise, Remitly, GCash, Maya, or bank passwords.
- Local Offline Mode works completely on-device without creating an account.
- When multi-device sync is enabled, all secrets stay strictly on the server (`server/`), never inside the browser bundle (`dist/`).

---

## 2. Implemented Backend Controls (`server/`)

### Password Hashing (`server/security.ts`)
- Every password is hashed with Node's built-in `crypto.scryptSync(password, salt, 64)` using a unique 16-byte random salt per user (`crypto.randomBytes(16)`).
- Login verification compares derived keys with `crypto.timingSafeEqual` to prevent timing side-channel attacks.

### Session Management
- Sessions are issued as HMAC-SHA256 signed tokens stored in an **`HttpOnly; SameSite=Lax; Path=/`** cookie (`padala_session`), inaccessible to client-side JavaScript.
- In production (`NODE_ENV=production`), the `Secure` attribute is automatically enabled so cookies travel only over HTTPS.
- `SESSION_SECRET` is loaded from the server environment (with an ephemeral dev fallback + warning when unset locally).

### Household Row-Level Isolation & Role Permissions
- Every OFW Sender owns a unique `household_id`.
- Every database query for remittances, bills, invites, and household state filters explicitly by `household_id = req.user.householdId`.
- Cross-household requests (e.g. `GET /api/households/:otherId/state`, `PATCH /api/bills/:otherBillId`, `DELETE /api/remittances/:otherId`) return `403 Forbidden` or `404 Not Found`.
- **One-Time Family Invite Codes:** Senders generate expiring 24-hour codes (`PADALA-XXXX`). Only an HMAC-SHA256 hash is stored in SQLite. Redeeming a code via `POST /api/auth/join-family` creates a dedicated `family`-role account with its own password and marks the code permanently used.
- **Authenticated Admission Fence:** `ADMISSION_OPEN` defaults to closed. New household registration requires a single-use hashed admission invite (`ADMIT-…`) issued by the local CLI (`npm run admission -- generate`). Caps default to 30 household pairs / 60 accounts and are enforced inside `BEGIN IMMEDIATE` transactions. There is no unauthenticated admin HTTP endpoint.
- **Role Boundaries:**
  - `sender`: full control over remittances, budget split, bills, FX alerts, invites, and billing checkout.
  - `family`: read access to household padala/split/digest and permission to toggle bill `paid` status only. Attempting to edit bill amounts/names, FX alerts, or billing returns `403 Forbidden`.

### HTTP & API Hardening
- **Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and a restrictive `Content-Security-Policy`.
- **Strict CORS Allowlist:** Only explicit localhost and Capacitor origins (`capacitor://localhost`, `http://localhost`, `https://localhost`, plus `CORS_ORIGINS`) receive CORS headers — no wildcard `*`.
- **Input Validation & Size Limits:** Express JSON body limit capped at `100kb`, and every request payload is validated with `zod` schemas before touching SQLite.
- **Auth Rate Limiting:** In-memory per-IP rate limiter protects `/api/auth/register`, `/api/auth/login`, `/api/auth/join-family`, and `/api/household/invite`, returning `429 Too Many Requests` with `Retry-After`.

---

## 3. Production Deployment Checklist

Before hosting PadalaPlan publicly for real paying users:

1. **HTTPS / TLS Termination:** Serve behind a reverse proxy (Cloudflare, Caddy, Nginx, or managed PaaS) enforcing HTTPS and HSTS, and set `NODE_ENV=production` so session cookies include `Secure`.
2. **Persistent `SESSION_SECRET`:** Generate a cryptographically random 64-character hex secret and store it in your host's secret manager (never in git).
3. **Database Upgrade (SQLite → PostgreSQL):**
   - SQLite (WAL mode) is great for local use and small single-node deployments.
   - For multi-instance production hosting, migrate the 5 tables (`households`, `users`, `remittances`, `bills`, `invite_codes`) to managed PostgreSQL (e.g. Supabase, Neon, or RDS) with automated encrypted backups and Postgres Row-Level Security (RLS) policies mirroring `household_id`.
4. **Distributed Rate Limiting:** Replace the in-memory auth rate limiter with a Redis-backed limiter if running multiple backend replicas.
5. **Live Billing Webhooks (PayMongo / Stripe):**
   - Set `PAYMONGO_SECRET_KEY` + `PAYMONGO_WEBHOOK_SECRET` (or `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`).
   - `POST /api/billing/webhook` already captures the raw request body and verifies HMAC-SHA256 signatures with `crypto.timingSafeEqual`; wire the verified event handler to update `households.plan` idempotently on `subscription.activated` / `invoice.paid`.
6. **Observability & Audit Logs:** Add structured logging (redacting cookies, passwords, and tokens) and error monitoring (e.g. Sentry).
7. **Encrypted backups (Gate 1 A3) stay OFF until the enablement gate passes.** Recovery uses dual-location offline custody (password manager + encrypted USB/paper). The server may hold only the owner public key. See [docs/ops/gate1-a3-recovery-custody-runbook.md](./ops/gate1-a3-recovery-custody-runbook.md).
