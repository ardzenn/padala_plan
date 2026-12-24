import crypto from 'node:crypto'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { BackupError } from './errors.mjs'

export const TOMBSTONE_FORMAT = 'padala-tombstone-v1'

/**
 * @param {Buffer | string} pepper
 * @param {'account' | 'household'} kind
 * @param {string} id
 * @returns {string}
 */
export function tombstoneHash(pepper, kind, id) {
  const key = Buffer.isBuffer(pepper) ? pepper : Buffer.from(String(pepper), 'utf8')
  if (key.length < 16) {
    throw new BackupError('Tombstone pepper must be at least 16 bytes.', 'INVALID_TOMBSTONE_PEPPER')
  }
  return crypto.createHmac('sha256', key).update(`${kind}:${id}`, 'utf8').digest('hex')
}

/**
 * @param {string} ledgerPath
 * @returns {{ format: string, kdf: string, entries: Array<{ kind: 'account' | 'household', hash: string, deletedAt: string }> }}
 */
export function loadTombstoneLedger(ledgerPath) {
  if (!fs.existsSync(ledgerPath)) {
    throw new BackupError(`Tombstone ledger not found: ${ledgerPath}`, 'MISSING_TOMBSTONE_LEDGER')
  }

  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
  } catch {
    throw new BackupError('Tombstone ledger is not valid JSON.', 'INVALID_TOMBSTONE_LEDGER')
  }

  if (parsed?.format !== TOMBSTONE_FORMAT || !Array.isArray(parsed.entries)) {
    throw new BackupError('Tombstone ledger format is invalid.', 'INVALID_TOMBSTONE_LEDGER')
  }

  for (const entry of parsed.entries) {
    if (
      (entry.kind !== 'account' && entry.kind !== 'household') ||
      typeof entry.hash !== 'string' ||
      !/^[0-9a-f]{64}$/.test(entry.hash) ||
      typeof entry.deletedAt !== 'string'
    ) {
      throw new BackupError('Tombstone ledger contains a malformed entry.', 'INVALID_TOMBSTONE_LEDGER')
    }
    if (entry.email || entry.id || entry.householdId || entry.name || entry.displayName) {
      throw new BackupError(
        'Tombstone ledger must stay opaque and non-PII. Raw ids, emails, and names are forbidden.',
        'TOMBSTONE_PII_REJECTED',
      )
    }
  }

  return parsed
}

/**
 * @param {string} ledgerPath
 * @param {{ kind: 'account' | 'household', hash: string, deletedAt?: string }} entry
 */
export function appendTombstone(ledgerPath, entry) {
  const ledger = fs.existsSync(ledgerPath)
    ? loadTombstoneLedger(ledgerPath)
    : { format: TOMBSTONE_FORMAT, kdf: 'HMAC-SHA256', entries: [] }

  ledger.entries.push({
    kind: entry.kind,
    hash: entry.hash,
    deletedAt: entry.deletedAt ?? new Date().toISOString(),
  })
  fs.writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`, { mode: 0o600 })
}

/**
 * Load PR #6 `deletion_tombstones` rows into the A3 ledger shape.
 * Accepts legacy `user` kinds and maps them to `account`.
 *
 * @param {string} dbPath
 * @returns {{ format: string, kdf: string, entries: Array<{ kind: 'account' | 'household', hash: string, deletedAt: string }> }}
 */
export function loadTombstonesFromDatabase(dbPath) {
  if (!fs.existsSync(dbPath)) {
    throw new BackupError(`Tombstone database not found: ${dbPath}`, 'MISSING_TOMBSTONE_DB')
  }

  const db = new DatabaseSync(dbPath, { readOnly: true })
  try {
    if (!tableExists(db, 'deletion_tombstones')) {
      return { format: TOMBSTONE_FORMAT, kdf: 'HMAC-SHA256', entries: [] }
    }
    const rows = db.prepare('SELECT subject_kind, subject_hash, deleted_at FROM deletion_tombstones').all()
    const entries = []
    for (const row of rows) {
      const rawKind = String(row.subject_kind)
      const kind = rawKind === 'user' ? 'account' : rawKind
      const hash = String(row.subject_hash)
      const deletedAt = String(row.deleted_at)
      if ((kind !== 'account' && kind !== 'household') || !/^[0-9a-f]{64}$/.test(hash) || !deletedAt) {
        throw new BackupError('deletion_tombstones contains a malformed row.', 'INVALID_TOMBSTONE_LEDGER')
      }
      entries.push({ kind, hash, deletedAt })
    }
    return { format: TOMBSTONE_FORMAT, kdf: 'HMAC-SHA256', entries }
  } finally {
    db.close()
  }
}

/**
 * @param {{ entries: Array<{ kind: 'account' | 'household', hash: string, deletedAt: string }> }} left
 * @param {{ entries: Array<{ kind: 'account' | 'household', hash: string, deletedAt: string }> }} right
 */
export function mergeTombstoneLedgers(left, right) {
  const seen = new Set()
  const entries = []
  for (const entry of [...left.entries, ...right.entries]) {
    const key = `${entry.kind}:${entry.hash}:${entry.deletedAt}`
    if (seen.has(key)) continue
    seen.add(key)
    entries.push(entry)
  }
  return { format: TOMBSTONE_FORMAT, kdf: 'HMAC-SHA256', entries }
}

/**
 * Replay opaque deletion tombstones against a restored database so deleted
 * accounts/households cannot resurrect from an older encrypted backup.
 *
 * @param {string} dbPath
 * @param {{ entries: Array<{ kind: 'account' | 'household', hash: string, deletedAt: string }> }} ledger
 * @param {Buffer | string} pepper
 * @param {string} backupCreatedAt
 * @returns {{ purgedHouseholds: number, purgedAccounts: number }}
 */
export function replayTombstones(dbPath, ledger, pepper, backupCreatedAt) {
  const backupTime = new Date(backupCreatedAt).getTime()
  if (Number.isNaN(backupTime)) {
    throw new BackupError('Backup timestamp is invalid; cannot replay tombstones.', 'INVALID_MANIFEST')
  }

  const applicable = ledger.entries.filter((entry) => {
    const deletedAt = new Date(entry.deletedAt).getTime()
    return !Number.isNaN(deletedAt) && deletedAt > backupTime
  })

  const householdHashes = new Set(applicable.filter((e) => e.kind === 'household').map((e) => e.hash))
  const accountHashes = new Set(applicable.filter((e) => e.kind === 'account').map((e) => e.hash))

  const db = new DatabaseSync(dbPath)
  let purgedHouseholds = 0
  let purgedAccounts = 0

  try {
    db.exec('PRAGMA foreign_keys = ON;')

    const households = tableExists(db, 'households')
      ? db.prepare('SELECT id FROM households').all()
      : []
    for (const row of households) {
      const id = String(row.id)
      if (householdHashes.has(tombstoneHash(pepper, 'household', id))) {
        db.prepare('DELETE FROM households WHERE id = ?').run(id)
        purgedHouseholds += 1
      }
    }

    const users = tableExists(db, 'users') ? db.prepare('SELECT id, household_id FROM users').all() : []
    for (const row of users) {
      const id = String(row.id)
      if (accountHashes.has(tombstoneHash(pepper, 'account', id))) {
        db.prepare('DELETE FROM users WHERE id = ?').run(id)
        purgedAccounts += 1
        const remaining = db.prepare('SELECT COUNT(*) AS n FROM users WHERE household_id = ?').get(row.household_id)
        if (remaining && Number(remaining.n) === 0 && tableExists(db, 'households')) {
          db.prepare('DELETE FROM households WHERE id = ?').run(row.household_id)
          purgedHouseholds += 1
        }
      }
    }
  } finally {
    db.close()
  }

  return { purgedHouseholds, purgedAccounts }
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} table
 * @returns {boolean}
 */
function tableExists(db, table) {
  const row = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`).get(table)
  return Boolean(row)
}
