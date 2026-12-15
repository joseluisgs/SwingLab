import { describe, expect, it } from 'vitest'
import { ANALYSIS_INITIAL, type AnalysisInput } from '@/services/analysis/schema'
import { compareExperiment } from './compute'
import { solveInverse, type InverseTargets } from './inverse'
import { EXPERIMENT_VERSION, LATERAL_RULE, MASS_RULE, POS_RULE } from './schema'

/** Ficha base de fábrica de las pruebas (la de por defecto del análisis). */
const BASE: AnalysisInput = { ...ANALYSIS_INITIAL, montaje: { ...ANALYSIS_INITIAL.montaje } }

/** El estado de partida, para montar objetivos sobre él. */
const BEFORE = compareExperiment({ v: EXPERIMENT_VERSION, base: BASE, weights: [] }).before

describe('solveInverse · el buscador de la Inversa', () => {
  it('sin objetivos no busca nada', () => {
    expect(solveInverse(BASE, {})).toEqual([])
  })

  it('si la raqueta de serie ya cumple, devuelve una receta vacía', () => {
    const targets: InverseTargets = { sw: BEFORE.sw }
    const sols = solveInverse(BASE, targets)

    expect(sols).toHaveLength(1)
    const sol = sols[0]!
    expect(sol.weights).toEqual([])
    expect(sol.complete).toBe(true)
    expect(sol.met).toContain('sw')
  })

  it('alcanza un swingweight mayor con recetas dentro de las reglas', () => {
    const objetivo = BEFORE.sw + 8
    const sols = solveInverse(BASE, { sw: objetivo })

    expect(sols.length).toBeGreaterThanOrEqual(1)
    const mejor = sols[0]!
    expect(mejor.complete).toBe(true)
    expect(Math.abs(mejor.comparison.after.sw - objetivo)).toBeLessThanOrEqual(0.5)

    for (const w of mejor.weights) {
      expect(w.massG).toBeGreaterThanOrEqual(MASS_RULE.min)
      expect(w.massG).toBeLessThanOrEqual(MASS_RULE.max)
      expect(w.xCm).toBeGreaterThanOrEqual(POS_RULE.min)
      expect(w.xCm).toBeLessThanOrEqual(POS_RULE.max)
      expect(w.rCm).toBeGreaterThanOrEqual(0)
      expect(w.rCm).toBeLessThanOrEqual(LATERAL_RULE.max)
    }
    // el SW solo sube poniendo masa lejos del eje: la receta no está vacía
    expect(mejor.weights.length).toBeGreaterThan(0)
    expect(mejor.comparison.after.sw).toBeGreaterThan(BEFORE.sw)
  })

  it('devuelve hasta tres soluciones distintas', () => {
    const sols = solveInverse(BASE, { sw: BEFORE.sw + 6, tw: BEFORE.tw + 0.3 })

    expect(sols.length).toBeGreaterThanOrEqual(1)
    expect(sols.length).toBeLessThanOrEqual(3)
    const firmas = sols.map((s) =>
      s.weights
        .map((w) => `${w.massG}@${w.xCm}:${w.rCm}`)
        .sort()
        .join('|'),
    )
    expect(new Set(firmas).size).toBe(firmas.length)
  })

  it('lo inalcanzable se declara como incumplido, no se inventa', () => {
    // bajar la masa de la raqueta: solo se puede AÑADIR
    const sols = solveInverse(BASE, { massG: BEFORE.massG - 20, sw: BEFORE.sw + 5 })
    const mejor = sols[0]!

    expect(mejor.missed).toContain('massG')
    expect(mejor.complete).toBe(false)
    expect(mejor.residual.massG).toBeGreaterThan(0)
    // …pero el objetivo alcanzable (SW) sí se cumple
    expect(mejor.met).toContain('sw')
  })

  it('en conflicto prioriza el swingweight sobre el resto', () => {
    // pedir SW muy alto y masa muy baja al mismo tiempo: imposible todo
    const sols = solveInverse(BASE, { sw: BEFORE.sw + 40, massG: BEFORE.massG - 10 })
    const mejor = sols[0]!

    expect(mejor.missed).toContain('massG')
    expect(mejor.missed).not.toContain('sw')
    expect(mejor.complete).toBe(false)
  })

  it('el residuo de un objetivo cumplido está dentro de su tolerancia', () => {
    const sols = solveInverse(BASE, { balanceCm: BEFORE.balanceCm + 0.5, sw: BEFORE.sw + 4 })
    const mejor = sols[0]!

    for (const key of mejor.met) {
      expect(Math.abs(mejor.residual[key] ?? 0)).toBeLessThanOrEqual(1.5)
    }
  })
})
