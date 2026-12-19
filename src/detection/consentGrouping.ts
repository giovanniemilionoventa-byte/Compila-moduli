import type { ConsentGroup, DetectedField, NormalizedRect, ConsentOption } from '../types/domain'
import { rectIoU } from '../core/pdf/coordTransform'

const CONSENT_SEMANTIC_KEYS = new Set([
  'CONSENSO_PRIVACY',
  'CONSENSO_IMAGE',
  'CONSENSO_COMMUNICAZIONI',
])

const CONSENT_GROUP_IOU = 0.15
const CONSENT_PROXIMITY_DISTANCE = 0.08

function generateId(): string {
  return crypto.randomUUID()
}

function classifyConsentType(label: string): 'privacy' | 'image' | 'communications' | null {
  const lower = label.toLowerCase()
  if (lower.includes('privacy') || lower.includes('trattamento dati') || lower.includes('informativa')) {
    return 'privacy'
  }
  if (lower.includes('immagine') || lower.includes('immagini') || lower.includes('foto')) {
    return 'image'
  }
  if (lower.includes('comunicazioni') || lower.includes('contatti') || lower.includes('newsletter')) {
    return 'communications'
  }
  return null
}

function extractConsentOptions(label: string): ConsentOption[] {
  const lower = label.toLowerCase()
  const options: ConsentOption[] = []

  if (lower.includes('autorizzo') && lower.includes('non autorizzo')) {
    options.push({ id: generateId(), label: 'Autorizzo', value: true })
    options.push({ id: generateId(), label: 'Non autorizzo', value: false })
  } else if (lower.includes('acconsento') && lower.includes('non acconsento')) {
    options.push({ id: generateId(), label: 'Acconsento', value: true })
    options.push({ id: generateId(), label: 'Non acconsento', value: false })
  } else if (lower.includes('accetto') && lower.includes('non accetto')) {
    options.push({ id: generateId(), label: 'Accetto', value: true })
    options.push({ id: generateId(), label: 'Non accetto', value: false })
  } else if (/\bsì\b/.test(label) && /\bno\b/i.test(label)) {
    options.push({ id: generateId(), label: 'Sì', value: true })
    options.push({ id: generateId(), label: 'No', value: false })
  } else {
    options.push({ id: generateId(), label: 'Sì', value: true })
    options.push({ id: generateId(), label: 'No', value: false })
  }

  return options
}

function rectCenter(rect: NormalizedRect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
}

function rectDistance(a: NormalizedRect, b: NormalizedRect): number {
  const ca = rectCenter(a)
  const cb = rectCenter(b)
  return Math.sqrt((ca.x - cb.x) ** 2 + (ca.y - cb.y) ** 2)
}

export function groupConsents(fields: DetectedField[]): {
  groups: ConsentGroup[]
  ungrouped: DetectedField[]
} {
  const consentFields = fields.filter(
    (f) => f.semanticKey && CONSENT_SEMANTIC_KEYS.has(f.semanticKey),
  )
  const nonConsent = fields.filter(
    (f) => !f.semanticKey || !CONSENT_SEMANTIC_KEYS.has(f.semanticKey),
  )

  const groups: ConsentGroup[] = []
  const used = new Set<string>()

  for (const field of consentFields) {
    if (used.has(field.id)) continue

    const groupFields = [field]
    used.add(field.id)

    for (const other of consentFields) {
      if (used.has(other.id) || other.id === field.id) continue
      if (other.page !== field.page) continue
      const iou = rectIoU(field.rect, other.rect)
      const dist = rectDistance(field.rect, other.rect)
      if (iou > CONSENT_GROUP_IOU || dist < CONSENT_PROXIMITY_DISTANCE) {
        groupFields.push(other)
        used.add(other.id)
      }
    }

    const allRects = groupFields.map((f) => f.rect)
    const minX = Math.min(...allRects.map((r) => r.x))
    const minY = Math.min(...allRects.map((r) => r.y))
    const maxX = Math.max(...allRects.map((r) => r.x + r.w))
    const maxY = Math.max(...allRects.map((r) => r.y + r.h))

    const combinedLabel = groupFields.map((f) => f.rawLabel).join(' ')
    const consentType = classifyConsentType(combinedLabel)
    const semanticKey =
      consentType === 'privacy'
        ? 'CONSENSO_PRIVACY'
        : consentType === 'image'
          ? 'CONSENSO_IMAGE'
          : consentType === 'communications'
            ? 'CONSENSO_COMMUNICAZIONI'
            : groupFields[0]!.semanticKey!

    groups.push({
      id: generateId(),
      page: field.page,
      rect: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
      options: extractConsentOptions(combinedLabel),
      selectedOptionId: null,
      semanticKey,
    })
  }

  return { groups, ungrouped: nonConsent }
}

export function validateConsentGroups(groups: ConsentGroup[]): {
  valid: boolean
  errors: string[]
} {
  const errors: string[] = []
  for (const group of groups) {
    if (group.selectedOptionId !== null) {
      errors.push(`Gruppo ${group.id}: selectedOptionId deve essere null (nessuna preselezione)`)
    }
    if (group.options.length < 2) {
      errors.push(`Gruppo ${group.id}: servono almeno 2 opzioni (Sì/No)`)
    }
    const hasYes = group.options.some((o) => o.value === true)
    const hasNo = group.options.some((o) => o.value === false)
    if (!hasYes || !hasNo) {
      errors.push(`Gruppo ${group.id}: devono esistere sia opzione positiva che negativa`)
    }
  }
  return { valid: errors.length === 0, errors }
}

export function resolveConsentValue(group: ConsentGroup): boolean | null {
  if (group.selectedOptionId === null) return null
  const option = group.options.find((o) => o.id === group.selectedOptionId)
  return option?.value ?? null
}
