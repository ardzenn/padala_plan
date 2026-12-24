# Deploying PadalaPlan by ZENYX on Your Personal Hosting Account

This guide walks through deploying **PadalaPlan by ZENYX** privately on your own personal **Railway**, **Render**, or **Fly.io** account in about 3 minutes.

> **Privacy Note:** Keep this strictly on a personal hosting account and private personal repository (never a work-linked organization or shared company account).

---

## What the Container Runs

The included `Dockerfile` builds both the React PWA (`dist/`) and the Express + Node SQLite API (`dist-server/`) on **Node 24 slim**, listens on `process.env.PORT || 4331`, exposes a health check at `GET /api/health`, and stores your SQLite database at `/data/padalaplan.db` (via `PADALA_DB_PATH`).

### Required Environment Variables
| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `4331` *(or the port assigned by your host)* |
| `PADALA_DB_PATH` | `/data/padalaplan.db` |
| `SESSION_SECRET` | A random 64-character hex string (e.g. `openssl rand -hex 32`) |

*(Optional)* Add `OPENAI_API_KEY`, `PAYMONGO_SECRET_KEY`, or `STRIPE_SECRET_KEY` later if you enable cloud AI analysis or live billing.

**Backups:** leave `BACKUPS_ENABLED` unset or `false`. Do not put a private recovery key in Railway variables. Gate 1 A3 custody and restore drill: [docs/ops/gate1-a3-recovery-custody-runbook.md](./ops/gate1-a3-recovery-custody-runbook.md).

---

## Option A — Railway (Fastest, ~3 minutes)

1. Create a **private** repo on your personal GitHub account and push this project, **or** install the Railway CLI (`npm i -g @railway/cli`) and run `railway login` with your personal account.
2. In Railway, click **New Project → Deploy from GitHub repo** (or run `railway init && railway up` locally). Railway automatically detects `railway.json` and `Dockerfile`.
3. In your Railway service → **Volumes**, click **Add Volume** and mount it at `/data`.
4. In **Variables**, add:
   - `NODE_ENV=production`
   - `PADALA_DB_PATH=/data/padalaplan.db`
   - `SESSION_SECRET=<64-char random hex>`
5. In **Settings → Networking**, click **Generate Domain** (or attach your custom ZENYX domain, e.g. `padalaplan.zenyx.app`).
6. Open your HTTPS URL — PadalaPlan and its built-in Help Center (`/help`) are live!

---

## Option B — Render (1-Click Blueprint via `render.yaml`)

1. Push this project to a **private** repo on your personal GitHub account.
2. Log in to your personal [Render](https://render.com) dashboard → **New → Blueprint**.
3. Select your private repo. Render reads `render.yaml`, automatically provisions the `/data` persistent disk, sets `PADALA_DB_PATH=/data/padalaplan.db`, and generates a strong `SESSION_SECRET`.
4. Click **Apply** and wait ~2 minutes for the Docker build to finish.

---

## Option C — Fly.io (CLI)

```bash
fly launch --no-deploy --name padalaplan-zenyx
fly volumes create padalaplan_data --size 1 --region sin
fly secrets set NODE_ENV=production PADALA_DB_PATH=/data/padalaplan.db SESSION_SECRET="$(openssl rand -hex 32)"
# Add [mounts] source = "padalaplan_data" destination = "/data" to fly.toml
fly deploy
```

---

*© 2026 ZENYX. Built private-first — zero bank logins required.*
