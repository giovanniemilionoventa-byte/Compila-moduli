import { describe, it, expect, beforeEach } from 'vitest'
import {
  resolveValue,
  resolveSignatureRole,
  canProfileSign,
  validateSignatureSeparation,
  formatItalianDate,
  type ResolutionContext,
} from '../src/detection/valueResolver'
import type { VaultProfile, PersonRole } from '../src/types/domain'

function makeProfile(role: PersonRole, overrides: Partial<VaultProfile> = {}): VaultProfile {
  return {
    id: crypto.randomUUID(),
    role,
    nome: 'Mario',
    cognome: 'Rossi',
    codiceFiscale: 'RSSMRA85M01H501Z',
    dataNascita: '01/03/1985',
    luogoNascita: 'Roma',
    residenza: 'Via Roma 1, 00100 Roma',
    telefono: '3331234567',
    email: 'mario@example.it',
    signatureDataUrl: 'data:image/png;base64,xxx',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  }
}

describe('valueResolver', () => {
  let ctx: ResolutionContext
  let adulto: VaultProfile
  let minore: VaultProfile
  let delegato: VaultProfile

  beforeEach(() => {
    adulto = makeProfile('adulto')
    minore = makeProfile('minore', { nome: 'Luca', cognome: 'Rossi' })
    delegato = makeProfile('delegato', { nome: 'Paolo', cognome: 'Bianchi' })
    ctx = {
      profiles: [adulto, minore, delegato],
      activeProfileIds: {
        adulto: adulto.id,
        minore: minore.id,
        delegato: delegato.id,
      },
      currentDate: new Date('2025-06-15T12:00:00Z'),
    }
  })

  describe('formatItalianDate', () => {
    it('formatta data in gg/mm/aaaa', () => {
      const date = new Date('2025-06-15T12:00:00Z')
      expect(formatItalianDate(date)).toBe('15/06/2025')
    })
  })

  describe('resolveSignatureRole', () => {
    it('adulto → SIGN_DECLARANT', () => {
      expect(resolveSignatureRole('adulto')).toBe('SIGN_DECLARANT')
    })
    it('minore → SIGN_MINOR', () => {
      expect(resolveSignatureRole('minore')).toBe('SIGN_MINOR')
    })
    it('delegato → SIGN_PARENT_1', () => {
      expect(resolveSignatureRole('delegato')).toBe('SIGN_PARENT_1')
    })
  })

  describe('canProfileSign', () => {
    it('adulto può firmare come SIGN_DECLARANT', () => {
      expect(canProfileSign(adulto, 'SIGN_DECLARANT')).toBe(true)
    })
    it('minore NON può firmare come SIGN_DECLARANT', () => {
      expect(canProfileSign(minore, 'SIGN_DECLARANT')).toBe(false)
    })
    it('minore può firmare come SIGN_MINOR', () => {
      expect(canProfileSign(minore, 'SIGN_MINOR')).toBe(true)
    })
    it('adulto NON può firmare come SIGN_MINOR', () => {
      expect(canProfileSign(adulto, 'SIGN_MINOR')).toBe(false)
    })
  })

  describe('resolveValue SIGN_DATE', () => {
    it('restituisce data dinamical currentDate', () => {
      const result = resolveValue('SIGN_DATE', ctx)
      expect(result).not.toBeNull()
      expect(result!.value).toBe('15/06/2025')
      expect(result!.isDynamic).toBe(true)
    })
  })

  describe('resolveValue anagrafica', () => {
    it('risolve NOME da profilo adulto attivo', () => {
      const result = resolveValue('NOME', ctx)
      expect(result?.value).toBe('Mario')
      expect(result?.profileRole).toBe('adulto')
    })

    it('risolve COGNOME da profilo adulto attivo', () => {
      const result = resolveValue('COGNOME', ctx)
      expect(result?.value).toBe('Rossi')
    })

    it('risolve CF in maiuscolo', () => {
      const result = resolveValue('CF', ctx)
      expect(result?.value).toBe('RSSMRA85M01H501Z')
    })

    it('restituisce null se profilo adulto non attivo', () => {
      ctx.activeProfileIds.adulto = null
      const result = resolveValue('NOME', ctx)
      expect(result).toBeNull()
    })
  })

  describe('resolveValue firme', () => {
    it('risolve SIGN_DECLARANT da adulto', () => {
      const result = resolveValue('SIGN_DECLARANT', ctx)
      expect(result?.signatureRole).toBe('SIGN_DECLARANT')
      expect(result?.profileRole).toBe('adulto')
    })

    it('risolve SIGN_MINOR da minore', () => {
      const result = resolveValue('SIGN_MINOR', ctx)
      expect(result?.signatureRole).toBe('SIGN_MINOR')
      expect(result?.profileRole).toBe('minore')
    })

    it('restituisce null se firma mancante', () => {
      const profileSenzaFirma = makeProfile('adulto', { signatureDataUrl: undefined })
      ctx.profiles = [profileSenzaFirma]
      ctx.activeProfileIds.adulto = profileSenzaFirma.id
      const result = resolveValue('SIGN_DECLARANT', ctx)
      expect(result?.value).toBe('')
    })
  })

  describe('validateSignatureSeparation', () => {
    it('accetta separazione corretta firme', () => {
      const result = validateSignatureSeparation([
        { semanticKey: 'SIGN_DECLARANT', profileRole: 'adulto' },
        { semanticKey: 'SIGN_MINOR', profileRole: 'minore' },
      ])
      expect(result.valid).toBe(true)
    })

    it('rifiuta SIGN_MINOR assegnato ad adulto', () => {
      const result = validateSignatureSeparation([
        { semanticKey: 'SIGN_MINOR', profileRole: 'adulto' },
      ])
      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('rifiuta SIGN_DECLARANT assegnato a minore', () => {
      const result = validateSignatureSeparation([
        { semanticKey: 'SIGN_DECLARANT', profileRole: 'minore' },
      ])
      expect(result.valid).toBe(false)
    })
  })
})
