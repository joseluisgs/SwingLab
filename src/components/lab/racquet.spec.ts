import { describe, expect, it } from 'vitest'
import { RACQUET, SVG_PER_CM, ZONE, balanceDeltaMm, swingDeltaPerGram, zoneAt } from './racquet'

/**
 * Zonas longitudinales del slider (N-1 + E3-3).
 *
 * Antes cada componente llevaba sus umbrales escritos a mano y decían
 * «garganta» a 15 cm (que sigue siendo mango) y «garganta» a 40 cm (que ya es
 * cabeza). Aquí los límites salen de la geometría de la raqueta.
 */
describe('zonas longitudinales', () => {
  it('los límites cuadran con la geometría dibujada', () => {
    // fin del mango: GRIP.x + GRIP.w = 44 + 172 = 216 unidades SVG
    expect(ZONE.buttEnd).toBeCloseTo((44 - RACQUET.buttX) / SVG_PER_CM, 5)
    expect(ZONE.gripEnd).toBeCloseTo((216 - RACQUET.buttX) / SVG_PER_CM, 5)
    // empieza la cabeza: headCx − headRx = 505 − 160 = 345
    expect(ZONE.headStart).toBeCloseTo(
      (RACQUET.headCx - RACQUET.headRx - RACQUET.buttX) / SVG_PER_CM,
      5,
    )
    // el orden tiene que ser creciente
    expect(ZONE.buttEnd).toBeLessThan(ZONE.gripEnd)
    expect(ZONE.gripEnd).toBeLessThan(ZONE.headStart)
    expect(ZONE.headStart).toBeLessThan(ZONE.tipStart)
    expect(ZONE.tipStart).toBeLessThan(RACQUET.lengthCm)
  })

  it('una posición cae en su zona real', () => {
    expect(zoneAt(0)).toBe('butt')
    expect(zoneAt(3)).toBe('butt')
    expect(zoneAt(4)).toBe('grip')
    expect(zoneAt(15)).toBe('grip') // antes decía «garganta»
    expect(zoneAt(21)).toBe('grip')
    expect(zoneAt(22)).toBe('throat')
    expect(zoneAt(34)).toBe('throat') // la garganta llega hasta 34,9 cm
    expect(zoneAt(40)).toBe('head') // antes decía «garganta»… y ya es cabeza
    expect(zoneAt(54)).toBe('head')
    expect(zoneAt(67)).toBe('tip')
    expect(zoneAt(RACQUET.lengthCm)).toBe('tip')
  })

  it('N-1: el punto de equilibrio (32 cm) está en la garganta', () => {
    expect(zoneAt(32)).toBe('throat')
    // y no en el mango ni en la cabeza
    expect(ZONE.gripEnd).toBeLessThan(32)
    expect(32).toBeLessThan(ZONE.headStart)
  })
})

/**
 * E3-1 · ΔBalance del Exp 3.
 *
 * Estaba multiplicado por 1000 en vez de por 10 y mostraba `+73,09 mm` donde
 * lo correcto es `+0,73 mm`.
 */
describe('ΔBalance por gramo (E3-1)', () => {
  it('en el equilibrio no cambia nada', () => {
    expect(balanceDeltaMm(32)).toBe(0)
  })

  it('5 g a 54 cm mueven el balance 3,61 mm, y 1 g solo 0,73', () => {
    // h' = (300·32 + 5·54)/305 = 9870/305 = 32,3607 cm → Δ = 0,3607 cm
    expect(balanceDeltaMm(54, 5)).toBeCloseTo(3.6066, 3)
    // por gramo (lo que lee el Exp 3): 10·(54−32)/(300+1) = 0,7309 mm
    expect(balanceDeltaMm(54)).toBeCloseTo(0.7309, 3)
    // el bug decía +73,09: era ×1000 en vez de ×10
    expect(balanceDeltaMm(54)).toBeCloseTo(73.09 / 100, 3)
  })

  it('el orden de magnitud es mm, no decenas de mm', () => {
    // el peor caso de todo el slider: 1 g en la punta (68,58 cm)
    const punta = balanceDeltaMm(RACQUET.lengthCm)
    expect(Math.abs(punta)).toBeLessThan(2) // mm
    expect(Math.abs(punta)).toBeGreaterThan(1)
  })

  it('es simétrico respecto al equilibrio', () => {
    expect(balanceDeltaMm(10)).toBeCloseTo(-balanceDeltaMm(54), 10)
  })

  it('ΔSW sigue yendo en kg·cm² con /1000', () => {
    expect(swingDeltaPerGram(32)).toBeCloseTo(0.484, 3) // (32−10)²/1000
    expect(swingDeltaPerGram(10)).toBe(0) // en el eje: el SW no cambia
  })
})
