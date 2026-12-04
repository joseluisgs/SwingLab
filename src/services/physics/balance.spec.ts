import { describe, expect, it } from 'vitest'
import { balanceDeltaMm, computeBalanceCm, totalMassG } from './balance'

describe('computeBalanceCm — centro de masas', () => {
  it('Ezone con overgrip: 300 g @ 32 cm + 6 g @ 12,7 cm → 31,62 cm (−3,8 mm)', () => {
    const antes = 32.0
    const despues = computeBalanceCm(300, 32, [{ massG: 6, positionCm: 12.7 }])

    expect(despues).toBeCloseTo(31.6216, 4)
    expect(balanceDeltaMm(antes, despues)).toBeCloseTo(-3.784, 3)
    // Regla práctica del taller: 6 g en el mango ≈ −1 punto HL (−3,2 mm)
    expect(balanceDeltaMm(antes, despues)).toBeLessThan(-3.2)
  })

  it('sin cambios devuelve el balance base', () => {
    expect(computeBalanceCm(300, 32)).toBe(32)
    expect(computeBalanceCm(300, 32, [])).toBe(32)
  })

  it('masa en la punta sube el balance hacia el head-heavy', () => {
    const despues = computeBalanceCm(300, 32, [{ massG: 8, positionCm: 67 }])
    expect(despues).toBeGreaterThan(32)
    expect(balanceDeltaMm(32, despues)).toBeGreaterThan(0)
  })

  it('masa en la base del puño baja el balance (contrapeso)', () => {
    const despues = computeBalanceCm(300, 32, [{ massG: 10, positionCm: 2 }])
    expect(despues).toBeLessThan(32)
    expect(balanceDeltaMm(32, despues)).toBeLessThan(0)
  })

  it('varias masas se acumulan en un solo reparto', () => {
    const despues = computeBalanceCm(300, 32, [
      { massG: 3, positionCm: 40 },
      { massG: 4, positionCm: 62 },
      { massG: 5.5, positionCm: 10 },
    ])
    const manual = (300 * 32 + 3 * 40 + 4 * 62 + 5.5 * 10) / (300 + 3 + 4 + 5.5)
    expect(despues).toBeCloseTo(manual, 10)
  })

  it('el peso final nunca puede ser menor que el inicial', () => {
    expect(totalMassG(300, [{ massG: 6, positionCm: 12.7 }])).toBe(306)
    expect(totalMassG(300)).toBe(300)
  })

  it('rechaza entradas inválidas (checklist del doc 01 §11)', () => {
    expect(() => computeBalanceCm(0, 32)).toThrow(RangeError)
    expect(() => computeBalanceCm(300, 32, [{ massG: -1, positionCm: 10 }])).toThrow(RangeError)
  })
})
