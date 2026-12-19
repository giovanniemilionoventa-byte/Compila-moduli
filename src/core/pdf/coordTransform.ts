import type { NormalizedRect } from '../../types/domain'

export interface PageSize {
  width: number
  height: number
  rotation: number
}

export interface Viewport {
  scale: number
  offsetX: number
  offsetY: number
}

export function pdfPointToNormalized(
  x: number,
  y: number,
  page: PageSize,
): { x: number; y: number } {
  const { width, height, rotation } = page
  const normalizedRotation = ((rotation % 360) + 360) % 360
  switch (normalizedRotation) {
    case 0:
      return { x: x / width, y: 1 - y / height }
    case 90:
      return { x: y / height, y: x / width }
    case 180:
      return { x: 1 - x / width, y: y / height }
    case 270:
      return { x: 1 - y / height, y: 1 - x / width }
    default:
      return { x: x / width, y: 1 - y / height }
  }
}

export function normalizedToPdfPoint(
  nx: number,
  ny: number,
  page: PageSize,
): { x: number; y: number } {
  const { width, height, rotation } = page
  const normalizedRotation = ((rotation % 360) + 360) % 360
  switch (normalizedRotation) {
    case 0:
      return { x: nx * width, y: (1 - ny) * height }
    case 90:
      return { x: ny * width, y: nx * height }
    case 180:
      return { x: (1 - nx) * width, y: ny * height }
    case 270:
      return { x: (1 - ny) * width, y: (1 - nx) * height }
    default:
      return { x: nx * width, y: (1 - ny) * height }
  }
}

export function normalizedRectToPdfRect(
  rect: NormalizedRect,
  page: PageSize,
): { x: number; y: number; width: number; height: number } {
  const { width, height, rotation } = page
  const normalizedRotation = ((rotation % 360) + 360) % 360
  if (normalizedRotation === 0 || normalizedRotation === 180) {
    const pt = normalizedToPdfPoint(rect.x, rect.y + rect.h, page)
    return {
      x: pt.x,
      y: pt.y,
      width: rect.w * width,
      height: rect.h * height,
    }
  }
  const pt = normalizedToPdfPoint(rect.x, rect.y + rect.h, page)
  return {
    x: pt.x,
    y: pt.y,
    width: rect.w * height,
    height: rect.h * width,
  }
}

export function pdfRectToNormalizedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  page: PageSize,
): NormalizedRect {
  const { width: pw, height: ph, rotation } = page
  const normalizedRotation = ((rotation % 360) + 360) % 360
  if (normalizedRotation === 0 || normalizedRotation === 180) {
    const topLeft = pdfPointToNormalized(x, y + height, page)
    return {
      x: topLeft.x,
      y: topLeft.y,
      w: width / pw,
      h: height / ph,
    }
  }
  const topLeft = pdfPointToNormalized(x, y + width, page)
  return {
    x: topLeft.x,
    y: topLeft.y,
    w: height / ph,
    h: width / pw,
  }
}

export function normalizedToViewport(
  rect: NormalizedRect,
  page: PageSize,
  viewport: Viewport,
): { x: number; y: number; w: number; h: number } {
  const displayWidth = page.width * viewport.scale
  const displayHeight = page.height * viewport.scale
  return {
    x: rect.x * displayWidth + viewport.offsetX,
    y: rect.y * displayHeight + viewport.offsetY,
    w: rect.w * displayWidth,
    h: rect.h * displayHeight,
  }
}

export function viewportToNormalized(
  x: number,
  y: number,
  page: PageSize,
  viewport: Viewport,
): { x: number; y: number } {
  const displayWidth = page.width * viewport.scale
  const displayHeight = page.height * viewport.scale
  return {
    x: (x - viewport.offsetX) / displayWidth,
    y: (y - viewport.offsetY) / displayHeight,
  }
}

export function clampNormalizedRect(rect: NormalizedRect): NormalizedRect {
  const x = Math.max(0, Math.min(1 - rect.w, rect.x))
  const y = Math.max(0, Math.min(1 - rect.h, rect.y))
  const w = Math.max(0.001, Math.min(1 - x, rect.w))
  const h = Math.max(0.001, Math.min(1 - y, rect.h))
  return { x, y, w, h }
}

export function rectsIntersect(a: NormalizedRect, b: NormalizedRect): boolean {
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.h <= b.y ||
    b.y + b.h <= a.y
  )
}

export function rectIoU(a: NormalizedRect, b: NormalizedRect): number {
  const x1 = Math.max(a.x, b.x)
  const y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.w, b.x + b.w)
  const y2 = Math.min(a.y + a.h, b.y + b.h)
  if (x2 <= x1 || y2 <= y1) return 0
  const intersection = (x2 - x1) * (y2 - y1)
  const areaA = a.w * a.h
  const areaB = b.w * b.h
  const union = areaA + areaB - intersection
  return union > 0 ? intersection / union : 0
}
