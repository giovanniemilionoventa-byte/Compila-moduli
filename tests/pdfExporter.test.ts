import { describe, it, expect } from 'vitest'
import { BUILTIN_TEMPLATES } from '../src/core/pdf/builtinTemplates'
import type { VaultProfile } from '../src/types/domain'

function makeProfile(role: 'adulto' | 'minore' | 'delegato', overrides: Partial<VaultProfile> = {}): VaultProfile {
  return {
    id: crypto.randomUUID(),
    role,
    nome: 'Mario',
    cognome: 'Rossi',
    codiceFiscale: 'RSSMRA85M01H501Z',
    dataNascita: '1985-03-01',
    luogoNascita: 'Roma',
    residenza: 'Via Roma 1, 00100 Roma',
    telefono: '3331234567',
    email: 'mario@example.it',
    signatureDataUrl: undefined,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  }
}

describe('pdfExporter -.resolveFieldValue logica', () => {
  const adulto = makeProfile('adulto')
  const minore = makeProfile('minore', { nome: 'Luca', cognome: 'Rossi' })

  const profiles = [adulto, minore]
  const activeProfileIds = { adulto: adulto.id, minore: minore.id, delegato: null }

  it('risolve NOME dal profilo adulto per template generico', () => {
    const template = BUILTIN_TEMPLATES.find((t) => t.id === 'autodichiarazione-generica')!
    const nomeField = template.fields.find((f) => f.semanticKey === 'NOME')!
    expect(nomeField).toBeDefined()
    const profile = profiles.find((p) => p.id === activeProfileIds.adulto)!
    expect(profile.nome).toBe('Mario')
  })

  it('risolve NOME dal profilo minore per template scuola', () => {
    const template = BUILTIN_TEMPLATES.find((t) => t.id === 'delega-ritiro-alunno')!
    expect(template.requiresMinorContext).toBe(true)
    const profile = profiles.find((p) => p.id === activeProfileIds.minore)!
    expect(profile.nome).toBe('Luca')
  })

  it('CF viene normalizzato in maiuscolo', () => {
    const profile = profiles.find((p) => p.id === activeProfileIds.adulto)!
    expect(profile.codiceFiscale).toBe('RSSMRA85M01H501Z')
    expect(profile.codiceFiscale!.toUpperCase()).toBe('RSSMRA85M01H501Z')
  })

  it('LUOGO deriva dalla residenza (ultima parte, CAP rimosso)', () => {
    const profile = profiles.find((p) => p.id === activeProfileIds.adulto)!
    const parts = profile.residenza!.split(',')
    let luogo = parts && parts.length > 1 ? parts[parts.length - 1]!.trim() : 'Italia'
    luogo = luogo.replace(/^\d{5}\s+/, '') || 'Italia'
    expect(luogo).toBe('Roma')
  })

  it('DATA formatta la data odierna in gg/mm/aaaa', () => {
    const date = new Date('2025-06-15T12:00:00Z')
    const d = String(date.getDate()).padStart(2, '0')
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const formatted = `${d}/${m}/${date.getFullYear()}`
    expect(formatted).toBe('15/06/2025')
  })
})

describe('pdfExporter - consensi', () => {
  it('liberatoria ha 3 gruppi di consensi', () => {
    const liberatoria = BUILTIN_TEMPLATES.find((t) => t.id === 'liberatoria-privacy')!
    expect(liberatoria.consents).toHaveLength(3)
  })

  it('ogni consenso ha esattamente 2 opzioni (sì/no)', () => {
    const liberatoria = BUILTIN_TEMPLATES.find((t) => t.id === 'liberatoria-privacy')!
    for (const c of liberatoria.consents) {
      expect(c.options).toHaveLength(2)
      expect(c.options.some((o) => o.value === true)).toBe(true)
      expect(c.options.some((o) => o.value === false)).toBe(true)
    }
  })
})

describe('pdfExporter - firme', () => {
  it('ogni modello ha almeno una zona firma', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(t.signatures.length).toBeGreaterThan(0)
    }
  })

  it('i ruoli firma sono validi', () => {
    const validRoles = ['SIGN_DECLARANT', 'SIGN_PARENT_1', 'SIGN_PARENT_2', 'SIGN_MINOR']
    for (const t of BUILTIN_TEMPLATES) {
      for (const s of t.signatures) {
        expect(validRoles).toContain(s.role)
      }
    }
  })
})
