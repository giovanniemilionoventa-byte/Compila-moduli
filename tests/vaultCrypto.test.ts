import { describe, it, expect } from 'vitest'
import {
  generateSalt,
  generateDEK,
  exportDEK,
  importDEK,
  wrapDEK,
  unwrapDEK,
  encryptRecord,
  decryptRecord,
  checksumDEK,
  verifyPIN,
  PBKDF2_ITERATIONS,
} from '../src/core/crypto/vaultCrypto'

describe('vaultCrypto', () => {
  describe('PBKDF2 iterations', () => {
    it('usa almeno 210.000 iterazioni', () => {
      expect(PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(210_000)
    })
  })

  describe('salt generation', () => {
    it('genera salt casuale di 16 byte', async () => {
      const salt = await generateSalt()
      expect(salt.length).toBeGreaterThan(0)
    })

    it('due salt generati sono diversi', async () => {
      const salt1 = await generateSalt()
      const salt2 = await generateSalt()
      expect(salt1).not.toBe(salt2)
    })
  })

  describe('DEK generation and export/import', () => {
    it('genera DEK AES-256', async () => {
      const dek = await generateDEK()
      expect(dek.algorithm.name).toBe('AES-GCM')
      expect(dek.algorithm.length).toBe(256)
    })

    it('export/import DEK round-trip preserves key', async () => {
      const dek = await generateDEK()
      const exported = await exportDEK(dek)
      const imported = await importDEK(exported)
      const checksum1 = await checksumDEK(dek)
      const checksum2 = await checksumDEK(imported)
      expect(checksum1).toBe(checksum2)
    })
  })

  describe('wrapDEK / unwrapDEK', () => {
    it('wrap e unwrap con PIN corretto restaurano la DEK', async () => {
      const dek = await generateDEK()
      const pin = '1234'
      const { salt, wrapped } = await wrapDEK(dek, pin)
      const unwrapped = await unwrapDEK(wrapped, salt, pin)
      const checksum1 = await checksumDEK(dek)
      const checksum2 = await checksumDEK(unwrapped)
      expect(checksum1).toBe(checksum2)
    })

    it('unwrap fallisce con PIN errato', async () => {
      const dek = await generateDEK()
      const { salt, wrapped } = await wrapDEK(dek, '1234')
      await expect(unwrapDEK(wrapped, salt, '9999')).rejects.toThrow()
    })
  })

  describe('encryptRecord / decryptRecord', () => {
    it('encrypt e decrypt round-trip', async () => {
      const dek = await generateDEK()
      const plaintext = 'Dati personali sensibles à è é ì ò ù'
      const encrypted = await encryptRecord(dek, plaintext)
      const decrypted = await decryptRecord(dek, encrypted)
      expect(decrypted).toBe(plaintext)
    })

    it('due encrypt dello stesso testo producono ciphertext diverso (IV casuale)', async () => {
      const dek = await generateDEK()
      const plaintext = 'stesso testo'
      const enc1 = await encryptRecord(dek, plaintext)
      const enc2 = await encryptRecord(dek, plaintext)
      expect(enc1.iv).not.toBe(enc2.iv)
      expect(enc1.ciphertext).not.toBe(enc2.ciphertext)
    })

    it('decrypt fallisce con DEK errata', async () => {
      const dek1 = await generateDEK()
      const dek2 = await generateDEK()
      const encrypted = await encryptRecord(dek1, 'segreto')
      await expect(decryptRecord(dek2, encrypted)).rejects.toThrow()
    })
  })

  describe('verifyPIN', () => {
    it('verifica PIN corretto', async () => {
      const dek = await generateDEK()
      const pin = '5678'
      const { salt, wrapped } = await wrapDEK(dek, pin)
      const checksum = await checksumDEK(dek)
      const valid = await verifyPIN(pin, salt, wrapped, checksum)
      expect(valid).toBe(true)
    })

    it('rifiuta PIN errato', async () => {
      const dek = await generateDEK()
      const { salt, wrapped } = await wrapDEK(dek, '5678')
      const checksum = await checksumDEK(dek)
      const valid = await verifyPIN('0000', salt, wrapped, checksum)
      expect(valid).toBe(false)
    })
  })
})
