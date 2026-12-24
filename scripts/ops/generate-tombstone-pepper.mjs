#!/usr/bin/env node
/**
 * Generate a local tombstone HMAC pepper. Keep it with the offline recovery kit,
 * never in git or Railway env vars.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { argString, parseArgs } from './lib/cli.mjs'
import { BackupError, errorMessage } from './lib/errors.mjs'

function main() {
  try {
    const args = parseArgs(process.argv.slice(2))
    const outFile = argString(args, 'out-file')
    if (!outFile) {
      throw new BackupError(
        'Usage: node scripts/ops/generate-tombstone-pepper.mjs --out-file <offline-tombstone-pepper>',
        'USAGE',
      )
    }
    const resolved = path.resolve(outFile)
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
    if (resolved === repoRoot || resolved.startsWith(repoRoot + path.sep)) {
      throw new BackupError(
        'Refusing to write the tombstone pepper inside the git repository.',
        'PEPPER_IN_REPO',
      )
    }
    fs.mkdirSync(path.dirname(resolved), { recursive: true, mode: 0o700 })
    fs.writeFileSync(resolved, crypto.randomBytes(32), { mode: 0o600 })
    process.stdout.write(`Tombstone pepper written to ${resolved}\nKeep it offline with the recovery kit.\n`)
  } catch (err) {
    process.stderr.write(`${errorMessage(err)}\n`)
    process.exitCode = 1
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) {
  main()
}
