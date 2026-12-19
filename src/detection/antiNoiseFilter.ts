import type { DetectedField, PageTextItem } from '../types/domain'
import {
  findSemanticKey,
  isStopword,
  matchesNegativeFilter,
  hasPhysicalAnchor,
  CONSENT_PAIR_PATTERNS,
} from '../config/italianDictionary'

const MIN_LABEL_LENGTH = 2
const MAX_LABEL_LENGTH = 80
const MIN_ANCHOR_CONFIDENCE = 0.5

export interface FilterResult {
  accepted: DetectedField[]
  rejected: { field: DetectedField; reason: string }[]
}

function isProseFragment(text: string): boolean {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length > 12) return true
  const stopwordRatio = words.filter(isStopword).length / words.length
  if (stopwordRatio > 0.4 && words.length > 4) return true
  if (/[.;:]{2,}/.test(text)) return true
  if (text.length > MAX_LABEL_LENGTH) return true
  return false
}

function isGenericConsentTrigger(text: string): boolean {
  const lower = text.toLowerCase()
  const genericTriggers = ['privacy', 'trattamento', 'comunicazioni', 'immagine', 'uscite']
  if (genericTriggers.some((t) => lower === t || lower === `${t} `)) return true
  return false
}

function isReflexiveSi(text: string): boolean {
  const lower = text.toLowerCase()
  const reflexivePatterns = [
    /\bsi\s+dichiara/i,
    /\bsi\s+allega/i,
    /\bsi\s+prega/i,
    /\bsi\s+communicara/i,
    /\bsi\s+richiede/i,
    /\bsi\s+fornisce/i,
  ]
  return reflexivePatterns.some((p) => p.test(lower))
}

function isIsolatedOorZero(text: string): boolean {
  const trimmed = text.trim()
  return trimmed === 'o' || trimmed === 'O' || trimmed === '0'
}

function hasConsentPair(text: string): boolean {
  return CONSENT_PAIR_PATTERNS.some((p) => p.test(text))
}

function hasValidCheckboxGlyph(text: string): boolean {
  return /[□☐■▢✓✔✗✘]/.test(text)
}

export function filterDetectedFields(
  fields: DetectedField[],
  _pageText: PageTextItem[],
): FilterResult {
  const accepted: DetectedField[] = []
  const rejected: { field: DetectedField; reason: string }[] = []

  for (const field of fields) {
    const label = field.rawLabel.trim()

    if (isIsolatedOorZero(label)) {
      rejected.push({ field, reason: 'isola_o_o_zero' })
      continue
    }

    if (isReflexiveSi(label)) {
      rejected.push({ field, reason: 'si_riflessivo' })
      continue
    }

    if (label.length < MIN_LABEL_LENGTH) {
      rejected.push({ field, reason: 'label_troppo_corta' })
      continue
    }

    if (isGenericConsentTrigger(label) && !hasConsentPair(label) && !field.isCheckbox) {
      rejected.push({ field, reason: 'trigger_consenso_generico' })
      continue
    }

    if (matchesNegativeFilter(label)) {
      rejected.push({ field, reason: 'filtro_negativo_GDPR' })
      continue
    }

    if (isProseFragment(label) && !field.isCheckbox && !hasPhysicalAnchor(label)) {
      rejected.push({ field, reason: 'frammento_prosa' })
      continue
    }

    if (!field.isCheckbox && !hasPhysicalAnchor(label) && field.requiresAnchor) {
      const semanticKey = findSemanticKey(label)
      if (!semanticKey) {
        rejected.push({ field, reason: 'nessuna_ancora_fisica' })
        continue
      }
    }

    if (field.semanticKey === 'CONSENSO_PRIVACY' || field.semanticKey === 'CONSENSO_IMAGE' || field.semanticKey === 'CONSENSO_COMMUNICAZIONI') {
      if (!field.isCheckbox && !hasConsentPair(label) && !hasValidCheckboxGlyph(label)) {
        rejected.push({ field, reason: 'consenso_senza_casella' })
        continue
      }
    }

    field.confidence = Math.max(field.confidence, MIN_ANCHOR_CONFIDENCE)
    accepted.push(field)
  }

  return { accepted, rejected }
}

export function extractLabelFromTextItems(items: PageTextItem[]): string {
  return items.map((i) => i.str).join(' ').trim()
}

export function isValidFieldLabel(label: string): boolean {
  const trimmed = label.trim()
  if (trimmed.length < MIN_LABEL_LENGTH) return false
  if (trimmed.length > MAX_LABEL_LENGTH) return false
  if (isIsolatedOorZero(trimmed)) return false
  if (isReflexiveSi(trimmed)) return false
  if (matchesNegativeFilter(trimmed)) return false
  if (isProseFragment(trimmed)) return false
  return true
}
