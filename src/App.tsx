import { useEffect, useState } from 'react'
import { Home, Users, FileText, Settings, Lock } from 'lucide-react'
import { useAppStore } from './state/useAppStore'
import { metaStore } from './core/storage/db'
import type { VaultMeta } from './types/domain'
import { OnboardingScreen } from './components/lock/OnboardingScreen'
import { UnlockScreen } from './components/lock/UnlockScreen'
import { HomeScreen } from './components/home/HomeScreen'
import { VaultScreen } from './components/vault/VaultScreen'
import { ModelsScreen } from './components/models/ModelsScreen'
import { SettingsScreen } from './components/settings/SettingsScreen'

type Tab = 'home' | 'vault' | 'models' | 'settings'

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'vault', label: 'Vault', icon: Users },
  { id: 'models', label: 'Modelli', icon: FileText },
  { id: 'settings', label: 'Impostazioni', icon: Settings },
]

export default function App() {
  const {
    status,
    vaultMeta,
    profiles,
    setVaultMeta,
    unlock,
    setStatus,
    loadFromStorage,
    loadSettings,
  } = useAppStore()
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const [metaLoaded, setMetaLoaded] = useState(false)

  useEffect(() => {
    const init = async () => {
      await loadSettings()
      const raw = await metaStore.get('vaultMeta')
      if (raw) {
        const meta = JSON.parse(raw.value) as VaultMeta
        setVaultMeta(meta)
        setStatus('locked')
      } else {
        setStatus('onboarding')
      }
      setMetaLoaded(true)
    }
    init()
  }, [])

  useEffect(() => {
    if (status === 'unlocked') {
      loadFromStorage()
    }
  }, [status])

  const handleOnboardingComplete = (meta: VaultMeta, decryptedDEK: CryptoKey) => {
    setVaultMeta(meta)
    unlock(decryptedDEK)
  }

  const handleUnlock = (decryptedDEK: CryptoKey) => {
    unlock(decryptedDEK)
  }

  const handleReset = async () => {
    const { wipeAllData } = await import('./core/storage/db')
    await wipeAllData()
    localStorage.clear()
    useAppStore.setState({ status: 'onboarding', vaultMeta: null, dek: null })
    window.location.reload()
  }

  if (!metaLoaded) {
    return (
      <div className="min-h-full flex items-center justify-center bg-ink text-paper">
        <div className="text-center">
          <div className="animate-pulse text-4xl mb-4">🔒</div>
          <p className="text-paper/50">Caricamento…</p>
        </div>
      </div>
    )
  }

  if (status === 'onboarding') {
    return <OnboardingScreen onComplete={handleOnboardingComplete} />
  }

  if (status === 'locked' && vaultMeta) {
    return <UnlockScreen vaultMeta={vaultMeta} onUnlock={handleUnlock} onReset={handleReset} />
  }

  if (status !== 'unlocked') {
    return (
      <div className="min-h-full flex items-center justify-center bg-ink text-paper">
        <button
          onClick={() => vaultMeta ? setStatus('locked') : setStatus('onboarding')}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent"
        >
          <Lock size={18} /> Sblocca
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-full flex flex-col bg-ink text-paper">
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'home' && <HomeScreen onNavigate={setActiveTab} profileCount={profiles.length} />}
        {activeTab === 'vault' && <VaultScreen />}
        {activeTab === 'models' && <ModelsScreen />}
        {activeTab === 'settings' && <SettingsScreen />}
      </main>

      <nav className="sticky bottom-0 border-t border-paper/10 bg-ink/95 backdrop-blur-safe">
        <div className="flex">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] transition-colors ${
                  isActive ? 'text-paper' : 'text-paper/40'
                }`}
              >
                <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[10px] font-medium">{tab.label}</span>
                {isActive && <div className="w-1 h-1 rounded-full bg-paper" />}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
