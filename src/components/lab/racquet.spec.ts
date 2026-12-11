import { describe, expect, it } from 'vitest'
import {
  BED,
  CLOCK,
  RACQUET,
  SVG_PER_CM,
  ZONE,
  balanceDeltaMm,
  bedOf,
  cmToX,
  lateralToY,
  swingDeltaPerGram,
  zoneAt,
} from './racquet'

/**
 * Zonas longitudinales del slider (N-1 + E3-3).
 *
 * Antes cada componente llevaba sus umbrales escritos a mano y decían
 * «garganta» a 15 cm (que sigue siendo mango) y «garganta» a 40 cm (que ya es
 * cabeza). Aquí los límites salen de la geometría de la raqueta.
 */
describe('zonas longitudinales', () => {
  it('los límites cuadran con la geometría dibujada', () => {
    // fin del mango: GRIP.x + GRIP.w = 44 + 150 = 194 unidades SVG
    expect(ZONE.buttEnd).toBeCloseTo((44 - RACQUET.buttX) / SVG_PER_CM, 5)
    expect(ZONE.gripEnd).toBeCloseTo((194 - RACQUET.buttX) / SVG_PER_CM, 5)
    // empieza la cabeza: headCx − headRx = 496 − 169 = 327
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
    expect(zoneAt(18)).toBe('grip') // el mango llega hasta 19,0 cm
    expect(zoneAt(22)).toBe('throat')
    expect(zoneAt(34)).toBe('head') // la garganta llega hasta 33,0 cm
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
 * El prototipo real: 100 in² · 300 g · 27".
 *
 * Estos números son los que se publicaron en `public/compara-raqueta.html`
 * (tabla de 12 filas): si alguien mueve la geometría sin querer, el test
 * avisa antes de que la página deje de cuadrar.
 */
describe('prototipo 100 in² (E04)', () => {
  const bed = bedOf('overgrip')
  const cm = (u: number) => u / SVG_PER_CM

  it('la cabeza mide 35,6 × 26,5 cm por fuera (relación 1,34)', () => {
    expect(cm(2 * RACQUET.headRx)).toBeCloseTo(35.6, 1)
    expect(cm(2 * RACQUET.headRy)).toBeCloseTo(26.5, 1)
    expect(cm(RACQUET.headRx) / cm(RACQUET.headRy)).toBeCloseTo(1.34, 2)
    // y acaba exactamente en la punta
    expect(RACQUET.headCx + RACQUET.headRx).toBe(RACQUET.tipX)
  })

  it('el marco mide 1,05 cm por lado', () => {
    expect(cm(RACQUET.headRx - bed.rx)).toBeCloseTo(1.05, 2)
    expect(cm(RACQUET.headRy - bed.ry)).toBeCloseTo(1.05, 2)
  })

  it('el lecho de cuerdas son 100 in²', () => {
    const areaCm2 = Math.PI * cm(bed.rx) * cm(bed.ry)
    expect(areaCm2 / 6.4516).toBeCloseTo(100, 0)
  })

  it('mango 19,0 cm · garganta 14,0 cm · arranque de cabeza 33,0 cm', () => {
    expect(ZONE.gripEnd).toBeCloseTo(19.0, 1)
    expect(ZONE.headStart - ZONE.gripEnd).toBeCloseTo(14.0, 1)
    expect(ZONE.headStart).toBeCloseTo(33.0, 1)
  })
})

/**
 * Posiciones del reloj del aro (E5-6 · E4-7).
 *
 * El `r` de «10 y 2» estaba escrito a mano como `12,13`. Con la cabeza nueva
 * (más larga y estrecha) ese punto se quedaba **1,3 cm fuera de la elipse**:
 * en el Exp 4 el plomo flotaba en el aire y en el Exp 5 la marca quedaba
 * descolgada del aro. Ahora `r` sale de la elipse y los dos experimentos
 * leen la misma tabla (`CLOCK`).
 */
describe('posiciones del aro (reloj)', () => {
  /** Ecuación de la elipse del aro en el punto (x, r) de una posición. */
  function onHoop(xCm: number, rCm: number): number {
    const dx = (cmToX(xCm) - RACQUET.headCx) / RACQUET.headRx
    const dy = (lateralToY(rCm) - RACQUET.axisY) / RACQUET.headRy
    return dx * dx + dy * dy // 1 = sobre el aro · >1 = fuera · <1 = dentro
  }

  it('las tres posiciones laterales caen sobre la elipse del aro', () => {
    for (const id of ['elevenOne', 'tenTwo', 'threeNine'] as const) {
      const { x, r } = CLOCK[id]
      expect(onHoop(x, r)).toBeCloseTo(1, 9)
    }
  })

  it('regresión: con el r escrito a mano «10 y 2» se salía del aro', () => {
    expect(onHoop(61, 12.13)).toBeGreaterThan(1) // el valor antiguo: fuera
    expect(CLOCK.tenTwo.r).toBeCloseTo(10.87, 2) // el valor que sale de la elipse
  })

  it('«3 y 9» sigue en los ≈13 cm del doc 04 (tiras de plomo)', () => {
    expect(CLOCK.threeNine.r).toBeCloseTo(13, 0)
    // y el 12 va sobre el eje, como el «sin plomo»
    expect(CLOCK.twelve.r).toBe(0)
    expect(CLOCK.none.r).toBe(0)
  })

  it('regresión: el 12 cae en la punta del marco, no 2,6 cm antes', () => {
    // el centro del marco en la punta: borde exterior menos media del canto
    expect(cmToX(CLOCK.twelve.x)).toBeCloseTo(RACQUET.headCx + RACQUET.headRx - 5, 6)
    // antes estaba en 66 cm → 640,5 px, 19,5 px (2,6 cm) por dentro de la punta
    expect(cmToX(CLOCK.twelve.x) - cmToX(66)).toBeCloseTo(19.49, 1)
    // sigue dentro del aro (q < 1), pegado al borde
    expect(onHoop(CLOCK.twelve.x, CLOCK.twelve.r)).toBeLessThan(1)
    // y más allá del lecho: no se apoya sobre las cuerdas
    expect(cmToX(CLOCK.twelve.x)).toBeGreaterThan(RACQUET.headCx + BED.base.rx)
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
