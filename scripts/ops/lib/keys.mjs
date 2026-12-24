import crypto from 'node:crypto'
import fs from 'node:fs'
import { BackupError } from './errors.mjs'

const PRIVATE_MARKERS = [
  'BEGIN PRIVATE KEY',
  'BEGIN ENCRYPTED PRIVATE KEY',
  'BEGIN RSA PRIVATE KEY',
  'BEGIN OPENSSH PRIVATE KEY',
  'BEGIN EC PRIVATE KEY',
]

/**
 * @param {string} material
 * @returns {boolean}
 */
export function looksLikePrivateKey(material) {
  const text = String(material ?? '')
  return PRIVATE_MARKERS.some((marker) => text.includes(marker))
}

/**
 * @param {crypto.KeyObject} publicKey
 * @returns {string}
 */
export function publicKeyFingerprint(publicKey) {
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  return crypto.createHash('sha256').update(spki).digest('hex')
}

/**
 * @param {crypto.KeyObject} publicKey
 * @returns {string}
 */
export function exportPublicKeyPem(publicKey) {
  return publicKey.export({ type: 'spki', format: 'pem' }).toString()
}

/**
 * @param {crypto.KeyObject} publicKey
 * @returns {string}
 */
export function exportPublicKeySpkiBase64(publicKey) {
  return publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
}

/**
 * @param {crypto.KeyObject} privateKey
 * @returns {string}
 */
export function exportPrivateKeyPem(privateKey) {
  return privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
}

/**
 * @returns {{ publicKey: crypto.KeyObject, privateKey: crypto.KeyObject }}
 */
export function generateRecoveryKeyPair() {
  return crypto.generateKeyPairSync('x25519')
}

/**
 * @param {string} material
 * @returns {crypto.KeyObject}
 */
export function parsePublicKey(material) {
  const text = String(material ?? '').trim()
  if (!text) {
    throw new BackupError('Owner public key is missing.', 'MISSING_PUBLIC_KEY')
  }
  if (looksLikePrivateKey(text)) {
    throw new BackupError(
      'Refusing private recovery key material. Configure only the owner public key on the server.',
      'PRIVATE_KEY_REJECTED',
    )
  }

  try {
    if (text.includes('BEGIN PUBLIC KEY')) {
      const key = crypto.createPublicKey(text)
      assertX25519PublicKey(key)
      return key
    }

    const der = Buffer.from(text.replace(/\s+/g, ''), 'base64')
    if (der.length === 0) {
      throw new Error('empty')
    }
    const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' })
    assertX25519PublicKey(key)
    return key
  } catch (err) {
    if (err instanceof BackupError) throw err
    throw new BackupError(
      'Owner public key is invalid. Provide an X25519 SPKI PEM or base64 public key.',
      'INVALID_PUBLIC_KEY',
    )
  }
}

/**
 * @param {string} material
 * @returns {crypto.KeyObject}
 */
export function parsePrivateKey(material) {
  const text = String(material ?? '').trim()
  if (!text) {
    throw new BackupError('Owner private recovery key is missing.', 'MISSING_PRIVATE_KEY')
  }
  if (text.includes('BEGIN PUBLIC KEY') && !looksLikePrivateKey(text)) {
    throw new BackupError(
      'Restore requires the offline private recovery key, not the public key.',
      'PUBLIC_KEY_ON_RESTORE',
    )
  }

  try {
    const key = crypto.createPrivateKey(text)
    if (key.asymmetricKeyType !== 'x25519') {
      throw new BackupError('Private recovery key must be X25519.', 'INVALID_PRIVATE_KEY')
    }
    return key
  } catch (err) {
    if (err instanceof BackupError) throw err
    throw new BackupError('Private recovery key is invalid or unreadable.', 'INVALID_PRIVATE_KEY')
  }
}

/**
 * @param {string} filePath
 * @returns {crypto.KeyObject}
 */
export function loadPublicKeyFromFile(filePath) {
  const material = fs.readFileSync(filePath, 'utf8')
  return parsePublicKey(material)
}

/**
 * @param {string} filePath
 * @returns {crypto.KeyObject}
 */
export function loadPrivateKeyFromFile(filePath) {
  const material = fs.readFileSync(filePath, 'utf8')
  return parsePrivateKey(material)
}

/**
 * @param {crypto.KeyObject} key
 */
function assertX25519PublicKey(key) {
  if (key.asymmetricKeyType !== 'x25519') {
    throw new BackupError('Owner public key must be X25519.', 'INVALID_PUBLIC_KEY')
  }
}
