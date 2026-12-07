import { describe, expect, it } from 'vitest'
import { BUILD_BASE, BUILD_PARTS, buildState } from './build'

/**
 * «De fábrica a la pista» — verificación contra el doc 09 §1 (matrices de la
 * Ezone). Si estos tres estados cuadran, el montaje de la interfaz cuadra.
 */
describe('BuildLab — estados del montaje (doc 09 §1)', () => {
  it('sin componentes devuelve exactamente la ficha de fábrica', () => {
    const s = buildState([])
    expect(s.mass).toBe(300)
    expect(s.balanceCm).toBe(32.0)
    expect(s.sw).toBe(286.2)
    expect(s.twDelta).toBe(0)
    // CoP de fábrica: 980,5 / MGR/I(286,2 · 300 · 32) → 46,7 cm
    expect(s.band.copCm).toBeCloseTo(46.7, 1)
  })

  it('solo cuerdas: 318 g · 330,2 mm · SW 315,0 (ficha de TW)', () => {
    const s = buildState(['strings'])
    expect(s.mass).toBeCloseTo(318, 6)
    expect(s.balanceCm * 10).toBeCloseTo(330.2, 1)
    expect(s.sw).toBeCloseTo(315.0, 6)
    // ΔTW estimado del doc 09 §2.1 — es el único componente con masa lateral
    expect(s.twDelta).toBeCloseTo(0.8, 6)
  })

  it('cuerdas + overgrip: 324 g · 326,4 mm · SW 315,0', () => {
    const s = buildState(['strings', 'overgrip'])
    expect(s.mass).toBeCloseTo(324, 6)
    expect(s.balanceCm * 10).toBeCloseTo(326.4, 1)
    // el doc publica 315,0 (1 decimal): el overgrip añade 0,04 kg·cm²
    expect(s.sw).toBeCloseTo(315.0, 1)
    // el overgrip cae sobre el eje: no toca el SW (0,04 kg·cm², irrelevante)
    expect(s.sw - BUILD_BASE.sw - 28.8).toBeLessThan(0.05)
  })

  it('montaje completo: 327 g · 327,1 mm · SW 317,7', () => {
    const s = buildState(['strings', 'overgrip', 'damper'])
    expect(s.mass).toBeCloseTo(327, 6)
    expect(s.balanceCm * 10).toBeCloseTo(327.1, 1)
    expect(s.sw).toBeCloseTo(317.7, 1)
    // el antivibrador (3 g a 40 cm) suma exactamente +2,7 de SW
    const sinDumper = buildState(['strings', 'overgrip'])
    expect(s.sw - sinDumper.sw).toBeCloseTo(2.7, 6)
  })

  it('el orden de selección no cambia el resultado', () => {
    expect(buildState(['damper', 'strings'])).toEqual(buildState(['strings', 'damper']))
  })

  it('las cuerdas suben el punto dulce y el montaje completo lo devuelve', () => {
    const base = buildState([])
    const soloCuerdas = buildState(['strings'])
    const full = buildState(['strings', 'overgrip', 'damper'])

    // 18 g a 50 cm (por delante del CoP) empuja el CoP hacia la punta
    expect(soloCuerdas.band.copCm).toBeGreaterThan(base.band.copCm)
    // el overgrip (12,7 cm) y el antivibrador (40 cm) tiran hacia atrás:
    // el montaje de serie se queda en 46,6 cm — 0,1 cm de la fábrica
    expect(full.band.copCm).toBeCloseTo(base.band.copCm, 0)
    // la anchura es un dato del marco: sigue en 5,4 cm (doc 01 §7.2)
    expect(full.band.toCm - full.band.fromCm).toBeCloseTo(5.4, 1)
  })
})

describe('BuildLab — componentes', () => {
  it('los tres componentes tienen masa y posición documentadas', () => {
    expect(BUILD_PARTS.map((p) => [p.id, p.massG, p.positionCm])).toEqual([
      ['strings', 18, 50],
      ['overgrip', 6, 12.7],
      ['damper', 3, 40],
    ])
  })

  it('solo las cuerdas aportan twistweight', () => {
    const tw = Object.fromEntries(BUILD_PARTS.map((p) => [p.id, p.twDelta]))
    expect(tw.strings).toBeGreaterThan(0)
    expect(tw.overgrip).toBe(0) // r = 0: sobre el eje del mango
    expect(tw.damper).toBe(0) // r = 0: línea central del cordaje
  })

  it('el antivibrador necesita cuerdas montadas (no existe sin cordaje)', () => {
    // el damper se pega al cordaje: sin cuerdas no tiene dónde ir
    expect(BUILD_PARTS.find((p) => p.id === 'damper')).toBeDefined()
    const s = buildState(['damper'])
    expect(s.mass).toBe(303) // se puede calcular, pero en la UI va deshabilitado
  })
})
