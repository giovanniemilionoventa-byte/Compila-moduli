import type { VaultProfile, PersonRole, SemanticKey, SignatureRole } from '../types/domain'

export interface ResolvedValue {
  semanticKey: SemanticKey
  value: string
  profileId?: string
  profileRole?: PersonRole
  signatureRole?: SignatureRole
  isDynamic: boolean
}

export interface ResolutionContext {
  profiles: VaultProfile[]
  activeProfileIds: Record<PersonRole, string | null>
  currentDate: Date
}

function getProfileByRole(
  role: PersonRole,
  ctx: ResolutionContext,
): VaultProfile | null {
  const profileId = ctx.activeProfileIds[role]
  if (!profileId) return null
  return ctx.profiles.find((p) => p.id === profileId) ?? null
}

function formatItalianDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

function formatItalianDateLong(date: Date): string {
  const months = [
    'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
  ]
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`
}

export function resolveSignatureRole(profileRole: PersonRole): SignatureRole {
  switch (profileRole) {
    case 'adulto':
      return 'SIGN_DECLARANT'
    case 'minore':
      return 'SIGN_MINOR'
    case 'delegato':
      return 'SIGN_PARENT_1'
    default:
      return 'SIGN_DECLARANT'
  }
}

export function canProfileSign(profile: VaultProfile, requiredSignatureRole: SignatureRole): boolean {
  const profileSignatureRole = resolveSignatureRole(profile.role)
  if (profileSignatureRole === requiredSignatureRole) return true
  if (requiredSignatureRole === 'SIGN_PARENT_1' && profile.role === 'adulto') return true
  if (requiredSignatureRole === 'SIGN_PARENT_2' && profile.role === 'adulto') return true
  if (requiredSignatureRole === 'SIGN_DECLARANT' && profile.role === 'adulto') return true
  return false
}

export function resolveValue(
  semanticKey: SemanticKey,
  ctx: ResolutionContext,
): ResolvedValue | null {
  const today = ctx.currentDate

  switch (semanticKey) {
    case 'SIGN_DATE': {
      return {
        semanticKey,
        value: formatItalianDate(today),
        isDynamic: true,
      }
    }

    case 'SIGN_DECLARANT': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile) return null
      return {
        semanticKey,
        value: profile.signatureDataUrl ?? '',
        profileId: profile.id,
        profileRole: 'adulto',
        signatureRole: 'SIGN_DECLARANT',
        isDynamic: false,
      }
    }

    case 'SIGN_PARENT_1': {
      const profile = getProfileByRole('delegato', ctx) ?? getProfileByRole('adulto', ctx)
      if (!profile) return null
      return {
        semanticKey,
        value: profile.signatureDataUrl ?? '',
        profileId: profile.id,
        profileRole: profile.role,
        signatureRole: 'SIGN_PARENT_1',
        isDynamic: false,
      }
    }

    case 'SIGN_PARENT_2': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile) return null
      return {
        semanticKey,
        value: profile.signatureDataUrl ?? '',
        profileId: profile.id,
        profileRole: 'adulto',
        signatureRole: 'SIGN_PARENT_2',
        isDynamic: false,
      }
    }

    case 'SIGN_MINOR': {
      const profile = getProfileByRole('minore', ctx)
      if (!profile) return null
      return {
        semanticKey,
        value: profile.signatureDataUrl ?? '',
        profileId: profile.id,
        profileRole: 'minore',
        signatureRole: 'SIGN_MINOR',
        isDynamic: false,
      }
    }

    case 'NOME': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile) return null
      return { semanticKey, value: profile.nome, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'COGNOME': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile) return null
      return { semanticKey, value: profile.cognome, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'CF': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.codiceFiscale) return null
      return { semanticKey, value: profile.codiceFiscale.toUpperCase(), profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'DATA_NASCITA': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.dataNascita) return null
      return { semanticKey, value: profile.dataNascita, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'LUOGO_NASCITA': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.luogoNascita) return null
      return { semanticKey, value: profile.luogoNascita, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'RESIDENZA': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.residenza) return null
      return { semanticKey, value: profile.residenza, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'TELEFONO': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.telefono) return null
      return { semanticKey, value: profile.telefono, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    case 'EMAIL': {
      const profile = getProfileByRole('adulto', ctx)
      if (!profile?.email) return null
      return { semanticKey, value: profile.email, profileId: profile.id, profileRole: 'adulto', isDynamic: false }
    }

    default:
      return null
  }
}

export function resolveAllValues(
  semanticKeys: SemanticKey[],
  ctx: ResolutionContext,
): Map<SemanticKey, ResolvedValue> {
  const result = new Map<SemanticKey, ResolvedValue>()
  for (const key of semanticKeys) {
    const resolved = resolveValue(key, ctx)
    if (resolved) result.set(key, resolved)
  }
  return result
}

export function getMissingSemanticKeys(
  detectedKeys: SemanticKey[],
  ctx: ResolutionContext,
): SemanticKey[] {
  const required: SemanticKey[] = ['NOME', 'COGNOME', 'CF', 'SIGN_DATE']
  const missing: SemanticKey[] = []
  for (const key of required) {
    if (!detectedKeys.includes(key)) {
      missing.push(key)
      continue
    }
    const resolved = resolveValue(key, ctx)
    if (!resolved || resolved.value === '') {
      missing.push(key)
    }
  }
  return missing
}

export function validateSignatureSeparation(
  signatureFields: { semanticKey: SemanticKey; profileRole?: PersonRole }[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  const minorFields = signatureFields.filter((f) => f.semanticKey === 'SIGN_MINOR')
  const adultFields = signatureFields.filter(
    (f) => f.semanticKey === 'SIGN_DECLARANT' || f.semanticKey === 'SIGN_PARENT_1' || f.semanticKey === 'SIGN_PARENT_2',
  )

  for (const mf of minorFields) {
    if (mf.profileRole === 'adulto') {
      errors.push('SIGN_MINOR non può essere assegnato a profilo adulto')
    }
  }
  for (const af of adultFields) {
    if (af.profileRole === 'minore') {
      errors.push(`${af.semanticKey} non può essere assegnato a profilo minore`)
    }
  }

  return { valid: errors.length === 0, errors }
}

export { formatItalianDate, formatItalianDateLong }
