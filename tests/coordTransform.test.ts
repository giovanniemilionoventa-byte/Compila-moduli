import { describe, it, expect } from 'vitest'
import {
  pdfPointToNormalized,
  normalizedToPdfPoint,
  normalizedRectToPdfRect,
  pdfRectToNormalizedRect,
  rectIoU,
  rectsIntersect,
  clampNormalizedRect,
  type PageSize,
} from '../src/core/pdf/coordTransform'

describe('coordTransform', () => {
  const pageA4: PageSize = { width: 595.28, height: 841.89, rotation: 0 }

  describe('pdfPointToNormalized / normalizedToPdfPoint round-trip', () => {
    it('converte punto PDF in normalizzato e viceversa (rotation 0)', () => {
      const pdf = { x: 100, y: 200 }
      const norm = pdfPointToNormalized(pdf.x, pdf.y, pageA4)
      const back = normalizedToPdfPoint(norm.x, norm.y, pageA4)
      expect(back.x).toBeCloseTo(pdf.x, 4)
      expect(back.y).toBeCloseTo(pdf.y, 4)
    })

    it('gestisce rotation 90', () => {
      const page90: PageSize = { width: 841.89, height: 595.28, rotation: 90 }
      const pdf = { x: 100, y: 200 }
      const norm = pdfPointToNormalized(pdf.x, pdf.y, page90)
      const back = normalizedToPdfPoint(norm.x, norm.y, page90)
      expect(back.x).toBeCloseTo(pdf.x, 4)
      expect(back.y).toBeCloseTo(pdf.y, 4)
    })

    it('gestisce rotation 180', () => {
      const page180: PageSize = { width: 595.28, height: 841.89, rotation: 180 }
      const pdf = { x: 100, y: 200 }
      const norm = pdfPointToNormalized(pdf.x, pdf.y, page180)
      const back = normalizedToPdfPoint(norm.x, norm.y, page180)
      expect(back.x).toBeCloseTo(pdf.x, 4)
      expect(back.y).toBeCloseTo(pdf.y, 4)
    })

    it('gestisce rotation 270', () => {
      const page270: PageSize = { width: 841.89, height: 595.28, rotation: 270 }
      const pdf = { x: 100, y: 200 }
      const norm = pdfPointToNormalized(pdf.x, pdf.y, page270)
      const back = normalizedToPdfPoint(norm.x, norm.y, page270)
      expect(back.x).toBeCloseTo(pdf.x, 4)
      expect(back.y).toBeCloseTo(pdf.y, 4)
    })
  })

  describe('rect conversions', () => {
    it('normalizedRectToPdfRect e pdfRectToNormalizedRect round-trip', () => {
      const normRect = { x: 0.1, y: 0.2, w: 0.3, h: 0.15 }
      const pdfRect = normalizedRectToPdfRect(normRect, pageA4)
      const back = pdfRectToNormalizedRect(pdfRect.x, pdfRect.y, pdfRect.width, pdfRect.height, pageA4)
      expect(back.x).toBeCloseTo(normRect.x, 4)
      expect(back.y).toBeCloseTo(normRect.y, 4)
      expect(back.w).toBeCloseTo(normRect.w, 4)
      expect(back.h).toBeCloseTo(normRect.h, 4)
    })
  })

  describe('rectIoU', () => {
    it('restituisce 0 per rettangoli disgiunti', () => {
      const a = { x: 0, y: 0, w: 0.3, h: 0.3 }
      const b = { x: 0.5, y: 0.5, w: 0.3, h: 0.3 }
      expect(rectIoU(a, b)).toBe(0)
    })

    it('restituisce 1 per rettangoli identici', () => {
      const a = { x: 0.1, y: 0.1, w: 0.3, h: 0.3 }
      const b = { x: 0.1, y: 0.1, w: 0.3, h: 0.3 }
      expect(rectIoU(a, b)).toBeCloseTo(1, 5)
    })

    it('calcola IoU corretto per sovrapposizione parziale', () => {
      const a = { x: 0, y: 0, w: 0.5, h: 0.5 }
      const b = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }
      const iou = rectIoU(a, b)
      expect(iou).toBeGreaterThan(0)
      expect(iou).toBeLessThan(1)
    })
  })

  describe('rectsIntersect', () => {
    it('restituisce true per rettangoli che si intersecano', () => {
      const a = { x: 0, y: 0, w: 0.5, h: 0.5 }
      const b = { x: 0.3, y: 0.3, w: 0.5, h: 0.5 }
      expect(rectsIntersect(a, b)).toBe(true)
    })

    it('restituisce false per rettangoli disgiunti', () => {
      const a = { x: 0, y: 0, w: 0.3, h: 0.3 }
      const b = { x: 0.5, y: 0.5, w: 0.3, h: 0.3 }
      expect(rectsIntersect(a, b)).toBe(false)
    })
  })

  describe('clampNormalizedRect', () => {
    it('clampa rettangolo fuori bordo', () => {
      const rect = { x: -0.1, y: -0.1, w: 1.5, h: 1.5 }
      const clamped = clampNormalizedRect(rect)
      expect(clamped.x).toBeGreaterThanOrEqual(0)
      expect(clamped.y).toBeGreaterThanOrEqual(0)
      expect(clamped.x + clamped.w).toBeLessThanOrEqual(1)
      expect(clamped.y + clamped.h).toBeLessThanOrEqual(1)
    })
  })
})
