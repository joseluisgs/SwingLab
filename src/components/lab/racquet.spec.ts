import { describe, expect, it } from 'vitest'
import { RACQUET, SVG_PER_CM, ZONE, zoneAt } from './racquet'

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
