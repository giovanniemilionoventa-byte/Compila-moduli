import { describe, it, expect } from 'vitest'
import {
  filterDetectedFields,
  isValidFieldLabel,
} from '../src/detection/antiNoiseFilter'
import type { DetectedField } from '../src/types/domain'

function makeField(overrides: Partial<DetectedField>): DetectedField {
  return {
    id: crypto.randomUUID(),
    semanticKey: null,
    rect: { x: 0.1, y: 0.1, w: 0.3, h: 0.05 },
    page: 0,
    tier: 2,
    confidence: 0.8,
    rawLabel: 'Test',
    isCheckbox: false,
    isSignature: false,
    requiresAnchor: true,
    ...overrides,
  }
}

describe('antiNoiseFilter', () => {
  describe('isValidFieldLabel', () => {
    it('accetta etichetta valida con ancora fisica', () => {
      expect(isValidFieldLabel('Nome ________________')).toBe(true)
    })

    it('rifiuta "o" isolata', () => {
      expect(isValidFieldLabel('o')).toBe(false)
    })

    it('rifiuta "O" maiuscola isolata', () => {
      expect(isValidFieldLabel('O')).toBe(false)
    })

    it('rifiuta "0" isolato', () => {
      expect(isValidFieldLabel('0')).toBe(false)
    })

    it('rifiuta "si" senza accento in contesto riflessivo', () => {
      expect(isValidFieldLabel('si dichiara di essere')).toBe(false)
    })

    it('rifiuta frammenti GDPR', () => {
      expect(isValidFieldLabel('Il Titolare del trattamento è il Titolare...')).toBe(false)
    })

    it('accetta "Sì" con accento', () => {
      expect(isValidFieldLabel('Sì')).toBe(true)
    })

    it('rifiuta etichetta troppo corta', () => {
      expect(isValidFieldLabel('a')).toBe(false)
    })

    it('rifiuta frammento di prosa lungo', () => {
      const longText = 'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'
      expect(isValidFieldLabel(longText)).toBe(false)
    })
  })

  describe('filterDetectedFields', () => {
    it('accetta campo con ancora underscores', () => {
      const fields = [
        makeField({ rawLabel: 'Nome ________________', semanticKey: 'NOME' }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(1)
      expect(result.rejected).toHaveLength(0)
    })

    it('rifiuta campo con "o" isolata come checkbox', () => {
      const fields = [
        makeField({ rawLabel: 'o', isCheckbox: true }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(0)
      expect(result.rejected[0]?.reason).toBe('isola_o_o_zero')
    })

    it('rifiuta "si" riflessivo', () => {
      const fields = [
        makeField({ rawLabel: 'si dichiara di essere maggiorenne' }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(0)
      expect(result.rejected[0]?.reason).toBe('si_riflessivo')
    })

    it('rifiuta trigger consenso generico senza casella', () => {
      const fields = [
        makeField({ rawLabel: 'privacy', semanticKey: 'CONSENSO_PRIVACY' }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(0)
    })

    it('accetta consenso con pair Sì/No', () => {
      const fields = [
        makeField({
          rawLabel: 'Autorizzo / Non autorizzo il trattamento',
          semanticKey: 'CONSENSO_PRIVACY',
          isCheckbox: true,
        }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(1)
    })

    it('rifiuta frammento GDPR', () => {
      const fields = [
        makeField({
          rawLabel: 'Ai sensi del Reg. UE 2016/679 art. 13 il Titolare tratta i dati...',
        }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(0)
    })

    it('rifiuta etichetta senza ancora quando requiresAnchor=true', () => {
      const fields = [
        makeField({ rawLabel: 'SimpleLabel', requiresAnchor: true }),
      ]
      const result = filterDetectedFields(fields, [])
      expect(result.accepted).toHaveLength(0)
      expect(result.rejected[0]?.reason).toBe('nessuna_ancora_fisica')
    })
  })
})
