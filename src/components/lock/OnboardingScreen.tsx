import { useState } from 'react'
import { KeyRound, Copy, Check, ShieldCheck } from 'lucide-react'
import {
  generateSalt,
  generateDEK,
  wrapDEK,
  checksumDEK,
  PBKDF2_ITERATIONS,
} from '../../core/crypto/vaultCrypto'
import type { VaultMeta } from '../../types/domain'
import { metaStore } from '../../core/storage/db'
import { requestPersistentStorage } from '../../core/storage/db'

interface OnboardingScreenProps {
  onComplete: (meta: VaultMeta, dek: CryptoKey) => void
}

function generateRecoveryCode(): string {
  const words = ['rosso', 'blu', 'verde', 'gatto', 'cane', 'sole', 'luna', 'stella', 'fiore', 'albero',
    'mare', 'monte', 'fiume', 'nuvola', 'pioggia', 'vento', 'fuoco', 'ghiaccio', 'sabbia', 'pietra']
  const pick = () => words[Math.floor(Math.random() * words.length)]!
  const part1 = `${pick()}-${pick()}-${pick()}`
  const part2 = `${pick()}-${pick()}-${pick()}`
  const num = Math.floor(1000 + Math.random() * 9000)
  return `${part1}-${part2}-${num}`.toUpperCase()
}

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [step, setStep] = useState<'pin' | 'confirm' | 'recovery'>('pin')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleCreatePin = async () => {
    setError('')
    if (pin.length < 4) {
      setError('Il PIN deve avere almeno 4 cifre')
      return
    }
    if (!/^\d+$/.test(pin) && pin.length < 8) {
      setError('Per passphrase usa almeno 8 caratteri')
      return
    }
    setStep('confirm')
  }

  const handleConfirmPin = async () => {
    setError('')
    if (pin !== confirmPin) {
      setError('I PIN non coincidono')
      return
    }
    setBusy(true)
    try {
      const salt = await generateSalt()
      const dek = await generateDEK()
      const { wrapped } = await wrapDEK(dek, pin)
      const checksum = await checksumDEK(dek)
      const recovery = generateRecoveryCode()
      const { wrapped: recoveryWrapped } = await wrapDEK(dek, recovery)

      const meta: VaultMeta = {
        id: crypto.randomUUID(),
        salt,
        pinWrap: wrapped,
        recoveryWrap: recoveryWrapped,
        dekChecksum: checksum,
        iterations: PBKDF2_ITERATIONS,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      await metaStore.set('vaultMeta', JSON.stringify(meta))
      setRecoveryCode(recovery)
      setStep('recovery')
    } catch (e) {
      setError('Errore durante la creazione del vault')
      console.error(e)
    } finally {
      setBusy(false)
    }
  }

  const handleCopyRecovery = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard non disponibile
    }
  }

  const handleFinish = async () => {
    setBusy(true)
    try {
      await requestPersistentStorage()
      const salt = await generateSalt()
      const dek = await generateDEK()
      const { wrapped } = await wrapDEK(dek, pin)
      const checksum = await checksumDEK(dek)
      const meta: VaultMeta = {
        id: crypto.randomUUID(),
        salt,
        pinWrap: wrapped,
        recoveryWrap: { iv: '', ciphertext: '' },
        dekChecksum: checksum,
        iterations: PBKDF2_ITERATIONS,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      const stored = await metaStore.get('vaultMeta')
      const finalMeta = stored ? JSON.parse(stored.value) as VaultMeta : meta
      onComplete(finalMeta, dek)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 bg-ink text-paper">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent mb-4">
            {step === 'recovery' ? <KeyRound size={32} /> : <ShieldCheck size={32} />}
          </div>
          <h1 className="text-2xl font-bold">ModuliZero Vault</h1>
          <p className="text-sm text-paper/60 mt-2">
            {step === 'pin' && 'Crea il tuo PIN di sicurezza'}
            {step === 'confirm' && 'Conferma il PIN'}
            {step === 'recovery' && 'Salva il codice di recupero'}
          </p>
        </div>

        {step === 'pin' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-paper/70 mb-2">PIN o passphrase</label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreatePin()}
                placeholder="Min. 4 cifre o 8+ caratteri"
                className="w-full px-4 py-3 rounded-xl bg-accent border border-paper/10 text-paper text-lg tracking-widest focus:outline-none focus:border-paper/30"
                autoFocus
              />
              <p className="text-xs text-paper/40 mt-2">
                Consigliato: 6+ cifre. I dati resteranno cifrati sul dispositivo.
              </p>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              onClick={handleCreatePin}
              className="w-full py-3 rounded-xl bg-paper text-ink font-semibold text-base active:scale-[0.98] transition-transform"
            >
              Continua
            </button>
          </div>
        )}

        {step === 'confirm' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-paper/70 mb-2">Conferma PIN</label>
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleConfirmPin()}
                placeholder="Reinserisci il PIN"
                className="w-full px-4 py-3 rounded-xl bg-accent border border-paper/10 text-paper text-lg tracking-widest focus:outline-none focus:border-paper/30"
                autoFocus
              />
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <div className="flex gap-3">
              <button
                onClick={() => { setStep('pin'); setConfirmPin(''); setError('') }}
                className="flex-1 py-3 rounded-xl border border-paper/20 text-paper font-medium"
              >
                Indietro
              </button>
              <button
                onClick={handleConfirmPin}
                disabled={busy}
                className="flex-1 py-3 rounded-xl bg-paper text-ink font-semibold disabled:opacity-50"
              >
                {busy ? 'Creazione…' : 'Crea vault'}
              </button>
            </div>
          </div>
        )}

        {step === 'recovery' && (
          <div className="space-y-4">
            <div className="bg-accent rounded-xl p-4 border border-paper/10">
              <p className="text-xs text-paper/50 mb-2">Codice di recupero (salvalo in un posto sicuro):</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-sm font-mono text-paper break-all bg-ink/50 rounded-lg p-3">
                  {recoveryCode}
                </code>
                <button
                  onClick={handleCopyRecovery}
                  className="p-3 rounded-lg bg-paper/10 hover:bg-paper/20 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                  aria-label="Copia codice"
                >
                  {copied ? <Check size={20} className="text-green-400" /> : <Copy size={20} />}
                </button>
              </div>
            </div>
            <p className="text-xs text-paper/50">
              Questo codice ti permetterà di sbloccare il vault se dimentichi il PIN.
              Non può essere recuperato: salvalo ora.
            </p>
            <button
              onClick={handleFinish}
              disabled={busy}
              className="w-full py-3 rounded-xl bg-paper text-ink font-semibold disabled:opacity-50"
            >
              {busy ? 'Salvataggio…' : 'Ho salvato il codice, continua'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
