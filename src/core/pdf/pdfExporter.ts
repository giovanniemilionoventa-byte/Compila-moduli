import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import type { VaultProfile, NormalizedRect } from '../../types/domain'
import type { BuiltinTemplate, TemplateField } from './builtinTemplates'
import { autoFitFontSize } from '../../detection/collisionGuard'
import { normalizedRectToPdfRect } from './coordTransform'

const A4 = { width: 595.28, height: 841.89 }

export type ExportFormat = 'pdf' | 'jpg' | 'png'

export interface ExportContext {
  template: BuiltinTemplate
  values: Record<string, string>
  consentValues: Record<string, boolean>
  profiles: VaultProfile[]
  activeProfileIds: Record<'adulto' | 'minore' | 'delegato', string | null>
  signDate: Date
}

export interface ExportResult {
  blob: Blob
  format: ExportFormat
  fileName: string
}

let fontRegularCache: ArrayBuffer | null = null
let fontBoldCache: ArrayBuffer | null = null

export async function loadFontBuffers(): Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> {
  if (!fontRegularCache || !fontBoldCache) {
    const [regular, bold] = await Promise.all([
      fetch('/fonts/Inter-Regular.ttf').then((r) => r.arrayBuffer()),
      fetch('/fonts/Inter-Bold.ttf').then((r) => r.arrayBuffer()),
    ])
    fontRegularCache = regular
    fontBoldCache = bold
  }
  return { regular: fontRegularCache, bold: fontBoldCache }
}

async function embedFonts(pdfDoc: PDFDocument): Promise<{ regular: PDFFont; bold: PDFFont }> {
  pdfDoc.registerFontkit(fontkit)
  const { regular, bold } = await loadFontBuffers()
  const [regularFont, boldFont] = await Promise.all([
    pdfDoc.embedFont(regular, { subset: true }),
    pdfDoc.embedFont(bold, { subset: true }),
  ])
  return { regular: regularFont, bold: boldFont }
}

function formatDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${d}/${m}/${date.getFullYear()}`
}

function getProfileForKey(
  ctx: ExportContext,
  semanticKey: TemplateField['semanticKey'],
  signatureRole?: string,
): VaultProfile | null {
  let role: 'adulto' | 'minore' | 'delegato' = 'adulto'
  if (signatureRole === 'SIGN_MINOR') role = 'minore'
  else if (signatureRole === 'SIGN_PARENT_1' || signatureRole === 'SIGN_PARENT_2') role = 'delegato'
  else if (ctx.template.requiresMinorContext && semanticKey !== 'SIGN_DECLARANT') role = 'minore'

  const id = ctx.activeProfileIds[role]
  if (!id) return null
  return ctx.profiles.find((p) => p.id === id) ?? null
}

function resolveFieldValue(field: TemplateField, ctx: ExportContext): string {
  const direct = ctx.values[field.id]
  if (direct !== undefined && direct !== '') return direct

  const profile = getProfileForKey(ctx, field.semanticKey)
  if (!profile) return ''

  switch (field.semanticKey) {
    case 'NOME': return profile.nome
    case 'COGNOME': return profile.cognome
    case 'CF': return profile.codiceFiscale?.toUpperCase() ?? ''
    case 'DATA_NASCITA': return profile.dataNascita ?? ''
    case 'LUOGO_NASCITA': return profile.luogoNascita ?? ''
    case 'RESIDENZA': return profile.residenza ?? ''
    case 'TELEFONO': return profile.telefono ?? ''
    case 'EMAIL': return profile.email ?? ''
    case 'DATA': return formatDate(ctx.signDate)
    case 'LUOGO': {
      const parts = profile.residenza?.split(',')
      if (!parts || parts.length < 2) return 'Italia'
      const last = parts[parts.length - 1]!.trim()
      return last.replace(/^\d{5}\s+/, '') || 'Italia'
    }
    default: return ''
  }
}

function pdfRect(rect: NormalizedRect): { x: number; y: number; width: number; height: number } {
  return normalizedRectToPdfRect(rect, { ...A4, rotation: 0 })
}

function drawTextFitPDF(
  page: PDFPage,
  text: string,
  rect: NormalizedRect,
  font: PDFFont,
  baseSize: number,
  color = rgb(0.1, 0.1, 0.15),
): void {
  if (!text) return
  const r = pdfRect(rect)
  const fit = autoFitFontSize(text, rect, A4.width, A4.height, baseSize, 7)
  let fontSize = fit.fontSize
  const textWidth = font.widthOfTextAtSize(text, fontSize)
  if (textWidth > r.width) {
    fontSize = fontSize * (r.width / textWidth)
  }
  const x = r.x
  const y = r.y + (r.height - fontSize) / 2 + fontSize * 0.15
  page.drawText(text, { x, y, size: fontSize, font, color })
}

function drawMultilinePDF(
  page: PDFPage,
  text: string,
  rect: NormalizedRect,
  font: PDFFont,
  baseSize: number,
  color = rgb(0.1, 0.1, 0.15),
): void {
  if (!text) return
  const r = pdfRect(rect)
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(test, baseSize) > r.width && current) {
      lines.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) lines.push(current)

  const lineHeight = baseSize * 1.4
  const maxLines = Math.max(1, Math.floor(r.height / lineHeight))
  let y = r.y + r.height - baseSize
  for (const line of lines.slice(0, maxLines)) {
    page.drawText(line, { x: r.x, y, size: baseSize, font, color })
    y -= lineHeight
  }
}

function drawCombPDF(
  page: PDFPage,
  value: string,
  rect: NormalizedRect,
  combCount: number,
  font: PDFFont,
): void {
  const r = pdfRect(rect)
  const cellW = r.width / combCount
  const chars = value.toUpperCase().padEnd(combCount, ' ').slice(0, combCount)
  for (let i = 0; i < combCount; i++) {
    const x = r.x + i * cellW
    page.drawRectangle({
      x, y: r.y, width: cellW, height: r.height,
      borderColor: rgb(0.6, 0.6, 0.65), borderWidth: 0.5,
    })
    const ch = chars[i] ?? ' '
    if (ch !== ' ') {
      const cw = font.widthOfTextAtSize(ch, r.height * 0.6)
      page.drawText(ch, {
        x: x + (cellW - cw) / 2,
        y: r.y + r.height * 0.2,
        size: r.height * 0.6,
        font,
        color: rgb(0.1, 0.1, 0.15),
      })
    }
  }
}

function drawCheckboxPDF(page: PDFPage, rect: NormalizedRect, checked: boolean): void {
  const r = pdfRect(rect)
  const size = Math.min(r.width, r.height)
  const x = r.x + (r.width - size) / 2
  const y = r.y + (r.height - size) / 2
  page.drawRectangle({
    x, y, width: size, height: size,
    borderColor: rgb(0.1, 0.1, 0.15), borderWidth: 1.5,
  })
  if (checked) {
    page.drawLine({
      start: { x: x + size * 0.2, y: y + size * 0.5 },
      end: { x: x + size * 0.45, y: y + size * 0.2 },
      thickness: 2, color: rgb(0.1, 0.1, 0.15),
    })
    page.drawLine({
      start: { x: x + size * 0.45, y: y + size * 0.2 },
      end: { x: x + size * 0.8, y: y + size * 0.8 },
      thickness: 2, color: rgb(0.1, 0.1, 0.15),
    })
  }
}

async function embedSignaturePDF(
  pdfDoc: PDFDocument,
  page: PDFPage,
  dataUrl: string,
  rect: NormalizedRect,
): Promise<void> {
  const base64 = dataUrl.split(',')[1]
  if (!base64) return
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const r = pdfRect(rect)

  let image
  try {
    image = await pdfDoc.embedPng(bytes)
  } catch {
    try {
      image = await pdfDoc.embedJpg(bytes)
    } catch {
      return
    }
  }
  const scale = Math.min(r.width / image.width, r.height / image.height)
  const w = image.width * scale
  const h = image.height * scale
  page.drawImage(image, {
    x: r.x + (r.width - w) / 2,
    y: r.y + (r.height - h) / 2,
    width: w,
    height: h,
  })
}

export async function generateTemplatePDF(ctx: ExportContext): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const { regular, bold } = await embedFonts(pdfDoc)
  const page = pdfDoc.addPage([A4.width, A4.height])

  for (const st of ctx.template.staticText) {
    drawTextFitPDF(page, st.text, st.rect, st.bold ? bold : regular, st.fontSize)
  }

  for (const field of ctx.template.fields) {
    const value = resolveFieldValue(field, ctx)
    if (field.combCount) {
      drawCombPDF(page, value, field.rect, field.combCount, regular)
    } else if (field.multiline) {
      drawMultilinePDF(page, value, field.rect, regular, 10)
    } else {
      drawTextFitPDF(page, value, field.rect, regular, 11)
    }
    if (field.required && !value) {
      const r = pdfRect(field.rect)
      page.drawRectangle({
        x: r.x, y: r.y, width: r.width, height: r.height,
        borderColor: rgb(0.8, 0.2, 0.2), borderWidth: 1, borderDashArray: [3, 3],
      })
    }
  }

  for (const consent of ctx.template.consents) {
    const value = ctx.consentValues[consent.id]
    const optionIndex = value === true ? 0 : value === false ? 1 : -1

    drawTextFitPDF(page, consent.label, { ...consent.rect, h: consent.rect.h * 0.5 }, regular, 10)

    const boxH = 0.022
    const startX = consent.rect.x + consent.rect.w * 0.5
    const boxY = consent.rect.y + consent.rect.h * 0.3

    for (let i = 0; i < consent.options.length; i++) {
      const opt = consent.options[i]!
      const boxRect: NormalizedRect = {
        x: startX + i * 0.22,
        y: boxY,
        w: boxH * (A4.height / A4.width),
        h: boxH,
      }
      drawCheckboxPDF(page, boxRect, optionIndex === i)
      drawTextFitPDF(page, opt.label, {
        x: boxRect.x + boxRect.w + 0.008,
        y: boxY,
        w: 0.12,
        h: boxH,
      }, regular, 9)
    }
  }

  for (const sig of ctx.template.signatures) {
    let profile: VaultProfile | null = null
    if (sig.role === 'SIGN_MINOR') {
      const id = ctx.activeProfileIds.minore
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    } else if (sig.role === 'SIGN_DECLARANT') {
      const id = ctx.activeProfileIds.adulto
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    } else {
      const id = ctx.activeProfileIds.delegato ?? ctx.activeProfileIds.adulto
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    }

    if (profile?.signatureDataUrl) {
      await embedSignaturePDF(pdfDoc, page, profile.signatureDataUrl, sig.rect)
    } else {
      const r = pdfRect(sig.rect)
      page.drawLine({
        start: { x: r.x, y: r.y },
        end: { x: r.x + r.width, y: r.y },
        thickness: 0.5,
        color: rgb(0.6, 0.6, 0.65),
      })
    }
  }

  return pdfDoc.save()
}

interface CanvasDrawItem {
  kind: 'text' | 'rect' | 'line' | 'checkbox' | 'comb' | 'image'
  rect: NormalizedRect
  text?: string
  bold?: boolean
  fontSize?: number
  checked?: boolean
  combCount?: number
  imageDataUrl?: string
  multiline?: boolean
}

function buildCanvasDrawItems(ctx: ExportContext): CanvasDrawItem[] {
  const items: CanvasDrawItem[] = []

  for (const st of ctx.template.staticText) {
    items.push({ kind: 'text', rect: st.rect, text: st.text, bold: st.bold, fontSize: st.fontSize })
  }

  for (const field of ctx.template.fields) {
    const value = resolveFieldValue(field, ctx)
    items.push({
      kind: field.combCount ? 'comb' : 'text',
      rect: field.rect,
      text: value,
      combCount: field.combCount,
      multiline: field.multiline,
      fontSize: 11,
    })
  }

  for (const consent of ctx.template.consents) {
    items.push({ kind: 'text', rect: { ...consent.rect, h: consent.rect.h * 0.5 }, text: consent.label, fontSize: 10 })
    const value = ctx.consentValues[consent.id]
    const optionIndex = value === true ? 0 : value === false ? 1 : -1
    const boxH = 0.022
    const startX = consent.rect.x + consent.rect.w * 0.5
    const boxY = consent.rect.y + consent.rect.h * 0.3
    for (let i = 0; i < consent.options.length; i++) {
      const opt = consent.options[i]!
      const boxRect: NormalizedRect = {
        x: startX + i * 0.22,
        y: boxY,
        w: boxH * (A4.height / A4.width),
        h: boxH,
      }
      items.push({ kind: 'checkbox', rect: boxRect, checked: optionIndex === i })
      items.push({
        kind: 'text',
        rect: { x: boxRect.x + boxRect.w + 0.008, y: boxY, w: 0.12, h: boxH },
        text: opt.label,
        fontSize: 9,
      })
    }
  }

  for (const sig of ctx.template.signatures) {
    let profile: VaultProfile | null = null
    if (sig.role === 'SIGN_MINOR') {
      const id = ctx.activeProfileIds.minore
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    } else if (sig.role === 'SIGN_DECLARANT') {
      const id = ctx.activeProfileIds.adulto
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    } else {
      const id = ctx.activeProfileIds.delegato ?? ctx.activeProfileIds.adulto
      profile = id ? ctx.profiles.find((p) => p.id === id) ?? null : null
    }
    if (profile?.signatureDataUrl) {
      items.push({ kind: 'image', rect: sig.rect, imageDataUrl: profile.signatureDataUrl })
    } else {
      items.push({ kind: 'line', rect: { ...sig.rect, h: 0.001 } })
    }
  }

  return items
}

async function loadCanvasImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = dataUrl
  })
}

async function renderToCanvas(ctx: ExportContext, scale: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(A4.width * scale)
  canvas.height = Math.round(A4.height * scale)
  const g = canvas.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.textBaseline = 'middle'

  const items = buildCanvasDrawItems(ctx)

  for (const item of items) {
    const x = item.rect.x * canvas.width
    const y = item.rect.y * canvas.height
    const w = item.rect.w * canvas.width
    const h = item.rect.h * canvas.height

    switch (item.kind) {
      case 'text': {
        if (!item.text) break
        const fontSize = Math.max(7, (item.fontSize ?? 11) * scale * 1.33)
        g.fillStyle = '#1a1a2e'
        g.font = `${item.bold ? '700' : '400'} ${fontSize}px Inter, sans-serif`
        if (item.multiline) {
          const words = item.text.split(/\s+/)
          const lines: string[] = []
          let current = ''
          for (const word of words) {
            const test = current ? `${current} ${word}` : word
            if (g.measureText(test).width > w && current) {
              lines.push(current)
              current = word
            } else {
              current = test
            }
          }
          if (current) lines.push(current)
          const lineHeight = fontSize * 1.4
          const maxLines = Math.max(1, Math.floor(h / lineHeight))
          let ly = y + fontSize / 2
          for (const line of lines.slice(0, maxLines)) {
            g.fillText(line, x, ly)
            ly += lineHeight
          }
        } else {
          let fs = fontSize
          while (g.measureText(item.text).width > w && fs > 7) {
            fs -= 0.5
            g.font = `${item.bold ? '700' : '400'} ${fs}px Inter, sans-serif`
          }
          g.fillText(item.text, x, y + h / 2)
        }
        break
      }
      case 'rect': {
        g.strokeStyle = '#1a1a2e'
        g.lineWidth = 1.5 * scale
        g.strokeRect(x, y, w, h)
        break
      }
      case 'line': {
        g.strokeStyle = '#999'
        g.lineWidth = 1 * scale
        g.beginPath()
        g.moveTo(x, y + h / 2)
        g.lineTo(x + w, y + h / 2)
        g.stroke()
        break
      }
      case 'checkbox': {
        const size = Math.min(w, h)
        g.strokeStyle = '#1a1a2e'
        g.lineWidth = 2 * scale
        g.strokeRect(x + (w - size) / 2, y + (h - size) / 2, size, size)
        if (item.checked) {
          g.beginPath()
          g.moveTo(x + (w - size) / 2 + size * 0.2, y + (h - size) / 2 + size * 0.5)
          g.lineTo(x + (w - size) / 2 + size * 0.45, y + (h - size) / 2 + size * 0.2)
          g.lineTo(x + (w - size) / 2 + size * 0.8, y + (h - size) / 2 + size * 0.8)
          g.stroke()
        }
        break
      }
      case 'comb': {
        if (!item.text || !item.combCount) break
        const cellW = w / item.combCount
        const chars = item.text.toUpperCase().padEnd(item.combCount, ' ').slice(0, item.combCount)
        g.strokeStyle = '#999'
        g.lineWidth = 0.5 * scale
        g.font = `400 ${h * 0.6}px Inter, sans-serif`
        g.fillStyle = '#1a1a2e'
        g.textAlign = 'center'
        for (let i = 0; i < item.combCount; i++) {
          g.strokeRect(x + i * cellW, y, cellW, h)
          const ch = chars[i] ?? ' '
          if (ch !== ' ') {
            g.fillText(ch, x + i * cellW + cellW / 2, y + h / 2)
          }
        }
        g.textAlign = 'left'
        break
      }
      case 'image': {
        if (!item.imageDataUrl) break
        try {
          const img = await loadCanvasImage(item.imageDataUrl)
          const scaleImg = Math.min(w / img.width, h / img.height)
          const iw = img.width * scaleImg
          const ih = img.height * scaleImg
          g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
        } catch {
          // immagine non caricabile
        }
        break
      }
    }
  }

  return canvas
}

export async function exportTemplate(
  ctx: ExportContext,
  format: ExportFormat,
): Promise<ExportResult> {
  const safeTitle = ctx.template.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()
  const dateStr = formatDate(ctx.signDate).replace(/\//g, '-')
  const baseName = `modulo-${safeTitle}-${dateStr}`

  if (format === 'pdf') {
    const pdfBytes = await generateTemplatePDF(ctx)
    const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
    return { blob, format: 'pdf', fileName: `${baseName}.pdf` }
  }

  const scale = 3
  const canvas = await renderToCanvas(ctx, scale)
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png'
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas toBlob fallito'))), mime, 0.95)
  })

  return {
    blob,
    format,
    fileName: `${baseName}.${format === 'jpg' ? 'jpg' : 'png'}`,
  }
}

export async function shareOrDownload(
  result: ExportResult,
  title = 'ModuliZero',
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([result.blob], result.fileName, { type: result.blob.type })

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text: 'Modulo compilato con ModuliZero' })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }

  const url = URL.createObjectURL(result.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = result.fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
