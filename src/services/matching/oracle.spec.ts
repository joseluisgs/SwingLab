import { describe, expect, it } from 'vitest'
import { afterOf, solveMatching, type LotRacquet, type MatchingAddition } from './matching'

/**
 * Fuerza bruta (21/12/2026): enumeración discreta COMPLETA a 0,1 g en
 * una o dos zonas por raqueta, con el mismo criterio de aceptación que
 * el motor en modo tolerancia (finales de las dos dentro de la caja
 * entre ellas: ±1 mm de balance y ±1 de SW). Es el oráculo: si el motor
 * algún día se aleja más de1 g del mínimo real, este test se pone rojo.
 */
const Z = [5, 25, 53, 62, 67]
const G = Z.map((x) => ((x - 10) * (x - 10)) / 1000)

type Final = { b: number; sw: number; piezas: MatchingAddition[] }

/** Finales de una raqueta con `total` g en una o dos zonas (a 0,1 g). */
function finales(rq: LotRacquet, total: number): Final[] {
  const out: Final[] = []
  const n = Math.round(total * 10)
  const w = rq.weightG + total
  const base = rq.weightG * rq.balanceCm
  for (let i = 0; i < Z.length; i += 1) {
    for (let j = i; j < Z.length; j += 1) {
      for (let k = 0; k <= n; k += 1) {
        const a = i === j ? (k === n ? total : -1) : k / 10
        if (a < 0) continue
        const b2 = i === j ? 0 : Math.round((n - k) * 10) / 100
        const piezas: MatchingAddition[] = []
        if (a > 0) piezas.push({ zone: 'handle', xCm: Z[i]!, rCm: 0, massG: a })
        if (b2 > 0) piezas.push({ zone: 'handle', xCm: Z[j]!, rCm: 0, massG: b2 })
        out.push({
          b: (base + a * Z[i]! + b2 * Z[j]!) / w,
          sw: rq.sw + a * G[i]! + b2 * G[j]!,
          piezas,
        })
      }
    }
  }
  return out
}

describe('fuerza bruta: el oráculo del mínimo', () => {
  it('el motor queda a menos de 1 g del mínimo real (lote del encordador)', () => {
    const lote: LotRacquet[] = [
      { id: 'r1', weightG: 300, balanceCm: 32.5, sw: 318 },
      { id: 'r2', weightG: 305, balanceCm: 31.8, sw: 322 },
    ]
    const motor = solveMatching(lote, {
      tolerance: { weightG: 0, balanceCm: 0.1, sw: 1 },
      stepG: 0.1,
      igualacion: 'tolerancia',
      reparto: 'live',
    })
    expect(motor.feasible).toBe(true)
    expect(motor.plans.length).toBeGreaterThan(0)

    // caja entre raquetas del modo tolerancia: ±1 mm y ±1 (tal y como se
    // pidió); el peso común, igualdad a 0,1 g
    const tolBal = 0.1 // cm
    const tolSw = 1

    let oracle: number | null = null
    let ej: { f1: Final; f2: Final } | null = null
    const tope = Math.round(motor.weightTargetG * 10) / 10
    for (let w = 305; w <= tope + 1e-9; w = Math.round((w + 0.1) * 10) / 10) {
      const m1 = Math.round((w - 300) * 10) / 10
      const m2 = Math.round((w - 305) * 10) / 10
      if (m1 < 0 || m2 < 0) continue
      const a1 = finales(lote[0]!, m1)
      const a2 = finales(lote[1]!, m2).sort((x, y) => x.b - y.b)
      let listo: { f1: Final; f2: Final } | null = null
      for (const f1 of a1) {
        let lo = 0
        let hi = a2.length
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (a2[mid]!.b < f1.b - tolBal) lo = mid + 1
          else hi = mid
        }
        for (let idx = lo; idx < a2.length && a2[idx]!.b <= f1.b + tolBal; idx += 1) {
          const f2 = a2[idx]!
          if (Math.abs(f1.sw - f2.sw) > tolSw) continue
          listo = { f1, f2 }
          break
        }
        if (listo) break
      }
      if (listo) {
        oracle = w
        ej = listo
        break
      }
    }

    // el oráculo siempre encuentra (hay planes) y nunca sale mejor que…
    // ni mucho peor que el motor: la promesa es «a menos de 1 g»
    expect(oracle).not.toBeNull()
    expect(motor.weightTargetG).toBeLessThanOrEqual((oracle as number) + 1 + 1e-9)

    // y la solución del oráculo cumple la especificación, verificada con
    // el motor de la app (las mismas fórmulas que enseña la pantalla)
    if (ej) {
      const a1 = afterOf(lote[0]!, ej.f1.piezas)
      const a2 = afterOf(lote[1]!, ej.f2.piezas)
      expect(Math.abs(a1.weightG - a2.weightG)).toBeLessThanOrEqual(0.1 + 1e-9)
      expect(Math.abs(a1.balanceCm - a2.balanceCm) * 10).toBeLessThanOrEqual(1 + 1e-9)
      expect(Math.abs(a1.sw - a2.sw)).toBeLessThanOrEqual(1 + 1e-9)
    }
  })
})
