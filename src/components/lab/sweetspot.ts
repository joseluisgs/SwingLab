import { computeBalanceCm, totalMassG, type MassPlacement } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { sweetSpotBand, type SweetSpotBand } from '@/services/physics/polarization'

/** Raqueta base del Experimento 4 (ficha de fábrica). */
export const SS_BASE = { massG: 300, balanceCm: 32.0, sw: 286.2 } as const

/** Gramos de plomo que coloca cada preset del Exp 4. */
export const SS_LEAD_G = 6

export interface SweetSpotState {
  /** Masa total en gramos. */
  mass: number
  /** Balance en cm desde la base del puño. */
  balanceCm: number
  /** Swingweight en kg·cm². */
  sw: number
  /** Banda (CoP → nodo) resultante. */
  band: SweetSpotBand
}

/**
 * Estado del Exp 4 tras poner `leadG` gramos de plomo en `xCm`.
 *
 * **E4-1:** el componente sumaba `ADDED_G` **siempre**, también con el preset
 * «sin plomo», así que arrancaba con masa 306 g, balance 32,0 y SW 286,2 a la
 * vez — un estado imposible. El CoP salía en 46,1 cm en vez de 46,7 y la
 * lectura decía **«Se mueve −0,6 cm» sin haber movido nada**.
 *
 * Aquí `leadG = 0` devuelve **exactamente** la base, y el resto de la física
 * va por las helpers ya testeadas (`computeBalanceCm`, `totalMassG`,
 * `deltaSw`) en vez de a mano.
 */
export function sweetSpotState(leadG: number, xCm: number): SweetSpotState {
  const additions: readonly MassPlacement[] = leadG > 0 ? [{ massG: leadG, positionCm: xCm }] : []

  const mass = totalMassG(SS_BASE.massG, additions)
  const balanceCm = computeBalanceCm(SS_BASE.massG, SS_BASE.balanceCm, additions)
  const sw = SS_BASE.sw + deltaSw(leadG, xCm)

  return { mass, balanceCm, sw, band: sweetSpotBand(sw, mass, balanceCm) }
}
