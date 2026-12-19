import type { SemanticKey } from '../types/domain'

export interface DictEntry {
  key: SemanticKey
  patterns: RegExp[]
  weight: number
}

export const SEMANTIC_DICTIONARY: DictEntry[] = [
  {
    key: 'NOME',
    patterns: [/^nome\b/i, /\bnome\s+e\s+cognome\b/i, /\bil\s+nome\b/i],
    weight: 0.9,
  },
  {
    key: 'COGNOME',
    patterns: [/^cognome\b/i, /\bcognome\b/i, /\bil\s+cognome\b/i],
    weight: 0.9,
  },
  {
    key: 'CF',
    patterns: [/codice\s+fiscale/i, /\bCF\b/, /\bc\.f\./i, /cod\.?\s*fisc/i],
    weight: 0.95,
  },
  {
    key: 'DATA_NASCITA',
    patterns: [/data\s+di\s+nascita/i, /nato\s+a\s+il/i, /nato\s+il/i, /data\s+nascita/i],
    weight: 0.9,
  },
  {
    key: 'LUOGO_NASCITA',
    patterns: [/luogo\s+di\s+nascita/i, /nato\s+a\s*\(?/i, /comune\s+di\s+nascita/i],
    weight: 0.85,
  },
  {
    key: 'RESIDENZA',
    patterns: [/residenza/i, /domicilio/i, /indirizzo\s+residenza/i, /via\s+.*\bciv/i],
    weight: 0.8,
  },
  {
    key: 'TELEFONO',
    patterns: [/telefono/i, /cellulare/i, /tel\.?\b/i, /contatto\b/i],
    weight: 0.75,
  },
  {
    key: 'EMAIL',
    patterns: [/e-?mail/i, /email/i, /posta\s+elettronica/i, /indirizzo\s+email/i],
    weight: 0.8,
  },
  {
    key: 'SIGN_DATE',
    patterns: [/data\s+compilazione/i, /data\s+firma/i, /li\s+.*\d{4}/i, /data\s+odierna/i],
    weight: 0.7,
  },
  {
    key: 'CONSENSO_PRIVACY',
    patterns: [/trattamento\s+dei\s+dati\s+personali/i, /informativa\s+privacy/i, /ai\s+trattamento\s+dati/i],
    weight: 0.9,
  },
  {
    key: 'CONSENSO_IMAGE',
    patterns: [/utilizzo\s+immagine/i, /autorizzo\s+.*immagine/i, /trattamento\s+immagine/i],
    weight: 0.85,
  },
  {
    key: 'CONSENSO_COMMUNICAZIONI',
    patterns: [/contatti\s+per\s+comunicazioni/i, /invio\s+comunicazioni/i, /contatti\s+commerciali/i],
    weight: 0.8,
  },
]

export const STOPWORDS_IT = new Set([
  'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una',
  'di', 'a', 'da', 'in', 'con', 'su', 'per', 'tra', 'fra',
  'che', 'chi', 'cui', 'come', 'dove', 'quando', 'perché',
  'il', 'della', 'dello', 'della', 'dei', 'degli', 'delle',
  'al', 'allo', 'alla', 'ai', 'agli', 'alle',
  'del', 'dello', 'della', 'dei', 'degli', 'delle',
  'nel', 'nello', 'nella', 'nei', 'negli', 'nelle',
  'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle',
  'si', 'più', 'anche', 'como', 'dove', 'quando',
  'deve', 'devono', 'devono', 'sarà', 'saranno',
  'può', 'possono', 'deve', 'devero', 'vero',
  'questo', 'questa', 'questi', 'queste', 'quel', 'quella',
  'oggetto', 'riguardo', 'riguarda', 'riguardante',
  'ai sensi', 'ai fini', 'ai fini di', 'ai sensi di',
  'ai sensi e', 'ai fini e', 'ex art', 'articolo',
  'comma', 'lettera', 'punto', 'allegato', 'allegati',
])

export const NEGATIVE_FILTER_PATTERNS: RegExp[] = [
  /privacy.*trattamento.*dati.*personali.*garante/i,
  /diritto\s+di\s+accesso/i,
  /diritto\s+di\s+rettifica/i,
  /diritto\s+di\s+cancellazione/i,
  /diritto\s+di\s+limitazione/i,
  /diritto\s+di\s+portabilità/i,
  /diritto\s+di\s+opposizione/i,
  /reclamo\s+al\s+garante/i,
  /responsabile\s+del\s+trattamento/i,
  / Titolare\s+del\s+trattamento/i,
  /finalità\s+del\s+trattamento/i,
  /base\s+giuridica/i,
  /periodo\s+di\s+conservazione/i,
  /destinatari\s+dei\s+dati/i,
  /trasferimento\s+internazionale/i,
  /sicurezza\s+del\s+trattamento/i,
]

export const CONSENT_PAIR_PATTERNS: RegExp[] = [
  /autorizzo[^s]*\s*\/\s*non\s+autorizzo/i,
  /acconsento\s*\/\s*non\s+acconsento/i,
  /accetto\s*\/\s*non\s+accetto/i,
  /sì\s*\/\s*no/i,
  /sì\s+no/i,
  /autorizzo\s+.*non\s+autorizzo/i,
  /acconsento\s+.*non\s+acconsento/i,
]

export const PHYSICAL_ANCHOR_PATTERNS: RegExp[] = [
  /_{4,}/,
  /\.{5,}/,
  /□/,
  /☐/,
  /■/,
  /▢/,
  /\[( |x|X)\]/,
  /\(\s*\)/,
]

export function findSemanticKey(label: string): SemanticKey | null {
  let best: { key: SemanticKey; score: number } | null = null
  for (const entry of SEMANTIC_DICTIONARY) {
    for (const pattern of entry.patterns) {
      if (pattern.test(label)) {
        const score = entry.weight
        if (!best || score > best.score) {
          best = { key: entry.key, score }
        }
      }
    }
  }
  return best?.key ?? null
}

export function isStopword(word: string): boolean {
  return STOPWORDS_IT.has(word.toLowerCase())
}

export function matchesNegativeFilter(text: string): boolean {
  return NEGATIVE_FILTER_PATTERNS.some((p) => p.test(text))
}

export function hasPhysicalAnchor(text: string): boolean {
  return PHYSICAL_ANCHOR_PATTERNS.some((p) => p.test(text))
}
