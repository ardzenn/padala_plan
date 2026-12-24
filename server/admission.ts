import crypto from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

export const DEFAULT_ADMISSION_MAX_PAIRS = 30
export const DEFAULT_ADMISSION_MAX_ACCOUNTS = 60
export const ADMISSION_MAX_PAIRS_CEILING = 500
export const ADMISSION_MAX_ACCOUNTS_CEILING = 1000
export const DEFAULT_ADMISSION_INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000

export const ADMISSION_CLOSED_MESSAGE = 'New account registration is currently closed.'
export const ADMISSION_INVITE_INVALID_MESSAGE = 'Invite code is invalid, expired, or already used.'
export const ADMISSION_PAIR_CAP_MESSAGE = 'New household registration is currently unavailable.'
export const ADMISSION_ACCOUNT_CAP_MESSAGE = 'New account registration is currently unavailable.'
export const ADMISSION_INVITE_REQUIRED_MESSAGE = 'An admission invite code is required to create a household.'

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export interface AdmissionInviteRow {
  id: string
  code_hash: string
  created_at: string
  expires_at: string
  revoked_at: string | null
  used_at: string | null
  used_by_household_id: string | null
  note: string | null
}

export interface FamilyInviteRow {
  id: string
  code_hash: string
  household_id: string
  created_by: string
  expires_at: string
  used_at: string | null
  used_by: string | null
  revoked_at: string | null
}

export class AdmissionError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'AdmissionError'
    this.status = status
  }
}

/** Fail-closed: only the exact string "true" opens admission. */
export function parseAdmissionOpen(raw: string | undefined): boolean {
  return raw === 'true'
}

export function clampPositiveInt(
  raw: string | number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return fallback
  const truncated = Math.trunc(n)
  if (truncated < min) return min
  if (truncated > max) return max
  return truncated
}

export function normalizeInviteCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export function hashInviteCode(code: string, pepper: string): string {
  return crypto.createHmac('sha256', pepper).update(normalizeInviteCode(code)).digest('hex')
}

export function generateAdmissionInviteCode(): string {
  const bytes = crypto.randomBytes(10)
  let suffix = ''
  for (let i = 0; i < 10; i++) {
    suffix += INVITE_ALPHABET[bytes[i]! % INVITE_ALPHABET.length]
  }
  return 'ADMIT-' + suffix
}

export function withImmediateTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // Transaction may already have been rolled back.
    }
    throw err
  }
}

export function countHouseholds(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) AS n FROM households').get() as { n: number }
  return Number(row?.n ?? 0)
}

export function countAccounts(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }
  return Number(row?.n ?? 0)
}

export function assertAdmissionOpen(admissionOpen: boolean): void {
  if (!admissionOpen) {
    throw new AdmissionError(403, ADMISSION_CLOSED_MESSAGE)
  }
}

export function assertPairCapacity(db: DatabaseSync, maxPairs: number): void {
  if (countHouseholds(db) >= maxPairs) {
    throw new AdmissionError(403, ADMISSION_PAIR_CAP_MESSAGE)
  }
}

export function assertAccountCapacity(db: DatabaseSync, maxAccounts: number): void {
  if (countAccounts(db) >= maxAccounts) {
    throw new AdmissionError(403, ADMISSION_ACCOUNT_CAP_MESSAGE)
  }
}

function inviteIsRedeemable(
  row: { expires_at: string; revoked_at: string | null; used_at: string | null } | undefined,
  nowIso: string,
): boolean {
  if (!row) return false
  if (row.used_at !== null) return false
  if (row.revoked_at !== null) return false
  if (row.expires_at <= nowIso) return false
  return true
}

export function lookupAdmissionInvite(
  db: DatabaseSync,
  code: string,
  pepper: string,
): AdmissionInviteRow | undefined {
  const hash = hashInviteCode(code, pepper)
  return db.prepare('SELECT * FROM admission_invites WHERE code_hash = ?').get(hash) as
    | AdmissionInviteRow
    | undefined
}

export function lookupFamilyInvite(
  db: DatabaseSync,
  code: string,
  pepper: string,
): FamilyInviteRow | undefined {
  const hash = hashInviteCode(code, pepper)
  return db.prepare('SELECT * FROM invite_codes WHERE code_hash = ?').get(hash) as FamilyInviteRow | undefined
}

export function requireRedeemableAdmissionInvite(
  db: DatabaseSync,
  code: string | undefined,
  pepper: string,
  nowIso: string,
): AdmissionInviteRow {
  if (!code || !normalizeInviteCode(code)) {
    throw new AdmissionError(400, ADMISSION_INVITE_REQUIRED_MESSAGE)
  }
  const row = lookupAdmissionInvite(db, code, pepper)
  if (!inviteIsRedeemable(row, nowIso) || !row) {
    throw new AdmissionError(400, ADMISSION_INVITE_INVALID_MESSAGE)
  }
  return row
}

export function requireRedeemableFamilyInvite(
  db: DatabaseSync,
  code: string,
  pepper: string,
  nowIso: string,
): FamilyInviteRow {
  const row = lookupFamilyInvite(db, code, pepper)
  if (!inviteIsRedeemable(row, nowIso) || !row) {
    throw new AdmissionError(400, ADMISSION_INVITE_INVALID_MESSAGE)
  }
  return row
}

export function consumeAdmissionInvite(
  db: DatabaseSync,
  inviteId: string,
  householdId: string,
  nowIso: string,
): void {
  const result = db
    .prepare(
      `UPDATE admission_invites
       SET used_at = ?, used_by_household_id = ?
       WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?`,
    )
    .run(nowIso, householdId, inviteId, nowIso)
  if (Number(result.changes) !== 1) {
    throw new AdmissionError(400, ADMISSION_INVITE_INVALID_MESSAGE)
  }
}

export function consumeFamilyInvite(
  db: DatabaseSync,
  inviteId: string,
  userId: string,
  nowIso: string,
): void {
  const result = db
    .prepare(
      `UPDATE invite_codes
       SET used_at = ?, used_by = ?
       WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?`,
    )
    .run(nowIso, userId, inviteId, nowIso)
  if (Number(result.changes) !== 1) {
    throw new AdmissionError(400, ADMISSION_INVITE_INVALID_MESSAGE)
  }
}

export function createAdmissionInvite(
  db: DatabaseSync,
  pepper: string,
  opts: { ttlMs?: number; note?: string | null; now?: Date } = {},
): { id: string; code: string; expiresAt: string } {
  const now = opts.now ?? new Date()
  const ttlMs = opts.ttlMs ?? DEFAULT_ADMISSION_INVITE_TTL_MS
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString()
  const createdAt = now.toISOString()

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateAdmissionInviteCode()
    const codeHash = hashInviteCode(code, pepper)
    const existing = db.prepare('SELECT id FROM admission_invites WHERE code_hash = ?').get(codeHash)
    if (existing) continue
    const id = 'adm-' + crypto.randomUUID()
    db.prepare(
      `INSERT INTO admission_invites (id, code_hash, created_at, expires_at, revoked_at, used_at, used_by_household_id, note)
       VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?)`,
    ).run(id, codeHash, createdAt, expiresAt, opts.note ?? null)
    return { id, code, expiresAt }
  }
  throw new Error('Could not allocate a unique admission invite code')
}

export function revokeAdmissionInvite(
  db: DatabaseSync,
  pepper: string,
  target: { id?: string; code?: string },
  now: Date = new Date(),
): boolean {
  const nowIso = now.toISOString()
  if (target.id) {
    const result = db
      .prepare('UPDATE admission_invites SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL AND used_at IS NULL')
      .run(nowIso, target.id)
    return Number(result.changes) === 1
  }
  if (target.code) {
    const hash = hashInviteCode(target.code, pepper)
    const result = db
      .prepare(
        'UPDATE admission_invites SET revoked_at = ? WHERE code_hash = ? AND revoked_at IS NULL AND used_at IS NULL',
      )
      .run(nowIso, hash)
    return Number(result.changes) === 1
  }
  return false
}

export function listAdmissionInvites(db: DatabaseSync): Array<{
  id: string
  createdAt: string
  expiresAt: string
  revokedAt: string | null
  usedAt: string | null
  usedByHouseholdId: string | null
  note: string | null
  status: 'active' | 'used' | 'revoked' | 'expired'
}> {
  const nowIso = new Date().toISOString()
  const rows = db
    .prepare(
      `SELECT id, created_at, expires_at, revoked_at, used_at, used_by_household_id, note
       FROM admission_invites ORDER BY created_at DESC`,
    )
    .all() as Array<{
    id: string
    created_at: string
    expires_at: string
    revoked_at: string | null
    used_at: string | null
    used_by_household_id: string | null
    note: string | null
  }>

  return rows.map((row) => {
    let status: 'active' | 'used' | 'revoked' | 'expired' = 'active'
    if (row.used_at) status = 'used'
    else if (row.revoked_at) status = 'revoked'
    else if (row.expires_at <= nowIso) status = 'expired'
    return {
      id: row.id,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      usedAt: row.used_at,
      usedByHouseholdId: row.used_by_household_id,
      note: row.note,
      status,
    }
  })
}

export function insertFamilyInvite(
  db: DatabaseSync,
  pepper: string,
  input: { householdId: string; createdBy: string; code: string; expiresAt: string },
): { id: string } {
  const id = 'inv-' + crypto.randomUUID()
  db.prepare(
    `INSERT INTO invite_codes (id, code_hash, household_id, created_by, expires_at, used_at, used_by, revoked_at)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL)`,
  ).run(id, hashInviteCode(input.code, pepper), input.householdId, input.createdBy, input.expiresAt)
  return { id }
}

export function familyInviteHashExists(db: DatabaseSync, pepper: string, code: string): boolean {
  const row = db.prepare('SELECT id FROM invite_codes WHERE code_hash = ?').get(hashInviteCode(code, pepper))
  return Boolean(row)
}

export function listActiveFamilyInvites(
  db: DatabaseSync,
  householdId: string,
  nowIso: string,
): Array<{ id: string; expiresAt: string }> {
  const rows = db
    .prepare(
      `SELECT id, expires_at FROM invite_codes
       WHERE household_id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?
       ORDER BY expires_at DESC LIMIT 5`,
    )
    .all(householdId, nowIso) as Array<{ id: string; expires_at: string }>
  return rows.map((row) => ({ id: row.id, expiresAt: row.expires_at }))
}
