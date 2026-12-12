import { describe, expect, it } from 'vitest'
import { TIPS, tipDeltas, tipWeights } from './tips'

describe('tips — consejos con la masa en su sitio', () => {
  it('hay al menos 10 consejos, con id único y colocación', () => {
    expect(TIPS.length).toBeGreaterThanOrEqual(10)
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length)
    for (const tip of TIPS) {
      expect(tip.placements.length).toBeGreaterThan(0)
      for (const p of tip.placements) {
        expect(p.massG).toBeGreaterThan(0)
        expect(p.xCm).toBeGreaterThanOrEqual(0)
        expect(p.rCm).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('la punta es lo que más SW sube y el puño lo que menos', () => {
    const sw = (id: string) => tipDeltas(TIPS.find((t) => t.id === id)!).sw
    // 3 g a 67 cm → d = 57 → 0,003 · 57² = 9,7 kg·cm²
    expect(sw('tip')).toBeCloseTo(9.7, 1)
    expect(sw('tip')).toBeGreaterThan(sw('side'))
    expect(sw('tip')).toBeGreaterThan(sw('throat'))
    expect(sw('butt')).toBeLessThan(1)
  })

  it('el TW solo lo mueven las colocaciones laterales', () => {
    const tw = (id: string) => tipDeltas(TIPS.find((t) => t.id === id)!).tw
    expect(tw('side')).toBeGreaterThan(0)
    expect(tw('gentle')).toBeGreaterThan(0)
    expect(tw('tip')).toBe(0)
    expect(tw('throat')).toBe(0)
    //3 y 9 con 4 g mueve más que la variante suave con 2 g
    expect(tw('side')).toBeGreaterThan(tw('gentle'))
  })

  it('el balance se mueve hacia la cabeza en la punta y hacia la mano en el puño', () => {
    const bal = (id: string) => tipDeltas(TIPS.find((t) => t.id === id)!).balanceMm
    expect(bal('tip')).toBeGreaterThan(0)
    expect(bal('butt')).toBeLessThan(0)
    // la garganta está sobre el punto de balance: casi no lo mueve
    expect(Math.abs(bal('throat'))).toBeLessThan(1)
  })

  it('pesos de escena: una entrada por colocación con su id', () => {
    const tip = TIPS.find((t) => t.id === 'side')!
    const pesos = tipWeights(tip)
    expect(pesos).toHaveLength(1)
    expect(pesos[0]?.id).toBe('tip-side-0')
    expect(pesos[0]?.massG).toBe(4)
    expect(pesos[0]?.rCm).toBeGreaterThan(0)
  })
})
