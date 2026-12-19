import { useState } from 'react'
import { Lock, KeyRound } from 'lucide-react'
import { unwrapDEK, verifyPIN } from '../../core/crypto/vaultCrypto'
import type { VaultMeta } from '../../types/domain'
import { requestPersistentStorage } from '../../core/storage/db'

interface UnlockScreenProps {
  vaultMeta: VaultMeta
  onUnlock: (dek: CryptoKey) => void
  onReset: () => void
}

export function UnlockScreen({ vaultMeta, onUnlock, onReset }: UnlockScreenProps) {
  const [pin, setPin] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleUnlock = async () => {
    setError('')
    if (!pin) {
      setError('Inserisci il PIN o il codice di recupero')
      return
    }
    setBusy(true)
    try {
      const wrapped = useRecovery ? vaultMeta.recoveryWrap : vaultMeta.pinWrap
      const valid = await verifyPIN(pin, vaultMeta.salt, wrapped, vaultMeta.dekChecksum)
      if (!valid) {
        setError(useRecovery ? 'Codice di recupero errato' : 'PIN errato')
        setPin('')
        return
      }
      const dek = await unwrapDEK(wrapped, vaultMeta.salt, pin)
      await requestPersistentStorage()
      onUnlock(dek)
    } catch {
      setError('Errore di sblocco')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 bg-ink text-paper">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent mb-4">
            {useRecovery ? <KeyRound size={32} /> : <Lock size={32} />}
          </div>
          <h1 className="text-2xl font-bold">ModuliZero</h1>
          <p className="text-sm text-paper/60 mt-2">
            {useRecovery ? 'Codice di recupero' : 'Inserisci il tuo PIN'}
          </p>
        </div>

        <div className="space-y-4">
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
            placeholder={useRecovery ? 'Codice di recupero' : 'PIN'}
            className="w-full px-4 py-3 rounded-xl bg-accent border border-paper/10 text-paper text-lg tracking-widest focus:outline-none focus:border-paper/30"
            autoFocus
          />
          {error && <p className="text-sm text-red-400 text-center">{error}</p>}
          <button
            onClick={handleUnlock}
            disabled={busy}
            className="w-full py-3 rounded-xl bg-paper text-ink font-semibold disabled:opacity-50"
          >
            {busy ? 'Sblocco…' : 'Sblocca'}
          </button>
          <button
            onClick={() => { setUseRecovery(!useRecovery); setPin(''); setError('') }}
            className="w-full py-2 text-sm text-paper/50 hover:text-paper/80"
          >
            {useRecovery ? 'Usa il PIN' : 'Ho perso il PIN? Usa recovery code'}
          </button>
          <button
            onClick={onReset}
            className="w-full py-2 text-xs text-red-400/60 hover:text-red-400"
          >
            Reset completo (elimina tutti i dati)
          </button>
        </div>
      </div>
    </div>
  )
}
