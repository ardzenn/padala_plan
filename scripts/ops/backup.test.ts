import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { initDatabase } from '../../server/db.ts'
import { decryptBackup, encryptBackup } from './lib/crypto-envelope.mjs'
import { runEncryptedBackup } from './encrypted-backup.mjs'
import { generateRecoveryCustodyFiles } from './generate-recovery-keypair.mjs'
import { runRestoreDrill } from './restore-drill.mjs'
import { pruneExpiredBackups } from './lib/retention.mjs'
import {
  exportPrivateKeyPem,
  exportPublicKeySpkiBase64,
  generateRecoveryKeyPair,
} from './lib/keys.mjs'
import { appendTombstone, tombstoneHash } from './lib/tombstones.mjs'
import { hashTombstoneSubject } from '../../server/tombstone.ts'
import { integrityCheck } from './lib/sqlite-snapshot.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const backupScript = path.join(repoRoot, 'scripts', 'ops', 'encrypted-backup.mjs')

function tmpDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function seedHouseholdDb(dbPath: string): { keepHouseholdId: string; deleteHouseholdId: string; deleteUserId: string } {
  const db = initDatabase(dbPath)
  const now = new Date().toISOString()
  const keepHouseholdId = 'hh-keep-001'
  const deleteHouseholdId = 'hh-delete-002'
  const deleteUserId = 'user-delete-002'
  const keepUserId = 'user-keep-001'

  db.prepare(
    `INSERT INTO households (id, name, currency, split_bills, split_savings, split_allowance, alert_enabled, alert_currency, alert_threshold, digest_lang, plan, created_at)
     VALUES (?, ?, 'USD', 50, 20, 30, 1, 'USD', 59.5, 'en', 'free', ?)`,
  ).run(keepHouseholdId, 'Keep Family', now)
  db.prepare(
    `INSERT INTO households (id, name, currency, split_bills, split_savings, split_allowance, alert_enabled, alert_currency, alert_threshold, digest_lang, plan, created_at)
     VALUES (?, ?, 'USD', 50, 20, 30, 1, 'USD', 59.5, 'en', 'free', ?)`,
  ).run(deleteHouseholdId, 'Delete Family', now)

  db.prepare(
    `INSERT INTO users (id, household_id, email, display_name, role, password_hash, password_salt, created_at)
     VALUES (?, ?, ?, ?, 'sender', 'hash', 'salt', ?)`,
  ).run(keepUserId, keepHouseholdId, 'keep@example.com', 'Keep', now)
  db.prepare(
    `INSERT INTO users (id, household_id, email, display_name, role, password_hash, password_salt, created_at)
     VALUES (?, ?, ?, ?, 'sender', 'hash', 'salt', ?)`,
  ).run(deleteUserId, deleteHouseholdId, 'gone@example.com', 'Gone', now)

  db.prepare(
    `INSERT INTO remittances (id, household_id, date, provider, source_amount, source_currency, fx_rate, fee, php_received, created_at)
     VALUES (?, ?, '2026-12-20', 'Wise', 100, 'USD', 58, 1, 5800, ?)`,
  ).run('rem-delete-1', deleteHouseholdId, now)

  db.close()
  return { keepHouseholdId, deleteHouseholdId, deleteUserId }
}

function runBackupCli(env: NodeJS.ProcessEnv) {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...env }
  if (!Object.prototype.hasOwnProperty.call(env, 'BACKUPS_ENABLED')) {
    delete childEnv.BACKUPS_ENABLED
  }
  return spawnSync(process.execPath, [backupScript], {
    cwd: repoRoot,
    env: childEnv,
    encoding: 'utf8',
  })
}

describe('Gate 1 A3 encrypted backup, custody, and restore drill', () => {
  let workDir: string

  before(() => {
    workDir = tmpDir('padala-a3-')
  })

  after(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('fails closed when BACKUPS_ENABLED is not exactly "true"', () => {
    const keys = generateRecoveryKeyPair()
    const dbPath = path.join(workDir, 'gate-off.db')
    seedHouseholdDb(dbPath)

    for (const value of [undefined, '', 'false', 'TRUE', '1', 'yes']) {
      const env: NodeJS.ProcessEnv = {
        PADALA_DB_PATH: dbPath,
        BACKUP_DIR: path.join(workDir, 'backups-off'),
        BACKUP_OWNER_PUBLIC_KEY: exportPublicKeySpkiBase64(keys.publicKey),
      }
      if (value !== undefined) env.BACKUPS_ENABLED = value
      const result = runBackupCli(env)
      assert.notEqual(result.status, 0, `expected fail-closed for BACKUPS_ENABLED=${String(value)}`)
      assert.match(result.stderr, /Backups are OFF|BACKUPS_ENABLED must be exactly "true"/)
      assert.equal(fs.existsSync(path.join(workDir, 'backups-off')), false)
    }
  })

  it('fails closed when BACKUPS_ENABLED is true but the owner public key is missing', () => {
    const dbPath = path.join(workDir, 'gate-nokey.db')
    seedHouseholdDb(dbPath)
    const result = runBackupCli({
      BACKUPS_ENABLED: 'true',
      PADALA_DB_PATH: dbPath,
      BACKUP_DIR: path.join(workDir, 'backups-nokey'),
      BACKUP_OWNER_PUBLIC_KEY: '',
      BACKUP_OWNER_PUBLIC_KEY_FILE: '',
    })
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /owner public key is required/i)
  })

  it('refuses to run when a private recovery key is present in server env vars', () => {
    const keys = generateRecoveryKeyPair()
    const dbPath = path.join(workDir, 'gate-priv.db')
    seedHouseholdDb(dbPath)
    const result = runBackupCli({
      BACKUPS_ENABLED: 'true',
      PADALA_DB_PATH: dbPath,
      BACKUP_DIR: path.join(workDir, 'backups-priv'),
      BACKUP_OWNER_PUBLIC_KEY: exportPublicKeySpkiBase64(keys.publicKey),
      RECOVERY_PRIVATE_KEY: exportPrivateKeyPem(keys.privateKey),
    })
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /Private recovery keys must never be stored/)
  })

  it('round-trips VACUUM INTO snapshot -> encrypt -> isolated decrypt -> PRAGMA integrity_check', () => {
    const keys = generateRecoveryKeyPair()
    const dbPath = path.join(workDir, 'roundtrip.db')
    seedHouseholdDb(dbPath)
    const backupDir = path.join(workDir, 'backups-roundtrip')
    const restoreDir = path.join(workDir, 'restore-roundtrip')
    const pepperPath = path.join(workDir, 'pepper-roundtrip')
    const ledgerPath = path.join(workDir, 'tombstones-roundtrip.json')
    const privateKeyPath = path.join(workDir, 'roundtrip-private.key')

    fs.writeFileSync(pepperPath, crypto.randomBytes(32), { mode: 0o600 })
    fs.writeFileSync(privateKeyPath, exportPrivateKeyPem(keys.privateKey), { mode: 0o600 })
    fs.writeFileSync(
      ledgerPath,
      `${JSON.stringify({ format: 'padala-tombstone-v1', kdf: 'HMAC-SHA256', entries: [] }, null, 2)}\n`,
    )

    const backup = runEncryptedBackup({
      BACKUPS_ENABLED: 'true',
      PADALA_DB_PATH: dbPath,
      BACKUP_DIR: backupDir,
      BACKUP_OWNER_PUBLIC_KEY: exportPublicKeySpkiBase64(keys.publicKey),
      BACKUP_RETENTION_DAYS: '30',
    })

    assert.equal(backup.manifest.snapshotMethod, 'VACUUM INTO')
    assert.equal(fs.existsSync(backup.backupPath), true)
    assert.equal(integrityCheck(dbPath), 'ok')

    const restored = runRestoreDrill(
      {
        backup: backup.backupPath,
        'private-key-file': privateKeyPath,
        'target-dir': restoreDir,
        'tombstone-ledger': ledgerPath,
        'tombstone-pepper-file': pepperPath,
      },
      { PADALA_DB_PATH: dbPath },
    )

    assert.equal(restored.integrityCheck, 'ok')
    const db = new DatabaseSync(restored.restoredPath, { readOnly: true })
    const households = db.prepare('SELECT COUNT(*) AS n FROM households').get() as { n: number }
    db.close()
    assert.equal(households.n, 2)
  })

  it('replays deletion tombstones on restore so deleted accounts/households cannot resurrect', () => {
    const keys = generateRecoveryKeyPair()
    const dbPath = path.join(workDir, 'tombstone.db')
    const ids = seedHouseholdDb(dbPath)
    const backupDir = path.join(workDir, 'backups-tombstone')
    const restoreDir = path.join(workDir, 'restore-tombstone')
    const pepper = crypto.randomBytes(32)
    const pepperPath = path.join(workDir, 'pepper-tombstone')
    const ledgerPath = path.join(workDir, 'tombstones-ledger.json')
    const privateKeyPath = path.join(workDir, 'tombstone-private.key')

    fs.writeFileSync(pepperPath, pepper, { mode: 0o600 })
    fs.writeFileSync(privateKeyPath, exportPrivateKeyPem(keys.privateKey), { mode: 0o600 })

    const backupTime = new Date('2026-12-01T00:00:00.000Z')
    const backup = runEncryptedBackup(
      {
        BACKUPS_ENABLED: 'true',
        PADALA_DB_PATH: dbPath,
        BACKUP_DIR: backupDir,
        BACKUP_OWNER_PUBLIC_KEY: exportPublicKeySpkiBase64(keys.publicKey),
      },
      backupTime,
    )

    appendTombstone(ledgerPath, {
      kind: 'household',
      hash: tombstoneHash(pepper, 'household', ids.deleteHouseholdId),
      deletedAt: '2026-12-10T00:00:00.000Z',
    })
    appendTombstone(ledgerPath, {
      kind: 'account',
      hash: tombstoneHash(pepper, 'account', ids.deleteUserId),
      deletedAt: '2026-12-10T00:00:00.000Z',
    })

    const ledgerRaw = fs.readFileSync(ledgerPath, 'utf8')
    assert.equal(ledgerRaw.includes(ids.deleteHouseholdId), false)
    assert.equal(ledgerRaw.includes(ids.deleteUserId), false)
    assert.equal(ledgerRaw.includes('gone@example.com'), false)

    const restored = runRestoreDrill(
      {
        backup: backup.backupPath,
        'private-key-file': privateKeyPath,
        'target-dir': restoreDir,
        'tombstone-ledger': ledgerPath,
        'tombstone-pepper-file': pepperPath,
      },
      { PADALA_DB_PATH: dbPath },
    )

    assert.equal(restored.integrityCheck, 'ok')
    assert.ok(restored.purgedHouseholds >= 1)

    const db = new DatabaseSync(restored.restoredPath, { readOnly: true })
    const deletedHousehold = db.prepare('SELECT id FROM households WHERE id = ?').get(ids.deleteHouseholdId)
    const deletedUser = db.prepare('SELECT id FROM users WHERE id = ?').get(ids.deleteUserId)
    const deletedRemit = db.prepare('SELECT id FROM remittances WHERE household_id = ?').get(ids.deleteHouseholdId)
    const keptHousehold = db.prepare('SELECT id FROM households WHERE id = ?').get(ids.keepHouseholdId)
    db.close()

    assert.equal(deletedHousehold, undefined)
    assert.equal(deletedUser, undefined)
    assert.equal(deletedRemit, undefined)
    assert.equal((keptHousehold as { id: string }).id, ids.keepHouseholdId)
  })

  it('replays PR #6 deletion_tombstones rows so a restore drill cannot resurrect deleted accounts', () => {
    const keys = generateRecoveryKeyPair()
    const dbPath = path.join(workDir, 'tombstone-table.db')
    const ids = seedHouseholdDb(dbPath)
    const backupDir = path.join(workDir, 'backups-tombstone-table')
    const restoreDir = path.join(workDir, 'restore-tombstone-table')
    const pepper = 'test-tombstone-secret-0123456789abcdef'
    const pepperPath = path.join(workDir, 'pepper-tombstone-table')
    const privateKeyPath = path.join(workDir, 'tombstone-table-private.key')

    fs.writeFileSync(pepperPath, pepper, { mode: 0o600 })
    fs.writeFileSync(privateKeyPath, exportPrivateKeyPem(keys.privateKey), { mode: 0o600 })

    assert.equal(
      hashTombstoneSubject(pepper, 'household', ids.deleteHouseholdId),
      tombstoneHash(pepper, 'household', ids.deleteHouseholdId),
    )
    assert.equal(
      hashTombstoneSubject(pepper, 'account', ids.deleteUserId),
      tombstoneHash(pepper, 'account', ids.deleteUserId),
    )

    const backup = runEncryptedBackup(
      {
        BACKUPS_ENABLED: 'true',
        PADALA_DB_PATH: dbPath,
        BACKUP_DIR: backupDir,
        BACKUP_OWNER_PUBLIC_KEY: exportPublicKeySpkiBase64(keys.publicKey),
      },
      new Date('2026-12-01T00:00:00.000Z'),
    )

    const live = new DatabaseSync(dbPath)
    live.prepare(
      `INSERT INTO deletion_tombstones (id, subject_kind, subject_hash, deleted_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      'tmb-household',
      'household',
      hashTombstoneSubject(pepper, 'household', ids.deleteHouseholdId),
      '2026-12-10T00:00:00.000Z',
      '2027-01-09T00:00:00.000Z',
    )
    live.prepare(
      `INSERT INTO deletion_tombstones (id, subject_kind, subject_hash, deleted_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      'tmb-account',
      'account',
      hashTombstoneSubject(pepper, 'account', ids.deleteUserId),
      '2026-12-10T00:00:00.000Z',
      '2027-01-09T00:00:00.000Z',
    )
    live.prepare('DELETE FROM households WHERE id = ?').run(ids.deleteHouseholdId)
    live.close()

    const restored = runRestoreDrill(
      {
        backup: backup.backupPath,
        'private-key-file': privateKeyPath,
        'target-dir': restoreDir,
        'tombstone-db': dbPath,
        'tombstone-pepper-file': pepperPath,
      },
      { PADALA_DB_PATH: dbPath },
    )

    assert.equal(restored.integrityCheck, 'ok')
    assert.ok(restored.purgedHouseholds >= 1)

    const db = new DatabaseSync(restored.restoredPath, { readOnly: true })
    const deletedHousehold = db.prepare('SELECT id FROM households WHERE id = ?').get(ids.deleteHouseholdId)
    const deletedUser = db.prepare('SELECT id FROM users WHERE id = ?').get(ids.deleteUserId)
    const keptHousehold = db.prepare('SELECT id FROM households WHERE id = ?').get(ids.keepHouseholdId)
    db.close()

    assert.equal(deletedHousehold, undefined)
    assert.equal(deletedUser, undefined)
    assert.equal((keptHousehold as { id: string }).id, ids.keepHouseholdId)
  })

  it('fails authentication cleanly with the wrong private key or tampered ciphertext', () => {
    const owner = generateRecoveryKeyPair()
    const stranger = generateRecoveryKeyPair()
    const plaintext = Buffer.from('padala-sqlite-snapshot-bytes')
    const encrypted = encryptBackup(plaintext, owner.publicKey)

    assert.throws(
      () => decryptBackup(encrypted.envelope, stranger.privateKey),
      /Backup authentication failed/,
    )

    const tampered = Buffer.from(encrypted.envelope)
    tampered[tampered.length - 40] ^= 0xff
    assert.throws(
      () => decryptBackup(tampered, owner.privateKey),
      /Backup authentication failed/,
    )

    const restored = decryptBackup(encrypted.envelope, owner.privateKey)
    assert.equal(restored.equals(plaintext), true)
  })

  it('prunes encrypted backups older than the 14–30 day rolling window', () => {
    const backupDir = path.join(workDir, 'backups-prune')
    fs.mkdirSync(backupDir, { recursive: true })
    const oldBackup = path.join(backupDir, 'old.padala-backup')
    const oldManifest = path.join(backupDir, 'old.manifest.json')
    const freshBackup = path.join(backupDir, 'fresh.padala-backup')
    const freshManifest = path.join(backupDir, 'fresh.manifest.json')
    fs.writeFileSync(oldBackup, 'old')
    fs.writeFileSync(
      oldManifest,
      JSON.stringify({ createdAt: '2026-11-01T00:00:00.000Z' }),
    )
    fs.writeFileSync(freshBackup, 'fresh')
    fs.writeFileSync(
      freshManifest,
      JSON.stringify({ createdAt: '2026-12-20T00:00:00.000Z' }),
    )

    const result = pruneExpiredBackups(backupDir, 30, new Date('2026-12-24T00:00:00.000Z'))
    assert.equal(result.deleted.includes('old.padala-backup'), true)
    assert.equal(result.deleted.includes('old.manifest.json'), true)
    assert.equal(fs.existsSync(freshBackup), true)
    assert.equal(fs.existsSync(freshManifest), true)
  })

  it('refuses to generate recovery keys inside the git repository', () => {
    assert.throws(
      () => generateRecoveryCustodyFiles({ 'out-dir': path.join(repoRoot, 'offline-recovery') }),
      /outside the git repository|inside the git repository/,
    )
  })
})
