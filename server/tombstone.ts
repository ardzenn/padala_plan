import crypto from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { TOMBSTONE_RETENTION_DAYS } from './legalConfig.ts'

export type TombstoneKind = 'account' | 'household'

export interface TombstoneRow {
  id: string
  subject_kind: TombstoneKind
  subject_hash: string
  deleted_at: string
  expires_at: string
}

/**
 * Salted/keyed non-PII hash aligned with scripts/ops/lib/tombstones.mjs.
 * Input is an opaque internal id, never email, name, phone, or amounts.
 * HMAC-SHA256(pepper, `${kind}:${id}`) so restore-drill can replay these rows.
 */
export function hashTombstoneSubject(secret: string, kind: TombstoneKind, opaqueId: string): string {
  return crypto.createHmac('sha256', secret).update(`${kind}:${opaqueId}`).digest('hex')
}

export function tombstoneExpiryIso(from = new Date()): string {
  return new Date(from.getTime() + TOMBSTONE_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
}

export function purgeExpiredTombstones(db: DatabaseSync, nowIso = new Date().toISOString()): void {
  db.prepare('DELETE FROM deletion_tombstones WHERE expires_at <= ?').run(nowIso)
}

export function insertTombstone(
  db: DatabaseSync,
  secret: string,
  kind: TombstoneKind,
  opaqueId: string,
  deletedAt = new Date().toISOString(),
): TombstoneRow {
  const row: TombstoneRow = {
    id: 'tmb-' + crypto.randomUUID(),
    subject_kind: kind,
    subject_hash: hashTombstoneSubject(secret, kind, opaqueId),
    deleted_at: deletedAt,
    expires_at: tombstoneExpiryIso(new Date(deletedAt)),
  }
  db.prepare(
    `INSERT INTO deletion_tombstones (id, subject_kind, subject_hash, deleted_at, expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(subject_kind, subject_hash) DO UPDATE SET deleted_at = excluded.deleted_at, expires_at = excluded.expires_at`,
  ).run(row.id, row.subject_kind, row.subject_hash, row.deleted_at, row.expires_at)
  return row
}

export function findTombstone(db: DatabaseSync, secret: string, kind: TombstoneKind, opaqueId: string): TombstoneRow | undefined {
  const hash = hashTombstoneSubject(secret, kind, opaqueId)
  return db
    .prepare('SELECT * FROM deletion_tombstones WHERE subject_kind = ? AND subject_hash = ? AND expires_at > ?')
    .get(kind, hash, new Date().toISOString()) as TombstoneRow | undefined
}

export function tombstoneContainsPii(row: TombstoneRow, piiValues: string[]): boolean {
  const blob = JSON.stringify(row).toLowerCase()
  return piiValues.some((value) => value && blob.includes(value.toLowerCase()))
}
