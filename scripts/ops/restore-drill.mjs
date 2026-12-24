#!/usr/bin/env node
/**
 * PadalaPlan Gate 1 A3 — isolated restore drill.
 * Decrypts with the owner's offline private key (local file only),
 * replays the opaque deletion-tombstone ledger, and verifies PRAGMA integrity_check.
 * Never writes into the live production database path.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decryptBackup } from './lib/crypto-envelope.mjs'
import { argString, parseArgs } from './lib/cli.mjs'
import { BackupError, errorMessage } from './lib/errors.mjs'
import { assertNoPrivateRecoveryMaterial } from './lib/gate.mjs'
import { loadPrivateKeyFromFile } from './lib/keys.mjs'
import { BACKUP_SUFFIX, MANIFEST_SUFFIX } from './lib/retention.mjs'
import { integrityCheck } from './lib/sqlite-snapshot.mjs'
import { loadTombstoneLedger, loadTombstonesFromDatabase, mergeTombstoneLedgers, replayTombstones } from './lib/tombstones.mjs'

/**
 * @param {Record<string, string | boolean>} args
 * @param {NodeJS.ProcessEnv} [env]
 */
export function runRestoreDrill(args, env = process.env) {
  assertNoPrivateRecoveryMaterial(env)

  const backupPath = argString(args, 'backup')
  const privateKeyFile = argString(args, 'private-key-file')
  const targetDir = argString(args, 'target-dir')
  const tombstoneLedger = argString(args, 'tombstone-ledger')
  const tombstoneDb = argString(args, 'tombstone-db')
  const tombstonePepperFile = argString(args, 'tombstone-pepper-file')
  const manifestPathArg = argString(args, 'manifest')

  if (!backupPath || !privateKeyFile || !targetDir) {
    throw new BackupError(
      'Usage: node scripts/ops/restore-drill.mjs --backup <file.padala-backup> --private-key-file <offline-recovery-private.key> --target-dir <isolated-dir> --tombstone-pepper-file <pepper> [--tombstone-ledger <ledger.json>] [--tombstone-db <live-or-exported.db>]',
      'USAGE',
    )
  }
  if ((!tombstoneLedger && !tombstoneDb) || !tombstonePepperFile) {
    throw new BackupError(
      'Restore drill requires --tombstone-pepper-file and either --tombstone-ledger or --tombstone-db so deleted accounts cannot resurrect.',
      'MISSING_TOMBSTONES',
    )
  }
  if (args['private-key']) {
    throw new BackupError(
      'Refusing inline private key material. Supply the offline private key only via --private-key-file.',
      'PRIVATE_KEY_INLINE',
    )
  }

  const resolvedBackup = path.resolve(backupPath)
  const resolvedTarget = path.resolve(targetDir)
  const liveDb = path.resolve(env.PADALA_DB_PATH || env.DB_PATH || path.join(process.cwd(), 'data', 'padalaplan.db'))
  if (resolvedTarget === path.dirname(liveDb) || resolvedTarget === liveDb) {
    throw new BackupError(
      'Restore drill target must be an isolated directory, never the live production database path.',
      'LIVE_DB_TARGET',
    )
  }

  const manifestPath =
    manifestPathArg ??
    (resolvedBackup.endsWith(BACKUP_SUFFIX)
      ? resolvedBackup.replace(new RegExp(`${BACKUP_SUFFIX}$`), MANIFEST_SUFFIX)
      : `${resolvedBackup}${MANIFEST_SUFFIX}`)

  if (!fs.existsSync(resolvedBackup)) {
    throw new BackupError(`Encrypted backup not found: ${resolvedBackup}`, 'MISSING_BACKUP')
  }
  if (!fs.existsSync(manifestPath)) {
    throw new BackupError(`Backup manifest not found: ${manifestPath}`, 'INVALID_MANIFEST')
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  if (manifest?.format !== 'padala-backup-manifest-v1' || typeof manifest.createdAt !== 'string') {
    throw new BackupError('Backup manifest is invalid.', 'INVALID_MANIFEST')
  }

  const envelope = fs.readFileSync(resolvedBackup)
  const ciphertextSha256 = crypto.createHash('sha256').update(envelope).digest('hex')
  if (manifest.ciphertextSha256 && manifest.ciphertextSha256 !== ciphertextSha256) {
    throw new BackupError('Backup authentication failed: ciphertext SHA-256 does not match the manifest.', 'AUTH_FAILED')
  }

  const privateKey = loadPrivateKeyFromFile(privateKeyFile)
  const plaintext = decryptBackup(envelope, privateKey)
  const plaintextSha256 = crypto.createHash('sha256').update(plaintext).digest('hex')
  if (manifest.plaintextSha256 && manifest.plaintextSha256 !== plaintextSha256) {
    throw new BackupError('Backup authentication failed: plaintext SHA-256 does not match the manifest.', 'AUTH_FAILED')
  }

  fs.mkdirSync(resolvedTarget, { recursive: true })
  const restoredPath = path.join(resolvedTarget, 'restored.db')
  fs.writeFileSync(restoredPath, plaintext, { mode: 0o600 })

  const before = integrityCheck(restoredPath)
  if (before !== 'ok') {
    throw new BackupError(`SQLite integrity_check failed after decrypt: ${before}`, 'INTEGRITY_FAILED')
  }

  const emptyLedger = { format: 'padala-tombstone-v1', kdf: 'HMAC-SHA256', entries: [] }
  const fileLedger = tombstoneLedger ? loadTombstoneLedger(tombstoneLedger) : emptyLedger
  const dbLedger = tombstoneDb ? loadTombstonesFromDatabase(path.resolve(tombstoneDb)) : emptyLedger
  const ledger = mergeTombstoneLedgers(fileLedger, dbLedger)
  const pepper = fs.readFileSync(tombstonePepperFile)
  const replay = replayTombstones(restoredPath, ledger, pepper, manifest.createdAt)

  const after = integrityCheck(restoredPath)
  if (after !== 'ok') {
    throw new BackupError(`SQLite integrity_check failed after tombstone replay: ${after}`, 'INTEGRITY_FAILED')
  }

  return {
    restoredPath,
    integrityCheck: after,
    backupCreatedAt: manifest.createdAt,
    purgedHouseholds: replay.purgedHouseholds,
    purgedAccounts: replay.purgedAccounts,
  }
}

function main() {
  try {
    const result = runRestoreDrill(parseArgs(process.argv.slice(2)))
    process.stdout.write(
      [
        'Isolated restore drill succeeded.',
        `restored: ${result.restoredPath}`,
        `integrity_check: ${result.integrityCheck}`,
        `purgedHouseholds: ${result.purgedHouseholds}`,
        `purgedAccounts: ${result.purgedAccounts}`,
        '',
      ].join('\n'),
    )
  } catch (err) {
    process.stderr.write(`${errorMessage(err)}\n`)
    process.exitCode = 1
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) {
  main()
}
