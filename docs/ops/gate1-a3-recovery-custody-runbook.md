# Gate 1 (P0-4 / A3) — Private Recovery Custody & Encrypted Backup/Restore Drill

**Status:** scripts and runbook only.  
**Production backups remain strictly OFF** until Gate 1 A1 + A2, this offline key ceremony, and an isolated restore drill all pass.

PadalaPlan is a manual OFW remittance record-tracker (SQLite on Railway). This track adds a zero-cost (`$0`) encrypted backup path that uses Node built-in `crypto` and `node:sqlite`. There is no paid cloud KMS.

The server may hold **only** the owner **public** key. It must never hold, accept, or store the private recovery key.

---

## Locked custody decisions (24 Dec 2026)

**Dual-location offline recovery-key custody**

1. **Primary:** password manager (private recovery key + tombstone pepper).
2. **Secondary:** encrypted offline USB **or** printed paper backup.
3. **Never** store the private recovery key on Railway, in git, in `.env`, or in any server environment variable.

**Deletion model (Option A + 3A)** — restore drill enforces the backup half:

- Immediate hard delete of the live account/household (A1/A2).
- Rolling **14–30 day** encrypted backup expiry.
- Opaque **non-PII** deletion tombstone hashes replayed on restore so deleted accounts cannot resurrect from an older backup.

---

## What stays OFF

Do **not** set `BACKUPS_ENABLED=true` in Railway or any production host as part of this PR.

The backup runner fail-closes unless **both** are true:

- `BACKUPS_ENABLED` is exactly `"true"`
- a valid owner **public** key is configured (`BACKUP_OWNER_PUBLIC_KEY` or `BACKUP_OWNER_PUBLIC_KEY_FILE`)

If a private-key env var is present (`RECOVERY_PRIVATE_KEY`, `BACKUP_PRIVATE_KEY`, `BACKUP_OWNER_PRIVATE_KEY`, and the matching `*_FILE` names), the runner refuses to start.

Default documented values:

```bash
BACKUPS_ENABLED=false
BACKUP_RETENTION_DAYS=30
```

---

## 1. Local key generation (offline machine)

Work on a trusted local machine, not on Railway.

```bash
# Choose a directory outside this git repository.
node scripts/ops/generate-recovery-keypair.mjs --out-dir "$HOME/padala-offline-recovery"
node scripts/ops/generate-tombstone-pepper.mjs --out-file "$HOME/padala-offline-recovery/tombstone-pepper"
```

The keygen script refuses to write inside the repository. It creates:

| File | Sensitivity | Purpose |
| --- | --- | --- |
| `recovery-private.key` | **SECRET** | Offline restore only |
| `recovery-public.pem` / `recovery-public.spki.b64` | Public | Later server config (public key only) |
| `recovery-public.fingerprint.txt` | Public | Verify the same key is used at restore |
| `tombstone-pepper` | **SECRET** | HMAC key for opaque deletion hashes |

`.gitignore` already blocks `*.key`, `*.pem`, and `recovery-private*`.

---

## 2. Dual-location offline custody checklist

Complete every line before any future backup enablement.

- [ ] Private key generated locally; fingerprint recorded.
- [ ] **Primary:** private key + tombstone pepper stored in the founder password manager.
- [ ] **Secondary:** encrypted USB **or** printed paper copy stored in a separate physical location.
- [ ] Confirmed the private key is **not** in Railway variables, GitHub, chat, email, or this repo.
- [ ] Confirmed Railway / production env has **no** `BACKUPS_ENABLED=true`.
- [ ] Confirmed the server would receive **only** the public key, and only after Gate 1 A1+A2 pass.
- [ ] USB/paper copy can be retrieved without Railway access.
- [ ] Password-manager copy can be retrieved without the USB/paper copy.

If either location is lost, generate a **new** keypair and treat existing backups as unrecoverable. Do not “temporarily” put the private key on the server.

---

## 3. Encrypted WAL snapshot (when backups are later enabled)

The runner never `cp`s a live WAL database. It takes a consistent snapshot with SQLite `VACUUM INTO`, then encrypts with:

- ephemeral-static **X25519** ECDH
- **HKDF-SHA256**
- **AES-256-GCM**
- SHA-256 manifest of plaintext + ciphertext

```bash
# Local drill only. Production stays OFF.
export BACKUPS_ENABLED=true
export PADALA_DB_PATH=./data/padalaplan.db
export BACKUP_DIR=./backups
export BACKUP_OWNER_PUBLIC_KEY="$(cat "$HOME/padala-offline-recovery/recovery-public.spki.b64")"
export BACKUP_RETENTION_DAYS=30
# Never export the private key.
node scripts/ops/encrypted-backup.mjs
```

Outputs:

- `backups/padalaplan-<timestamp>.padala-backup` (ciphertext)
- `backups/padalaplan-<timestamp>.manifest.json` (integrity metadata, no PII)

Retention helper (safe to run while backups stay OFF):

```bash
BACKUP_DIR=./backups BACKUP_RETENTION_DAYS=30 node scripts/ops/prune-backups.mjs
```

Expired ciphertext older than the rolling window is deleted. Default window is 30 days; allowed range is 14–30.

---

## 4. Isolated restore & anti-resurrection drill

Restore into a **temporary isolated directory**, never over the live `/data/padalaplan.db`.

The private key is supplied only as a local file for this drill.

```bash
node scripts/ops/restore-drill.mjs \
  --backup ./backups/padalaplan-<timestamp>.padala-backup \
  --private-key-file "$HOME/padala-offline-recovery/recovery-private.key" \
  --tombstone-ledger ./ops-local/deletion-tombstones.json \
  --tombstone-pepper-file "$HOME/padala-offline-recovery/tombstone-pepper" \
  --target-dir /tmp/padala-restore-drill
```

The drill:

1. Decrypts with the offline private key.
2. Writes `restored.db` in the isolated target directory.
3. Replays tombstone hashes with `deletedAt` **after** the backup timestamp.
4. Hard-deletes matching households (cascade) and accounts.
5. Requires `PRAGMA integrity_check` = `ok`.

Tombstone ledger shape (opaque, non-PII):

```json
{
  "format": "padala-tombstone-v1",
  "kdf": "HMAC-SHA256",
  "entries": [
    {
      "kind": "household",
      "hash": "<64 hex chars>",
      "deletedAt": "2026-12-24T00:00:00.000Z"
    }
  ]
}
```

Hashes are `HMAC-SHA256(pepper, "household:<id>")` or `HMAC-SHA256(pepper, "account:<id>")`. The ledger must not contain emails, names, or raw ids.

A wrong private key or tampered ciphertext fails authentication and does not produce a restored database.

After the drill:

- [ ] `integrity_check` printed `ok`
- [ ] Deleted household/account from the tombstone ledger is absent
- [ ] Unrelated household data is present
- [ ] Isolated restore directory wiped
- [ ] Private key returned to offline custody
- [ ] Production `BACKUPS_ENABLED` still unset/false

---

## 5. Enablement gate (not this PR)

Production backups may be considered only after **all** of the following:

1. Gate 1 A1 (account deletion) passes.
2. Gate 1 A2 passes.
3. Offline dual-location key ceremony is complete.
4. Isolated restore drill passes, including tombstone replay.

Until then, leave production backups **strictly OFF**. This PR does not deploy, does not change Railway, and does not turn backups on.

---

## npm scripts

```bash
npm run ops:keygen -- --out-dir "$HOME/padala-offline-recovery"
npm run ops:backup
npm run ops:restore-drill -- --backup ... --private-key-file ... --target-dir ... --tombstone-ledger ... --tombstone-pepper-file ...
npm run ops:prune-backups
npm run test:backup
```

`npm run ops:backup` fail-closes unless `BACKUPS_ENABLED=true` and a public key are set in the **local drill** environment.
