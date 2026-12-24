#!/usr/bin/env node
/**
 * PadalaPlan Gate 1 A3 — fail-closed encrypted WAL snapshot.
 * Default: OFF. Requires BACKUPS_ENABLED=true AND a valid owner public key.
 * Never accepts or stores a private recovery key.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { encryptBackup } from './lib/crypto-envelope.mjs'
import { errorMessage } from './lib/errors.mjs'
import { assertBackupGate } from './lib/gate.mjs'
import { publicKeyFingerprint } from './lib/keys.mjs'
import { pruneExpiredBackups, BACKUP_SUFFIX, MANIFEST_SUFFIX } from './lib/retention.mjs'
import { vacuumSnapshot } from './lib/sqlite-snapshot.mjs'

export function runEncryptedBackup(env = process.env, now = new Date()) {
  const gate = assertBackupGate(env)
  const createdAt = now.toISOString()
  const stamp = createdAt.replaceAll(':', '').replaceAll('.', '')
  const backupDir = path.resolve(gate.backupDir)
  fs.mkdirSync(backupDir, { recursive: true })

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'padala-backup-'))
  const snapshotPath = path.join(tmpDir, 'snapshot.db')

  try {
    vacuumSnapshot(path.resolve(gate.dbPath), snapshotPath)
    const plaintext = fs.readFileSync(snapshotPath)
    const encrypted = encryptBackup(plaintext, gate.publicKey)

    const baseName = `padalaplan-${stamp}`
    const backupName = `${baseName}${BACKUP_SUFFIX}`
    const manifestName = `${baseName}${MANIFEST_SUFFIX}`
    const backupPath = path.join(backupDir, backupName)
    const manifestPath = path.join(backupDir, manifestName)

    fs.writeFileSync(backupPath, encrypted.envelope, { mode: 0o600 })

    const manifest = {
      format: 'padala-backup-manifest-v1',
      createdAt,
      backupFile: backupName,
      snapshotMethod: 'VACUUM INTO',
      kem: 'X25519-ephemeral-static',
      kdf: 'HKDF-SHA256',
      aead: 'AES-256-GCM',
      plaintextSha256: encrypted.plaintextSha256,
      ciphertextSha256: encrypted.ciphertextSha256,
      plaintextBytes: plaintext.length,
      recipientPublicKeySha256: publicKeyFingerprint(gate.publicKey),
      retentionDays: gate.retentionDays,
    }
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o644 })

    const pruned = pruneExpiredBackups(backupDir, gate.retentionDays, now)

    return {
      backupPath,
      manifestPath,
      manifest,
      pruned,
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

function main() {
  try {
    const result = runEncryptedBackup()
    process.stdout.write(
      [
        'Encrypted backup written (server cannot decrypt).',
        `backup: ${result.backupPath}`,
        `manifest: ${result.manifestPath}`,
        `plaintextSha256: ${result.manifest.plaintextSha256}`,
        `pruned: ${result.pruned.deleted.length}`,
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
