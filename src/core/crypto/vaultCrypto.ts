import type { EncryptedBlob } from '../../types/domain'

const PBKDF2_ITERATIONS = 210_000
const AES_KEY_LENGTH = 256
const IV_LENGTH = 12
const SALT_LENGTH = 16

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length)
  crypto.getRandomValues(arr)
  return arr
}

async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function generateSalt(): Promise<string> {
  return toBase64(randomBytes(SALT_LENGTH))
}

export async function generateDEK(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    true,
    ['encrypt', 'decrypt'],
  )
}

export async function exportDEK(dek: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', dek)
  return toBase64(raw)
}

export async function importDEK(b64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    fromBase64(b64) as BufferSource,
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    true,
    ['encrypt', 'decrypt'],
  )
}

export async function wrapDEK(dek: CryptoKey, pin: string): Promise<{ salt: string; wrapped: EncryptedBlob }> {
  const saltBytes = randomBytes(SALT_LENGTH)
  const pinKey = await deriveKey(pin, saltBytes)
  const rawDEK = await crypto.subtle.exportKey('raw', dek)
  const iv = randomBytes(IV_LENGTH)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    pinKey,
    rawDEK,
  )
  return {
    salt: toBase64(saltBytes),
    wrapped: { iv: toBase64(iv), ciphertext: toBase64(ciphertext) },
  }
}

export async function unwrapDEK(wrapped: EncryptedBlob, saltB64: string, pin: string): Promise<CryptoKey> {
  const salt = fromBase64(saltB64)
  const pinKey = await deriveKey(pin, salt)
  const iv = fromBase64(wrapped.iv)
  const ciphertext = fromBase64(wrapped.ciphertext)
  const rawDEK = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    pinKey,
    ciphertext as BufferSource,
  )
  return crypto.subtle.importKey(
    'raw',
    rawDEK,
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    true,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptRecord(dek: CryptoKey, plaintext: string): Promise<EncryptedBlob> {
  const iv = randomBytes(IV_LENGTH)
  const data = new TextEncoder().encode(plaintext)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    dek,
    data,
  )
  return { iv: toBase64(iv), ciphertext: toBase64(ciphertext) }
}

export async function decryptRecord(dek: CryptoKey, blob: EncryptedBlob): Promise<string> {
  const iv = fromBase64(blob.iv)
  const ciphertext = fromBase64(blob.ciphertext)
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    dek,
    ciphertext as BufferSource,
  )
  return new TextDecoder().decode(decrypted)
}

export async function checksumDEK(dek: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', dek)
  const hash = await crypto.subtle.digest('SHA-256', raw)
  return toBase64(hash).slice(0, 16)
}

export async function verifyPIN(pin: string, saltB64: string, wrapped: EncryptedBlob, expectedChecksum: string): Promise<boolean> {
  try {
    const dek = await unwrapDEK(wrapped, saltB64, pin)
    const checksum = await checksumDEK(dek)
    return checksum === expectedChecksum
  } catch {
    return false
  }
}

export { PBKDF2_ITERATIONS, IV_LENGTH, SALT_LENGTH }
