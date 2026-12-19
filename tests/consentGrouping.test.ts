import { describe, it, expect } from 'vitest'
import {
  groupConsents,
  validateConsentGroups,
  resolveConsentValue,
} from '../src/detection/consentGrouping'
import type { DetectedField } from '../src/types/domain'

function makeConsentField(
  id: string,
  label: string,
  semanticKey: DetectedField['semanticKey'],
  rect = { x: 0.1, y: 0.1, w: 0.3, h: 0.05 },
  page = 0,
): DetectedField {
  return {
    id,
    semanticKey,
    rect,
    page,
    tier: 2,
    confidence: 0.9,
    rawLabel: label,
    isCheckbox: true,
    isSignature: false,
    requiresAnchor: false,
  }
}

describe('consentGrouping', () => {
  describe('groupConsents', () => {
    it('crea gruppo per consenso privacy con pair Sì/No', () => {
      const fields = [
        makeConsentField('c1', 'Autorizzo / Non autorizzo il trattamento dati', 'CONSENSO_PRIVACY'),
      ]
      const { groups, ungrouped } = groupConsents(fields)
      expect(groups).toHaveLength(1)
      expect(groups[0]!.options).toHaveLength(2)
      expect(groups[0]!.selectedOptionId).toBeNull()
      expect(ungrouped).toHaveLength(0)
    })

    it('nessuna preselezione: selectedOptionId sempre null', () => {
      const fields = [
        makeConsentField('c1', 'Accetto / Non accetto', 'CONSENSO_PRIVACY'),
      ]
      const { groups } = groupConsents(fields)
      expect(groups[0]!.selectedOptionId).toBeNull()
    })

    it('raggruppa consensi vicini sulla stessa pagina', () => {
      const fields = [
        makeConsentField('c1', 'Autorizzo privacy', 'CONSENSO_PRIVACY', { x: 0.1, y: 0.1, w: 0.3, h: 0.05 }),
        makeConsentField('c2', 'Autorizzo immagine', 'CONSENSO_IMAGE', { x: 0.1, y: 0.16, w: 0.3, h: 0.05 }),
      ]
      const { groups } = groupConsents(fields)
      expect(groups.length).toBeGreaterThanOrEqual(1)
    })

    it('non raggruppa consensi su pagine diverse', () => {
      const fields = [
        makeConsentField('c1', 'Privacy', 'CONSENSO_PRIVACY', { x: 0.1, y: 0.1, w: 0.3, h: 0.05 }, 0),
        makeConsentField('c2', 'Immagine', 'CONSENSO_IMAGE', { x: 0.1, y: 0.1, w: 0.3, h: 0.05 }, 1),
      ]
      const { groups } = groupConsents(fields)
      expect(groups).toHaveLength(2)
    })

    it('campi non-consenso vanno in ungrouped', () => {
      const fields = [
        makeConsentField('n1', 'Nome', 'NOME'),
        makeConsentField('c1', 'Privacy Sì/No', 'CONSENSO_PRIVACY'),
      ]
      const { groups, ungrouped } = groupConsents(fields)
      expect(groups).toHaveLength(1)
      expect(ungrouped).toHaveLength(1)
      expect(ungrouped[0]!.id).toBe('n1')
    })
  })

  describe('validateConsentGroups', () => {
    it('gruppo valido con selectedOptionId null', () => {
      const { groups } = groupConsents([
        makeConsentField('c1', 'Sì / No', 'CONSENSO_PRIVACY'),
      ])
      const result = validateConsentGroups(groups)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('rilevare selectedOptionId non null', () => {
      const { groups } = groupConsents([
        makeConsentField('c1', 'Sì / No', 'CONSENSO_PRIVACY'),
      ])
      groups[0]!.selectedOptionId = groups[0]!.options[0]!.id
      const result = validateConsentGroups(groups)
      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })
  })

  describe('resolveConsentValue', () => {
    it('restituisce null se nessuna opzione selezionata', () => {
      const { groups } = groupConsents([
        makeConsentField('c1', 'Sì / No', 'CONSENSO_PRIVACY'),
      ])
      expect(resolveConsentValue(groups[0]!)).toBeNull()
    })

    it('restituisce value dell\'opzione selezionata', () => {
      const { groups } = groupConsents([
        makeConsentField('c1', 'Autorizzo / Non autorizzo', 'CONSENSO_PRIVACY'),
      ])
      const group = groups[0]!
      const yesOption = group.options.find((o) => o.value === true)!
      group.selectedOptionId = yesOption.id
      expect(resolveConsentValue(group)).toBe(true)
    })
  })
})
