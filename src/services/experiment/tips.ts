import { deltaTwPair } from '@/services/physics/twistweight'
import { computeBalanceCm } from '@/services/physics/balance'
import { totalDeltaSw } from '@/services/physics/swingweight'
import { ANALYSIS_PRESET } from '@/services/analysis/schema'
import { CLOCK, axis, pair, type RecipePlacement } from './recipes'

/**
 * Consejos de la pestaña «Consejos»: **diez** sitios donde poner masa, con
 * su colocación real (para pintar la mini raqueta) y sus efectos calculados
 * con nuestro motor.
 *
 * Fuentes consultadas (11/12/2026) y de donde sale el criterio de cada
 * consejo, anotadas en los documentos de estudio del proyecto (privados): las guías de
 * personalización de Tennis Warehouse, la guía de cinta de la USTA, The
 * Tennis Index y Tennis Tension Lab. **Los textos de la app son nuestros**
 * (R-12): aquí solo se define dónde va la masa y qué cambia.
 *
 * La regla de simetría del Exp 5 gobierna el reparto: una colocación con
 * desplazamiento lateral (3 y 9, 2 y 10) se parte en dos bolas.
 */

/** Un consejo: su id abre el texto en i18n (`experiment.tips.<id>.*`). */
export interface Tip {
  id: string
  /** Colocación que hay que hacer para seguirlo. */
  placements: readonly RecipePlacement[]
}

/** Los nueve consejos, en el orden en que se muestran. */
export const TIPS: readonly Tip[] = [
  /** 3 y 9: lo que más twistweight compra por gramo. */
  { id: 'side', placements: [pair(CLOCK.wide, 4)] },
  /** 10 y 2: potencia sin cargar tanto el swing y punto dulce más arriba. */
  { id: 'upper', placements: [pair(CLOCK.upper, 4)] },
  /** 12: el gramo que más SW sube (≈ +3,2 por gramo). */
  { id: 'tip', placements: [axis(CLOCK.tip, 3)] },
  /** Garganta: peso casi sin tocar balance ni SW. */
  { id: 'throat', placements: [axis(CLOCK.throat, 5)] },
  /** Base del puño: el balance vuelve hacia la mano. */
  { id: 'butt', placements: [axis(CLOCK.butt, 5)] },
  /** Mango: más masa en la mano (maniobrabilidad, puño de cuero…). */
  { id: 'grip', placements: [axis(CLOCK.grip, 7)] },
  /** Empezar con poco y dar dos sesiones a cada paso. */
  { id: 'small', placements: [axis(CLOCK.tip, 2)] },
  /** Emparejar dos raquetas: primero la garganta. */
  { id: 'match', placements: [axis(CLOCK.throat, 3)] },
  /** Estabilidad sin cargar el swing: 3 y 9 suaves. */
  { id: 'gentle', placements: [pair(CLOCK.wide, 2)] },
  /** Potencia repartida: punta y esquinas a la vez (5 g). */
  { id: 'hoop', placements: [axis(CLOCK.tip, 2), pair(CLOCK.upper, 3)] },
]

/** Efecto de un consejo sobre las tres magnitudes que se miran. */
export interface TipDeltas {
  /** ΔSW en kg·cm². */
  sw: number
  /** ΔTW en kg·cm². */
  tw: number
  /** Δbalance en mm (positivo = más cabezón). */
  balanceMm: number
}

/**
 * Efecto calculado con nuestro motor sobre la raqueta de referencia
 * (300 g · 32,0 cm, sin encordar — `ANALYSIS_PRESET`).
 */
export function tipDeltas(tip: Tip): TipDeltas {
  const sw = totalDeltaSw(
    tip.placements.map((p) => ({ massG: p.massG, positionFromButtCm: p.xCm })),
  )
  const tw = tip.placements.reduce(
    (sum, p) => sum + (p.rCm > 0 ? deltaTwPair(p.massG, p.rCm) : 0),
    0,
  )
  const base = ANALYSIS_PRESET
  const nuevo = computeBalanceCm(
    base.weightG,
    base.balanceMm / 10,
    tip.placements.map((p) => ({ massG: p.massG, positionCm: p.xCm })),
  )
  return {
    sw: Math.round(sw * 10) / 10,
    tw: Math.round(tw * 100) / 100,
    balanceMm: Math.round((nuevo - base.balanceMm / 10) * 1000) / 100,
  }
}

/** Colocaciones de un consejo como pesos de escena (para la mini raqueta). */
export function tipWeights(tip: Tip): { id: string; massG: number; xCm: number; rCm: number }[] {
  return tip.placements.map((p, i) => ({
    id: `tip-${tip.id}-${i}`,
    massG: p.massG,
    xCm: p.xCm,
    rCm: p.rCm,
  }))
}
