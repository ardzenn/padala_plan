# PadalaPlan by ZENYX — OFW Remittance & Household Budget (Full-Stack PWA + Android & iOS)

PadalaPlan is a strictly local, private, offline-first TypeScript + React 19 + Vite PWA paired with a secure Express + Node SQLite backend and Capacitor native Android & iOS projects.

It is built for Overseas Filipino Workers (OFWs) sending money home and their families in the Philippines — with **zero bank or e-wallet logins required**.

## What’s Included

- **OFW Sender Dashboard + Zero-Install Family View:** Switch between multi-currency sender tracking (`USD`, `AED`, `SAR`, `SGD` → `PHP`) and a large-type, Taglish family view for parents at home.
- **Bills / Ipon / Family Allowance Split:** Interactive sliders, editable household items (Meralco, water, fiber, tuition, *ipon*, allowances), due dates, and paid toggles.
- **Live FX + Provider Comparison + Rate Alert:** Live mid-market rates with automatic offline fallback, Wise vs. Remitly vs. Taptap Send net-peso comparison, and target rate alerts.
- **SMS / Receipt Auto-Parser + AI Padala Analyzer:** Paste any Wise, Remitly, GCash, Maya, or bank SMS to parse amounts, detect high fees or weak FX spreads in exact pesos lost, auto-categorize transfers, and apply due-date-first splits — running 100% locally offline or optionally via server-side `gpt-6.3-astra`.
- **Smart Weekly Digest (English / Tagalog):** Plain-language 7-day summary with one-tap copy for Messenger or Viber.
- **Secure Multi-Device Family Sync (`server/`):**
  - `crypto.scrypt` salted password hashing + signed HTTP-only session cookies.
  - Strict row-level household isolation (`household_id`) and role permissions (`sender` vs `family`).
  - Expiring 1-time Family Invite Codes (`PADALA-XXXX`) — no password sharing.
  - Server-side AI proxy & PayMongo / Stripe subscription billing scaffolding (zero keys in frontend).
- **Built-in Help Center (`/help`):** 3-column Fern-style documentation with instant search (`⌘K`), worked SMS parser examples, and "On this page" navigation.
- **Mobile Ready (PWA + Capacitor):** Ready to install on home screens as a PWA, and pre-configured with native `android/` and `ios/` Capacitor projects (`com.zenyx.padalaplan`).
- **Personal Hosting Ready:** Includes `Dockerfile`, `render.yaml`, `railway.json`, and `docs/DEPLOY-PERSONAL.md` for private 3-minute deployment.

---

## Quick Start (Local Full-Stack)

### Requirements
- **Node.js 22.13+ or 24+** (uses Node's built-in `node:sqlite` — no native C++ compiler needed).

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment (optional for local dev)
```bash
cp .env.example .env
```
If `SESSION_SECRET` is left blank in development, the server automatically generates an ephemeral local secret and prints a reminder. Never commit `.env` or real API keys.

### 3. Run in development (hot-reload frontend + backend)
```bash
npm run dev:full
```
- Frontend (Vite): `http://localhost:5173` (proxies `/api/*` to `127.0.0.1:4331`)
- Backend (Express + SQLite): `http://127.0.0.1:4331`

### 4. Run production-style single-server build locally
```bash
npm run build
npm run build:server
npm run start:server
```
Open `http://127.0.0.1:4331` — Express serves both the built PWA (`dist/`) and the `/api/*` endpoints from one local origin.

### 5. Run automated backend security, API, and backup tests
```bash
npm test
```
This runs `npm run test:api` (including the admission fence) and `npm run test:backup`.

### 6. Issue a closed-beta admission invite (local CLI only)
```bash
ADMISSION_OPEN=true npm run admission -- generate --note "pair-1"
```
Plaintext invite codes are printed once. SQLite stores only HMAC hashes. Revoke with `npm run admission -- revoke --id <id>`.

---

## Environment Variables (`.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` / `HOST` | No | Server bind address (defaults to `127.0.0.1:4331`) |
| `PADALA_DB_PATH` / `DB_PATH` | No | SQLite database file path (defaults to `./data/padalaplan.db`, or `/data/padalaplan.db` in Docker) |
| `SESSION_SECRET` | Prod | 64-char hex secret for HMAC-signed HTTP-only session cookies |
| `ADMISSION_OPEN` | No | Fail-closed master switch. Registration and invite redemption stay closed unless this is exactly `true` |
| `ADMISSION_MAX_PAIRS` / `ADMISSION_MAX_ACCOUNTS` | No | Hard caps (defaults `30` / `60`) enforced atomically in SQLite |
| `INVITE_CODE_PEPPER` | No | Optional HMAC pepper for invite hashes (defaults to `SESSION_SECRET`) |
| `BACKUPS_ENABLED` | No | Gate 1 A3 encrypted backups. Production stays OFF unless this is exactly `true` **and** a valid owner public key is set |
| `BACKUP_OWNER_PUBLIC_KEY` / `BACKUP_DIR` / `BACKUP_RETENTION_DAYS` | No | A3 backup public key, output directory, and retention. Never put a private recovery key in env vars |
| `CORS_ORIGINS` | No | Extra allowed origins (localhost & Capacitor origins allowed by default) |
| `OPENAI_API_KEY` | No | Optional server-side key for `gpt-6.3-astra` on `POST /api/ai/analyze` (falls back to local smart engine if unset) |
| `PAYMONGO_SECRET_KEY` / `PAYMONGO_WEBHOOK_SECRET` | No | Optional PayMongo billing integration (GCash, Maya, PH cards) |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | No | Optional Stripe billing integration (international OFW cards) |

---

## PWA vs. Native Android & iOS Builds

- **Install as PWA:** Serve over HTTPS (or `localhost` for local testing), then tap **Install app** in Chrome (Android) or **Share → Add to Home Screen** in Safari (iOS).
- **Sync Capacitor Native Projects:** Whenever you edit `src/`, rebuild and sync both `android/` and `ios/`:
  ```bash
  npm run cap:sync
  ```
- See **[docs/MOBILE-RELEASE.md](./docs/MOBILE-RELEASE.md)** for step-by-step Android Studio (signed AAB/APK) and Xcode (App Store / TestFlight) release instructions.
- See **[docs/SECURITY.md](./docs/SECURITY.md)** for the full security architecture and production deployment checklist.
- See **[docs/ops/gate1-a3-recovery-custody-runbook.md](./docs/ops/gate1-a3-recovery-custody-runbook.md)** for Gate 1 A3 offline recovery-key custody and the encrypted backup/restore drill. **Production backups remain OFF by default.**
