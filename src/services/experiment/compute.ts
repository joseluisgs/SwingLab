import { buildReport } from '@/services/analysis/report'
import { computeBalanceCm, type MassPlacement } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { deltaTw, deltaTwPair } from '@/services/physics/twistweight'
import {
  centerOfPercussionCm,
  mgrI,
  polarizationOf,
  recoilWeight,
  sweetSpotBand,
  vibrationNodeCm,
  type Polarization,
  type SweetSpotBand,
} from '@/services/physics/polarization'
import { roundTo } from '@/services/physics/units'
import { armRAt, SVG_PER_CM, hoopRAt, zoneAt } from '@/components/lab/racquet'
import { PAIR_ZONES, type ExperimentInput, type PlacedWeight } from './schema'

/**
 * Motor de la experimentación — TS puro, sin Vue ni DOM.
 *
 * Todo sale del mismo motor que el análisis (`buildReport` para el **antes**)
 * y de las fórmulas del doc 01 §4 (ΔSW, ΔTW, balance) para el **después**:
 * no hay ninguna tabla escrita a mano.
 *
 * La regla que pidió el autor y que gobierna todo el módulo:
 *
 * > **en garganta y cabeza la masa se parte en dos bolas simétricas**
 * > (una a cada lado del eje): 3 g → 2 × 1,5 g.
 *
 * El reparto no cambia ni la masa, ni el balance, ni el ΔSW (la masa total
 * sigue siendo la misma y en la misma posición): cambia **cómo se dibuja**
 * y **el ΔTW**, que se calcula con `deltaTwPair` sobre la masa total.
 */

/** Bola real que se pinta en el lienzo. */
export interface MassBall {
  /** Masa de ESTA bola (la mitad si la colocación va emparejada). */
  massG: number
  /** Posición desde la base del puño, en cm. */
  xCm: number
  /** Distancia lateral al eje largo, en cm. */
  rCm: number
  /** Lado: +1 → 3, −1 → 9, 0 → sobre el eje largo. */
  side: 0 | 1 | -1
  /** Id de la colocación de la que procede. */
  sourceId: string
  /** true si esta colocación está partida en dos bolas. */
  paired: boolean
}

/**
 * ¿Esta posición admite desplazamiento lateral con simetría?
 *
 * Garganta, cabeza y punta — la punta es el último tramo de la cabeza
 * (`zoneAt` la separa por la estación 12 del doc 01 §5, pero es el mismo
 * aro). Mango y tope van sobre el eje.
 */
export function isPairZone(xCm: number): boolean {
  return (PAIR_ZONES as readonly string[]).includes(zoneAt(xCm))
}

/**
 * Ancho de la posición, en cm: mediaanchura del **marco** que hay que pintar
 * en ese punto. Es lo que tiene que dar para que quepan las dos bolas de una
 * colocación pareja.
 *
 *  · **garganta** → los brazos del dibujo (`armRAt`): estrechos en la salida
 *    del mango (1,69 cm) y abriéndose hasta 7,74 cm donde se enganchan en el
 *    aro. Antes estaba invertido —un triángulo que cerraba a 0 justo donde la
 *    garganta es más ancha— y por eso la masa se fusionaba en medio de la
 *    garganta y las bolas se salían del brazo (autor, 12/12/2026);
 *  · **aro** (cabeza y punta) → la elipse del marco (`hoopRAt`).
 */
function widthAt(xCm: number): number {
  const arm = armRAt(xCm)
  return arm > 0 ? arm : hoopRAt(xCm)
}

/**
 * Ancho mínimo, en cm, para que quepan las **dos bolas** sin tocarse ni verse
 * apretadas. La bola mide 38 px de radio 19 (`MassDot`), que a 9,49 px/cm son
 * 4,0 cm de diámetro, así que las dos necesitan 2 cm de mediaanchura.
 *
 *  · **aro** (cabeza y punta) → **3 cm**, decisión del autor (11/12/2026): así
 *    las dos bolas nunca se juntan en la punta, donde el marco se cierra;
 *  · **garganta** → **2 cm** (lo justo para que no se toquen): con el brazo
 *    del dibujo se cumple desde 19,9 cm, casi al salir del mango.
 *
 * Por debajo del mínimo la colocación va **sobre el eje**, en una sola bola.
 */
const R_MIN_ARO = 3
const R_MIN_GARGANTA = 19 / SVG_PER_CM

/**
 * ¿Esta posición **admite** la colocación pareja?
 *
 * Garganta, cabeza y punta, pero solo donde el marco todavía da para las dos
 * bolas. **La posición no se recorta** — la raqueta llega hasta el final
 * (68,5 cm) —, lo que cambia es cómo se reparte la masa.
 */
export function canPair(xCm: number): boolean {
  if (!isPairZone(xCm)) return false
  const min = zoneAt(xCm) === 'throat' ? R_MIN_GARGANTA : R_MIN_ARO
  return widthAt(xCm) >= min
}

/** ¿Esta colocación se parte en dos bolas simétricas? */
export function isPaired(weight: Pick<PlacedWeight, 'xCm' | 'rCm'>): boolean {
  return canPair(weight.xCm) && weight.rCm > 0
}

/**
 * Distancia lateral POR DEFECTO de una posición, en cm.
 *
 * Sale de la geometría del dibujo, no de un número escrito a mano:
 *
 *  · **garganta** → el brazo del dibujo (`armRAt`): la bola se pega al brazo
 *    en vez de flotar sobre el eje;
 *  · **aro** (cabeza y punta) → la elipse del marco: la bola queda pegada al
 *    aro en vez de flotando sobre las cuerdas;
 *  · **mango y tope** → 0, sobre el eje largo;
 *  · **donde no caben las dos bolas** (`canPair` es falso: punta cerrada,
 *    mango estrecho) → 0: una sola bola sobre el eje.
 */
export function lateralRAt(xCm: number): number {
  return canPair(xCm) ? roundTo(widthAt(xCm), 1) : 0
}

/**
 * Descompone una colocación en las bolas que hay que pintar.
 *
 * · garganta/cabeza **con** desplazamiento lateral → **dos** bolas de la
 *   mitad, a ±`rCm` (3 y 9);
 * · sobre el eje (`rCm = 0`) o fuera de esas zonas → **una** bola con toda
 *   la masa.
 */
export function expandWeight(weight: PlacedWeight): MassBall[] {
  const paired = isPaired(weight)
  if (!paired) {
    return [
      {
        massG: weight.massG,
        xCm: weight.xCm,
        rCm: weight.rCm,
        side: 0,
        sourceId: weight.id,
        paired: false,
      },
    ]
  }
  const half = roundTo(weight.massG / 2, 2)
  return [
    { massG: half, xCm: weight.xCm, rCm: weight.rCm, side: 1, sourceId: weight.id, paired: true },
    { massG: half, xCm: weight.xCm, rCm: weight.rCm, side: -1, sourceId: weight.id, paired: true },
  ]
}

/** Todas las bolas de un experimento, en orden de colocación. */
export function expandWeights(weights: readonly PlacedWeight[]): MassBall[] {
  return weights.flatMap(expandWeight)
}

/** Estado de la raqueta: el mismo puñado de números en «antes» y en «después». */
export interface ExperimentState {
  /** Masa total, en gramos. */
  massG: number
  /** Balance desde la base del puño, en cm. */
  balanceCm: number
  /** Swingweight, en kg·cm². */
  sw: number
  /** Twistweight, en kg·cm². */
  tw: number
  /** MGR/I (doc 01 §6.1). */
  mgrI: number
  polarization: Polarization
  /** Inercia de retroceso (doc 01 §6.2). */
  recoil: number
  /** Centro de percusión, en cm desde la base del puño. */
  copCm: number
  /** Nodo de vibración, en cm desde la base del puño. */
  nodeCm: number
  /** Banda CoP → nodo del punto dulce. */
  band: SweetSpotBand
}

function stateOf(massG: number, balanceCm: number, sw: number, tw: number): ExperimentState {
  const ratio = mgrI(sw, massG, balanceCm)
  return {
    massG: roundTo(massG, 1),
    balanceCm: roundTo(balanceCm, 2),
    sw: roundTo(sw, 1),
    tw: roundTo(tw, 2),
    mgrI: roundTo(ratio, 2),
    polarization: polarizationOf(ratio),
    recoil: roundTo(recoilWeight(sw, massG, balanceCm), 0),
    copCm: roundTo(centerOfPercussionCm(ratio), 1),
    nodeCm: roundTo(vibrationNodeCm(ratio), 1),
    band: sweetSpotBand(sw, massG, balanceCm),
  }
}

/** Δ de cada magnitud, «después − antes». */
export interface ExperimentDelta {
  /** Masa añadida, en gramos. */
  massG: number
  /** Balance, en milímetros. */
  balanceMm: number
  /** Swingweight, en kg·cm². */
  sw: number
  /** Twistweight, en kg·cm². */
  tw: number
  /** MGR/I. */
  mgrI: number
  /** Centro de percusión, en mm. */
  copMm: number
  /** Nodo de vibración, en mm. */
  nodeMm: number
}

/** Comparación antes/después de un experimento. */
export interface ExperimentComparison {
  /** Estado de la raqueta **sin** las masas añadidas. */
  before: ExperimentState
  /** Estado de la raqueta **con** todas las masas colocadas. */
  after: ExperimentState
  /** «después − antes» de cada magnitud. */
  delta: ExperimentDelta
  /** Bolas a pintar (una colocación emparejada da dos). */
  balls: MassBall[]
  /** Nº de colocaciones que están repartidas en dos bolas. */
  pairedCount: number
}

/**
 * Compara el experimento contra la raqueta base.
 *
 * El **antes** sale de `buildReport` (mismo motor, mismas estimaciones y
 * mismos redondeos que el informe de análisis); el **después** le suma las
 * masas colocadas con `computeBalanceCm` + `deltaSw` + `deltaTw`.
 */
export function compareExperiment(input: ExperimentInput): ExperimentComparison {
  const report = buildReport(input.base)
  const before = stateOf(
    report.input.weightG,
    report.input.balanceMm / 10,
    Number(report.sw.value),
    Number(report.tw.value),
  )

  const balls = expandWeights(input.weights)
  const additions: readonly MassPlacement[] = balls.map((b) => ({
    massG: b.massG,
    positionCm: b.xCm,
  }))

  const massG = before.massG + balls.reduce((sum, b) => sum + b.massG, 0)
  const balanceCm = computeBalanceCm(before.massG, before.balanceCm, additions)
  const sw = before.sw + balls.reduce((sum, b) => sum + deltaSw(b.massG, b.xCm), 0)
  // ΔTW: en garganta/cabeza la colocación va emparejada y la fórmula es la
  // de dos bolas simétricas (`deltaTwPair`); sobre el eje r = 0 y no aporta.
  const tw =
    before.tw +
    input.weights.reduce(
      (sum, w) => sum + (isPaired(w) ? deltaTwPair(w.massG, w.rCm) : deltaTw(w.massG, w.rCm)),
      0,
    )

  const after = stateOf(massG, balanceCm, sw, tw)

  return {
    before,
    after,
    delta: {
      massG: roundTo(after.massG - before.massG, 1),
      balanceMm: roundTo((after.balanceCm - before.balanceCm) * 10, 1),
      sw: roundTo(after.sw - before.sw, 1),
      tw: roundTo(after.tw - before.tw, 2),
      mgrI: roundTo(after.mgrI - before.mgrI, 2),
      copMm: roundTo((after.copCm - before.copCm) * 10, 1),
      nodeMm: roundTo((after.nodeCm - before.nodeCm) * 10, 1),
    },
    balls,
    pairedCount: input.weights.filter(isPaired).length,
  }
}
