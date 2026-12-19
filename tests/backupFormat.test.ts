import { describe, it, expect } from 'vitest'
import {
  parseBackup,
  serializeBackup,
  validateBackup,
  createBackupDraft,
  BackupFileSchema,
  BACKUP_FILE_EXTENSION,
  BACKUP_FORMAT_ID,
  BACKUP_VERSION,
} from '../src/core/crypto/backupFormat'
import type { VaultProfile } from '../src/types/domain'

function makeProfile(overrides: Partial<VaultProfile> = {}): VaultProfile {
  return {
    id: crypto.randomUUID(),
    role: 'adulto',
    nome: 'Mario',
    cognome: 'Rossi',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  }
}

function makeValidBackup(): object {
  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_VERSION,
    createdAt: Date.now(),
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 210_000,
      salt: 'base64salt==',
    },
    cipher: {
      name: 'AES-256-GCM',
      iv: 'base64iv==',
    },
    wrappedDEK: { iv: 'iv==', ciphertext: 'ct==' },
    payload: { iv: 'iv==', ciphertext: 'ct==' },
    checksum: 'checksum123',
  }
}

describe('backupFormat', () => {
  describe('costanti', () => {
    it('estensione file è .moduli.vault', () => {
      expect(BACKUP_FILE_EXTENSION).toBe('.moduli.vault')
    })
    it('formato ID è moduli-vault', () => {
      expect(BACKUP_FORMAT_ID).toBe('moduli-vault')
    })
    it('versiones 1', () => {
      expect(BACKUP_VERSION).toBe(1)
    })
  })

  describe('schema validazione', () => {
    it('accetta backup valido', () => {
      const result = BackupFileSchema.safeParse(makeValidBackup())
      expect(result.success).toBe(true)
    })

    it('rifiuta iterazioni PBKDF2 inferiore a 210.000', () => {
      const backup = makeValidBackup() as any
      backup.kdf.iterations = 100_000
      const result = BackupFileSchema.safeParse(backup)
      expect(result.success).toBe(false)
    })

    it('rifiuta formato errato', () => {
      const backup = makeValidBackup() as any
      backup.format = 'altro-formato'
      const result = BackupFileSchema.safeParse(backup)
      expect(result.success).toBe(false)
    })

    it('rifiuta versione errata', () => {
      const backup = makeValidBackup() as any
      backup.version = 2
      const result = BackupFileSchema.safeParse(backup)
      expect(result.success).toBe(false)
    })

    it('rifiuta cipher errato', () => {
      const backup = makeValidBackup() as any
      backup.cipher.name = 'AES-128-GCM'
      const result = BackupFileSchema.safeParse(backup)
      expect(result.success).toBe(false)
    })
  })

  describe('parseBackup / serializeBackup', () => {
    it('parse e serialize round-trip', () => {
      const backup = makeValidBackup()
      const json = JSON.stringify(backup)
      const parsed = parseBackup(json)
      const serialized = serializeBackup(parsed)
      const reparsed = parseBackup(serialized)
      expect(reparsed.format).toBe(backup.format)
      expect(reparsed.version).toBe(backup.version)
    })
  })

  describe('validateBackup', () => {
    it('restituisce ok:true per JSON valido', () => {
      const result = validateBackup(JSON.stringify(makeValidBackup()))
      expect(result.ok).toBe(true)
    })

    it('restituisce ok:false per JSON invalido', () => {
      const result = validateBackup('{"format":"wrong"}')
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBeTruthy()
      }
    })

    it('restituisce ok:false per JSON non parseabile', () => {
      const result = validateBackup('not json at all')
      expect(result.ok).toBe(false)
    })
  })

  describe('createBackupDraft', () => {
    it('crea draft con profili e activeProfileIds', () => {
      const profiles = [
        makeProfile({ role: 'adulto' }),
        makeProfile({ role: 'minore' }),
      ]
      const draft = createBackupDraft(profiles)
      expect(draft.profiles).toHaveLength(2)
      expect(draft.activeProfileIds.adulto).toBe(profiles[0]!.id)
      expect(draft.activeProfileIds.minore).toBe(profiles[1]!.id)
      expect(draft.activeProfileIds.delegato).toBeNull()
    })
  })
})
