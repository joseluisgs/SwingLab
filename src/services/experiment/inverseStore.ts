import { subirUltimo } from '@/services/backend/queue'
import { readSetting, writeSetting } from '@/services/storage/local'
import { decodeExperiment } from './codec'
import type { ExperimentInput } from './schema'
import type { InverseSolution, InverseTargets } from './inverse'

/**
 * Persistencia de la Inversa (petición del autor, 15/12/2026: «recuerda
 * que en copia de seguridad estos informes se guarden y se recuperen
 * también»).
 *
 * Mismo esquema que `experiment/store.ts`: un **último** en `localStorage`
 * que entra en la copia de seguridad (la clave `swinglab.inverse.last` la
 * valida `services/backup.ts` con ESTE parser, así que un fichero con la
 * Inversa rota se rechaza entero en vez de restaurar media pantalla).
 *
 * Se guarda el snapshot COMPLETO de la búsqueda — la receta que había en
 * la escena, los objetivos y las 1-3 soluciones con su worksheet — para
 * que al volver a la pestaña (o tras importar la copia) se vea otra vez lo
 * que se encontró. La ficha viaja **codificada con el codec de la app**:
 * si el contenido no decodifica, el snapshot no vale.
 */

/** Clave del último resultado de búsqueda de la Inversa. */
export const INVERSE_KEY = 'swinglab.inverse.last'

/** Snapshot de una búsqueda de la Inversa. */
export interface InverseSaved {
  /** ISO de cuándo se buscó. */
  at: string
  /** Escena de la que se partió (ficha + colocaciones), ya codificada. */
  input: string
  /** Objetivos que se pidieron. */
  targets: InverseTargets
  /** Soluciones encontradas, tal y como se pintaron. */
  solutions: InverseSolution[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Comprueba la forma del snapshot. Devuelve `null` si está roto: el que
 * restaura (o el backup) prefiere no llevarse nada antes que leer datos
 * que la pantalla no sabe pintar.
 */
export function parseInverse(raw: string): InverseSaved | null {
  if (!raw) return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isObject(data)) return null
  if (typeof data.at !== 'string' || Number.isNaN(Date.parse(data.at))) return null
  if (typeof data.input !== 'string' || decodeExperiment(data.input) === null) return null
  if (!isObject(data.targets)) return null
  if (!Array.isArray(data.solutions)) return null

  for (const sol of data.solutions) {
    if (!isObject(sol)) return null
    if (typeof sol.id !== 'string') return null
    if (!Array.isArray(sol.weights)) return null
    if (!isObject(sol.comparison)) return null
    if (typeof sol.complete !== 'boolean') return null
  }

  return {
    at: data.at,
    input: data.input,
    targets: data.targets as InverseTargets,
    solutions: data.solutions as InverseSolution[],
  }
}

/** Última búsqueda válida, o `null` si no la hay o está rota. */
export function readInverse(): InverseSaved | null {
  const raw = readSetting(INVERSE_KEY)
  return raw ? parseInverse(raw) : null
}

/** Guarda la última búsqueda (snapshot ya montado por la vista). */
export function writeInverse(saved: InverseSaved): void {
  const payload = JSON.stringify(saved)
  writeSetting(INVERSE_KEY, payload)
  subirUltimo('inverse', payload)
}

/** Escena del snapshot, ya validada por el codec. */
export function savedExperiment(saved: InverseSaved): ExperimentInput | null {
  return decodeExperiment(saved.input)
}

/**
 * JSON con las claves ordenadas: dos objetos con el mismo contenido pero
 * otro orden de claves (la escena montada a mano vs. la que pasa por el
 * codec) tienen que dar el mismo texto, o el snapshot nunca «coincidiría».
 */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (isObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}
