import { describe, expect, it } from 'vitest'
import { ANALYSIS_PRESET } from './schema'
import { estimateSw, estimateTw, massBreakdown, racquetGeometry } from './estimate'
import { roundTo } from '@/services/physics/units'

/**
 * Verificación contra la Yonex Ezone 100 (2025) del doc 09 §1. Si estos
 * estados cuadran, las estimaciones del informe cuadran.
 */

const factory = { ...ANALYSIS_PRESET } // 300 g · 320 mm · sin encordar (doc 09 §1)
// Los tres estados del doc 09 §1 llevan SU peso y SU balance medidos.
const strung = {
  ...ANALYSIS_PRESET,
  weightG: 318,
  balanceMm: 330.2,
  montaje: { strung: true, overgrip: false, damper: false },
}
const strungOver = {
  ...ANALYSIS_PRESET,
  weightG: 324,
  balanceMm: 326.4,
  montaje: { strung: true, overgrip: true, damper: false },
}
const full = {
  ...ANALYSIS_PRESET,
  weightG: 327,
  balanceMm: 327.1,
  montaje: { strung: true, overgrip: true, damper: true },
}

describe('estimateSw — SW estimado (doc 09 §1)', () => {
  it('fábrica: 300 g · 320 mm → SW 286,2', () => {
    const r = estimateSw(factory)
    expect(r.source).toBe('estimated')
    expect(r.value).toBeCloseTo(286.2, 1)
  })

  it('encordada: 318 g · 330,2 mm → SW 315,0 (ficha TW)', () => {
    const r = estimateSw(strung)
    expect(r.value).toBeCloseTo(315.0, 1)
  })

  it('cuerdas + over: 324 g · 326,4 mm → SW 315,0', () => {
    expect(estimateSw(strungOver).value).toBeCloseTo(315.0, 1)
  })

  it('montaje completo: 327 g · 327,1 mm → SW 317,7', () => {
    expect(estimateSw(full).value).toBeCloseTo(317.7, 1)
  })

  it('si el usuario mide su SW, manda su medición', () => {
    const r = estimateSw({ ...factory, sw: 300 })
    expect(r).toEqual({ value: 300, source: 'measured' })
  })

  it('una raqueta junior ligera estima un SW junior, no uno adulto', () => {
    const junior = {
      ...ANALYSIS_PRESET,
      weightG: 190,
      balanceMm: 290,
      lengthCm: 66,
      headIn2: 60,
      montaje: { strung: true, overgrip: false, damper: false },
    }
    const sw = estimateSw(junior).value
    expect(sw).toBeGreaterThan(120)
    expect(sw).toBeLessThan(260)
  })

  it('nunca devuelve NaN con datos en el borde del rango', () => {
    const borde = { ...ANALYSIS_PRESET, weightG: 140, balanceMm: 250, lengthCm: 50, headIn2: 45 }
    expect(Number.isFinite(estimateSw(borde).value)).toBe(true)
  })
})

describe('estimateTw — TW estimado (doc 01 §4 / doc 09 §3)', () => {
  it('la Ezone encordada calibra en 7,0', () => {
    const r = estimateTw(strung)
    expect(r.source).toBe('estimated')
    expect(r.value).toBeCloseTo(7.0, 1)
  })

  it('de fábrica (sin cuerdas) queda en la misma familia ~7', () => {
    const tw = estimateTw(factory).value
    expect(tw).toBeGreaterThan(5)
    expect(tw).toBeLessThan(8)
  })

  it('cabezas mayores torsionan más que menores', () => {
    const grande = estimateTw({ ...strung, headIn2: 115 }).value
    const pequena = estimateTw({ ...strung, headIn2: 90 }).value
    expect(grande).toBeGreaterThan(pequena)
  })

  it('si el usuario mide su TW, manda su medición', () => {
    expect(estimateTw({ ...factory, tw: 8.4 })).toEqual({ value: 8.4, source: 'measured' })
  })

  it('el overgrip y el antivibrador no cambian el TW (van sobre el eje)', () => {
    expect(estimateTw(strungOver).value).toBeCloseTo(estimateTw(strung).value, 6)
    expect(estimateTw(full).value).toBeCloseTo(estimateTw(strung).value, 6)
  })
})

describe('geométria — las tres partes de la raqueta', () => {
  it('con longitud, superficie y puño salen puño + garganta + cabeza', () => {
    const geo = racquetGeometry(68.58, 100, 17.8)
    expect(roundTo(geo.gripLenCm, 1)).toBe(17.8)
    // x1 = donde empieza la cabeza; garganta = x1 − puño.
    expect(geo.x1Cm).toBeGreaterThan(geo.gripLenCm)
    expect(roundTo(geo.throatCm, 1)).toBe(roundTo(geo.x1Cm - 17.8, 1))
    // las tres partes suman la longitud total
    expect(roundTo(geo.gripLenCm + geo.throatCm + geo.headLenCm, 1)).toBe(68.6)
  })

  it('el puño no puede rebasar donde empieza la cabeza (se recorta)', () => {
    const geo = racquetGeometry(68.58, 100, 40)
    expect(geo.gripLenCm).toBeLessThan(geo.x1Cm)
    expect(geo.throatCm).toBeGreaterThanOrEqual(0)
  })

  it('la posición del antivibrador la da el usuario (default 40 cm)', () => {
    const base = {
      ...ANALYSIS_PRESET,
      montaje: { strung: true, overgrip: false, damper: true },
      weightG: 327,
      balanceMm: 327.1,
    }
    const lejos = estimateSw({ ...base, damperPositionCm: 55 })
    const cerca = estimateSw({ ...base, damperPositionCm: 30 })
    // Más lejos del eje (10 cm) ⇒ más ΔSW para los mismos 3 g.
    expect(lejos.value).toBeGreaterThan(cerca.value)
  })
})

describe('massBreakdown — desglose de la masa', () => {
  it('de fábrica no hay componentes: el marco es el peso medido', () => {
    const b = massBreakdown(factory)
    expect(b.frameG).toBe(300)
    expect(b.componentsG).toBe(0)
  })

  it('encordada descuenta 18 g de defecto', () => {
    const b = massBreakdown(strung)
    expect(b.stringsG).toBe(18)
    expect(b.frameG).toBeCloseTo(300, 6)
  })

  it('el avanzado manda: peso de cuerdas medida', () => {
    const b = massBreakdown({ ...strung, stringWeightG: 17.2 })
    expect(b.stringsG).toBe(17.2)
    expect(b.frameG).toBeCloseTo(300.8, 6)
  })

  it('montaje completo descuenta 18 + 6 + 3', () => {
    const b = massBreakdown(full)
    expect(b.componentsG).toBe(27)
    expect(b.frameG).toBeCloseTo(300, 6)
  })
})
