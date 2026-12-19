import { describe, it, expect } from 'vitest'
import {
  spatialNMS,
  detectOutputCollisions,
  isFieldTooSmall,
  autoFitFontSize,
} from '../src/detection/collisionGuard'
import type { DetectedField, NormalizedRect } from '../src/types/domain'

function makeField(
  id: string,
  rect: NormalizedRect,
  page = 0,
  confidence = 0.8,
): DetectedField {
  return {
    id,
    semanticKey: null,
    rect,
    page,
    tier: 2,
    confidence,
    rawLabel: id,
    isCheckbox: false,
    isSignature: false,
    requiresAnchor: false,
  }
}

describe('collisionGuard', () => {
  describe('spatialNMS', () => {
    it('mantiene campo con IoU basso', () => {
      const fields = [
        makeField('a', { x: 0, y: 0, w: 0.3, h: 0.1 }, 0, 0.9),
        makeField('b', { x: 0.5, y: 0.5, w: 0.3, h: 0.1 }, 0, 0.8),
      ]
      const result = spatialNMS(fields)
      expect(result.kept).toHaveLength(2)
      expect(result.suppressed).toHaveLength(0)
    })

    it('sopprime campo con IoU alto (> 0.35)', () => {
      const fields = [
        makeField('a', { x: 0.1, y: 0.1, w: 0.3, h: 0.1 }, 0, 0.9),
        makeField('b', { x: 0.12, y: 0.12, w: 0.3, h: 0.1 }, 0, 0.7),
      ]
      const result = spatialNMS(fields)
      expect(result.kept).toHaveLength(1)
      expect(result.suppressed).toHaveLength(1)
      expect(result.suppressed[0]?.item.id).toBe('b')
    })

    it('non sopprime campi su pagine diverse', () => {
      const fields = [
        makeField('a', { x: 0.1, y: 0.1, w: 0.3, h: 0.1 }, 0, 0.9),
        makeField('b', { x: 0.1, y: 0.1, w: 0.3, h: 0.1 }, 1, 0.7),
      ]
      const result = spatialNMS(fields)
      expect(result.kept).toHaveLength(2)
    })

    it('mantiene il campo con confidence più alta', () => {
      const fields = [
        makeField('low', { x: 0.1, y: 0.1, w: 0.3, h: 0.1 }, 0, 0.3),
        makeField('high', { x: 0.12, y: 0.12, w: 0.3, h: 0.1 }, 0, 0.9),
      ]
      const result = spatialNMS(fields)
      expect(result.kept[0]?.id).toBe('high')
    })
  })

  describe('detectOutputCollisions', () => {
    it('rilevare collisione tra campi che si intersecano', () => {
      const fields = [
        makeField('a', { x: 0.1, y: 0.1, w: 0.3, h: 0.1 }),
        makeField('b', { x: 0.2, y: 0.15, w: 0.3, h: 0.1 }),
      ]
      const result = detectOutputCollisions(fields)
      expect(result.collisions.length).toBeGreaterThan(0)
    })

    it('nessuna collisione per campi separati', () => {
      const fields = [
        makeField('a', { x: 0.1, y: 0.1, w: 0.2, h: 0.1 }),
        makeField('b', { x: 0.6, y: 0.6, w: 0.2, h: 0.1 }),
      ]
      const result = detectOutputCollisions(fields)
      expect(result.collisions).toHaveLength(0)
      expect(result.safe).toHaveLength(2)
    })
  })

  describe('isFieldTooSmall', () => {
    it('rilevare campo troppo piccolo', () => {
      expect(isFieldTooSmall({ x: 0, y: 0, w: 0.01, h: 0.01 })).toBe(true)
    })

    it('accettare campo di dimensione normale', () => {
      expect(isFieldTooSmall({ x: 0, y: 0, w: 0.3, h: 0.05 })).toBe(false)
    })
  })

  describe('autoFitFontSize', () => {
    it('testo corto entra senza riduzioni', () => {
      const result = autoFitFontSize('Mario', { x: 0, y: 0, w: 0.5, h: 0.05 }, 595, 842)
      expect(result.fits).toBe(true)
      expect(result.fontSize).toBe(11)
      expect(result.warning).toBe(false)
    })

    it('testo lungo viene rimpicciolito', () => {
      const longText = 'A'.repeat(100)
      const result = autoFitFontSize(longText, { x: 0, y: 0, w: 0.3, h: 0.03 }, 595, 842)
      expect(result.fontSize).toBeLessThan(11)
    })

    it('restituisce warning se anche al min non entra', () => {
      const veryLongText = 'A'.repeat(500)
      const result = autoFitFontSize(veryLongText, { x: 0, y: 0, w: 0.1, h: 0.02 }, 595, 842)
      expect(result.warning).toBe(true)
      expect(result.fontSize).toBeGreaterThanOrEqual(7)
    })
  })
})
