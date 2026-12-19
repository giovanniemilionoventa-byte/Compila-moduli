import type { NormalizedRect, SemanticKey } from '../../types/domain'

export interface TemplateField {
  id: string
  semanticKey: SemanticKey | 'TESTUALE' | 'DATA' | 'LUOGO'
  label: string
  rect: NormalizedRect
  combCount?: number
  multiline?: boolean
  required: boolean
}

export interface TemplateConsent {
  id: string
  semanticKey: SemanticKey
  label: string
  rect: NormalizedRect
  options: { label: string; value: boolean }[]
}

export interface TemplateSignature {
  id: string
  role: 'SIGN_DECLARANT' | 'SIGN_PARENT_1' | 'SIGN_PARENT_2' | 'SIGN_MINOR'
  label: string
  rect: NormalizedRect
}

export interface BuiltinTemplate {
  id: string
  title: string
  description: string
  category: 'scuola' | 'privacy' | 'generico'
  requiresMinorContext: boolean
  fields: TemplateField[]
  consents: TemplateConsent[]
  signatures: TemplateSignature[]
  staticText: { text: string; rect: NormalizedRect; fontSize: number; bold?: boolean }[]
}

const A4 = { width: 595.28, height: 841.89 }

function nx(pt: number): number {
  return pt / A4.width
}
function ny(pt: number): number {
  return 1 - pt / A4.height
}
function nw(pt: number): number {
  return pt / A4.width
}
function nh(pt: number): number {
  return pt / A4.height
}

function rect(x: number, y: number, w: number, h: number): NormalizedRect {
  return { x: nx(x), y: ny(y + h), w: nw(w), h: nh(h) }
}

export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    id: 'delega-ritiro-alunno',
    title: 'Delega ritiro alunno',
    description: 'Delega un adulto a ritirare il minore da scuola',
    category: 'scuola',
    requiresMinorContext: true,
    fields: [
      { id: 'f-nome-minore', semanticKey: 'NOME', label: 'Nome alunno', rect: rect(60, 200, 200, 24), required: true },
      { id: 'f-cognome-minore', semanticKey: 'COGNOME', label: 'Cognome alunno', rect: rect(280, 200, 200, 24), required: true },
      { id: 'f-classe', semanticKey: 'TESTUALE', label: 'Classe / plesso', rect: rect(60, 240, 250, 24), required: true },
      { id: 'f-nome-delegato', semanticKey: 'NOME', label: 'Nome delegante', rect: rect(60, 320, 200, 24), required: true },
      { id: 'f-cognome-delegato', semanticKey: 'COGNOME', label: 'Cognome delegante', rect: rect(280, 320, 200, 24), required: true },
      { id: 'f-cf-delegato', semanticKey: 'CF', label: 'Codice fiscale delegante', rect: rect(60, 360, 300, 24), combCount: 16, required: true },
      { id: 'f-telefono', semanticKey: 'TELEFONO', label: 'Telefono', rect: rect(60, 400, 200, 24), required: false },
      { id: 'f-data', semanticKey: 'DATA', label: 'Data', rect: rect(400, 640, 140, 24), required: true },
      { id: 'f-luogo', semanticKey: 'LUOGO', label: 'Luogo', rect: rect(60, 640, 200, 24), required: true },
    ],
    consents: [],
    signatures: [
      { id: 'sig-delegato', role: 'SIGN_DECLARANT', label: 'Firma delegante', rect: rect(60, 680, 220, 60) },
    ],
    staticText: [
      { text: 'DELEGA DI RITIRO ALUNNO', rect: rect(60, 60, 475, 30), fontSize: 16, bold: true },
      { text: 'Il/La sottoscritto/a ______________________________, genitore/esercente la potestà di', rect: rect(60, 110, 475, 20), fontSize: 10 },
      { text: '________________________________________, alunno/a della classe _____________________,', rect: rect(60, 135, 475, 20), fontSize: 10 },
      { text: 'autorizza il/La sig./sig.ra ______________________________ a ritirarlo/a da questa Istituzione', rect: rect(60, 160, 475, 20), fontSize: 10 },
      { text: 'scolastica nei giorni e negli orari di lezione, assumendosi ogni responsabilità in merito.', rect: rect(60, 185, 475, 20), fontSize: 10 },
      { text: 'Il/La delegante dichara di essere a conoscenza delle norme di sicurezza della scuola.', rect: rect(60, 450, 475, 20), fontSize: 10 },
      { text: 'Data e firma', rect: rect(400, 620, 140, 20), fontSize: 10 },
    ],
  },
  {
    id: 'autorizzazione-uscita-autonoma',
    title: 'Autorizzazione uscita autonoma',
    description: 'Autorizzazione uscita autonoma alunno (art. 19-bis)',
    category: 'scuola',
    requiresMinorContext: true,
    fields: [
      { id: 'f-nome', semanticKey: 'NOME', label: 'Nome alunno', rect: rect(60, 200, 200, 24), required: true },
      { id: 'f-cognome', semanticKey: 'COGNOME', label: 'Cognome alunno', rect: rect(280, 200, 200, 24), required: true },
      { id: 'f-classe', semanticKey: 'TESTUALE', label: 'Classe', rect: rect(60, 240, 150, 24), required: true },
      { id: 'f-data-nascita', semanticKey: 'DATA_NASCITA', label: 'Data di nascita', rect: rect(240, 240, 160, 24), required: true },
      { id: 'f-motivazione', semanticKey: 'TESTUALE', label: 'Motivazione uscita', rect: rect(60, 320, 475, 60), multiline: true, required: true },
      { id: 'f-data', semanticKey: 'DATA', label: 'Data', rect: rect(400, 640, 140, 24), required: true },
      { id: 'f-luogo', semanticKey: 'LUOGO', label: 'Luogo', rect: rect(60, 640, 200, 24), required: true },
    ],
    consents: [],
    signatures: [
      { id: 'sig-genitore', role: 'SIGN_DECLARANT', label: 'Firma genitore/esercente potestà', rect: rect(60, 680, 220, 60) },
    ],
    staticText: [
      { text: 'AUTORIZZAZIONE USCITA AUTONOMA', rect: rect(60, 60, 475, 30), fontSize: 16, bold: true },
      { text: 'ai sensi dell\'art. 19-bis del D.Lgs. 81/2008 e s.m.i.', rect: rect(60, 90, 475, 20), fontSize: 10 },
      { text: 'Il/La sottoscritto/a ______________________________, genitore/esercente la potestà', rect: rect(60, 130, 475, 20), fontSize: 10 },
      { text: 'del/deella alunna/o ______________________________, nato/a a _____________ il _____________', rect: rect(60, 155, 475, 20), fontSize: 10 },
      { text: 'autorizza l\'uscita autonoma del/deella minore dalla scuola, ai sensi della normativa vigente,', rect: rect(60, 180, 475, 20), fontSize: 10 },
      { text: 'per i seguenti motivi: _______________________________________________________________', rect: rect(60, 205, 475, 20), fontSize: 10 },
      { text: '_______________________________________________________________________________________', rect: rect(60, 230, 475, 20), fontSize: 10 },
      { text: 'Il/La genitore assume piena responsabilità per le conseguenze dell\'uscita autonoma.', rect: rect(60, 450, 475, 20), fontSize: 10 },
      { text: 'Data e firma', rect: rect(400, 620, 140, 20), fontSize: 10 },
    ],
  },
  {
    id: 'autodichiarazione-generica',
    title: 'Autodichiarazione generica',
    description: 'Autocertificazione ai sensi del DPR 445/2000',
    category: 'generico',
    requiresMinorContext: false,
    fields: [
      { id: 'f-nome', semanticKey: 'NOME', label: 'Nome', rect: rect(60, 180, 200, 24), required: true },
      { id: 'f-cognome', semanticKey: 'COGNOME', label: 'Cognome', rect: rect(280, 180, 200, 24), required: true },
      { id: 'f-cf', semanticKey: 'CF', label: 'Codice fiscale', rect: rect(60, 220, 300, 24), combCount: 16, required: true },
      { id: 'f-data-nascita', semanticKey: 'DATA_NASCITA', label: 'Data di nascita', rect: rect(60, 260, 160, 24), required: true },
      { id: 'f-luogo-nascita', semanticKey: 'LUOGO_NASCITA', label: 'Luogo di nascita', rect: rect(240, 260, 200, 24), required: true },
      { id: 'f-residenza', semanticKey: 'RESIDENZA', label: 'Residenza', rect: rect(60, 300, 475, 24), required: true },
      { id: 'f-oggetto', semanticKey: 'TESTUALE', label: 'Oggetto della dichiarazione', rect: rect(60, 360, 475, 80), multiline: true, required: true },
      { id: 'f-data', semanticKey: 'DATA', label: 'Data', rect: rect(400, 640, 140, 24), required: true },
      { id: 'f-luogo', semanticKey: 'LUOGO', label: 'Luogo', rect: rect(60, 640, 200, 24), required: true },
    ],
    consents: [],
    signatures: [
      { id: 'sig-dichiarante', role: 'SIGN_DECLARANT', label: 'Firma dicharante', rect: rect(60, 680, 220, 60) },
    ],
    staticText: [
      { text: 'AUTODICHIARAZIONE', rect: rect(60, 60, 475, 30), fontSize: 16, bold: true },
      { text: 'ai sensi degli articoli 46 e 47 del DPR 445/2000', rect: rect(60, 90, 475, 20), fontSize: 10 },
      { text: 'Il/La sottoscritto/a __________________________________________', rect: rect(60, 130, 475, 20), fontSize: 10 },
      { text: 'nato/a a __________________________ il ____/____/______', rect: rect(60, 155, 475, 20), fontSize: 10 },
      { text: 'residente in ___________________________________________________________', rect: rect(60, 180, 475, 20), fontSize: 10 },
      { text: 'codice fiscale __________________________________________', rect: rect(60, 205, 475, 20), fontSize: 10 },
      { text: 'sotto la propria responsabilità', rect: rect(60, 240, 475, 20), fontSize: 10 },
      { text: 'DICHIARA', rect: rect(60, 280, 475, 20), fontSize: 11, bold: true },
      { text: '_______________________________________________________________________________________', rect: rect(60, 310, 475, 20), fontSize: 10 },
      { text: '_______________________________________________________________________________________', rect: rect(60, 335, 475, 20), fontSize: 10 },
      { text: '_______________________________________________________________________________________', rect: rect(60, 360, 475, 20), fontSize: 10 },
      { text: 'Di essere informato/a che la presente dichiarazione può essere oggetto di controlli ai sensi', rect: rect(60, 450, 475, 20), fontSize: 9 },
      { text: 'dell\'art. 71 del DPR 445/2000.', rect: rect(60, 465, 475, 20), fontSize: 9 },
      { text: 'Data e firma', rect: rect(400, 620, 140, 20), fontSize: 10 },
    ],
  },
  {
    id: 'liberatoria-privacy',
    title: 'Liberatoria foto/video/privacy',
    description: 'Autorizzazioni uso immagine e trattamento dati (consensiSì/No)',
    category: 'privacy',
    requiresMinorContext: false,
    fields: [
      { id: 'f-nome', semanticKey: 'NOME', label: 'Nome', rect: rect(60, 180, 200, 24), required: true },
      { id: 'f-cognome', semanticKey: 'COGNOME', label: 'Cognome', rect: rect(280, 180, 200, 24), required: true },
      { id: 'f-data', semanticKey: 'DATA', label: 'Data', rect: rect(400, 640, 140, 24), required: true },
      { id: 'f-luogo', semanticKey: 'LUOGO', label: 'Luogo', rect: rect(60, 640, 200, 24), required: true },
    ],
    consents: [
      {
        id: 'cons-privacy',
        semanticKey: 'CONSENSO_PRIVACY',
        label: 'Trattamento dati personali',
        rect: rect(60, 260, 475, 40),
        options: [
          { label: 'Autorizzo', value: true },
          { label: 'Non autorizzo', value: false },
        ],
      },
      {
        id: 'cons-immagine',
        semanticKey: 'CONSENSO_IMAGE',
        label: 'Utilizzo immagine/foto/video',
        rect: rect(60, 340, 475, 40),
        options: [
          { label: 'Autorizzo', value: true },
          { label: 'Non autorizzo', value: false },
        ],
      },
      {
        id: 'cons-comunicazioni',
        semanticKey: 'CONSENSO_COMMUNICAZIONI',
        label: 'Contatti per comunicazioni',
        rect: rect(60, 420, 475, 40),
        options: [
          { label: 'Acconsento', value: true },
          { label: 'Non acconsento', value: false },
        ],
      },
    ],
    signatures: [
      { id: 'sig-dichiarante', role: 'SIGN_DECLARANT', label: 'Firma', rect: rect(60, 680, 220, 60) },
    ],
    staticText: [
      { text: 'LIBERATORIA PRIVACY E IMMAGINE', rect: rect(60, 60, 475, 30), fontSize: 16, bold: true },
      { text: 'Informativa ex art. 13 Reg. UE 2016/679 (GDPR)', rect: rect(60, 90, 475, 20), fontSize: 10 },
      { text: 'Il/La sottoscritto/a __________________________________________', rect: rect(60, 130, 475, 20), fontSize: 10 },
      { text: 'presta i seguenti consensi:', rect: rect(60, 155, 475, 20), fontSize: 10 },
      { text: '1. Trattamento dei dati personali per le finalità institzionali', rect: rect(60, 240, 475, 20), fontSize: 10 },
      { text: '2. Utilizzo di immagine/foto/video per comunicare attività scolastiche', rect: rect(60, 320, 475, 20), fontSize: 10 },
      { text: '3. Possibilità di essere contattato/a per comunicazioni istituzionali', rect: rect(60, 400, 475, 20), fontSize: 10 },
      { text: 'I consensi sono facoltativi e revocabili in qualsiasi momento.', rect: rect(60, 500, 475, 20), fontSize: 9 },
      { text: 'Data e firma', rect: rect(400, 620, 140, 20), fontSize: 10 },
    ],
  },
  {
    id: 'giustificazione-uscita',
    title: 'Giustificazione / permesso uscita',
    description: 'Giustificazione absence o permesso uscita anticipata',
    category: 'scuola',
    requiresMinorContext: true,
    fields: [
      { id: 'f-nome', semanticKey: 'NOME', label: 'Nome alunno', rect: rect(60, 180, 200, 24), required: true },
      { id: 'f-cognome', semanticKey: 'COGNOME', label: 'Cognome alunno', rect: rect(280, 180, 200, 24), required: true },
      { id: 'f-classe', semanticKey: 'TESTUALE', label: 'Classe', rect: rect(60, 220, 150, 24), required: true },
      { id: 'f-tipo', semanticKey: 'TESTUALE', label: 'Tipo (assenza/permesso)', rect: rect(240, 220, 200, 24), required: true },
      { id: 'f-data-inizio', semanticKey: 'TESTUALE', label: 'Data inizio', rect: rect(60, 260, 160, 24), required: true },
      { id: 'f-data-fine', semanticKey: 'TESTUALE', label: 'Data fine', rect: rect(240, 260, 160, 24), required: false },
      { id: 'f-motivazione', semanticKey: 'TESTUALE', label: 'Motivazione', rect: rect(60, 320, 475, 60), multiline: true, required: true },
      { id: 'f-data', semanticKey: 'DATA', label: 'Data', rect: rect(400, 640, 140, 24), required: true },
      { id: 'f-luogo', semanticKey: 'LUOGO', label: 'Luogo', rect: rect(60, 640, 200, 24), required: true },
    ],
    consents: [],
    signatures: [
      { id: 'sig-genitore', role: 'SIGN_DECLARANT', label: 'Firma genitore', rect: rect(60, 680, 220, 60) },
    ],
    staticText: [
      { text: 'GIUSTIFICAZIONE / PERMESSO USCITA', rect: rect(60, 60, 475, 30), fontSize: 16, bold: true },
      { text: 'Il/La sottoscritto/a ______________________________, genitore/esercente la potestà', rect: rect(60, 110, 475, 20), fontSize: 10 },
      { text: 'del/deella alunna/o ______________________________ della classe __________', rect: rect(60, 135, 475, 20), fontSize: 10 },
      { text: 'GIUSTIFICA l\'assenza / CHIEDE il permesso di uscita anticipata per:', rect: rect(60, 170, 475, 20), fontSize: 10, bold: true },
      { text: '☐ Assenza dal ____/____/______ al ____/____/______', rect: rect(60, 210, 475, 20), fontSize: 10 },
      { text: '☐ Uscita anticipata in data ____/____/______ alle ore __________', rect: rect(60, 235, 475, 20), fontSize: 10 },
      { text: 'Motivazione: _______________________________________________________________________', rect: rect(60, 290, 475, 20), fontSize: 10 },
      { text: '_______________________________________________________________________________________', rect: rect(60, 315, 475, 20), fontSize: 10 },
      { text: 'Data e firma', rect: rect(400, 620, 140, 20), fontSize: 10 },
    ],
  },
]

export function getTemplateById(id: string): BuiltinTemplate | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.id === id)
}

export function getTemplatesByCategory(category: BuiltinTemplate['category']): BuiltinTemplate[] {
  return BUILTIN_TEMPLATES.filter((t) => t.category === category)
}
