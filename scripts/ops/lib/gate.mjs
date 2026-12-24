import fs from 'node:fs'
import { BackupError } from './errors.mjs'
import { loadPublicKeyFromFile, looksLikePrivateKey, parsePublicKey } from './keys.mjs'

export const PRIVATE_KEY_ENV_NAMES = [
  'RECOVERY_PRIVATE_KEY',
  'BACKUP_PRIVATE_KEY',
  'BACKUP_OWNER_PRIVATE_KEY',
  'PADALA_RECOVERY_PRIVATE_KEY',
  'OWNER_PRIVATE_KEY',
  'RECOVERY_PRIVATE_KEY_FILE',
  'BACKUP_PRIVATE_KEY_FILE',
  'BACKUP_OWNER_PRIVATE_KEY_FILE',
]

/**
 * Production backups stay OFF unless BACKUPS_ENABLED is exactly "true"
 * AND a valid owner public key is configured. Private recovery keys are never accepted.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{ publicKey: import('node:crypto').KeyObject, retentionDays: number, dbPath: string, backupDir: string }}
 */
export function assertBackupGate(env = process.env) {
  assertNoPrivateRecoveryMaterial(env)

  if (env.BACKUPS_ENABLED !== 'true') {
    throw new BackupError(
      'Backups are OFF (fail-closed default). BACKUPS_ENABLED must be exactly "true" after Gate 1 A1 + A2, the offline key ceremony, and an isolated restore drill pass. Production backups remain strictly OFF until then.',
      'BACKUPS_DISABLED',
    )
  }

  const publicKey = resolveOwnerPublicKey(env)
  const retentionDays = parseRetentionDays(env.BACKUP_RETENTION_DAYS)
  const dbPath = (env.PADALA_DB_PATH || env.DB_PATH || '').trim()
  const backupDir = (env.BACKUP_DIR || './backups').trim()

  if (!dbPath) {
    throw new BackupError(
      'PADALA_DB_PATH or DB_PATH must point at the live SQLite database before a backup can run.',
      'MISSING_DB_PATH',
    )
  }

  return { publicKey, retentionDays, dbPath, backupDir }
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export function assertNoPrivateRecoveryMaterial(env = process.env) {
  for (const name of PRIVATE_KEY_ENV_NAMES) {
    const value = env[name]
    if (typeof value === 'string' && value.trim() !== '') {
      throw new BackupError(
        `Refusing to run: ${name} is set. Private recovery keys must never be stored in server environment variables or repository files. Keep the private key offline (password manager + encrypted USB/paper).`,
        'PRIVATE_KEY_IN_ENV',
      )
    }
  }

  const publicMaterial = env.BACKUP_OWNER_PUBLIC_KEY
  if (typeof publicMaterial === 'string' && looksLikePrivateKey(publicMaterial)) {
    throw new BackupError(
      'BACKUP_OWNER_PUBLIC_KEY contains private key material. The server may hold only the owner public key.',
      'PRIVATE_KEY_REJECTED',
    )
  }
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {import('node:crypto').KeyObject}
 */
export function resolveOwnerPublicKey(env = process.env) {
  const inline = env.BACKUP_OWNER_PUBLIC_KEY?.trim()
  const filePath = env.BACKUP_OWNER_PUBLIC_KEY_FILE?.trim()

  if (!inline && !filePath) {
    throw new BackupError(
      'A valid owner public key is required. Set BACKUP_OWNER_PUBLIC_KEY or BACKUP_OWNER_PUBLIC_KEY_FILE. Never configure the private recovery key on the server.',
      'MISSING_PUBLIC_KEY',
    )
  }

  if (inline) {
    return parsePublicKey(inline)
  }

  if (!fs.existsSync(filePath)) {
    throw new BackupError(
      `BACKUP_OWNER_PUBLIC_KEY_FILE does not exist: ${filePath}`,
      'MISSING_PUBLIC_KEY',
    )
  }

  return loadPublicKeyFromFile(filePath)
}

/**
 * Rolling encrypted-backup expiry window. Default 30 days, clamped to 14–30.
 *
 * @param {string | undefined} raw
 * @returns {number}
 */
export function parseRetentionDays(raw) {
  if (raw == null || String(raw).trim() === '') return 30
  const days = Number(raw)
  if (!Number.isInteger(days) || days < 14 || days > 30) {
    throw new BackupError(
      'BACKUP_RETENTION_DAYS must be an integer from 14 to 30 (rolling encrypted backup expiry).',
      'INVALID_RETENTION',
    )
  }
  return days
}
