import type { NormalizedRect, DetectedField } from '../types/domain'
import { rectIoU, rectsIntersect } from '../core/pdf/coordTransform'

const IOU_THRESHOLD = 0.35
const MIN_FIELD_AREA = 0.0005

export interface CollisionResult<T extends { id: string; rect: NormalizedRect; page: number }> {
  kept: T[]
  suppressed: { item: T; reason: string; suppressedBy: string }[]
}

export function spatialNMS<T extends { id: string; rect: NormalizedRect; page: number; confidence?: number }>(
  items: T[],
  iouThreshold = IOU_THRESHOLD,
): CollisionResult<T> {
  const sorted = [...items].sort((a, b) => (b.confidence ?? 1) - (a.confidence ?? 1))
  const kept: T[] = []
  const suppressed: { item: T; reason: string; suppressedBy: string }[] = []

  for (const item of sorted) {
    let collision = false
    for (const keptItem of kept) {
      if (keptItem.page !== item.page) continue
      const iou = rectIoU(item.rect, keptItem.rect)
      if (iou > iouThreshold) {
        suppressed.push({
          item,
          reason: 'iou_sovrapposizione',
          suppressedBy: keptItem.id,
        })
        collision = true
        break
      }
    }
    if (!collision) {
      kept.push(item)
    }
  }

  return { kept, suppressed }
}

export function detectOutputCollisions(fields: DetectedField[]): {
  collisions: { a: string; b: string; page: number }[]
  safe: DetectedField[]
} {
  const collisions: { a: string; b: string; page: number }[] = []
  const byPage = new Map<number, DetectedField[]>()

  for (const f of fields) {
    const list = byPage.get(f.page) ?? []
    list.push(f)
    byPage.set(f.page, list)
  }

  for (const [, pageFields] of byPage) {
    for (let i = 0; i < pageFields.length; i++) {
      for (let j = i + 1; j < pageFields.length; j++) {
        const a = pageFields[i]!
        const b = pageFields[j]!
        if (rectsIntersect(a.rect, b.rect)) {
          const iou = rectIoU(a.rect, b.rect)
          if (iou > 0.1) {
            collisions.push({ a: a.id, b: b.id, page: a.page })
          }
        }
      }
    }
  }

  const collisionIds = new Set<string>()
  for (const c of collisions) {
    collisionIds.add(c.a)
    collisionIds.add(c.b)
  }

  return {
    collisions,
    safe: fields.filter((f) => !collisionIds.has(f.id)),
  }
}

export function isFieldTooSmall(rect: NormalizedRect): boolean {
  return rect.w * rect.h < MIN_FIELD_AREA
}

export function autoFitFontSize(
  text: string,
  rect: NormalizedRect,
  pageWidthPt: number,
  pageHeightPt: number,
  baseFontSize = 11,
  minFontSize = 7,
): { fontSize: number; fits: boolean; warning: boolean } {
  const rectWidthPt = rect.w * pageWidthPt
  const rectHeightPt = rect.h * pageHeightPt
  const charWidthFactor = 0.55
  const estimatedTextWidth = text.length * baseFontSize * charWidthFactor
  const estimatedTextHeight = baseFontSize * 1.2

  if (estimatedTextWidth <= rectWidthPt && estimatedTextHeight <= rectHeightPt) {
    return { fontSize: baseFontSize, fits: true, warning: false }
  }

  const widthRatio = rectWidthPt / (text.length * charWidthFactor)
  const heightRatio = rectHeightPt / 1.2
  const fittedSize = Math.max(minFontSize, Math.min(baseFontSize, Math.floor(Math.min(widthRatio, heightRatio))))

  return {
    fontSize: fittedSize,
    fits: fittedSize > minFontSize,
    warning: fittedSize <= minFontSize,
  }
}

export function mergeOverlappingCombBoxes(
  boxes: { id: string; rect: NormalizedRect; page: number; combCount: number }[],
): typeof boxes {
  const sorted = [...boxes].sort((a, b) => a.page - b.page || a.rect.x - b.rect.x)
  const merged: typeof boxes = []
  const used = new Set<string>()

  for (let i = 0; i < sorted.length; i++) {
    if (used.has(sorted[i]!.id)) continue
    const current = sorted[i]!
    const group = [current]
    used.add(current.id)

    for (let j = i + 1; j < sorted.length; j++) {
      if (used.has(sorted[j]!.id)) continue
      const candidate = sorted[j]!
      if (candidate.page !== current.page) continue
      if (candidate.combCount !== current.combCount) continue
      if (rectsIntersect(current.rect, candidate.rect) || rectIoU(current.rect, candidate.rect) > 0.2) {
        group.push(candidate)
        used.add(candidate.id)
      }
    }

    if (group.length > 1) {
      const minX = Math.min(...group.map((g) => g.rect.x))
      const minY = Math.min(...group.map((g) => g.rect.y))
      const maxX = Math.max(...group.map((g) => g.rect.x + g.rect.w))
      const maxY = Math.max(...group.map((g) => g.rect.y + g.rect.h))
      merged.push({
        id: group[0]!.id,
        rect: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
        page: current.page,
        combCount: Math.max(...group.map((g) => g.combCount)),
      })
    } else {
      merged.push(current)
    }
  }

  return merged
}
