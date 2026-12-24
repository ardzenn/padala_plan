export class BackupError extends Error {
  /**
   * @param {string} message
   * @param {string} [code]
   */
  constructor(message, code = 'BACKUP_ERROR') {
    super(message)
    this.name = 'BackupError'
    this.code = code
  }
}

/**
 * @param {unknown} err
 * @returns {string}
 */
export function errorMessage(err) {
  if (err instanceof Error) return err.message
  return String(err)
}
