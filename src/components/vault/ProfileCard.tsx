import { useState } from 'react'
import { ChevronDown, ChevronUp, User, Baby, UserCheck, Pencil, Trash2 } from 'lucide-react'
import type { VaultProfile, PersonRole } from '../../types/domain'
import { SignaturePad } from './SignaturePad'

interface ProfileCardProps {
  profile: VaultProfile
  isActive: boolean
  onSave: (profile: VaultProfile) => void
  onDelete: (id: string) => void
  onSetActive: (role: PersonRole, id: string) => void
}

const ROLE_LABELS: Record<PersonRole, string> = {
  adulto: 'Adulto',
  minore: 'Minore',
  delegato: 'Delegato',
}

const ROLE_ICONS: Record<PersonRole, typeof User> = {
  adulto: User,
  minore: Baby,
  delegato: UserCheck,
}

interface FormState {
  nome: string
  cognome: string
  codiceFiscale: string
  dataNascita: string
  luogoNascita: string
  residenza: string
  telefono: string
  email: string
  signatureDataUrl: string
}

function profileToForm(p: VaultProfile): FormState {
  return {
    nome: p.nome,
    cognome: p.cognome,
    codiceFiscale: p.codiceFiscale ?? '',
    dataNascita: p.dataNascita ?? '',
    luogoNascita: p.luogoNascita ?? '',
    residenza: p.residenza ?? '',
    telefono: p.telefono ?? '',
    email: p.email ?? '',
    signatureDataUrl: p.signatureDataUrl ?? '',
  }
}

export function ProfileCard({ profile, isActive, onSave, onDelete, onSetActive }: ProfileCardProps) {
  const [expanded, setExpanded] = useState(isActive)
  const [editing, setEditing] = useState(!profile.nome)
  const [form, setForm] = useState<FormState>(() => profileToForm(profile))
  const RoleIcon = ROLE_ICONS[profile.role]

  const update = (key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const handleSave = () => {
    const now = Date.now()
    onSave({
      ...profile,
      ...form,
      codiceFiscale: form.codiceFiscale.toUpperCase(),
      updatedAt: now,
    })
    setEditing(false)
  }

  const inputClass = "w-full px-3 py-2.5 rounded-lg bg-paper/5 border border-paper/10 text-paper text-base focus:outline-none focus:border-paper/30"
  const labelClass = "block text-xs text-paper/50 mb-1"

  return (
    <div className={`rounded-2xl border transition-colors ${isActive ? 'border-paper/30 bg-accent/50' : 'border-paper/10 bg-accent/30'}`}>
      <div
        className="flex items-center gap-3 p-4 cursor-pointer min-h-[44px]"
        onClick={() => setExpanded(!expanded)}
      >
        <div className={`p-2 rounded-xl ${isActive ? 'bg-paper text-ink' : 'bg-paper/10 text-paper'}`}>
          <RoleIcon size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-paper truncate">
            {profile.nome || profile.cognome ? `${profile.nome} ${profile.cognome}` : `Nuova scheda ${ROLE_LABELS[profile.role]}`}
          </p>
          <p className="text-xs text-paper/50">{ROLE_LABELS[profile.role]}</p>
        </div>
        {isActive && (
          <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">Attiva</span>
        )}
        {expanded ? <ChevronUp size={20} className="text-paper/40" /> : <ChevronDown size={20} className="text-paper/40" />}
      </div>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-paper/10 pt-4">
          {!editing ? (
            <>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-paper/40">Nome:</span> <span className="text-paper">{profile.nome || '—'}</span></div>
                <div><span className="text-paper/40">Cognome:</span> <span className="text-paper">{profile.cognome || '—'}</span></div>
                {profile.codiceFiscale && <div className="col-span-2"><span className="text-paper/40">CF:</span> <span className="text-paper font-mono">{profile.codiceFiscale}</span></div>}
                {profile.dataNascita && <div><span className="text-paper/40">Nato il:</span> <span className="text-paper">{profile.dataNascita}</span></div>}
                {profile.luogoNascita && <div><span className="text-paper/40">A:</span> <span className="text-paper">{profile.luogoNascita}</span></div>}
              </div>
              {profile.signatureDataUrl && (
                <div>
                  <p className="text-xs text-paper/40 mb-1">Firma:</p>
                  <img src={profile.signatureDataUrl} alt="Firma" className="h-16 rounded-lg bg-white" />
                </div>
              )}
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-paper/10 text-paper text-sm min-h-[44px]"
                >
                  <Pencil size={14} /> Modifica
                </button>
                {!isActive && (
                  <button
                    onClick={() => onSetActive(profile.role, profile.id)}
                    className="px-3 py-2 rounded-lg bg-paper text-ink text-sm font-medium min-h-[44px]"
                  >
                    Rendi attiva
                  </button>
                )}
                <button
                  onClick={() => onDelete(profile.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-sm min-h-[44px] ml-auto"
                >
                  <Trash2 size={14} /> Elimina
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Nome *</label>
                  <input className={inputClass} value={form.nome} onChange={(e) => update('nome', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>Cognome *</label>
                  <input className={inputClass} value={form.cognome} onChange={(e) => update('cognome', e.target.value)} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Codice fiscale</label>
                <input
                  className={`${inputClass} font-mono uppercase`}
                  value={form.codiceFiscale}
                  onChange={(e) => update('codiceFiscale', e.target.value.toUpperCase())}
                  maxLength={16}
                  placeholder="16 caratteri"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Data di nascita</label>
                  <input type="date" className={inputClass} value={form.dataNascita} onChange={(e) => update('dataNascita', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>Luogo di nascita</label>
                  <input className={inputClass} value={form.luogoNascita} onChange={(e) => update('luogoNascita', e.target.value)} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Residenza</label>
                <input className={inputClass} value={form.residenza} onChange={(e) => update('residenza', e.target.value)} placeholder="Via, CAP, Città" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Telefono</label>
                  <input type="tel" className={inputClass} value={form.telefono} onChange={(e) => update('telefono', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input type="email" className={inputClass} value={form.email} onChange={(e) => update('email', e.target.value)} />
                </div>
              </div>

              <div>
                <label className={labelClass}>Firma</label>
                <SignaturePad
                  value={form.signatureDataUrl}
                  onChange={(dataUrl) => update('signatureDataUrl', dataUrl)}
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => { setEditing(false); setForm(profileToForm(profile)) }}
                  className="flex-1 py-2.5 rounded-lg border border-paper/20 text-paper text-sm min-h-[44px]"
                >
                  Annulla
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 py-2.5 rounded-lg bg-paper text-ink text-sm font-semibold min-h-[44px]"
                >
                  Salva
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
