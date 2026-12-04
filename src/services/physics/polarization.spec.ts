import { describe, expect, it } from 'vitest'
import {
  centerOfPercussionCm,
  mgrI,
  polarizationOf,
  recoilWeight,
  sweetSpotBand,
  vibrationNodeCm,
} from './polarization'

describe('MGR/I — polarización', () => {
  it('320 g / 32,5 cm / SW 320 → I = 496 y MGR/I = 20,56', () => {
    expect(mgrI(320, 320, 32.5)).toBeCloseTo(20.56, 2)
  })

  it('clasifica en los tres rangos de la literatura', () => {
    expect(polarizationOf(20.4)).toBe('polarized')
    expect(polarizationOf(20.5)).toBe('neutral')
    expect(polarizationOf(21.5)).toBe('neutral')
    expect(polarizationOf(21.6)).toBe('depolarized')
  })
})

describe('Inercia de retroceso (RW) — estabilidad en el impacto', () => {
  it('285 g / 34 cm / SW 320 → ≈ 156', () => {
    expect(Math.round(recoilWeight(320, 285, 34))).toBe(156)
  })

  it('320 g / 31 cm / SW 320 → ≈ 179', () => {
    expect(Math.round(recoilWeight(320, 320, 31))).toBe(179)
  })

  it('a más balance head-light, más RW (menos retroceso)', () => {
    const hh = recoilWeight(320, 320, 34)
    const hl = recoilWeight(320, 320, 31)
    expect(hl).toBeGreaterThan(hh)
  })
})

describe('punto dulce — banda de comodidad', () => {
  it('MGR/I 20,56 → CoP 47,7 cm', () => {
    expect(centerOfPercussionCm(20.56)).toBeCloseTo(47.69, 2)
    expect(centerOfPercussionCm(20.56)).toBeCloseTo(47.7, 1)
  })

  it('nodo ≈ CoP + 5,4 cm (47,7 → 53,1)', () => {
    expect(vibrationNodeCm(20.56)).toBeCloseTo(53.1, 1)
  })

  it('la banda va del CoP al nodo, y el nodo siempre está por encima', () => {
    const banda = sweetSpotBand(320, 320, 32.5)
    expect(banda.fromCm).toBeLessThan(banda.toCm)
    expect(banda.nodeCm - banda.copCm).toBeCloseTo(5.4, 6)
    expect(banda.copCm).toBeGreaterThan(40)
    expect(banda.copCm).toBeLessThan(60)
  })
})
