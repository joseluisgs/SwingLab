import { describe, expect, it } from 'vitest'
import { ANALYSIS_PRESET } from '@/services/analysis/schema'
import {
  canPair,
  compareExperiment,
  expandWeight,
  isPaired,
  lateralRAt,
  type MassBall,
} from './compute'
import { MASS_RULE, POS_RULE, emptyExperiment, normalizeWeights, type PlacedWeight } from './schema'

function weight(partial: Partial<PlacedWeight> = {}): PlacedWeight {
  return { id: 'w1', massG: 3, xCm: 54, rCm: 11, ...partial }
}

describe('regla de simetría (garganta y cabeza)', () => {
  it('parte 3 g en la cabeza en dos bolas de 1,5 g', () => {
    const balls = expandWeight(weight({ xCm: 54, rCm: 11 }))
    expect(balls).toHaveLength(2)
    expect(balls.map((b) => b.massG)).toEqual([1.5, 1.5])
    expect(balls.map((b) => b.side)).toEqual([1, -1])
    expect(balls.every((b) => b.paired)).toBe(true)
    // ambas en la misma posición: la masa total sigue siendo 3 g
    expect(balls.reduce((sum, b) => sum + b.massG, 0)).toBe(3)
  })

  it('parte la garganta también (confirmado por el autor)', () => {
    // garganta ancha: el brazo del dibujo todavía da para las dos bolas
    const balls = expandWeight(weight({ xCm: 30, rCm: 4 }))
    const [a, b] = balls
    expect(balls).toHaveLength(2)
    expect(a?.massG).toBe(1.5)
    expect(b?.massG).toBe(1.5)
  })

  it('donde el brazo no da para las dos bolas, la masa va sobre el eje', () => {
    // saliendo del mango el brazo mide 1,72 cm y las dos bolas (4 cm) no caben
    expect(canPair(20)).toBe(false)
    expect(lateralRAt(20)).toBe(0)
    expect(expandWeight(weight({ xCm: 20, rCm: 2 }))).toHaveLength(1)
  })

  it('desde 22,8 cm la garganta entera sí empareja', () => {
    // el brazo crece con el dibujo: 2,00 cm a 22,8 → 5,1 cm donde empieza el aro
    expect(canPair(22.8)).toBe(true)
    expect(canPair(26)).toBe(true)
    expect(canPair(32)).toBe(true)
    expect(lateralRAt(26)).toBeGreaterThan(0)
    expect(lateralRAt(32)).toBeGreaterThan(lateralRAt(26))
  })

  it('sobre el eje (r = 0) deja una sola bola con toda la masa', () => {
    const balls = expandWeight(weight({ xCm: 66, rCm: 0 }))
    const [only] = balls
    expect(balls).toHaveLength(1)
    expect(only?.massG).toBe(3)
    expect(only?.paired).toBe(false)
    expect(only?.side).toBe(0)
  })

  it('en el mango va una sola bola aunque se pida lateral', () => {
    expect(isPaired(weight({ xCm: 10, rCm: 3 }))).toBe(false)
    expect(expandWeight(weight({ xCm: 10, rCm: 3 }))).toHaveLength(1)
  })

  it('en el tope (fin de la cabeza) también se empareja', () => {
    expect(isPaired(weight({ xCm: 67, rCm: 5 }))).toBe(true)
  })

  it('en la punta, donde el aro ya no da para las dos bolas, va sobre el eje', () => {
    // la posición llega hasta el final (68,5 cm): lo que cambia es el reparto.
    // umbral del aro: 3 cm → las dos bolas fusionan desde 68,2 cm
    expect(canPair(68.1)).toBe(true)
    expect(canPair(68.2)).toBe(false)
    expect(canPair(68.5)).toBe(false)
    expect(lateralRAt(68.5)).toBe(0)
    expect(isPaired(weight({ xCm: 68.5, rCm: 5 }))).toBe(false)
    expect(expandWeight(weight({ xCm: 68.5, rCm: 5 }))).toHaveLength(1)
  })
})

describe('distancia lateral por defecto', () => {
  it('en el aro sigue la elipse del marco', () => {
    const r = lateralRAt(54)
    expect(r).toBeGreaterThan(8)
    expect(r).toBeLessThan(14)
  })

  it('en el mango va sobre el eje', () => {
    expect(lateralRAt(10)).toBe(0)
    expect(lateralRAt(2)).toBe(0)
  })

  it('en la garganta el brazo se abre desde el mango hasta el aro', () => {
    // el brazo del dibujo crece: 1,69 cm saliendo del mango → 7,7 cm al aro.
    // por debajo de 2 cm no caben las dos bolas y va al eje.
    expect(lateralRAt(20)).toBe(0)
    const cerca = lateralRAt(23)
    const lejos = lateralRAt(32)
    expect(cerca).toBeGreaterThan(0)
    expect(lejos).toBeGreaterThan(cerca)
  })
})

describe('comparación antes/después', () => {
  it('sin pesos, después y antes son el mismo estado', () => {
    const c = compareExperiment(emptyExperiment(ANALYSIS_PRESET))
    expect(c.after).toEqual(c.before)
    expect(c.delta.massG).toBe(0)
    expect(c.delta.sw).toBe(0)
    expect(c.balls).toHaveLength(0)
  })

  it('suma la masa completa aunque la colocación vaya en dos bolas', () => {
    const input = {
      ...emptyExperiment(ANALYSIS_PRESET),
      weights: [weight({ id: 'a', massG: 3, xCm: 54, rCm: 11 })],
    }
    const c = compareExperiment(input)
    expect(c.delta.massG).toBe(3)
    expect(c.balls).toHaveLength(2)
    expect(c.pairedCount).toBe(1)
  })

  it('un peso en el mango mueve el balance hacia atrás y sube el SW', () => {
    const input = {
      ...emptyExperiment(ANALYSIS_PRESET),
      weights: [weight({ id: 'a', massG: 5, xCm: 5, rCm: 0 })],
    }
    const c = compareExperiment(input)
    expect(c.delta.balanceMm).toBeLessThan(0)
    expect(c.delta.sw).toBeGreaterThan(0)
    expect(c.delta.tw).toBe(0)
  })

  it('un peso lateral en la cabeza sube el twistweight', () => {
    const input = {
      ...emptyExperiment(ANALYSIS_PRESET),
      weights: [weight({ id: 'a', massG: 3, xCm: 54, rCm: 11 })],
    }
    const c = compareExperiment(input)
    // ΔTW = (3/1000)·11² = 0,363
    expect(c.delta.tw).toBeCloseTo(0.36, 2)
  })
})

describe('normalización de pesos', () => {
  it('recorta la masa a 0,1–5 g y redondea al paso', () => {
    const out = normalizeWeights([
      weight({ id: 'a', massG: 99 }),
      weight({ id: 'b', massG: 0.01 }),
      weight({ id: 'c', massG: 1.234 }),
    ])
    expect(out.map((w) => w.massG)).toEqual([MASS_RULE.max, MASS_RULE.min, 1.2])
  })

  it('recorta la posición al rango de la raqueta', () => {
    const out = normalizeWeights([
      weight({ id: 'a', xCm: -10 }),
      weight({ id: 'b', xCm: 500 }),
      weight({ id: 'c', xCm: 12.34 }),
    ])
    expect(out.map((w) => w.xCm)).toEqual([POS_RULE.min, POS_RULE.max, 12.3])
  })

  it('descarta lo que no sea número', () => {
    const out = normalizeWeights([
      weight({ id: 'a', massG: Number.NaN }),
      weight({ id: 'b', xCm: Number.POSITIVE_INFINITY }),
    ])
    expect(out).toHaveLength(0)
  })
})

describe('expandWeight', () => {
  it('reparte en dos bolas conservando la masa total', () => {
    const balls: MassBall[] = expandWeight(weight({ massG: 0.1 }))
    const [a, b] = balls
    expect(balls).toHaveLength(2)
    expect((a?.massG ?? 0) + (b?.massG ?? 0)).toBeCloseTo(0.1, 6)
  })
})
