export interface NormalizedRect {
  x: number
  y: number
  w: number
  h: number
}

export type PersonRole = 'adulto' | 'minore' | 'delegato'

export type SignatureRole =
  | 'SIGN_DECLARANT'
  | 'SIGN_PARENT_1'
  | 'SIGN_PARENT_2'
  | 'SIGN_MINOR'

export type SemanticKey =
  | 'NOME'
  | 'COGNOME'
  | 'CF'
  | 'DATA_NASCITA'
  | 'LUOGO_NASCITA'
  | 'RESIDENZA'
  | 'TELEFONO'
  | 'EMAIL'
  | 'SIGN_DATE'
  | 'SIGN_DECLARANT'
  | 'SIGN_PARENT_1'
  | 'SIGN_PARENT_2'
  | 'SIGN_MINOR'
  | 'CONSENSO_PRIVACY'
  | 'CONSENSO_IMAGE'
  | 'CONSENSO_TRATTAMENTO'
  | 'CONSENSO_COMMUNICAZIONI'
  | 'FIRMA'
  | 'ALLEGATO'

export interface VaultProfile {
  id: string
  role: PersonRole
  nome: string
  cognome: string
  codiceFiscale?: string
  dataNascita?: string
  luogoNascita?: string
  residenza?: string
  telefono?: string
  email?: string
  signatureDataUrl?: string
  createdAt: number
  updatedAt: number
}

export interface DetectedField {
  id: string
  semanticKey: SemanticKey | null
  rect: NormalizedRect
  page: number
  tier: 1 | 2 | 3
  confidence: number
  rawLabel: string
  isCheckbox: boolean
  isSignature: boolean
  combCount?: number
  requiresAnchor: boolean
}

export interface ConsentOption {
  id: string
  label: string
  value: boolean
}

export interface ConsentGroup {
  id: string
  page: number
  rect: NormalizedRect
  options: ConsentOption[]
  selectedOptionId: string | null
  semanticKey: SemanticKey
}

export interface LayoutPatch {
  id: string
  fieldId: string
  page: number
  rect: NormalizedRect
  value?: string
  createdAt: number
  updatedAt: number
}

export interface VaultMeta {
  id: string
  salt: string
  pinWrap: EncryptedBlob
  recoveryWrap: EncryptedBlob
  dekChecksum: string
  iterations: number
  createdAt: number
  updatedAt: number
}

export interface EncryptedBlob {
  iv: string
  ciphertext: string
}

export interface VaultData {
  profiles: VaultProfile[]
  activeProfileIds: Record<PersonRole, string | null>
}

export interface AppSettings {
  autoLockMinutes: number
  ocrDownloaded: boolean
  biometricEnabled: boolean
}

export type DetectionTier = 1 | 2 | 3

export interface PageTextItem {
  str: string
  transform: number[]
  width: number
  height: number
}

export interface DetectedLine {
  x: number
  y: number
  w: number
  h: number
  page: number
}

export interface DetectedBox {
  x: number
  y: number
  w: number
  h: number
  page: number
  kind: 'rect' | 'checkbox' | 'comb'
}
