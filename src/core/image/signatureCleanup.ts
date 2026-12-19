export interface CleanupOptions {
  threshold?: number
  shadowThreshold?: number
  cropPadding?: number
  maxDimension?: number
}

const DEFAULT_OPTIONS: Required<CleanupOptions> = {
  threshold: 200,
  shadowThreshold: 180,
  cropPadding: 10,
  maxDimension: 1200,
}

export interface CleanupResult {
  dataUrl: string
  width: number
  height: number
  trimmed: boolean
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function downscale(img: HTMLImageElement, maxDim: number): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

function removeWhiteBackground(
  canvas: HTMLCanvasElement,
  threshold: number,
  shadowThreshold: number,
): void {
  const ctx = canvas.getContext('2d')!
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!
    const g = data[i + 1]!
    const b = data[i + 2]!
    const avg = (r + g + b) / 3
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const saturation = max - min

    if (avg >= threshold && saturation < 30) {
      data[i + 3] = 0
    } else if (avg >= shadowThreshold && saturation < 20) {
      const alpha = Math.round(((threshold - avg) / (threshold - shadowThreshold)) * 255)
      data[i + 3] = Math.max(0, Math.min(255, alpha))
    }
  }

  ctx.putImageData(imageData, 0, 0)
}

function findContentBounds(canvas: HTMLCanvasElement): {
  left: number
  top: number
  right: number
  bottom: number
} | null {
  const ctx = canvas.getContext('2d')!
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  const w = canvas.width
  const h = canvas.height

  let left = w
  let top = h
  let right = 0
  let bottom = 0
  let found = false

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4
      if ((data[idx + 3] ?? 0) > 10) {
        found = true
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  }

  if (!found) return null
  return { left, top, right, bottom }
}

function cropCanvas(
  canvas: HTMLCanvasElement,
  bounds: { left: number; top: number; right: number; bottom: number },
  padding: number,
): HTMLCanvasElement {
  const w = canvas.width
  const h = canvas.height
  const left = Math.max(0, bounds.left - padding)
  const top = Math.max(0, bounds.top - padding)
  const right = Math.min(w, bounds.right + padding)
  const bottom = Math.min(h, bounds.bottom + padding)
  const cropW = right - left
  const cropH = bottom - top

  const out = document.createElement('canvas')
  out.width = cropW
  out.height = cropH
  const ctx = out.getContext('2d')!
  ctx.drawImage(canvas, left, top, cropW, cropH, 0, 0, cropW, cropH)
  return out
}

export async function cleanupSignaturePhoto(
  imageSrc: string,
  options: CleanupOptions = {},
): Promise<CleanupResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options }
  const img = await loadImage(imageSrc)
  const canvas = downscale(img, opts.maxDimension)

  removeWhiteBackground(canvas, opts.threshold, opts.shadowThreshold)

  const bounds = findContentBounds(canvas)
  let trimmed = false
  let finalCanvas = canvas
  if (bounds) {
    const contentW = bounds.right - bounds.left
    const contentH = bounds.bottom - bounds.top
    if (contentW < canvas.width * 0.95 || contentH < canvas.height * 0.95) {
      finalCanvas = cropCanvas(canvas, bounds, opts.cropPadding)
      trimmed = true
    }
  }

  return {
    dataUrl: finalCanvas.toDataURL('image/png'),
    width: finalCanvas.width,
    height: finalCanvas.height,
    trimmed,
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',')
  const mime = header!.match(/:(.*?);/)![1]!
  const binary = atob(base64!)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
