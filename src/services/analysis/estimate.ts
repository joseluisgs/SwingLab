import { BUILD_PARTS } from '@/components/lab/build'
import { deltaSw } from '@/services/physics/swingweight'
import { INCH_TO_CM } from '@/services/physics/constants'
import { roundTo } from '@/services/physics/units'
import { ANALYSIS_PRESET, COMPONENT_POSITION, type AnalysisInput } from './schema'

/**
 * Estimadores del análisis — TS puro, sin Vue ni DOM.
 *
 * El usuario novato no conoce SW ni TW: aquí se deducen de lo que sí mide
 * (peso, balance, longitud y superficie) con un modelo de segmentos
 * calibrado contra la Yonex Ezone 100 (2025) del doc 09 §1:
 *
 * - **SW** — el marco se reparte en mango+garganta y aro; el reparto se elige
 *   para reproducir a la vez el peso y el balance medidos, y con él sale el
 *   momento de inercia. Verificado: 300 g · 320 mm → **286,2** (doc) y
 *   encordada → **315,0** (ficha TW), dentro del 0,05 %.
 * - **TW** — momento lateral del aro + cordaje, multiplicado por un factor de
 *   convención calibrado para que la Ezone encordada dé **7,0** (doc 01 §4:
 *   «para Ezone de fábrica usaremos ~7» — en la literatura hay dos familias
 *   de convención y la app usa esta).
 *
 * Si el usuario mide SW o TW (usuario avanzado), manda su medición y esto
 * ni se invoca: el informe lo marca «medido».
 */

/** Declaración: masa y posición de cada componente del montaje. */
interface Component {
  kind: 'strings' | 'overgrip' | 'damper'
  massG: number
  positionCm: number
}

/** Desglose de la masa medida en el estado de montaje. */
export interface MassBreakdown {
  /** Masa del marco solo (lo que queda al descontar componentes). */
  frameG: number
  stringsG: number
  overgripG: number
  damperG: number
  /** Suma de las tres anteriores: debe dar el peso medido. */
  componentsG: number
}

/** Resultado de una magnitud: valor y de dónde salió. */
export interface Estimate {
  value: number
  source: 'measured' | 'estimated'
}

/**
 * Geometría derivada de longitud y superficie: elipse de cabeza con la
 * proporción de la Ezone 100 (doc 01 §5: «cabeza 100 in², ancho máx r≈13»,
 * punta a 67,5 cm) y tubo de 0,75 cm por lado.
 */
interface Geometry {
  lengthCm: number
  /** Largo exterior de la cabeza. */
  headLenCm: number
  /** Ancho exterior de la cabeza. */
  widthCm: number
  /** Posición donde empieza el aro (cm desde el asa). */
  x1Cm: number
  /** Centro del aro (cuerda) en x. */
  wireCxCm: number
  /** Semiejes del aro (cuerda). */
  wireAxcm: number
  wireByCm: number
  /** Ancho útil del cordaje. */
  bedWidthCm: number
}

/** Proporción largo/ancho de la cabeza de la Ezone 100 (31,5 / 26 cm). */
const HEAD_ASPECT = 1.2115
/** Espesor del tubo del aro: el eje de la cuerda va dentro del marco. */
const TUBE_CM = 0.75
/** Largo del mango (7 in) — de ahí a la garganta va el palillo. */
const GRIP_LEN_CM = 17.8
/**
 * Reparto mango : garganta ajustado para que el modelo reproduzca la ficha
 * Ezone (300 g · 320 mm · SW 286,2 — doc 09 §1). Es una constante del
 * modelo, no un dato de la raqueta.
 */
const GRIP_THROAT_RATIO = 2.3058
/** Reparto lateral del cordaje: masa en rectángulo → ⟨y²⟩ = ancho²/12. */
const BED_MOMENT_FACTOR = 12
/** Tope de reparto del marco entre aro y mango (evita soluciones absurdas). */
const ALPHA_MIN = 0.1
const ALPHA_MAX = 0.8

function geometryOf(lengthCm: number, headIn2: number): Geometry {
  const areaCm2 = headIn2 * INCH_TO_CM * INCH_TO_CM
  const widthCm = Math.sqrt((4 * areaCm2) / (Math.PI * HEAD_ASPECT))
  const headLenCm = HEAD_ASPECT * widthCm
  const x1Cm = lengthCm - headLenCm
  return {
    lengthCm,
    headLenCm,
    widthCm,
    x1Cm,
    wireCxCm: lengthCm - headLenCm / 2,
    wireAxcm: headLenCm / 2 - TUBE_CM,
    wireByCm: widthCm / 2 - TUBE_CM,
    bedWidthCm: widthCm - 3,
  }
}

/** ∫₀^a (x−10)² dx — primitiva de la varianza respecto al eje de SW. */
function momentIntegral(a: number): number {
  return ((a - 10) ** 3 + 1000) / 3
}

/**
 * Centro de masas y momento de inercia (por gramo, cm²) de la sección
 * mango+garganta, con el reparto fijo `GRIP_THROAT_RATIO`.
 */
function handleMoments(geo: Geometry): { centroidCm: number; s2: number } {
  const gripEnd = Math.min(GRIP_LEN_CM, Math.max(geo.x1Cm, 1))
  const gripS2 = momentIntegral(gripEnd) / gripEnd
  const gripC = gripEnd / 2
  // Sin garganta (cabeza enorme sobre raqueta corta): solo mango.
  if (geo.x1Cm < GRIP_LEN_CM + 5) {
    return { centroidCm: gripC, s2: gripS2 }
  }
  const throatLen = geo.x1Cm - GRIP_LEN_CM
  const throatS2 = (momentIntegral(geo.x1Cm) - momentIntegral(GRIP_LEN_CM)) / throatLen
  const throatC = (GRIP_LEN_CM + geo.x1Cm) / 2
  const r = GRIP_THROAT_RATIO
  return {
    centroidCm: (r * gripC + throatC) / (r + 1),
    s2: (r * gripS2 + throatS2) / (r + 1),
  }
}

/**
 * Reparto del marco entre aro y mango que cumple el balance medido:
 * `balance = α·c_aro + (1−α)·c_mango` → α.
 */
function hoopFraction(geo: Geometry, frameBalanceCm: number): number {
  const handle = handleMoments(geo)
  const span = geo.wireCxCm - handle.centroidCm
  if (!Number.isFinite(span) || span <= 0) return 0.5
  const raw = (frameBalanceCm - handle.centroidCm) / span
  return Math.min(ALPHA_MAX, Math.max(ALPHA_MIN, raw))
}

/** Componentes activos del montaje con su masa (la medida o la de defecto). */
function activeComponents(input: AnalysisInput): Component[] {
  const parts: Component[] = []
  if (input.montaje.strung) {
    parts.push({
      kind: 'strings',
      massG: input.stringWeightG ?? BUILD_PARTS.find((p) => p.id === 'strings')!.massG,
      positionCm: COMPONENT_POSITION.stringWeightG,
    })
  }
  if (input.montaje.overgrip) {
    parts.push({
      kind: 'overgrip',
      massG: input.overgripWeightG ?? BUILD_PARTS.find((p) => p.id === 'overgrip')!.massG,
      positionCm: overgripPositionCm(input.overgripTapeCm),
    })
  }
  if (input.montaje.damper) {
    parts.push({
      kind: 'damper',
      massG: input.damperWeightG ?? BUILD_PARTS.find((p) => p.id === 'damper')!.massG,
      positionCm: input.damperPositionCm ?? COMPONENT_POSITION.damperWeightG,
    })
  }
  return parts
}

/**
 * Posición de la masa del overgrip desde la base del puño, según el tamaño
 * de la cinta (doc 01 §10: «el centro del envoltorio ≈ 10 cm»).
 *
 * Modelo de envoltorio: la cinta da vueltas alrededor del mango (circ.
 * típica 11,4 cm ≈ G4) con un solape del 30 %; cada vuelta avanza
 * `ancho × (1 − solape)` cm hacia la garganta. Más cinta → el envoltorio
 * sube → su centro de masa sube. Sin dato se mantiene la posición por
 * defecto del catálogo (12,7 cm, convención del doc 09 §1).
 */
export function overgripPositionCm(tapeCm?: number): number {
  if (tapeCm === undefined || !Number.isFinite(tapeCm)) {
    return COMPONENT_POSITION.overgripWeightG
  }
  const CIRCUMFERENCE_CM = 11.4 // mango G4 con grip de serie
  const WIDTH_CM = 2.5
  const OVERLAP = 0.3
  const START_CM = 1.5 // el envoltorio empieza justo sobre el botón del puño
  const turns = tapeCm / CIRCUMFERENCE_CM
  const covered = turns * WIDTH_CM * (1 - OVERLAP)
  return roundTo(Math.min(17, Math.max(2, START_CM + covered / 2)), 1)
}

/**
 * Desglose de la masa: el peso medido YA incluye los componentes del estado
 * de montaje, así que el marco es lo que queda al descontarlos.
 */
export function massBreakdown(input: AnalysisInput): MassBreakdown {
  const parts = activeComponents(input)
  const part = (kind: Component['kind']): number => parts.find((p) => p.kind === kind)?.massG ?? 0
  const stringsG = part('strings')
  const overgripG = part('overgrip')
  const damperG = part('damper')
  const componentsG = parts.reduce((sum, p) => sum + p.massG, 0)
  return {
    frameG: input.weightG - componentsG,
    stringsG,
    overgripG,
    damperG,
    componentsG,
  }
}

/** Modelo interno: geometría + reparto + balance del marco. */
interface FrameModel {
  geo: Geometry
  breakdown: MassBreakdown
  /** Fracción de masa del marco que vive en el aro. */
  alpha: number
  handle: { centroidCm: number; s2: number }
  hoopS2: number
  /** Momento del marco respecto al asa y su balance (cm). */
  frameMomentGcm: number
  frameBalanceCm: number
}

function frameModel(input: AnalysisInput): FrameModel {
  const geo = geometryOf(
    input.lengthCm ?? ANALYSIS_PRESET.lengthCm!,
    input.headIn2 ?? ANALYSIS_PRESET.headIn2!,
  )
  const breakdown = massBreakdown(input)
  const parts = activeComponents(input)
  const componentMoment = parts.reduce((sum, p) => sum + p.massG * p.positionCm, 0)
  const totalMoment = input.weightG * (input.balanceMm / 10)
  const frameMomentGcm = totalMoment - componentMoment
  const frameBalanceCm = breakdown.frameG > 0 ? frameMomentGcm / breakdown.frameG : geo.lengthCm / 2
  const alpha = hoopFraction(geo, frameBalanceCm)
  const handle = handleMoments(geo)
  const hoopS2 = (geo.wireCxCm - 10) ** 2 + geo.wireAxcm ** 2 / 2
  return { geo, breakdown, alpha, handle, hoopS2, frameMomentGcm, frameBalanceCm }
}

/**
 * Reparto de masa del marco entre aro y mango (α · 100 = % en el aro).
 * Es el dato C de la lista 2: sale del mismo modelo que cuadra el SW, y se
 * declara como **estimado** (no es una medida).
 */
export function frameSplit(input: AnalysisInput): number {
  return Math.round(frameModel(input).alpha * 1000) / 10
}

/**
 * SW: medido si el usuario lo aporta; si no, modelo de segmentos + los Δ de
 * los componentes con la fórmula del motor (`deltaSw`).
 */
export function estimateSw(input: AnalysisInput): Estimate {
  if (typeof input.sw === 'number' && Number.isFinite(input.sw)) {
    return { value: input.sw, source: 'measured' }
  }
  const model = frameModel(input)
  const { geo, breakdown, alpha, handle } = model

  // Respaldo: reparto uniforme si la geometría no da (nunca NaN).
  const uniformS2 = momentIntegral(geo.lengthCm) / geo.lengthCm
  const valid = geo.x1Cm > 5 && breakdown.frameG > 0
  const frameS2 = valid ? alpha * model.hoopS2 + (1 - alpha) * handle.s2 : uniformS2
  const frameG = valid ? breakdown.frameG : Math.max(breakdown.frameG, 0)

  const deltaParts = activeComponents(input).reduce(
    (sum, p) => sum + deltaSw(p.massG, p.positionCm),
    0,
  )
  const sw = (frameG * frameS2) / 1000 + deltaParts
  return { value: Math.round(sw * 10) / 10, source: 'estimated' }
}

/** TW crudo del modelo, en g·cm² (aro lateral + cordaje). */
function rawTwG(input: AnalysisInput): number {
  const model = frameModel(input)
  const hoopG = Math.max(model.breakdown.frameG, 0) * model.alpha
  const hoopY = model.geo.wireByCm ** 2 / 2
  const bedY = model.geo.bedWidthCm ** 2 / BED_MOMENT_FACTOR
  return hoopG * hoopY + model.breakdown.stringsG * bedY
}

/** TW objetivo de calibración: la Ezone 100 encordada → 7,0 (doc 01 §4). */
const TW_TARGET_EZONE = 7.0
/** Estado 2 del doc 09 §1: 318 g · 330,2 mm con solo cuerdas. */
const EZONE_STRUNG: AnalysisInput = {
  ...ANALYSIS_PRESET,
  weightG: 318,
  balanceMm: 330.2,
  montaje: { strung: true, overgrip: false, damper: false },
}
/**
 * Factor de convención: la literatura mezcla dos familias (6-8 y 13-16 para
 * el mismo raqueta, doc 01 §4); la app usa la familia «~7 de la Ezone» y
 * calibra aquí para que las estimaciones no cambien de escala.
 */
const TW_K = TW_TARGET_EZONE / (rawTwG(EZONE_STRUNG) || 1)

/**
 * TW: medido si el usuario lo aporta; si no, aro + cordaje con el factor de
 * convención. El overgrip y el antivibrador van sobre el eje (`r = 0`).
 */
export function estimateTw(input: AnalysisInput): Estimate {
  if (typeof input.tw === 'number' && Number.isFinite(input.tw)) {
    return { value: input.tw, source: 'measured' }
  }
  const tw = rawTwG(input) * TW_K
  return { value: Math.round(tw * 10) / 10, source: 'estimated' }
}
