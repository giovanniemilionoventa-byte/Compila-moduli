import { create } from 'zustand'
import type { VaultProfile, VaultMeta, AppSettings, PersonRole } from '../types/domain'
import { vaultStore, metaStore, wipeAllData } from '../core/storage/db'

export type LockStatus = 'onboarding' | 'locked' | 'unlocked'

interface AuthSlice {
  status: LockStatus
  vaultMeta: VaultMeta | null
  dek: CryptoKey | null
  autoLockDeadline: number | null
  setVaultMeta: (meta: VaultMeta) => void
  setDEK: (dek: CryptoKey | null) => void
  unlock: (dek: CryptoKey) => void
  lock: () => void
  setStatus: (status: LockStatus) => void
  touchAutoLock: () => void
}

interface VaultSlice {
  profiles: VaultProfile[]
  activeProfileIds: Record<PersonRole, string | null>
  setProfiles: (profiles: VaultProfile[]) => void
  upsertProfile: (profile: VaultProfile) => void
  deleteProfile: (id: string) => void
  setActiveProfile: (role: PersonRole, profileId: string | null) => void
  loadFromStorage: () => Promise<void>
}

interface WorkspaceSlice {
  currentTemplateId: string | null
  formValues: Record<string, string>
  consentValues: Record<string, boolean>
  setTemplate: (id: string | null) => void
  setFormValue: (key: string, value: string) => void
  setConsentValue: (groupId: string, value: boolean) => void
  resetWorkspace: () => void
}

interface SettingsSlice {
  settings: AppSettings
  updateSettings: (patch: Partial<AppSettings>) => void
  loadSettings: () => Promise<void>
}

interface AppStore extends AuthSlice, VaultSlice, WorkspaceSlice, SettingsSlice {}

const DEFAULT_SETTINGS: AppSettings = {
  autoLockMinutes: 5,
  ocrDownloaded: false,
  biometricEnabled: false,
}

function wipeMemory(): Partial<AppStore> {
  return {
    dek: null,
    profiles: [],
    activeProfileIds: { adulto: null, minore: null, delegato: null },
    formValues: {},
    consentValues: {},
    currentTemplateId: null,
    autoLockDeadline: null,
  }
}

export const useAppStore = create<AppStore>((set, get) => ({
  status: 'onboarding',
  vaultMeta: null,
  dek: null,
  autoLockDeadline: null,
  profiles: [],
  activeProfileIds: { adulto: null, minore: null, delegato: null },
  currentTemplateId: null,
  formValues: {},
  consentValues: {},
  settings: DEFAULT_SETTINGS,

  setVaultMeta: (meta) => set({ vaultMeta: meta }),
  setDEK: (dek) => set({ dek }),
  setStatus: (status) => set({ status }),

  unlock: (dek) => {
    const minutes = get().settings.autoLockMinutes
    const deadline = minutes > 0 ? Date.now() + minutes * 60_000 : null
    set({ status: 'unlocked', dek, autoLockDeadline: deadline })
  },

  lock: () => {
    set({ status: 'locked', ...wipeMemory() })
  },

  touchAutoLock: () => {
    const { settings, status } = get()
    if (status !== 'unlocked') return
    const minutes = settings.autoLockMinutes
    const deadline = minutes > 0 ? Date.now() + minutes * 60_000 : null
    set({ autoLockDeadline: deadline })
  },

  setProfiles: (profiles) => set({ profiles }),

  upsertProfile: (profile) => {
    const profiles = get().profiles
    const idx = profiles.findIndex((p) => p.id === profile.id)
    const next = idx >= 0
      ? profiles.map((p) => (p.id === profile.id ? profile : p))
      : [...profiles, profile]
    set({ profiles: next })
  },

  deleteProfile: (id) => {
    set({
      profiles: get().profiles.filter((p) => p.id !== id),
      activeProfileIds: {
        ...get().activeProfileIds,
        adulto: get().activeProfileIds.adulto === id ? null : get().activeProfileIds.adulto,
        minore: get().activeProfileIds.minore === id ? null : get().activeProfileIds.minore,
        delegato: get().activeProfileIds.delegato === id ? null : get().activeProfileIds.delegato,
      },
    })
  },

  setActiveProfile: (role, profileId) => {
    set({ activeProfileIds: { ...get().activeProfileIds, [role]: profileId } })
  },

  loadFromStorage: async () => {
    const records = await vaultStore.getAll()
    if (!get().dek || records.length === 0) return
    const dek = get().dek!
    const { decryptRecord } = await import('../core/crypto/vaultCrypto')
    const profiles: VaultProfile[] = []
    for (const rec of records) {
      try {
        const json = await decryptRecord(dek, rec.encryptedBlob)
        profiles.push(JSON.parse(json) as VaultProfile)
      } catch {
        // record corrotto, salta
      }
    }
    const activeRaw = await metaStore.get('activeProfileIds')
    const activeProfileIds = activeRaw
      ? JSON.parse(activeRaw.value)
      : { adulto: null, minore: null, delegato: null }
    set({ profiles, activeProfileIds })
  },

  setTemplate: (id) => set({ currentTemplateId: id }),
  setFormValue: (key, value) =>
    set({ formValues: { ...get().formValues, [key]: value } }),
  setConsentValue: (groupId, value) =>
    set({ consentValues: { ...get().consentValues, [groupId]: value } }),
  resetWorkspace: () =>
    set({ currentTemplateId: null, formValues: {}, consentValues: {} }),

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch }
    set({ settings })
    metaStore.set('settings', JSON.stringify(settings)).catch(() => {})
    if (patch.autoLockMinutes !== undefined && get().status === 'unlocked') {
      get().touchAutoLock()
    }
  },

  loadSettings: async () => {
    const raw = await metaStore.get('settings')
    if (raw) {
      try {
        set({ settings: { ...DEFAULT_SETTINGS, ...JSON.parse(raw.value) } })
      } catch {
        set({ settings: DEFAULT_SETTINGS })
      }
    }
  },
}))

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      const { status, autoLockDeadline } = useAppStore.getState()
      if (status === 'unlocked' && autoLockDeadline && Date.now() > autoLockDeadline) {
        useAppStore.getState().lock()
      }
    } else {
      const { status, autoLockDeadline } = useAppStore.getState()
      if (status === 'unlocked' && autoLockDeadline && Date.now() > autoLockDeadline) {
        useAppStore.getState().lock()
      } else if (status === 'unlocked') {
        useAppStore.getState().touchAutoLock()
      }
    }
  })

  setInterval(() => {
    const { status, autoLockDeadline, lock } = useAppStore.getState()
    if (status === 'unlocked' && autoLockDeadline && Date.now() > autoLockDeadline) {
      lock()
    }
  }, 30_000)
}

export async function persistVaultProfile(profile: VaultProfile, dek: CryptoKey): Promise<void> {
  const { encryptRecord } = await import('../core/crypto/vaultCrypto')
  const encryptedBlob = await encryptRecord(dek, JSON.stringify(profile))
  await vaultStore.set({ id: profile.id, encryptedBlob, updatedAt: profile.updatedAt })
}

export async function persistActiveProfiles(
  activeProfileIds: Record<PersonRole, string | null>,
): Promise<void> {
  await metaStore.set('activeProfileIds', JSON.stringify(activeProfileIds))
}

export { wipeAllData }
