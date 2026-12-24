import fs from 'node:fs'
import path from 'node:path'
import { BackupError } from './errors.mjs'
import { parseRetentionDays } from './gate.mjs'

export const BACKUP_SUFFIX = '.padala-backup'
export const MANIFEST_SUFFIX = '.manifest.json'

/**
 * Delete encrypted backups (and sidecar manifests) older than the rolling window.
 *
 * @param {string} backupDir
 * @param {number} [retentionDays]
 * @param {Date} [now]
 * @returns {{ deleted: string[], kept: string[], retentionDays: number }}
 */
export function pruneExpiredBackups(backupDir, retentionDays = 30, now = new Date()) {
  const days = parseRetentionDays(String(retentionDays))
  if (!fs.existsSync(backupDir)) {
    return { deleted: [], kept: [], retentionDays: days }
  }

  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000
  /** @type {string[]} */
  const deleted = []
  /** @type {string[]} */
  const kept = []
  const names = fs.readdirSync(backupDir)

  for (const name of names) {
    if (!name.endsWith(BACKUP_SUFFIX)) continue
    const backupPath = path.join(backupDir, name)
    const stat = fs.statSync(backupPath)
    if (!stat.isFile()) continue

    const manifestName = name.replace(new RegExp(`${BACKUP_SUFFIX}$`), MANIFEST_SUFFIX)
    const manifestPath = path.join(backupDir, manifestName)
    const createdAt = readCreatedAt(manifestPath, stat.mtime)
    if (createdAt.getTime() < cutoff) {
      fs.unlinkSync(backupPath)
      deleted.push(name)
      if (fs.existsSync(manifestPath)) {
        fs.unlinkSync(manifestPath)
        deleted.push(manifestName)
      }
    } else {
      kept.push(name)
      if (fs.existsSync(manifestPath)) kept.push(manifestName)
    }
  }

  for (const name of names) {
    if (!name.endsWith(MANIFEST_SUFFIX)) continue
    if (deleted.includes(name) || kept.includes(name)) continue
    const manifestPath = path.join(backupDir, name)
    if (!fs.existsSync(manifestPath)) continue
    const backupName = name.replace(new RegExp(`${MANIFEST_SUFFIX}$`), BACKUP_SUFFIX)
    if (fs.existsSync(path.join(backupDir, backupName))) continue
    const stat = fs.statSync(manifestPath)
    const createdAt = readCreatedAt(manifestPath, stat.mtime)
    if (createdAt.getTime() < cutoff) {
      fs.unlinkSync(manifestPath)
      deleted.push(name)
    } else {
      kept.push(name)
    }
  }

  return { deleted, kept, retentionDays: days }
}

/**
 * @param {string} manifestPath
 * @param {Date} fallback
 * @returns {Date}
 */
function readCreatedAt(manifestPath, fallback) {
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
      if (typeof manifest.createdAt === 'string') {
        const parsed = new Date(manifest.createdAt)
        if (!Number.isNaN(parsed.getTime())) return parsed
      }
    } catch {
      throw new BackupError(`Backup manifest is unreadable: ${manifestPath}`, 'INVALID_MANIFEST')
    }
  }

  return fallback
}
