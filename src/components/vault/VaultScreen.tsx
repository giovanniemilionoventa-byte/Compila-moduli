import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { VaultProfile, PersonRole } from '../../types/domain'
import { ProfileCard } from './ProfileCard'
import { useAppStore, persistVaultProfile, persistActiveProfiles } from '../../state/useAppStore'

const ROLES: PersonRole[] = ['adulto', 'minore', 'delegato']
const ROLE_LABELS: Record<PersonRole, string> = {
  adulto: 'Adulto',
  minore: 'Minore',
  delegato: 'Delegato',
}

export function VaultScreen() {
  const {
    profiles,
    activeProfileIds,
    dek,
    upsertProfile,
    deleteProfile,
    setActiveProfile,
  } = useAppStore()
  const [, setShowNewRole] = useState<PersonRole | null>(null)

  const handleSave = async (profile: VaultProfile) => {
    upsertProfile(profile)
    if (dek) {
      await persistVaultProfile(profile, dek)
      const newActive = { ...activeProfileIds }
      if (!newActive[profile.role]) {
        newActive[profile.role] = profile.id
        setActiveProfile(profile.role, profile.id)
        await persistActiveProfiles(newActive)
      }
    }
  }

  const handleDelete = (id: string) => {
    if (confirm('Eliminare questa scheda?')) {
      deleteProfile(id)
    }
  }

  const handleSetActive = async (role: PersonRole, id: string) => {
    setActiveProfile(role, id)
    await persistActiveProfiles({ ...activeProfileIds, [role]: id })
  }

  const handleCreateProfile = (role: PersonRole) => {
    const now = Date.now()
    const profile: VaultProfile = {
      id: crypto.randomUUID(),
      role,
      nome: '',
      cognome: '',
      createdAt: now,
      updatedAt: now,
    }
    upsertProfile(profile)
    setShowNewRole(null)
  }

  const existingRoles = new Set(profiles.map((p) => p.role))
  const availableRoles = ROLES.filter((r) => !existingRoles.has(r))

  return (
    <div className="p-4 pb-24 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-paper">Le mie schede</h2>
        {availableRoles.length > 0 && (
          <div className="flex gap-2">
            {availableRoles.map((role) => (
              <button
                key={role}
                onClick={() => handleCreateProfile(role)}
                className="flex items-center gap-1 px-3 py-2 rounded-lg bg-paper text-ink text-sm font-medium min-h-[44px]"
              >
                <Plus size={16} /> {ROLE_LABELS[role]}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="text-sm text-paper/50">
        Le schede contengono i dati anagrafici_used per compilare i moduli. Sono cifrate sul dispositivo.
      </p>

      {profiles.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-paper/40 mb-4">Nessuna scheda creata</p>
          <p className="text-sm text-paper/30">Crea una scheda Adulto, Minore o Delegato per iniziare</p>
        </div>
      ) : (
        <div className="space-y-3">
          {ROLES.map((role) => {
            const profile = profiles.find((p) => p.role === role)
            if (!profile) return null
            return (
              <ProfileCard
                key={profile.id}
                profile={profile}
                isActive={activeProfileIds[role] === profile.id}
                onSave={handleSave}
                onDelete={handleDelete}
                onSetActive={handleSetActive}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
