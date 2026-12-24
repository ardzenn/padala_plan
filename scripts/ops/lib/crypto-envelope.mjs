import crypto from 'node:crypto'
import { BackupError } from './errors.mjs'

export const BACKUP_MAGIC = Buffer.from('PADALABK', 'ascii')
export const BACKUP_VERSION = 1
export const ENVELOPE_INFO = Buffer.from('padala-backup-v1', 'utf8')

const EPHEMERAL_PUB_LEN = 32
const IV_LEN = 12
const TAG_LEN = 16
const SHA_LEN = 32
const HEADER_LEN = BACKUP_MAGIC.length + 1 + EPHEMERAL_PUB_LEN + IV_LEN + 4

/**
 * HPKE-style envelope: ephemeral-static X25519 ECDH + HKDF-SHA256 + AES-256-GCM.
 * The server only needs the owner public key and cannot decrypt its own backups.
 *
 * @param {Buffer} plaintext
 * @param {import('node:crypto').KeyObject} recipientPublicKey
 * @returns {{ envelope: Buffer, plaintextSha256: string, ciphertextSha256: string }}
 */
export function encryptBackup(plaintext, recipientPublicKey) {
  if (recipientPublicKey.asymmetricKeyType !== 'x25519') {
    throw new BackupError('Recipient public key must be X25519.', 'INVALID_PUBLIC_KEY')
  }

  const plaintextSha256 = crypto.createHash('sha256').update(plaintext).digest()
  const ephemeral = crypto.generateKeyPairSync('x25519')
  const shared = crypto.diffieHellman({
    privateKey: ephemeral.privateKey,
    publicKey: recipientPublicKey,
  })
  const aesKey = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.alloc(0), ENVELOPE_INFO, 32))
  const iv = crypto.randomBytes(IV_LEN)
  const ephemeralPub = rawX25519PublicKey(ephemeral.publicKey)

  const header = Buffer.alloc(HEADER_LEN)
  BACKUP_MAGIC.copy(header, 0)
  header.writeUInt8(BACKUP_VERSION, BACKUP_MAGIC.length)
  ephemeralPub.copy(header, BACKUP_MAGIC.length + 1)
  iv.copy(header, BACKUP_MAGIC.length + 1 + EPHEMERAL_PUB_LEN)
  // ciphertext length is filled after encryption

  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv)
  cipher.setAAD(Buffer.concat([header.subarray(0, HEADER_LEN - 4), plaintextSha256]))
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const authTag = cipher.getAuthTag()
  header.writeUInt32BE(ciphertext.length, HEADER_LEN - 4)

  const envelope = Buffer.concat([header, ciphertext, authTag, plaintextSha256])
  return {
    envelope,
    plaintextSha256: plaintextSha256.toString('hex'),
    ciphertextSha256: crypto.createHash('sha256').update(envelope).digest('hex'),
  }
}

/**
 * @param {Buffer} envelope
 * @param {import('node:crypto').KeyObject} recipientPrivateKey
 * @returns {Buffer}
 */
export function decryptBackup(envelope, recipientPrivateKey) {
  if (recipientPrivateKey.asymmetricKeyType !== 'x25519') {
    throw new BackupError('Private recovery key must be X25519.', 'INVALID_PRIVATE_KEY')
  }
  if (!Buffer.isBuffer(envelope) || envelope.length < HEADER_LEN + TAG_LEN + SHA_LEN) {
    throw new BackupError('Encrypted backup is truncated or not a PadalaPlan envelope.', 'INVALID_ENVELOPE')
  }
  if (!envelope.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)) {
    throw new BackupError('Encrypted backup magic header is invalid.', 'INVALID_ENVELOPE')
  }
  const version = envelope.readUInt8(BACKUP_MAGIC.length)
  if (version !== BACKUP_VERSION) {
    throw new BackupError(`Unsupported backup envelope version: ${version}`, 'INVALID_ENVELOPE')
  }

  const ephemeralPub = envelope.subarray(BACKUP_MAGIC.length + 1, BACKUP_MAGIC.length + 1 + EPHEMERAL_PUB_LEN)
  const iv = envelope.subarray(
    BACKUP_MAGIC.length + 1 + EPHEMERAL_PUB_LEN,
    BACKUP_MAGIC.length + 1 + EPHEMERAL_PUB_LEN + IV_LEN,
  )
  const ciphertextLen = envelope.readUInt32BE(HEADER_LEN - 4)
  const ciphertextStart = HEADER_LEN
  const tagStart = ciphertextStart + ciphertextLen
  const shaStart = tagStart + TAG_LEN
  if (envelope.length !== shaStart + SHA_LEN) {
    throw new BackupError('Encrypted backup length does not match its header.', 'INVALID_ENVELOPE')
  }

  const ciphertext = envelope.subarray(ciphertextStart, tagStart)
  const authTag = envelope.subarray(tagStart, shaStart)
  const expectedSha = envelope.subarray(shaStart)
  const headerPrefix = envelope.subarray(0, HEADER_LEN - 4)

  let shared
  try {
    const ephemeralPublicKey = crypto.createPublicKey({
      key: Buffer.concat([
        Buffer.from('302a300506032b656e032100', 'hex'),
        ephemeralPub,
      ]),
      format: 'der',
      type: 'spki',
    })
    shared = crypto.diffieHellman({
      privateKey: recipientPrivateKey,
      publicKey: ephemeralPublicKey,
    })
  } catch {
    throw new BackupError('Backup authentication failed: unable to complete key agreement.', 'AUTH_FAILED')
  }

  const aesKey = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.alloc(0), ENVELOPE_INFO, 32))

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv)
    decipher.setAAD(Buffer.concat([headerPrefix, expectedSha]))
    decipher.setAuthTag(authTag)
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    const actualSha = crypto.createHash('sha256').update(plaintext).digest()
    if (!crypto.timingSafeEqual(actualSha, expectedSha)) {
      throw new BackupError('Backup authentication failed: plaintext SHA-256 mismatch.', 'AUTH_FAILED')
    }
    return plaintext
  } catch (err) {
    if (err instanceof BackupError) throw err
    throw new BackupError(
      'Backup authentication failed: wrong private key or tampered ciphertext.',
      'AUTH_FAILED',
    )
  }
}

/**
 * @param {import('node:crypto').KeyObject} publicKey
 * @returns {Buffer}
 */
export function rawX25519PublicKey(publicKey) {
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  return Buffer.from(spki.subarray(spki.length - 32))
}
