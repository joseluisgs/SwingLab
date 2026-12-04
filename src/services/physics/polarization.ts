import { GRAVITY_CM_S2, NODE_OFFSET_FROM_COP_CM, SW_AXIS_CM } from './constants'
import { momentAboutButt } from './swingweight'
import { roundTo } from './units'

/**
 * MGR/I — Magnus Grassi Ratio: «¿llega a tiempo?» (doc 01 §6.1).
 *
 * ```
 * MGR/I = (0.001 · M · 980.5 · h) / I_butto
 * I_butto = SW + 0.001 · M · (20·h − 100)
 * ```
 *
 * Verificado: 320 g / 32,5 cm / SW 320 → I = 496, **MGR/I = 20,56** ✓
 *
 * | Rango | Significado |
 * |---|---|
 * | < 20,5 | Polarizada (masa en extremos) — látigo, más spin |
 * | 20,5 – 21,5 | Zona normal — equilibrio |
 * | > 21,5 | Despolarizada (masa al centro) — empuje, bloque, control |
 */
export function mgrI(sw: number, massG: number, balanceCm: number): number {
  const buttock = momentAboutButt(sw, massG, balanceCm)
  if (buttock === 0) return Number.NaN
  return (0.001 * massG * GRAVITY_CM_S2 * balanceCm) / buttock
}

/** Clasificación cualitativa del MGR/I. */
export type Polarization = 'polarized' | 'neutral' | 'depolarized'

export function polarizationOf(mgrIValue: number): Polarization {
  if (mgrIValue < 20.5) return 'polarized'
  if (mgrIValue > 21.5) return 'depolarized'
  return 'neutral'
}

/**
 * Inercia de retroceso (RW) — estabilidad ante el impacto (doc 01 §6.2).
 * Es la inercia respecto al centro de masas: mide el retroceso de la raqueta
 * al golpear.
 *
 * ```
 * RW = SW − 0.001 · M · (h − 10)²
 * ```
 *
 * Verificado: 285 g / 34 cm / SW 320 → **156**; 320 g / 31 cm / SW 320 → **179** ✓
 * Típico: 140–180. A más masa y balance más HL → más RW.
 */
export function recoilWeight(sw: number, massG: number, balanceCm: number): number {
  return sw - 0.001 * massG * (balanceCm - SW_AXIS_CM) ** 2
}

/**
 * Centro de percusión (CoP): `CoP = 980,5 / MGR/I` → cm de la base del puño.
 * Ejemplo: MGR/I 20,56 → **47,7 cm** ✓
 */
export function centerOfPercussionCm(mgrIValue: number): number {
  return GRAVITY_CM_S2 / mgrIValue
}

/**
 * Nodo de vibración ≈ CoP + 5,4 cm (Matcheur: 47,7 → 53,1).
 * Es el punto que casi no excita la vibración del marco.
 */
export function vibrationNodeCm(mgrIValue: number): number {
  return centerOfPercussionCm(mgrIValue) + NODE_OFFSET_FROM_COP_CM
}

export interface SweetSpotBand {
  /** Centro de percusión (cm de la base del puño). */
  copCm: number
  /** Nodo de vibración (cm de la base del puño). */
  nodeCm: number
  /** Banda de comodidad: de CoP a nodo. */
  fromCm: number
  toCm: number
}

/**
 * Banda de comodidad del punto dulce (doc 01 §7.2).
 * **No es un punto, es una banda**: entre el CoP y el nodo de vibración.
 */
export function sweetSpotBand(sw: number, massG: number, balanceCm: number): SweetSpotBand {
  const ratio = mgrI(sw, massG, balanceCm)
  const cop = centerOfPercussionCm(ratio)
  const node = cop + NODE_OFFSET_FROM_COP_CM
  return {
    copCm: roundTo(cop, 1),
    nodeCm: roundTo(node, 1),
    fromCm: roundTo(cop, 1),
    toCm: roundTo(node, 1),
  }
}
