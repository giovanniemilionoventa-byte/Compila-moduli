import { it } from './config/i18n.it'

export default function App() {
  return (
    <div className="min-h-full flex flex-col items-center justify-center p-4 bg-ink text-paper">
      <header className="text-center mb-8">
        <h1 className="text-4xl font-bold tracking-tight">{it.app.name}</h1>
        <p className="text-sm text-paper/60 mt-2">{it.app.tagline}</p>
      </header>
      <main className="w-full max-w-md">
        <div className="bg-accent rounded-2xl p-6 text-center">
          <p className="text-paper/70">
            App in fase di inizializzazione.
          </p>
          <p className="text-xs text-paper/40 mt-4">
            Vault cifrato · Offline-first · Zero cloud
          </p>
        </div>
      </main>
    </div>
  )
}
