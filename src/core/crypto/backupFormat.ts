import { z } from 'zod'
import type { VaultProfile } from '../../types/domain'

const EncryptedBlobSchema = z.object({
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
})

const VaultProfileSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(['adulto', 'minore', 'delegato']),
  nome: z.string(),
  cognome: z.string(),
  codiceFiscale: z.string().optional(),
  dataNascita: z.string().optional(),
  luogoNascita: z.string().optional(),
  residenza: z.string().optional(),
  telefono: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  signatureDataUrl: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

const VaultPayloadSchema = z.object({
  profiles: z.array(VaultProfileSchema),
  activeProfileIds: z.object({
    adulto: z.string().uuid().nullable(),
    minore: z.string().uuid().nullable(),
    delegato: z.string().uuid().nullable(),
  }),
})

export const BackupFileSchema = z.object({
  format: z.literal('moduli-vault'),
  version: z.literal(1),
  createdAt: z.number(),
  kdf: z.object({
    name: z.literal('PBKDF2'),
    hash: z.literal('SHA-256'),
    iterations: z.number().int().min(210_000),
    salt: z.string().min(1),
  }),
  cipher: z.object({
    name: z.literal('AES-256-GCM'),
    iv: z.string().min(1),
  }),
  wrappedDEK: EncryptedBlobSchema,
  payload: EncryptedBlobSchema,
  checksum: z.string().min(1),
})

export type BackupFile = z.infer<typeof BackupFileSchema>
export type VaultPayload = z.infer<typeof VaultPayloadSchema>

export function parseBackup(json: string): BackupFile {
  const data = JSON.parse(json)
  return BackupFileSchema.parse(data)
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(BackupFileSchema.parse(backup), null, 2)
}

export function createBackupDraft(profiles: VaultProfile[]): VaultPayload {
  return {
    profiles,
    activeProfileIds: {
      adulto: profiles.find((p) => p.role === 'adulto')?.id ?? null,
      minore: profiles.find((p) => p.role === 'minore')?.id ?? null,
      delegato: profiles.find((p) => p.role === 'delegato')?.id ?? null,
    },
  }
}

export function validateBackup(json: string): { ok: true; backup: BackupFile } | { ok: false; error: string } {
  try {
    const backup = parseBackup(json)
    return { ok: true, backup }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Backup non valido' }
  }
}

export const BACKUP_FILE_EXTENSION = '.moduli.vault'
export const BACKUP_FORMAT_ID = 'moduli-vault'
export const BACKUP_VERSION = 1 as const
