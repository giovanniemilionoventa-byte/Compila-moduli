import { useState, useMemo } from 'react'
import { ChevronRight, FileText, Download, Check, X, AlertCircle } from 'lucide-react'
import { BUILTIN_TEMPLATES, type BuiltinTemplate } from '../../core/pdf/builtinTemplates'
import { exportTemplate, shareOrDownload, type ExportFormat } from '../../core/pdf/pdfExporter'
import { useAppStore } from '../../state/useAppStore'
import type { PersonRole } from '../../types/domain'

type Step = 'select' | 'context' | 'fill' | 'export'

const CATEGORY_LABELS: Record<BuiltinTemplate['category'], string> = {
  scuola: 'Scuola',
  privacy: 'Privacy',
  generico: 'Generico',
}

export function ModelsScreen() {
  const [step, setStep] = useState<Step>('select')
  const [selectedTemplate, setSelectedTemplate] = useState<BuiltinTemplate | null>(null)
  const [contextRole, setContextRole] = useState<PersonRole>('minore')
  const [signerRole, setSignerRole] = useState<PersonRole>('adulto')
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState('')

  const {
    profiles,
    activeProfileIds,
    formValues,
    consentValues,
    setFormValue,
    setConsentValue,
    resetWorkspace,
  } = useAppStore()

  const missingFields = useMemo(() => {
    if (!selectedTemplate) return []
    return selectedTemplate.fields.filter((f) => {
      if (!f.required) return false
      const direct = formValues[f.id]
      if (direct) return false
      const profile = getProfileForField(f.semanticKey)
      if (!profile) return true
      switch (f.semanticKey) {
        case 'NOME': return !profile.nome
        case 'COGNOME': return !profile.cognome
        case 'CF': return !profile.codiceFiscale
        case 'DATA_NASCITA': return !profile.dataNascita
        case 'LUOGO_NASCITA': return !profile.luogoNascita
        case 'RESIDENZA': return !profile.residenza
        case 'TELEFONO': return !profile.telefono
        case 'DATA': case 'LUOGO': return false
        default: return false
      }
    })
  }, [selectedTemplate, formValues, profiles, activeProfileIds, contextRole])

  const missingConsents = useMemo(() => {
    if (!selectedTemplate) return []
    return selectedTemplate.consents.filter((c) => consentValues[c.id] === undefined)
  }, [selectedTemplate, consentValues])

  function getProfileForField(semanticKey: string) {
    let role: PersonRole = contextRole
    if (semanticKey === 'SIGN_DECLARANT') role = signerRole
    const id = activeProfileIds[role]
    if (!id) return null
    return profiles.find((p) => p.id === id) ?? null
  }

  const handleSelectTemplate = (template: BuiltinTemplate) => {
    setSelectedTemplate(template)
    setContextRole(template.requiresMinorContext ? 'minore' : 'adulto')
    setSignerRole('adulto')
    setStep('context')
  }

  const handleContextConfirm = () => {
    setStep('fill')
  }

  const handleExport = async (format: ExportFormat) => {
    if (!selectedTemplate) return
    setExporting(true)
    setExportMessage('')
    try {
      const ctx = {
        template: selectedTemplate,
        values: formValues,
        consentValues,
        profiles,
        activeProfileIds: {
          ...activeProfileIds,
          minore: contextRole === 'minore' ? activeProfileIds.minore : activeProfileIds.minore,
          adulto: signerRole === 'adulto' ? activeProfileIds.adulto : activeProfileIds.adulto,
        },
        signDate: new Date(),
      }
      const result = await exportTemplate(ctx, format)
      const outcome = await shareOrDownload(result)
      if (outcome === 'shared') setExportMessage('Condiviso!')
      else if (outcome === 'downloaded') setExportMessage('Scaricato!')
      else setExportMessage('')
    } catch (e) {
      setExportMessage(`Errore: ${e instanceof Error ? e.message : 'esportazione fallita'}`)
    } finally {
      setExporting(false)
    }
  }

  const handleBack = () => {
    if (step === 'fill') setStep('context')
    else if (step === 'context') setStep('select')
    else if (step === 'export') setStep('fill')
    else setSelectedTemplate(null)
  }

  const handleReset = () => {
    resetWorkspace()
    setSelectedTemplate(null)
    setStep('select')
    setExportMessage('')
  }

  if (step === 'select') {
    return (
      <div className="p-4 pb-24">
        <h2 className="text-xl font-bold text-paper mb-4">Modelli italiani</h2>
        <div className="space-y-3">
          {BUILTIN_TEMPLATES.map((template) => (
            <button
              key={template.id}
              onClick={() => handleSelectTemplate(template)}
              className="w-full flex items-center gap-3 p-4 rounded-2xl bg-accent/40 border border-paper/10 text-left active:scale-[0.98] transition-transform min-h-[44px]"
            >
              <div className="p-2 rounded-xl bg-paper/10">
                <FileText size={20} className="text-paper" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-paper">{template.title}</p>
                <p className="text-xs text-paper/50 truncate">{template.description}</p>
                <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-paper/10 text-paper/60">
                  {CATEGORY_LABELS[template.category]}
                </span>
              </div>
              <ChevronRight size={20} className="text-paper/30 flex-shrink-0" />
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (step === 'context') {
    return (
      <div className="p-4 pb-24">
        <button onClick={handleBack} className="text-sm text-paper/50 mb-4 min-h-[44px]">← Indietro</button>
        <h2 className="text-xl font-bold text-paper mb-2">{selectedTemplate?.title}</h2>
        <p className="text-sm text-paper/50 mb-6">{selectedTemplate?.description}</p>

        <div className="space-y-6">
          <div>
            <label className="block text-sm text-paper/70 mb-3">Per chi è il modulo?</label>
            <div className="flex gap-3">
              {(['minore', 'adulto'] as PersonRole[]).map((role) => {
                const profile = profiles.find((p) => p.role === role && activeProfileIds[role] === p.id)
                const isDisabled = selectedTemplate?.requiresMinorContext && role === 'adulto'
                return (
                  <button
                    key={role}
                    onClick={() => !isDisabled && setContextRole(role)}
                    disabled={isDisabled}
                    className={`flex-1 py-3 rounded-xl border-2 text-center min-h-[44px] transition-colors ${
                      contextRole === role
                        ? 'border-paper bg-paper text-ink font-semibold'
                        : 'border-paper/20 text-paper'
                    } ${isDisabled ? 'opacity-30' : ''}`}
                  >
                    {role === 'minore' ? 'Minore' : 'Adulto'}
                    {profile && <span className="block text-xs opacity-60 mt-1">{profile.nome} {profile.cognome}</span>}
                    {!profile && <span className="block text-xs opacity-40 mt-1">Non impostato</span>}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm text-paper/70 mb-3">Chi firma?</label>
            <div className="flex gap-3">
              {(['adulto', 'delegato'] as PersonRole[]).map((role) => {
                const profile = profiles.find((p) => p.role === role && (activeProfileIds[role] === p.id || (role === 'delegato' && activeProfileIds.adulto === p.id)))
                return (
                  <button
                    key={role}
                    onClick={() => setSignerRole(role)}
                    className={`flex-1 py-3 rounded-xl border-2 text-center min-h-[44px] transition-colors ${
                      signerRole === role
                        ? 'border-paper bg-paper text-ink font-semibold'
                        : 'border-paper/20 text-paper'
                    }`}
                  >
                    {role === 'adulto' ? 'Adulto' : 'Delegato'}
                    {profile && <span className="block text-xs opacity-60 mt-1">{profile.nome} {profile.cognome}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <button
          onClick={handleContextConfirm}
          className="w-full mt-8 py-3 rounded-xl bg-paper text-ink font-semibold min-h-[44px]"
        >
          Continua
        </button>
      </div>
    )
  }

  if (step === 'fill') {
    return (
      <div className="p-4 pb-24">
        <button onClick={handleBack} className="text-sm text-paper/50 mb-4 min-h-[44px]">← Indietro</button>
        <h2 className="text-xl font-bold text-paper mb-2">{selectedTemplate?.title}</h2>

        {missingFields.length > 0 && (
          <div className="mb-4 p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
            <div className="flex items-center gap-2 text-yellow-400 text-sm">
              <AlertCircle size={16} />
              <span>{missingFields.length} campo/i richiesto/i mancante/i</span>
            </div>
          </div>
        )}

        {missingConsents.length > 0 && (
          <div className="mb-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <div className="flex items-center gap-2 text-blue-400 text-sm">
              <AlertCircle size={16} />
              <span>{missingConsents.length} consenso/i da compilare</span>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {selectedTemplate?.fields.filter((f) => f.required).map((field) => {
            const value = formValues[field.id] ?? ''
            const profile = getProfileForField(field.semanticKey)
            const autoValue = resolveAutoValue(field.semanticKey, profile)
            const displayValue = value || autoValue || ''
            const isAuto = !value && !!autoValue

            return (
              <div key={field.id}>
                <label className="block text-sm text-paper/70 mb-1.5">
                  {field.label} {field.required && <span className="text-red-400">*</span>}
                  {isAuto && <span className="text-xs text-green-400 ml-2">(auto)</span>}
                </label>
                {field.multiline ? (
                  <textarea
                    value={displayValue}
                    onChange={(e) => setFormValue(field.id, e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2.5 rounded-lg bg-accent border border-paper/10 text-paper text-base focus:outline-none focus:border-paper/30"
                    placeholder={autoValue ? undefined : 'Inserisci valore'}
                  />
                ) : (
                  <input
                    value={displayValue}
                    onChange={(e) => setFormValue(field.id, e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-accent border border-paper/10 text-paper text-base focus:outline-none focus:border-paper/30"
                    placeholder={autoValue ? undefined : 'Inserisci valore'}
                  />
                )}
              </div>
            )
          })}

          {selectedTemplate?.consents.map((consent) => {
            const value = consentValues[consent.id]
            return (
              <div key={consent.id} className="p-3 rounded-xl bg-accent/40 border border-paper/10">
                <p className="text-sm text-paper/80 mb-3">{consent.label}</p>
                <div className="flex gap-3">
                  {consent.options.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => setConsentValue(consent.id, opt.value)}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 min-h-[44px] transition-colors ${
                        value === opt.value
                          ? opt.value
                            ? 'border-green-500 bg-green-500/20 text-green-400'
                            : 'border-red-500 bg-red-500/20 text-red-400'
                          : 'border-paper/20 text-paper/60'
                      }`}
                    >
                      {value === opt.value && (opt.value ? <Check size={16} /> : <X size={16} />)}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        <button
          onClick={() => setStep('export')}
          className="w-full mt-6 py-3 rounded-xl bg-paper text-ink font-semibold min-h-[44px]"
        >
          Anteprima ed esporta →
        </button>
      </div>
    )
  }

  return (
    <div className="p-4 pb-24">
      <button onClick={handleBack} className="text-sm text-paper/50 mb-4 min-h-[44px]">← Indietro</button>
      <h2 className="text-xl font-bold text-paper mb-2">Esporta</h2>
      <p className="text-sm text-paper/50 mb-6">{selectedTemplate?.title}</p>

      <div className="p-4 rounded-xl bg-accent/40 border border-paper/10 mb-6">
        <p className="text-xs text-paper/40 mb-2">Riepilogo:</p>
        <div className="text-sm text-paper/70 space-y-1">
          <p>Modello: <span className="text-paper">{selectedTemplate?.title}</span></p>
          <p>Contesto: <span className="text-paper">{contextRole === 'minore' ? 'Minore' : 'Adulto'}</span></p>
          <p>Firma: <span className="text-paper">{signerRole === 'adulto' ? 'Adulto' : 'Delegato'}</span></p>
          <p>Consensi: <span className="text-paper">{Object.keys(consentValues).length} compilati</span></p>
        </div>
      </div>

      {exportMessage && (
        <div className="mb-4 p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm text-center">
          {exportMessage}
        </div>
      )}

      <div className="space-y-3">
        <button
          onClick={() => handleExport('pdf')}
          disabled={exporting}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-paper text-ink font-semibold min-h-[44px] disabled:opacity-50"
        >
          <Download size={18} /> {exporting ? 'Generazione…' : 'Esporta PDF'}
        </button>
        <div className="flex gap-3">
          <button
            onClick={() => handleExport('jpg')}
            disabled={exporting}
            className="flex-1 py-3 rounded-xl border border-paper/20 text-paper font-medium min-h-[44px] disabled:opacity-50"
          >
            JPG
          </button>
          <button
            onClick={() => handleExport('png')}
            disabled={exporting}
            className="flex-1 py-3 rounded-xl border border-paper/20 text-paper font-medium min-h-[44px] disabled:opacity-50"
          >
            PNG
          </button>
        </div>
        <button
          onClick={handleReset}
          className="w-full py-2 text-sm text-paper/40 hover:text-paper/70 min-h-[44px]"
        >
          Ricomincia
        </button>
      </div>
    </div>
  )
}

function resolveAutoValue(semanticKey: string, profile: { nome?: string; cognome?: string; codiceFiscale?: string; dataNascita?: string; luogoNascita?: string; residenza?: string; telefono?: string } | null): string {
  if (!profile) return ''
  switch (semanticKey) {
    case 'NOME': return profile.nome ?? ''
    case 'COGNOME': return profile.cognome ?? ''
    case 'CF': return profile.codiceFiscale?.toUpperCase() ?? ''
    case 'DATA_NASCITA': return profile.dataNascita ?? ''
    case 'LUOGO_NASCITA': return profile.luogoNascita ?? ''
    case 'RESIDENZA': return profile.residenza ?? ''
    case 'TELEFONO': return profile.telefono ?? ''
    case 'DATA': return new Date().toLocaleDateString('it-IT')
    case 'LUOGO': {
      const parts = profile.residenza?.split(',')
      return parts && parts.length > 1 ? parts[parts.length - 1]!.trim() : ''
    }
    default: return ''
  }
}
