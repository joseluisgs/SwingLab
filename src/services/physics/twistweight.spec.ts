import { describe, expect, it } from 'vitest'
import { deltaTw, deltaTwPair, totalDeltaTw } from './twistweight'

describe('deltaTw — rigidez torsional', () => {
  it('4 g repartidos a 3 y 9 (2 g/lado, r ≈ 13) → +0,68', () => {
    expect(deltaTwPair(4, 13)).toBeCloseTo(0.676, 6)
    expect(deltaTwPair(4, 13)).toBeCloseTo(0.68, 2)
  })

  it('4 g a 10 y 2 (r ≈ 10) → +0,40', () => {
    expect(deltaTw(4, 10)).toBeCloseTo(0.4, 6)
  })

  it('4 g a las 12 (r = 0) → +0', () => {
    expect(deltaTw(4, 0)).toBe(0)
  })

  it('totalDeltaTw acumula colocaciones independientes', () => {
    const total = totalDeltaTw([
      { massG: 2, lateralDistanceCm: 13 },
      { massG: 2, lateralDistanceCm: 13 },
    ])
    expect(total).toBeCloseTo(0.676, 6)
  })

  it('crece con el cuadrado de la distancia lateral', () => {
    expect(deltaTw(4, 20)).toBeCloseTo(4 * deltaTw(4, 10), 10)
    expect(deltaTw(4, 13)).toBeGreaterThan(deltaTw(4, 10))
  })
})
