import { describe, expect, it } from 'vitest'
import { afterOf, solveMatching, type LotRacquet, type MatchingOptions } from './matching'
import { busquedaProfunda } from './deep'

/**
 * Búsqueda profunda (F4, 21/12/2026): el botón opcional que enumera
 * todos los repartos por debajo del motor. Aquí se comprueba lo que la
 * pantalla promete al pulsarlo: o encuentra un plan con menos peso —
 * verificado con `afterOf`, las fórmulas de la app — o certifica que no
 * hay nada mejor, siempre con el espacio completo (`completo`).
 */
const lote: LotRacquet[] = [
  { id: 'r1', weightG: 300, balanceCm: 32.5, sw: 318 },
  { id: 'r2', weightG: 305, balanceCm: 31.8, sw: 322 },
]

const opts: MatchingOptions = {
  tolerance: { weightG: 0, balanceCm: 0.1, sw: 1 },
  stepG: 0.1,
  igualacion: 'tolerancia',
  reparto: 'live',
}

describe('búsqueda profunda (F4)', () => {
  it(
    'baja del mínimo del motor al mínimo real (lote del encordador)',
    // `retry`: el tiempo es de pared y la suite corre 34 workers a la vez
    { timeout: 15000, retry: 1 },
    () => {
      const motor = solveMatching(lote, opts)
      expect(motor.feasible).toBe(true)

      const deep = busquedaProfunda(lote, opts, motor)
      // el certificado tiene que ser CERRADO: sin presupuesto agotado
      expect(deep.completo).toBe(true)
      // el presupuesto es de 6 s; aquí se espera lejos por debajo. El
      // `retry` es por la contención de la suite completa (34 workers),
      // no por la búsqueda: en solitario baja de 1,2 s
      expect(deep.ms).toBeLessThan(6000)

      // el prototipo del 21/12/2026 encontró 311,3 g con una
      // enumeración más corta: la completa no puede quedarse atrás
      expect(deep.weightTargetG).not.toBeNull()
      expect(deep.weightTargetG as number).toBeLessThan(motor.weightTargetG - 1e-9)
      expect(deep.weightTargetG as number).toBeLessThanOrEqual(311.3 + 1e-6)
      expect(deep.plan).not.toBeNull()
      expect(deep.target).not.toBeNull()

      // el plan cumple la caja, verificado con las fórmulas de la app:
      // entre raquetas, ±0,1 cm de balance y ±1 de SW; el peso común,
      // con la tolerancia real (±paso/2)
      const afters = (deep.plan as NonNullable<typeof deep.plan>).perRacquet.map((p) => p.after)
      expect(afters).toHaveLength(2)
      expect(
        Math.abs(
          (afters[0] as { balanceCm: number }).balanceCm -
            (afters[1] as { balanceCm: number }).balanceCm,
        ),
      ).toBeLessThanOrEqual(0.1 + 1e-6)
      expect(
        Math.abs((afters[0] as { sw: number }).sw - (afters[1] as { sw: number }).sw),
      ).toBeLessThanOrEqual(1 + 1e-6)
      for (const a of afters) {
        expect(Math.abs(a.weightG - (deep.weightTargetG as number))).toBeLessThanOrEqual(
          0.05 + 1e-6,
        )
      }
      // y contra su objetivo (el punto medio de los finales)
      const tgt = deep.target as { balanceCm: number; sw: number }
      for (const a of afters) {
        expect(Math.abs(a.balanceCm - tgt.balanceCm)).toBeLessThanOrEqual(0.05 + 1e-6)
        expect(Math.abs(a.sw - tgt.sw)).toBeLessThanOrEqual(0.5 + 1e-6)
      }
      // las piezas están en zonas del catálogo y sin pasar del tope
      for (const p of (deep.plan as NonNullable<typeof deep.plan>).perRacquet) {
        for (const add of p.additions) {
          expect(add.massG).toBeGreaterThan(0)
          expect(add.massG).toBeLessThanOrEqual(5 + 1e-9)
          expect(['handle', 'throat', 'wide', 'shoulder', 'head']).toContain(add.zone)
        }
      }
      // y el «antes/después» coincide con afterOf (nada de fórmulas paralelas)
      for (const p of (deep.plan as NonNullable<typeof deep.plan>).perRacquet) {
        const rq = lote.find((r) => r.id === p.racquetId) as LotRacquet
        const otraVez = afterOf(rq, p.additions)
        expect(otraVez.weightG).toBeCloseTo(p.after.weightG, 6)
        expect(otraVez.balanceCm).toBeCloseTo(p.after.balanceCm, 6)
        expect(otraVez.sw).toBeCloseTo(p.after.sw, 6)
      }
    },
  )

  it('modo exacta: mejora o certifica con su caja (0,2 cm y 1 entre raquetas)', () => {
    const o: MatchingOptions = { ...opts, igualacion: 'exacta' }
    const motor = solveMatching(lote, o)
    expect(motor.feasible).toBe(true)

    const deep = busquedaProfunda(lote, o, motor)
    expect(deep.completo).toBe(true)
    expect(deep.ms).toBeLessThan(6000)
    if (deep.plan) {
      expect(deep.weightTargetG as number).toBeLessThan(motor.weightTargetG - 1e-9)
      const afters = deep.plan.perRacquet.map((p) => p.after)
      expect(
        Math.abs(
          (afters[0] as { balanceCm: number }).balanceCm -
            (afters[1] as { balanceCm: number }).balanceCm,
        ),
      ).toBeLessThanOrEqual(0.2 + 1e-6)
      expect(
        Math.abs((afters[0] as { sw: number }).sw - (afters[1] as { sw: number }).sw),
      ).toBeLessThanOrEqual(1 + 1e-6)
      const tgt = deep.target as { balanceCm: number; sw: number }
      for (const a of afters) {
        expect(Math.abs(a.balanceCm - tgt.balanceCm)).toBeLessThanOrEqual(0.1 + 1e-6)
        expect(Math.abs(a.sw - tgt.sw)).toBeLessThanOrEqual(0.5 + 1e-6)
      }
    } else {
      expect(deep.weightTargetG).toBeNull()
      expect(deep.plan).toBeNull()
    }
  }, 15000)

  it('con el objetivo fijado, el plan profundo respeta sus ejes', () => {
    const auto = solveMatching(lote, opts)
    expect(auto.feasible).toBe(true)
    const o: MatchingOptions = { ...opts, target: auto.target }
    const motor = solveMatching(lote, o)
    expect(motor.feasible).toBe(true)

    const deep = busquedaProfunda(lote, o, motor)
    expect(deep.completo).toBe(true)
    // el objetivo devuelto es EXACTAMENTE el que se fijó
    expect(deep.target?.balanceCm).toBeCloseTo(auto.target.balanceCm as number, 6)
    expect(deep.target?.sw).toBeCloseTo(auto.target.sw as number, 6)
    if (deep.plan) {
      expect(deep.weightTargetG as number).toBeLessThanOrEqual(motor.weightTargetG + 1e-9)
      for (const p of deep.plan.perRacquet) {
        // tolerancia del modo: la mitad de la caja «entre raquetas»
        expect(Math.abs(p.after.balanceCm - (auto.target.balanceCm as number))).toBeLessThanOrEqual(
          0.05 + 1e-6,
        )
        expect(Math.abs(p.after.sw - (auto.target.sw as number))).toBeLessThanOrEqual(0.5 + 1e-6)
      }
    }
  }, 15000)

  it('sin factibilidad no inventa nada (lote imposible)', () => {
    // todas las zonas vetadas: no hay dónde poner masa
    const imposible: MatchingOptions = {
      ...opts,
      bannedZones: ['handle', 'throat', 'wide', 'shoulder', 'head'],
    }
    const motor = solveMatching(lote, imposible)
    const deep = busquedaProfunda(lote, imposible, motor)
    expect(deep.plan).toBeNull()
    expect(deep.weightTargetG).toBeNull()
    if (!motor.feasible) expect(deep.pesos).toBe(0)
  }, 15000)
})
