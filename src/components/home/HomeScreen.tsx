import { FileText, Users, Settings, ShieldCheck, WifiOff } from 'lucide-react'
import { BUILTIN_TEMPLATES } from '../../core/pdf/builtinTemplates'

interface HomeScreenProps {
  onNavigate: (tab: 'home' | 'vault' | 'models' | 'settings') => void
  profileCount: number
}

export function HomeScreen({ onNavigate, profileCount }: HomeScreenProps) {
  return (
    <div className="p-4 pb-24">
      <header className="text-center py-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent mb-3">
          <ShieldCheck size={32} className="text-paper" />
        </div>
        <h1 className="text-2xl font-bold text-paper">ModuliZero</h1>
        <p className="text-sm text-paper/50 mt-1">Moduli italiani, offline e privati</p>
      </header>

      <div className="flex items-center justify-center gap-2 mb-6">
        <span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-green-500/10 text-green-400">
          <WifiOff size={12} /> Offline-first
        </span>
        <span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-400">
          <ShieldCheck size={12} /> Cifrato
        </span>
      </div>

      <div className="space-y-3">
        <button
          onClick={() => onNavigate('models')}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-accent/40 border border-paper/10 text-left active:scale-[0.98] transition-transform min-h-[44px]"
        >
          <div className="p-3 rounded-xl bg-paper text-ink">
            <FileText size={24} />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-paper text-base">Compila un modulo</p>
            <p className="text-sm text-paper/50">{BUILTIN_TEMPLATES.length} modelli italiani preimpostati</p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('vault')}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-accent/40 border border-paper/10 text-left active:scale-[0.98] transition-transform min-h-[44px]"
        >
          <div className="p-3 rounded-xl bg-paper/10">
            <Users size={24} className="text-paper" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-paper text-base">Le mie schede</p>
            <p className="text-sm text-paper/50">
              {profileCount > 0 ? `${profileCount} profilo/i salvato/i` : 'Nessun profilo — aggiungi i tuoi dati'}
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('settings')}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-accent/40 border border-paper/10 text-left active:scale-[0.98] transition-transform min-h-[44px]"
        >
          <div className="p-3 rounded-xl bg-paper/10">
            <Settings size={24} className="text-paper" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-paper text-base">Impostazioni</p>
            <p className="text-sm text-paper/50">Backup, auto-lock, reset</p>
          </div>
        </button>
      </div>

      <footer className="mt-8 text-center">
        <p className="text-xs text-paper/30">
          I tuoi dati non lasciano mai il dispositivo.
          <br />
          Zero server, zero account, zero cloud.
        </p>
      </footer>
    </div>
  )
}
