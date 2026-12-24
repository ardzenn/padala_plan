import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { hashInviteCode } from './admission.ts'

export interface HouseholdRow {
  id: string
  name: string
  currency: string
  split_bills: number
  split_savings: number
  split_allowance: number
  alert_enabled: number
  alert_currency: string
  alert_threshold: number
  digest_lang: 'en' | 'tl'
  plan: 'free' | 'family_monthly' | 'family_yearly'
  created_at: string
}

export interface UserRow {
  id: string
  household_id: string
  email: string
  display_name: string
  role: 'sender' | 'family'
  password_hash: string
  password_salt: string
  created_at: string
}

export interface RemittanceRow {
  id: string
  household_id: string
  date: string
  provider: string
  source_amount: number
  source_currency: string
  fx_rate: number
  fee: number
  php_received: number
  reference: string | null
  note: string | null
  via: string | null
  category: string | null
  created_at: string
}

export interface BillRow {
  id: string
  household_id: string
  bucket: 'bills' | 'savings' | 'allowance'
  name: string
  amount: number
  paid: number
  due_day: number | null
  sort_order: number
  payment_ref: string | null
  receipt_image: string | null
  paid_by: string | null
  paid_at: string | null
}

export interface ActivityLogRow {
  id: string
  household_id: string
  actor_name: string
  actor_role: 'sender' | 'family'
  action: string
  summary: string
  created_at: string
}

export interface DigestSnapshotRow {
  id: string
  household_id: string
  created_by: string
  created_at: string
  sha256_hash: string
  payload_json: string
  expires_at: string | null
}

export interface InviteCodeRow {
  id: string
  code_hash: string
  household_id: string
  created_by: string
  expires_at: string
  used_at: string | null
  used_by: string | null
  revoked_at: string | null
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

function tableColumns(db: DatabaseSync, table: string): string[] {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name)
}

function migrateDeletionTombstoneKinds(db: DatabaseSync): void {
  const cols = tableColumns(db, 'deletion_tombstones')
  if (cols.length === 0) return
  const tableSql = (
    db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'deletion_tombstones'`).get() as
      | { sql: string }
      | undefined
  )?.sql
  if (tableSql?.includes("'account'")) {
    db.prepare(`UPDATE deletion_tombstones SET subject_kind = 'account' WHERE subject_kind = 'user'`).run()
    return
  }

  db.exec('PRAGMA foreign_keys = OFF;')
  db.exec(`
    CREATE TABLE deletion_tombstones_aligned (
      id TEXT PRIMARY KEY,
      subject_kind TEXT NOT NULL CHECK(subject_kind IN ('account', 'household')),
      subject_hash TEXT NOT NULL,
      deleted_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      UNIQUE(subject_kind, subject_hash)
    );
  `)
  db.exec(`
    INSERT INTO deletion_tombstones_aligned (id, subject_kind, subject_hash, deleted_at, expires_at)
    SELECT id,
           CASE WHEN subject_kind = 'user' THEN 'account' ELSE subject_kind END,
           subject_hash,
           deleted_at,
           expires_at
    FROM deletion_tombstones;
  `)
  db.exec('DROP TABLE deletion_tombstones;')
  db.exec('ALTER TABLE deletion_tombstones_aligned RENAME TO deletion_tombstones;')
  db.exec('CREATE INDEX IF NOT EXISTS idx_tombstones_expiry ON deletion_tombstones(expires_at);')
  db.exec('PRAGMA foreign_keys = ON;')
}

function migrateFamilyInviteHashes(db: DatabaseSync, pepper: string): void {
  const cols = tableColumns(db, 'invite_codes')
  if (cols.length === 0) return
  if (cols.includes('code_hash') && !cols.includes('code')) {
    ensureColumn(db, 'invite_codes', 'revoked_at', 'TEXT')
    return
  }
  if (!cols.includes('code')) return

  db.exec('PRAGMA foreign_keys = OFF;')
  db.exec(`
    CREATE TABLE invite_codes_hashed (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      used_by TEXT,
      revoked_at TEXT
    );
  `)

  const legacy = db.prepare('SELECT code, household_id, created_by, expires_at, used_at, used_by FROM invite_codes').all() as Array<{
    code: string
    household_id: string
    created_by: string
    expires_at: string
    used_at: string | null
    used_by: string | null
  }>
  const insert = db.prepare(
    `INSERT INTO invite_codes_hashed (id, code_hash, household_id, created_by, expires_at, used_at, used_by, revoked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
  )
  for (const row of legacy) {
    insert.run(
      'inv-' + crypto.randomUUID(),
      hashInviteCode(row.code, pepper),
      row.household_id,
      row.created_by,
      row.expires_at,
      row.used_at,
      row.used_by,
    )
  }

  db.exec('DROP TABLE invite_codes;')
  db.exec('ALTER TABLE invite_codes_hashed RENAME TO invite_codes;')
  db.exec('CREATE INDEX IF NOT EXISTS idx_invites_household ON invite_codes(household_id);')
  db.exec('PRAGMA foreign_keys = ON;')
}

export function initDatabase(dbPath: string, inviteCodePepper = 'padalaplan-invite-pepper'): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  }

  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA busy_timeout = 5000;')

  db.exec(`
    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      split_bills INTEGER NOT NULL DEFAULT 50,
      split_savings INTEGER NOT NULL DEFAULT 20,
      split_allowance INTEGER NOT NULL DEFAULT 30,
      alert_enabled INTEGER NOT NULL DEFAULT 1,
      alert_currency TEXT NOT NULL DEFAULT 'USD',
      alert_threshold REAL NOT NULL DEFAULT 59.5,
      digest_lang TEXT NOT NULL DEFAULT 'en',
      plan TEXT NOT NULL DEFAULT 'free',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('sender', 'family')),
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS remittances (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      provider TEXT NOT NULL,
      source_amount REAL NOT NULL,
      source_currency TEXT NOT NULL,
      fx_rate REAL NOT NULL,
      fee REAL NOT NULL,
      php_received REAL NOT NULL,
      reference TEXT,
      note TEXT,
      via TEXT DEFAULT 'manual',
      category TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      bucket TEXT NOT NULL CHECK(bucket IN ('bills', 'savings', 'allowance')),
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      paid INTEGER NOT NULL DEFAULT 0,
      due_day INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      payment_ref TEXT,
      receipt_image TEXT,
      paid_by TEXT,
      paid_at TEXT
    );

    CREATE TABLE IF NOT EXISTS invite_codes (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      used_by TEXT,
      revoked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admission_invites (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      used_at TEXT,
      used_by_household_id TEXT,
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL CHECK(actor_role IN ('sender', 'family')),
      action TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS digest_snapshots (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      sha256_hash TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at TEXT
    );

    CREATE TABLE IF NOT EXISTS deletion_tombstones (
      id TEXT PRIMARY KEY,
      subject_kind TEXT NOT NULL CHECK(subject_kind IN ('account', 'household')),
      subject_hash TEXT NOT NULL,
      deleted_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      UNIQUE(subject_kind, subject_hash)
    );

    CREATE INDEX IF NOT EXISTS idx_users_household ON users(household_id);
    CREATE INDEX IF NOT EXISTS idx_remittances_household ON remittances(household_id);
    CREATE INDEX IF NOT EXISTS idx_bills_household ON bills(household_id);
    CREATE INDEX IF NOT EXISTS idx_invites_household ON invite_codes(household_id);
    CREATE INDEX IF NOT EXISTS idx_admission_invites_hash ON admission_invites(code_hash);
    CREATE INDEX IF NOT EXISTS idx_activity_household ON activity_log(household_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_snapshots_household ON digest_snapshots(household_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tombstones_expiry ON deletion_tombstones(expires_at);
  `)

  // Safe migrations for existing SQLite databases
  ensureColumn(db, 'bills', 'payment_ref', 'TEXT')
  ensureColumn(db, 'bills', 'receipt_image', 'TEXT')
  ensureColumn(db, 'bills', 'paid_by', 'TEXT')
  ensureColumn(db, 'bills', 'paid_at', 'TEXT')
  ensureColumn(db, 'digest_snapshots', 'expires_at', 'TEXT')
  migrateFamilyInviteHashes(db, inviteCodePepper)
  migrateDeletionTombstoneKinds(db)

  return db
}

export const PROOF_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000

export function proofLinkExpiresAt(createdAt: string): string {
  return new Date(Date.parse(createdAt) + PROOF_LINK_TTL_MS).toISOString()
}

export function isProofLinkExpired(row: Pick<DigestSnapshotRow, 'created_at' | 'expires_at'>, nowIso = new Date().toISOString()): boolean {
  const expiresAt = row.expires_at || proofLinkExpiresAt(row.created_at)
  return expiresAt <= nowIso
}

export function logActivity(
  db: DatabaseSync,
  householdId: string,
  actorName: string,
  actorRole: 'sender' | 'family',
  action: string,
  summary: string,
): void {
  db.prepare(
    'INSERT INTO activity_log (id, household_id, actor_name, actor_role, action, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run('act-' + crypto.randomUUID().slice(0, 10), householdId, actorName, actorRole, action, summary, new Date().toISOString())
}

const DEFAULT_BILLS: Array<{ bucket: 'bills' | 'savings' | 'allowance'; name: string; amount: number; paid: number; dueDay: number | null }> = [
  { bucket: 'bills', name: 'Meralco Electricity', amount: 4350, paid: 0, dueDay: 12 },
  { bucket: 'bills', name: 'Water Utility (Maynilad)', amount: 820, paid: 0, dueDay: 15 },
  { bucket: 'bills', name: 'Home Fiber Internet', amount: 1699, paid: 0, dueDay: 24 },
  { bucket: 'bills', name: 'School Tuition', amount: 8500, paid: 0, dueDay: 28 },
  { bucket: 'savings', name: 'Emergency & Home Savings', amount: 7000, paid: 0, dueDay: null },
  { bucket: 'allowance', name: "Parents' Monthly Allowance", amount: 8000, paid: 0, dueDay: null },
  { bucket: 'allowance', name: 'School Allowance', amount: 2500, paid: 0, dueDay: null },
]

export function seedDefaultBills(db: DatabaseSync, householdId: string): void {
  const stmt = db.prepare(
    'INSERT INTO bills (id, household_id, bucket, name, amount, paid, due_day, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
  DEFAULT_BILLS.forEach((b, idx) => {
    stmt.run('b-' + crypto.randomUUID().slice(0, 8), householdId, b.bucket, b.name, b.amount, b.paid, b.dueDay, idx)
  })
}
