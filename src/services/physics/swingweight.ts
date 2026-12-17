import { PENDULUM_CONSTANT, SW_AXIS_CM } from './constants'
import { roundTo } from './units'
import { calFactor } from './calFactors'

/**
 * Distancia de una masa al **eje de swingweight** (10 cm de la base del
 * puño). `d = x − 10`
 */
export function distanceFromAxisCm(positionFromButtCm: number): number {
  return positionFromButtCm - SW_AXIS_CM
}

/**
 * ΔSW **en crudo** (sin calibración): lo usa la pantalla de calibración
 * para comparar con lo que mide la máquina del usuario.
 */
export function deltaSwRaw(massG: number, positionFromButtCm: number): number {
  return deltaSwFromAxis(massG, distanceFromAxisCm(positionFromButtCm))
}

/**
 * Incremento de swingweight por una masa colocada a `positionFromButtCm`.
 *
 * ```
 * ΔSW = (m/1000) · d²      [kg·cm²]   con d = x − 10
 * ```
 *
 * - 10 g en la punta (x = 68,58 cm): d = 58,58 → **+34,31 SW** (TWU: 315 → 349,3 ✓)
 * - 5,5 g de overgrip sobre el eje (x = 10 cm): d = 0 → **0 SW** ✓
 *
 * Con calibración activada se aplica el factor × de la máquina del
 * usuario (tarea 5); sin calibración es idéntico al teórico.
 */
export function deltaSw(massG: number, positionFromButtCm: number): number {
  return deltaSwRaw(massG, positionFromButtCm) * calFactor('sw')
}

/** ΔSW conociendo ya la distancia al eje (útil para cálculos en lote). */
export function deltaSwFromAxis(massG: number, axisDistanceCm: number): number {
  return (massG / 1000) * axisDistanceCm * axisDistanceCm
}

/**
 * Momento de inercia respecto a la **base del puño** a partir del SW (eje a 10 cm).
 *
 * ```
 * I = SW + 0.001 · M · (20·h − 100)
 * ```
 */
export function momentAboutButt(sw: number, massG: number, balanceCm: number): number {
  return sw + 0.001 * massG * (20 * balanceCm - 100)
}

/** Inversa: SW (eje a 10 cm) a partir del momento respecto a la base del puño. */
export function swFromMomentAboutButt(moment: number, massG: number, balanceCm: number): number {
  return moment - 0.001 * massG * (20 * balanceCm - 100)
}

export interface PendulumInput {
  /** Masa de la raqueta en gramos. */
  massG: number
  /** Balance en cm (desde la base del puño). */
  balanceCm: number
  /** Distancia desde la base del puño hasta el punto de suspensión, en cm. */
  hangDistanceCm: number
  /** Tiempo total de las oscilaciones medidas, en segundos. */
  oscillationTimeS: number
  /** Número de oscilaciones contadas (por defecto 10). */
  oscillations?: number
}

/**
 * Swingweight por el **método del péndulo** (doc 01 §3.3).
 *
 * ```
 * T       = tiempo_n_oscilaciones / n
 * d_susp  = |distancia de suspensión − balance|
 * SW      = round( M · ( d_susp·T²/40,28 − d_susp²/1000 + (h−10)²/1000 ) )
 * ```
 *
 * Reproducido: 318 g / 31,7 cm / 55 cm / 9,5 s → **143**, igual que TWU ✓
 */
export function pendulumSw(input: PendulumInput): number {
  const n = input.oscillations ?? 10
  if (n <= 0) throw new RangeError('El número de oscilaciones debe ser mayor que 0.')

  const periodS = input.oscillationTimeS / n
  const hangBp = Math.abs(input.hangDistanceCm - input.balanceCm)

  const term1 = (hangBp * periodS * periodS) / PENDULUM_CONSTANT
  const term2 = (hangBp * hangBp) / 1000
  const term3 = (input.balanceCm - SW_AXIS_CM) ** 2 / 1000

  return Math.round(input.massG * (term1 - term2 + term3))
}

/** Suma un lote de ΔSW. */
export function totalDeltaSw(
  items: readonly { massG: number; positionFromButtCm: number }[],
): number {
  return items.reduce((sum, item) => sum + deltaSw(item.massG, item.positionFromButtCm), 0)
}

/** SW redondeado a 1 decimal (las fichas publican un decimal). */
export function roundSw(sw: number): number {
  return roundTo(sw, 1)
}
