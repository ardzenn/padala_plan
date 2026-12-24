import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { BackupError } from './errors.mjs'

/**
 * Consistent WAL-safe snapshot. Never copies a live WAL database with raw `cp`.
 *
 * @param {string} dbPath
 * @param {string} destPath
 */
export function vacuumSnapshot(dbPath, destPath) {
  if (!fs.existsSync(dbPath)) {
    throw new BackupError(`SQLite database not found: ${dbPath}`, 'MISSING_DB')
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  if (fs.existsSync(destPath)) {
    fs.unlinkSync(destPath)
  }

  const db = new DatabaseSync(dbPath)
  try {
    db.exec('PRAGMA foreign_keys = ON;')
    db.exec(`VACUUM INTO ${sqliteQuote(destPath)}`)
  } finally {
    db.close()
  }

  if (!fs.existsSync(destPath)) {
    throw new BackupError('VACUUM INTO did not produce a snapshot file.', 'SNAPSHOT_FAILED')
  }
}

/**
 * @param {string} dbPath
 * @returns {string}
 */
export function integrityCheck(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true })
  try {
    const row = db.prepare('PRAGMA integrity_check').get()
    const value = row && typeof row === 'object' ? String(row.integrity_check ?? Object.values(row)[0] ?? '') : ''
    return value
  } finally {
    db.close()
  }
}

/**
 * @param {string} value
 * @returns {string}
 */
export function sqliteQuote(value) {
  return `'${String(value).replaceAll("'", "''")}'`
}
