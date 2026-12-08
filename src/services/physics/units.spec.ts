import { describe, expect, it } from 'vitest'
import {
  balanceMmToPoints,
  cmToInches,
  formatBalance,
  formatBalancePoints,
  gToOz,
  inchesToCm,
  kgToLb,
  lbToKg,
  mmToPoints,
  ozToG,
  pointsToBalanceMm,
  pointsToMm,
  roundTo,
} from './units'

describe('conversiones básicas', () => {
  it('pulgadas ⇄ cm', () => {
    expect(inchesToCm(27)).toBeCloseTo(68.58, 6)
    expect(cmToInches(68.58)).toBeCloseTo(27, 6)
  })

  it('onzas ⇄ gramos', () => {
    expect(ozToG(1)).toBeCloseTo(28.3495, 6)
    expect(gToOz(28.3495)).toBeCloseTo(1, 6)
  })

  it('libras ⇄ kilos (tensión de encordado)', () => {
    expect(lbToKg(50)).toBeCloseTo(22.68, 6)
    expect(kgToLb(22.68)).toBeCloseTo(50, 6)
    expect(lbToKg(42)).toBeCloseTo(19.0512, 4)
  })

  it('puntos de balance ⇄ mm (1 punto = 3,175 mm)', () => {
    expect(pointsToMm(1)).toBeCloseTo(3.175, 6)
    expect(mmToPoints(3.175)).toBeCloseTo(1, 6)
    expect(pointsToMm(4)).toBeCloseTo(12.7, 6)
  })

  it('roundTo evita sorpresas de coma flotante', () => {
    expect(roundTo(1.005, 2)).toBe(1.01)
    expect(roundTo(4.063000000000001, 1)).toBe(4.1)
    expect(roundTo(34.3159, 2)).toBe(34.32)
  })
})

describe('balance en puntos (HL/HH)', () => {
  it('Ezone: 685,8 mm con balance 330 mm → 4,1 puntos HL', () => {
    const puntos = balanceMmToPoints(685.8, 330)
    expect(puntos).toBeCloseTo(4.063, 3)
    expect(roundTo(puntos, 1)).toBe(4.1)
    expect(formatBalancePoints(puntos)).toBe('4.1 HL')
  })

  it('es inversa de pointsToBalanceMm', () => {
    expect(pointsToBalanceMm(685.8, 4.063)).toBeCloseTo(330, 3)
  })

  it('marca head-heavy con signo negativo', () => {
    const puntos = balanceMmToPoints(685.8, 360)
    expect(puntos).toBeLessThan(0)
    expect(formatBalancePoints(puntos)).toBe('5.4 HH')
  })

  it('en el centro exacto es EB (en el balance)', () => {
    expect(formatBalancePoints(0)).toBe('EB')
  })
})

describe('formatBalance — modo de Configuración', () => {
  const base = { lengthMm: 685.8, balanceMm: 320, locale: 'es-ES' as const }

  it('distancia en métrico: 320 mm → 32,0 cm', () => {
    expect(formatBalance({ ...base, mode: 'distance', units: 'metric' })).toBe('32,0 cm')
  })

  it('distancia en imperial: 320 mm → 12,60 in', () => {
    expect(formatBalance({ ...base, mode: 'distance', units: 'imperial' })).toBe('12,60 in')
  })

  it('puntos: la convención TWU con sufijo HL', () => {
    // (342,9 − 320) / 3,175 = 7,2 pts HL
    expect(formatBalance({ ...base, mode: 'points', units: 'metric' })).toBe('7,2 pts HL')
  })

  it('puntos head-heavy lleva sufijo HH', () => {
    expect(formatBalance({ ...base, balanceMm: 360, mode: 'points', units: 'metric' })).toBe(
      '5,4 pts HH',
    )
  })

  it('ambos: las dos unidades juntas', () => {
    expect(formatBalance({ ...base, mode: 'both', units: 'metric' })).toBe('32,0 cm · 7,2 pts HL')
  })
})
