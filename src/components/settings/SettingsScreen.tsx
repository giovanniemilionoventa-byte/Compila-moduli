import { useState, useRef } from 'react'
import { Download, Upload, Clock, Trash2, ShieldCheck, AlertTriangle, Check } from 'lucide-react'
import { useAppStore, wipeAllData } from '../../state/useAppStore'
import { serializeBackup, validateBackup, createBackupDraft } from '../../core/crypto/backupFormat'
import { encryptRecord, decryptRecord, checksumDEK, PBKDF2_ITERATIONS } from '../../core/crypto/vaultCrypto'
import type { BackupFile } from '../../core/crypto/backupFormat'

const AUTO_LOCK_OPTIONS = [
  { value: 0, label: 'Mai' },
  { value: 1, label: '1 minuto' },
  { value: 5, label: '5 minuti' },
  { value: 15, label: '15 minuti' },
  { value: 30, label: '30 minuti' },
]

export function SettingsScreen() {
  const {
    settings,
    updateSettings,
    profiles,
    dek,
    vaultMeta,
    lock,
  } = useAppStore()
  const [message, setMessage] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const showMessage = (msg: string) => {
    setMessage(msg)
    setTimeout(() => setMessage(''), 3000)
  }

  const handleExportBackup = async () => {
    if (!dek || !vaultMeta) {
      showMessage('Vault non sbloccato')
      return
    }
    try {
      const payload = createBackupDraft(profiles)
      const payloadJson = JSON.stringify(payload)
      const encryptedPayload = await encryptRecord(dek, payloadJson)

      const backup: BackupFile = {
        format: 'moduli-vault',
        version: 1,
        createdAt: Date.now(),
        kdf: {
          name: 'PBKDF2',
          hash: 'SHA-256',
          iterations: PBKDF2_ITERATIONS,
          salt: vaultMeta.salt,
        },
        cipher: { name: 'AES-256-GCM', iv: encryptedPayload.iv },
        wrappedDEK: vaultMeta.pinWrap,
        payload: encryptedPayload,
        checksum: await checksumDEK(dek),
      }

      const json = serializeBackup(backup)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const dateStr = new Date().toISOString().slice(0, 10)
      a.href = url
      a.download = `modulizero-backup-${dateStr}.moduli.vault`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      showMessage('Backup esportato!')
    } catch (e) {
      showMessage(`Errore export: ${e instanceof Error ? e.message : 'sconosciuto'}`)
    }
  }

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const result = validateBackup(text)
      if (!result.ok) {
        showMessage(`Backup non valido: ${result.error}`)
        return
      }
      if (!dek) {
        showMessage('Sblocca il vault per importare')
        return
      }
      const decrypted = await decryptRecord(dek, result.backup.payload)
      const payload = JSON.parse(decrypted)
      if (!payload.profiles || !Array.isArray(payload.profiles)) {
        showMessage('Formato backup non riconosciuto')
        return
      }
      if (confirm(`Importare ${payload.profiles.length} profilo/i? I dati esistenti will be sostituiti.`)) {
        const { setProfiles } = useAppStore.getState()
        setProfiles(payload.profiles)
        for (const profile of payload.profiles) {
          const { persistVaultProfile } = await import('../../state/useAppStore')
          await persistVaultProfile(profile, dek)
        }
        showMessage('Backup importato!')
      }
    } catch (e) {
      showMessage(`Errore import: ${e instanceof Error ? e.message : 'sconosciuto'}`)
    }
    e.target.value = ''
  }

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true)
      setTimeout(() => setConfirmReset(false), 5000)
      return
    }
    await wipeAllData()
    localStorage.clear()
    lock()
    useAppStore.setState({ status: 'onboarding', vaultMeta: null })
    showMessage('Dati eliminati. Ricarica la pagina.')
    setTimeout(() => window.location.reload(), 1500)
  }

  return (
    <div className="p-4 pb-24 space-y-6">
      <h2 className="text-xl font-bold text-paper">Impostazioni</h2>

      {message && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
          <Check size={16} /> {message}
        </div>
      )}

      <section>
        <h3 className="text-sm font-semibold text-paper/70 mb-3 flex items-center gap-2">
          <ShieldCheck size={16} /> Backup cifrato
        </h3>
        <div className="space-y-2">
          <button
            onClick={handleExportBackup}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-accent/40 border border-paper/10 text-left min-h-[44px]"
          >
            <Download size={18} className="text-paper/60" />
            <div>
              <p className="text-sm text-paper font-medium">Esporta backup</p>
              <p className="text-xs text-paper/40">File .moduli.vault cifrato</p>
            </div>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-3 rounded-xl bg-accent/40 border border-paper/10 text-left min-h-[44px]"
          >
            <Upload size={18} className="text-paper/60" />
            <div>
              <p className="text-sm text-paper font-medium">Importa backup</p>
              <p className="text-xs text-paper/40">Ripristina da file .moduli.vault</p>
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".moduli.vault,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-paper/70 mb-3 flex items-center gap-2">
          <Clock size={16} /> Blocco automatico
        </h3>
        <div className="flex flex-wrap gap-2">
          {AUTO_LOCK_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateSettings({ autoLockMinutes: opt.value })}
              className={`px-4 py-2.5 rounded-lg border-2 text-sm min-h-[44px] transition-colors ${
                settings.autoLockMinutes === opt.value
                  ? 'border-paper bg-paper text-ink font-semibold'
                  : 'border-paper/20 text-paper/60'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-paper/70 mb-3 flex items-center gap-2">
          <AlertTriangle size={16} /> Zona pericolosa
        </h3>
        <button
          onClick={handleReset}
          className={`w-full flex items-center justify-center gap-2 p-3 rounded-xl border-2 min-h-[44px] transition-colors ${
            confirmReset
              ? 'border-red-500 bg-red-500/20 text-red-400'
              : 'border-red-500/30 bg-red-500/5 text-red-400/70'
          }`}
        >
          <Trash2 size={18} />
          {confirmReset ? 'Tocca di nuovo per confermare il reset' : 'Reset completo (elimina tutti i dati)'}
        </button>
      </section>

      <footer className="text-center py-4">
        <p className="text-xs text-paper/30">ModuliZero v0.1.0 — Offline-first, private by design</p>
      </footer>
    </div>
  )
}
