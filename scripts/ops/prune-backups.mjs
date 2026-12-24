#!/usr/bin/env node
/**
 * Rolling 14–30 day expiry for encrypted PadalaPlan backups.
 * Does not require BACKUPS_ENABLED; pruning old ciphertext is safe while backups stay OFF.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { errorMessage } from './lib/errors.mjs'
import { parseRetentionDays } from './lib/gate.mjs'
import { pruneExpiredBackups } from './lib/retention.mjs'

export function runPrune(env = process.env, now = new Date()) {
  const backupDir = path.resolve((env.BACKUP_DIR || './backups').trim())
  const retentionDays = parseRetentionDays(env.BACKUP_RETENTION_DAYS)
  return { backupDir, ...pruneExpiredBackups(backupDir, retentionDays, now) }
}

function main() {
  try {
    const result = runPrune()
    process.stdout.write(
      [
        `Pruned encrypted backups in ${result.backupDir}`,
        `retentionDays: ${result.retentionDays}`,
        `deleted: ${result.deleted.length}`,
        `kept: ${result.kept.length}`,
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
