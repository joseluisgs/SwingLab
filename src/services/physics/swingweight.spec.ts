import { describe, expect, it } from 'vitest'
import {
  deltaSw,
  deltaSwFromAxis,
  distanceFromAxisCm,
  momentAboutButt,
  pendulumSw,
  roundSw,
  swFromMomentAboutButt,
  totalDeltaSw,
} from './swingweight'

describe('eje de swingweight (10 cm de la base del puño)', () => {
  it('la distancia al eje es x − 10', () => {
    expect(distanceFromAxisCm(10)).toBe(0)
    expect(distanceFromAxisCm(68.58)).toBeCloseTo(58.58, 6)
    expect(distanceFromAxisCm(5)).toBe(-5)
  })

  it('10 g en la punta (x = 68,58) → +34,31 SW: TWU 315 → 349,3', () => {
    const delta = deltaSw(10, 68.58)
    expect(delta).toBeCloseTo(34.3159, 3)
    expect(roundSw(315 + delta)).toBe(349.3)
  })

  it('sobre el eje el ΔSW es 0: el overgrip NO cambia swingweight', () => {
    expect(deltaSw(5.5, 10)).toBe(0)
    expect(deltaSwFromAxis(5.5, 0)).toBe(0)
    expect(deltaSw(3, 10)).toBe(0)
  })

  it('reglas rápidas por gramo en zonas típicas', () => {
    // Garganta (~40 cm): ~0,9 SW por gramo
    expect(deltaSw(1, 40)).toBeCloseTo(0.9, 6)
    // 3 y 9 (~54 cm): ~1,9 SW por gramo
    expect(deltaSw(1, 54)).toBeCloseTo(1.936, 3)
    // 10 y 2 (~62 cm): ~2,6 SW por gramo
    expect(deltaSw(1, 62)).toBeCloseTo(2.704, 3)
    // Base del puño (5 cm): prácticamente 0
    expect(deltaSw(1, 5)).toBeCloseTo(0.025, 3)
  })

  it('la masa detrás del eje también suma (d² siempre positivo)', () => {
    expect(deltaSw(10, 5)).toBeGreaterThan(0)
    expect(deltaSw(10, 5)).toBeCloseTo(0.25, 6)
  })

  it('totalDeltaSw acumula un lote de colocaciones', () => {
    const total = totalDeltaSw([
      { massG: 2, positionFromButtCm: 62 },
      { massG: 2, positionFromButtCm: 62 },
    ])
    expect(total).toBeCloseTo(2 * deltaSw(2, 62), 10)
  })
})

describe('momento respecto a la base del puño', () => {
  it('ida y vuelta entre SW e I son exactas', () => {
    const i = momentAboutButt(320, 320, 31)
    expect(swFromMomentAboutButt(i, 320, 31)).toBeCloseTo(320, 10)
  })

  it('fórmula directa: I = SW + 0,001·M·(20·h − 100)', () => {
    expect(momentAboutButt(320, 320, 31)).toBeCloseTo(320 + 0.001 * 320 * (620 - 100), 10)
    expect(momentAboutButt(496 - 176, 320, 32.5)).toBeCloseTo(496, 6)
  })
})

describe('método del péndulo', () => {
  it('318 g / 31,7 cm / 55 cm / 9,5 s → 143, igual que TWU', () => {
    expect(
      pendulumSw({
        massG: 318,
        balanceCm: 31.7,
        hangDistanceCm: 55,
        oscillationTimeS: 9.5,
      }),
    ).toBe(143)
  })

  it('rechaza un número de oscilaciones no positivo', () => {
    expect(() =>
      pendulumSw({
        massG: 318,
        balanceCm: 31.7,
        hangDistanceCm: 55,
        oscillationTimeS: 9.5,
        oscillations: 0,
      }),
    ).toThrow(RangeError)
  })

  it('acepta otro número de oscilaciones', () => {
    const sw = pendulumSw({
      massG: 318,
      balanceCm: 31.7,
      hangDistanceCm: 55,
      oscillationTimeS: 19,
      oscillations: 20,
    })
    expect(sw).toBe(143)
  })
})
