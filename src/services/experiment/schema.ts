import type { AnalysisInput } from '@/services/analysis/schema'

/**
 * Esquema de la experimentación — fuente única de verdad de lo que acepta
 * un experimento.
 *
 * Un experimento son DOS cosas (decisión del autor, 08/12/2026):
 *
 *  · **los datos básicos de la raqueta** — los mismos que el análisis
 *    (peso, balance, longitud y superficie de cabeza, más los secundarios),
 *    porque sin esa ficha no hay «antes» del que partir;
 *  · **las masas colocadas** — de 0,1 a 5 g **en cualquier valor**, en
 *    cualquier posición de la raqueta, editables y arrastrables.
 *
 * La simetría va en el esquema, no en la interfaz: en garganta y cabeza
 * **la colocación se parte en dos bolas** (una a cada lado del eje, 3 y 9),
 * porque en el aro no puedes llevar un solo lado (autor, confirmado:
 * «si pongo 3 gramos, en el fondo son dos de 1,5 gramos»). Ver
 * `compute.ts → expandWeight`.
 */

/** Versión del payload de experimentación (viaja en la URL y en el QR). */
export const EXPERIMENT_VERSION = 1 as const

/** Masa de una colocación: de 0,1 a 5 g, **paso 0,1 y cualquier valor**. */
export const MASS_RULE = { min: 0.1, max: 5, step: 0.1 } as const

/** Posición longitudinal, en cm desde la base del puño. */
export const POS_RULE = { min: 0, max: 68.5, step: 0.1 } as const

/**
 * Desplazamiento lateral desde el eje largo, en cm. El máximo es la media
 * anchura del aro (`headRy / SVG_PER_CM` = 13,3 cm): la bola queda pegada al
 * marco en el punto más ancho de la cabeza, ni un milímetro más allá.
 */
export const LATERAL_RULE = { min: 0, max: 13.5, step: 0.1 } as const

/** Zonas donde una masa con desplazamiento lateral se parte en dos bolas. */
export const PAIR_ZONES = ['throat', 'head', 'tip'] as const

/**
 * Una masa colocada por el usuario.
 *
 *  · `massG` — masa **total** de la colocación (no por bola): 3 g aquí son
 *    3 g de raqueta, aunque luego se pinten dos bolas de 1,5 g;
 *  · `xCm`  — posición desde la base del puño;
 *  · `rCm`  — distancia lateral al eje largo (0 = sobre el eje: 12 u 6).
 */
export interface PlacedWeight {
  /** Id estable (borrar/editar sin recorrer la lista). */
  id: string
  /** Masa total de la colocación, en gramos. */
  massG: number
  /** Posición desde la base del puño, en cm. */
  xCm: number
  /** Distancia lateral al eje largo, en cm. */
  rCm: number
}

/** Entrada completa de un experimento. */
export interface ExperimentInput {
  /** Versión del payload. */
  v: typeof EXPERIMENT_VERSION
  /** Datos básicos de la raqueta (los mismos que el análisis). */
  base: AnalysisInput
  /** Masas colocadas sobre la raqueta. */
  weights: PlacedWeight[]
}

/** Problema de validación apuntando a su clave i18n (mismo formato que análisis). */
export interface WeightIssue {
  /** Id de la colocación (`w-3`) o `base` para los datos de la raqueta. */
  field: string
  /** Clave i18n del mensaje. */
  key: string
  /** Parámetros del mensaje (rangos, valores…). */
  params: Record<string, string | number>
}

/** Redondea al paso de la regla (0,1 g / 0,1 cm). */
function snap(value: number, rule: { min: number; max: number; step: number }): number {
  const clamped = Math.min(rule.max, Math.max(rule.min, value))
  const steps = Math.round(clamped / rule.step)
  return Math.round(steps * rule.step * 10) / 10
}

/**
 * Normaliza una lista de colocaciones: recorta a los rangos, redondea al
 * paso y descarta lo que no sea número. Devuelve una lista NUEVA.
 */
export function normalizeWeights(weights: readonly PlacedWeight[]): PlacedWeight[] {
  const out: PlacedWeight[] = []
  for (const w of weights) {
    if (!w || typeof w.id !== 'string') continue
    if (!Number.isFinite(w.massG) || !Number.isFinite(w.xCm) || !Number.isFinite(w.rCm)) continue
    const massG = snap(w.massG, MASS_RULE)
    const xCm = snap(w.xCm, POS_RULE)
    const rCm = snap(Math.abs(w.rCm), LATERAL_RULE)
    if (massG < MASS_RULE.min) continue
    out.push({ id: w.id, massG, xCm, rCm })
  }
  return out
}

/** Comprueba una lista ya normalizada y devuelve sus problemas, si los hay. */
export function validateWeights(weights: readonly PlacedWeight[]): WeightIssue[] {
  const issues: WeightIssue[] = []
  for (const w of weights) {
    if (w.massG < MASS_RULE.min || w.massG > MASS_RULE.max) {
      issues.push({
        field: w.id,
        key: 'experiment.error.mass',
        params: { min: MASS_RULE.min, max: MASS_RULE.max },
      })
    }
    if (w.xCm < POS_RULE.min || w.xCm > POS_RULE.max) {
      issues.push({
        field: w.id,
        key: 'experiment.error.position',
        params: { min: POS_RULE.min, max: POS_RULE.max },
      })
    }
  }
  return issues
}

/** Colocación vacía: el estado inicial de un experimento nuevo. */
export function emptyExperiment(base: AnalysisInput): ExperimentInput {
  return { v: EXPERIMENT_VERSION, base, weights: [] }
}
