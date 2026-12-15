import { compareExperiment, isPaired, lateralRAt, type ExperimentComparison } from './compute'
import {
  EXPERIMENT_VERSION,
  LATERAL_RULE,
  MASS_RULE,
  POS_RULE,
  normalizeWeights,
  type ExperimentInput,
  type PlacedWeight,
} from './schema'
import { deltaSw } from '@/services/physics/swingweight'
import { deltaTw, deltaTwPair } from '@/services/physics/twistweight'
import { roundTo } from '@/services/physics/units'

/**
 * Solver de la Inversa (P2 del plan §7.1): **parámetros objetivo → receta**.
 *
 * El usuario dice QUÉ quiere (masa final, balance, swingweight, twistweight)
 * y el motor devuelve de 1 a 3 recetas posibles — cada una con sus bolas
 * sobre el dibujo y su ficha antes → después — en lugar de una única
 * respuesta «oficial».
 *
 * Reglas del módulo:
 *
 *  · **nada nuevo de física**: se evalúa con las MISMAS fórmulas que la
 *    Directa (`deltaSw`, `deltaTw`, `computeBalanceCm`); el buscador solo
 *    elige dónde poner la masa;
 *  · **solo se añade masa**, nunca se quita: si el objetivo está por debajo
 *    de la raqueta de serie (p. ej. bajar el SW), la receta lo dice como
 *    «no alcanzable» en vez de inventar;
 *  · **en conflicto manda el swingweight** (criterio del autor): si no cabe
 *    cumplir todo a la vez, el error de SW pesa más y las soluciones se
 *    ordenan dejando lo incumplido de SW al final;
 *  · **éxito parcial explicado**: cada solución lleva sus objetivos
 *    cumplidos (`met`) y los que no (`missed`) con su residuo, para que la
 *    pantalla lo explique con palabras y no con un silencio.
 */

/** Objetivos opcionales de la búsqueda. Al menos uno debe venir relleno. */
export interface InverseTargets {
  /** Masa final deseada, en gramos. */
  massG?: number
  /** Balance final deseado, en cm desde la base del puño. */
  balanceCm?: number
  /** Swingweight final deseado, en kg·cm². */
  sw?: number
  /** Twistweight final deseado, en kg·cm². */
  tw?: number
}

/** Clave de un objetivo (para i18n y residuos). */
export type TargetKey = keyof InverseTargets

/** Tolerancia para dar un objetivo por cumplido. */
const TOL: Record<TargetKey, number> = {
  massG: 0.3, // g
  balanceCm: 0.1, // cm = 1 mm
  sw: 0.5, // kg·cm²
  tw: 0.05, // kg·cm²
}

/**
 * Peso de cada objetivo en la función de coste: en conflicto manda el SW
 * (autor, 15/12/2026). El TW después, y balance/masa empatados abajo.
 */
const W: Record<TargetKey, number> = { sw: 3, tw: 1.5, balanceCm: 1.5, massG: 1 }

/**
 * Techo de la aportación de cada objetivo al coste, en unidades de
 * (error/tolerancia)².
 *
 * El techo es **el error inicial** (con suelo `MIN_CAP`): ningún eje puede
 * castigar más que al principio. Sin eso, un objetivo inalcanzable (p. ej.
 * bajar la masa: solo se añade) crece con cada gramo y bloquea la búsqueda
 * de los demás; con el techo, ese eje queda en su castigo máximo y mandan
 * las mejoras de SW —que pesa más—.
 */
const MIN_CAP = 25
type Caps = Record<TargetKey, number>

/** Nº máximo de colocaciones de una receta. */
const MAX_PLACEMENTS = 6

/** Una receta devuelta por el solver. */
export interface InverseSolution {
  /** Id estable de la solución (`sol-1`…). */
  id: string
  /** Colocaciones listas para la Directa (normalizadas al paso 0,1). */
  weights: PlacedWeight[]
  /** Comparación completa antes → después (para pintar ficha y bolas). */
  comparison: ExperimentComparison
  /** Error normalizado de la solución (0 = objetivo cumplido al completo). */
  score: number
  /** Objetivos cumplidos (dentro de tolerancia). */
  met: TargetKey[]
  /** Objetivos incumplidos. */
  missed: TargetKey[]
  /** Residuo por objetivo: «después − objetivo» (redondeado). */
  residual: Partial<Record<TargetKey, number>>
  /** ¿Se ha llegado a todo lo pedido? */
  complete: boolean
}

/** Estado rápido para puntuar candidatos (sin redondeos de presentación). */
interface FastState {
  massG: number
  balanceCm: number
  sw: number
  tw: number
}

/** Las magnitudes que toca mover en cada candidato. */
type Candidate = Pick<PlacedWeight, 'massG' | 'xCm' | 'rCm'>

function activeTargets(targets: InverseTargets): TargetKey[] {
  return (Object.keys(TOL) as TargetKey[]).filter(
    (k) => typeof targets[k] === 'number' && Number.isFinite(targets[k] as number),
  )
}

/** Estado «después» con las mismas fórmulas que `compareExperiment`. */
function fastState(before: FastState, weights: readonly PlacedWeight[]): FastState {
  let massG = before.massG
  let balanceMoment = before.massG * before.balanceCm
  let sw = before.sw
  let tw = before.tw

  for (const w of weights) {
    massG += w.massG
    balanceMoment += w.massG * w.xCm
    sw += deltaSw(w.massG, w.xCm)
    tw += isPaired(w) ? deltaTwPair(w.massG, w.rCm) : deltaTw(w.massG, w.rCm)
  }

  return { massG, balanceCm: balanceMoment / massG, sw, tw }
}

/** Puntuación de un estado frente a los objetivos activos. */
function scoreState(
  targets: InverseTargets,
  keys: readonly TargetKey[],
  state: FastState,
  caps: Caps,
): {
  score: number
  met: TargetKey[]
  missed: TargetKey[]
  residual: Partial<Record<TargetKey, number>>
} {
  let score = 0
  const met: TargetKey[] = []
  const missed: TargetKey[] = []
  const residual: Partial<Record<TargetKey, number>> = {}

  for (const key of keys) {
    const target = targets[key] as number
    const err = state[key] - target
    residual[key] = roundTo(err, key === 'tw' ? 2 : 1)
    if (Math.abs(err) <= TOL[key]) {
      met.push(key)
    } else {
      missed.push(key)
      score += W[key] * Math.min((err / TOL[key]) ** 2, caps[key])
    }
  }

  return { score, met, missed, residual }
}

/** Techos por objetivo: el error de partida, con suelo `MIN_CAP`. */
function capsFor(targets: InverseTargets, keys: readonly TargetKey[], before: FastState): Caps {
  const caps = {} as Caps
  for (const key of keys) {
    const err = before[key] - (targets[key] as number)
    caps[key] = Math.max((err / TOL[key]) ** 2, MIN_CAP)
  }
  return caps
}

/** Redondea al paso de su regla y recorta al rango. */
function snap(value: number, rule: { min: number; max: number; step: number }): number {
  const clamped = Math.min(rule.max, Math.max(rule.min, value))
  return roundTo(Math.round(clamped / rule.step) * rule.step, 1)
}

function applyCandidate(
  weights: PlacedWeight[],
  candidate: Candidate,
  slot: number,
): PlacedWeight[] {
  return [
    ...weights,
    {
      id: `i-${slot}`,
      massG: snap(candidate.massG, MASS_RULE),
      xCm: snap(candidate.xCm, POS_RULE),
      rCm: snap(candidate.rCm, LATERAL_RULE),
    },
  ]
}

/**
 * Pool de candidatos de una estrategia: posiciones cada 1 cm dentro de su
 * banda, dos masas de referencia y el desplazamiento lateral de esa
 * posición.
 *
 * Regla del autor (15/12/2026): **el plomo no se pone sobre el eje en la
 * cabeza** — ahí el marco está cerrado por el encordado. Donde el aro da
 * para las dos bolas, el candidato va pegado al aro (`lateralRAt`); solo
 * fuera de esas zonas (mango, tope, punta cerrada) va sobre el eje.
 */
function candidatePool(fromCm: number, toCm: number): Candidate[] {
  const pool: Candidate[] = []
  const masses = [1, 2, 3, 4, 5]
  for (let x = fromCm; x <= toCm; x += 1) {
    const rMax = lateralRAt(x)
    for (const massG of masses) {
      pool.push({ massG, xCm: x, rCm: rMax })
    }
  }
  return pool
}

/**
 * Refinamiento fino: con paso 0,1 (el de las reglas) mueve x, masa y lateral
 * de cada colocación mientras haya mejora. Termina en cuanto una vuelta
 * completa no mejora o se llega al toque de iteraciones.
 */
function refine(
  targets: InverseTargets,
  keys: readonly TargetKey[],
  caps: Caps,
  before: FastState,
  initial: PlacedWeight[],
): PlacedWeight[] {
  let weights = initial
  let best = scoreState(targets, keys, fastState(before, weights), caps).score

  for (let pass = 0; pass < 60 && best > 0; pass += 1) {
    let improved = false

    for (let i = 0; i < weights.length; i += 1) {
      const base = weights[i]
      if (!base) continue
      const moves: Candidate[] = []
      for (const d of [-1, -0.5, -0.1, 0.1, 0.5, 1]) {
        moves.push({ ...base, xCm: base.xCm + d })
        moves.push({ ...base, massG: base.massG + d })
      }
      const rMax = lateralRAt(base.xCm)
      if (rMax > 0 && base.rCm === 0) moves.push({ ...base, rCm: rMax })

      for (const move of moves) {
        if (move.massG < MASS_RULE.min || move.massG > MASS_RULE.max) continue
        if (move.xCm < POS_RULE.min || move.xCm > POS_RULE.max) continue
        // la regla del autor (15/12/2026): donde el aro da para las dos
        // bolas, el plomo nunca vuelve al eje — se normaliza antes de medir
        const rLimit = lateralRAt(move.xCm)
        const rCm = rLimit > 0 ? (move.rCm > 0 ? Math.min(move.rCm, rLimit) : rLimit) : 0
        const trial = weights.map((w, j) => (j === i ? { ...w, ...move, rCm } : w))
        const score = scoreState(targets, keys, fastState(before, trial), caps).score
        if (score < best - 1e-9) {
          best = score
          weights = trial
          improved = true
        }
      }
    }

    if (!improved) break
  }

  return normalizeWeights(weights)
}

/** Firma de una receta, para no devolver la dos veces. */
function signature(weights: readonly PlacedWeight[]): string {
  return weights
    .map((w) => `${w.massG}@${w.xCm}:${w.rCm}`)
    .sort()
    .join('|')
}

/** Banda longitudinal de cada estrategia: diversidad entre soluciones. */
const STRATEGIES = [
  { id: 'head', from: 30, to: POS_RULE.max },
  { id: 'all', from: 0, to: POS_RULE.max },
  { id: 'low', from: 0, to: 45 },
] as const

/**
 * Busca recetas que cumplan los objetivos sobre la raqueta dada.
 *
 * Devuelve de 1 a 3 soluciones distintas ordenadas por «cuánto se le pasa»
 * (y, en empate, priorizando el SW). Si la raqueta de serie ya cumple,
 * devuelve una única receta vacía: «no hay que poner nada».
 */
export function solveInverse(
  base: ExperimentInput['base'],
  targets: InverseTargets,
): InverseSolution[] {
  const keys = activeTargets(targets)
  if (keys.length === 0) return []

  const experiment: ExperimentInput = { v: EXPERIMENT_VERSION, base, weights: [] }
  const beforeState = compareExperiment(experiment).before
  const before: FastState = {
    massG: beforeState.massG,
    balanceCm: beforeState.balanceCm,
    sw: beforeState.sw,
    tw: beforeState.tw,
  }

  const found: PlacedWeight[][] = []
  const seen = new Set<string>()
  const caps = capsFor(targets, keys, before)

  for (const strategy of STRATEGIES) {
    const pool = candidatePool(strategy.from, strategy.to)
    let weights: PlacedWeight[] = []
    let best = scoreState(targets, keys, fastState(before, weights), caps).score

    // búsqueda golosa: colocación a colocación, la que más baja el error
    for (let slot = 0; slot < MAX_PLACEMENTS && best > 0; slot += 1) {
      let pick: Candidate | null = null
      for (const candidate of pool) {
        const trial = applyCandidate(weights, candidate, slot)
        const score = scoreState(targets, keys, fastState(before, trial), caps).score
        if (score < best - 1e-9) {
          best = score
          pick = candidate
        }
      }
      if (!pick) break
      weights = applyCandidate(weights, pick, slot)
    }

    if (best > 0) weights = refine(targets, keys, caps, before, weights)
    else weights = normalizeWeights(weights)

    const sig = signature(weights)
    if (!seen.has(sig)) {
      seen.add(sig)
      found.push(weights)
    }
  }

  // la raqueta de serie ya cumple (o nada mejora añadiendo masa): una sola
  // receta, vacía — «no hay que poner nada» / «no es alcanzable».
  const nonEmpty = found.filter((w) => w.length > 0)
  if (nonEmpty.length === 0) {
    return [buildSolution('sol-1', base, targets, keys, caps, [])]
  }
  found.length = 0
  found.push(...nonEmpty)

  const solutions = found
    .map((weights, i) => buildSolution(`sol-${i + 1}`, base, targets, keys, caps, weights))
    .sort((a, b) => {
      // en conflicto manda el SW: lo incumplido de SW va detrás
      const sa = a.missed.includes('sw') ? 1 : 0
      const sb = b.missed.includes('sw') ? 1 : 0
      if (sa !== sb) return sa - sb
      if (a.missed.length !== b.missed.length) return a.missed.length - b.missed.length
      return a.score - b.score
    })

  // hasta 3, y nunca dos con la misma receta
  const out: InverseSolution[] = []
  const sigs = new Set<string>()
  for (const sol of solutions) {
    const sig = signature(sol.weights)
    if (sigs.has(sig)) continue
    sigs.add(sig)
    out.push(sol)
    if (out.length === 3) break
  }
  return out
}

function buildSolution(
  id: string,
  base: ExperimentInput['base'],
  targets: InverseTargets,
  keys: readonly TargetKey[],
  caps: Caps,
  weights: PlacedWeight[],
): InverseSolution {
  const comparison = compareExperiment({ v: EXPERIMENT_VERSION, base, weights })
  const state: FastState = {
    massG: comparison.after.massG,
    balanceCm: comparison.after.balanceCm,
    sw: comparison.after.sw,
    tw: comparison.after.tw,
  }
  const { score, met, missed, residual } = scoreState(targets, keys, state, caps)
  return {
    id,
    weights,
    comparison,
    score,
    met,
    missed,
    residual,
    complete: missed.length === 0,
  }
}

/** Total de masa que hay que sumar a la raqueta para una receta, en gramos. */
export function solutionMassG(weights: readonly PlacedWeight[]): number {
  return weights.reduce((sum, w) => sum + w.massG, 0)
}
