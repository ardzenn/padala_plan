#!/usr/bin/env node
/**
 * Local X25519 recovery keypair generation for Gate 1 A3.
 * Writes the private key only to the operator-chosen offline directory.
 * Never writes private key material into the repository or server env.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { argString, parseArgs } from './lib/cli.mjs'
import { BackupError, errorMessage } from './lib/errors.mjs'
import {
  exportPrivateKeyPem,
  exportPublicKeyPem,
  exportPublicKeySpkiBase64,
  generateRecoveryKeyPair,
  publicKeyFingerprint,
} from './lib/keys.mjs'

/**
 * @param {Record<string, string | boolean>} args
 */
export function generateRecoveryCustodyFiles(args) {
  const outDir = argString(args, 'out-dir')
  if (!outDir) {
    throw new BackupError(
      'Usage: node scripts/ops/generate-recovery-keypair.mjs --out-dir <offline-directory-outside-the-repo>',
      'USAGE',
    )
  }

  const resolved = path.resolve(outDir)
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  if (resolved === repoRoot || resolved.startsWith(repoRoot + path.sep)) {
    throw new BackupError(
      'Refusing to write recovery keys inside the git repository. Choose an offline directory outside the repo (password-manager export / encrypted USB staging).',
      'KEYS_IN_REPO',
    )
  }

  fs.mkdirSync(resolved, { recursive: true, mode: 0o700 })
  const { publicKey, privateKey } = generateRecoveryKeyPair()

  const privatePath = path.join(resolved, 'recovery-private.key')
  const publicPemPath = path.join(resolved, 'recovery-public.pem')
  const publicSpkiPath = path.join(resolved, 'recovery-public.spki.b64')
  const fingerprintPath = path.join(resolved, 'recovery-public.fingerprint.txt')

  fs.writeFileSync(privatePath, exportPrivateKeyPem(privateKey), { mode: 0o600 })
  fs.writeFileSync(publicPemPath, exportPublicKeyPem(publicKey), { mode: 0o644 })
  fs.writeFileSync(publicSpkiPath, `${exportPublicKeySpkiBase64(publicKey)}\n`, { mode: 0o644 })
  fs.writeFileSync(fingerprintPath, `${publicKeyFingerprint(publicKey)}\n`, { mode: 0o644 })

  return {
    outDir: resolved,
    privatePath,
    publicPemPath,
    publicSpkiPath,
    fingerprint: publicKeyFingerprint(publicKey),
    publicKeySpkiBase64: exportPublicKeySpkiBase64(publicKey),
  }
}

function main() {
  try {
    const result = generateRecoveryCustodyFiles(parseArgs(process.argv.slice(2)))
    process.stdout.write(
      [
        'X25519 recovery keypair generated locally.',
        `private key (OFFLINE ONLY): ${result.privatePath}`,
        `public key PEM: ${result.publicPemPath}`,
        `public key SPKI base64: ${result.publicSpkiPath}`,
        `fingerprint SHA-256: ${result.fingerprint}`,
        '',
        'Custody:',
        '1. Store the private key in a password manager (primary).',
        '2. Store a second copy on encrypted offline USB or printed paper (secondary).',
        '3. Never upload the private key to Railway, git, or server env vars.',
        '4. Production backups remain OFF until Gate 1 A1+A2, this ceremony, and an isolated restore drill pass.',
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
