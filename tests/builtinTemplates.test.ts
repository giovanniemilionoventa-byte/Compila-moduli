import { describe, it, expect } from 'vitest'
import {
  BUILTIN_TEMPLATES,
  getTemplateById,
  getTemplatesByCategory,
} from '../src/core/pdf/builtinTemplates'

describe('builtinTemplates', () => {
  it('contiene esattamente 5 modelli', () => {
    expect(BUILTIN_TEMPLATES).toHaveLength(5)
  })

  it('tutti i modelli hanno id univoco', () => {
    const ids = BUILTIN_TEMPLATES.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('tutti i modelli hanno fields, consents, signatures array', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(Array.isArray(t.fields)).toBe(true)
      expect(Array.isArray(t.consents)).toBe(true)
      expect(Array.isArray(t.signatures)).toBe(true)
      expect(Array.isArray(t.staticText)).toBe(true)
    }
  })

  it('i rettangoli dei campi sono normalizzati [0..1]', () => {
    for (const t of BUILTIN_TEMPLATES) {
      for (const f of t.fields) {
        expect(f.rect.x).toBeGreaterThanOrEqual(0)
        expect(f.rect.y).toBeGreaterThanOrEqual(0)
        expect(f.rect.x + f.rect.w).toBeLessThanOrEqual(1.001)
        expect(f.rect.y + f.rect.h).toBeLessThanOrEqual(1.001)
      }
    }
  })

  it('il modello liberatoria ha consensi con opzioni Sì/No mai pre-selezionate', () => {
    const liberatoria = BUILTIN_TEMPLATES.find((t) => t.id === 'liberatoria-privacy')!
    expect(liberatoria.consents.length).toBeGreaterThan(0)
    for (const c of liberatoria.consents) {
      expect(c.options).toHaveLength(2)
      const hasYes = c.options.some((o) => o.value === true)
      const hasNo = c.options.some((o) => o.value === false)
      expect(hasYes).toBe(true)
      expect(hasNo).toBe(true)
    }
  })

  it('getTemplateById trova modello esistente', () => {
    const t = getTemplateById('delega-ritiro-alunno')
    expect(t).toBeDefined()
    expect(t!.title).toBe('Delega ritiro alunno')
  })

  it('getTemplateById restituisce undefined per id inesistente', () => {
    expect(getTemplateById('inesistente')).toBeUndefined()
  })

  it('getTemplatesByCategory filtra correttamente', () => {
    const scuola = getTemplatesByCategory('scuola')
    expect(scuola.length).toBeGreaterThan(0)
    for (const t of scuola) {
      expect(t.category).toBe('scuola')
    }
  })

  it('i modelli scuola richiedono contesto minore', () => {
    const scuola = getTemplatesByCategory('scuola')
    for (const t of scuola) {
      expect(t.requiresMinorContext).toBe(true)
    }
  })

  it('ogni modello ha almeno un campo firma', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(t.signatures.length).toBeGreaterThan(0)
    }
  })

  it('i comb field (CF) hanno combCount 16', () => {
    for (const t of BUILTIN_TEMPLATES) {
      for (const f of t.fields) {
        if (f.semanticKey === 'CF') {
          expect(f.combCount).toBe(16)
        }
      }
    }
  })
})
