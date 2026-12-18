import { packJson, unpackJson } from '@/services/codec'
import { borrarNube, subirNube } from '@/services/backend/queue'
import { readSetting, writeSetting } from '@/services/storage/local'
import { decodeExperiment, encodeExperiment, parseExperiment } from './codec'
import type { ExperimentInput } from './schema'

/**
 * Comparativa A/B de experimentación — dos experimentos lado a lado.
 *
 * Espejo exacto de `analysis/comparison.ts` (petición del autor, 14/12/2026:
 * «replicar esto en Experimentos»), con el mismo contrato:
 *
 *  · **URL** — `?c=<payload>` con el envoltorio común (`services/codec.ts`,
 *    deflate + base64url): el enlace y el QR abren la pareja completa en
 *    otro dispositivo (mismo camino que `?e=` pero con los dos
 *    experimentos dentro);
 *  · **guardados** — lista con nombre en este dispositivo, con la misma
 *    forma (`id`, `name`, `at`) que el resto de piezas guardadas;
 *  · **nunca inventa** — cada lado se valida por separado con
 *    `decodeExperiment` (versión, datos básicos y pesos recortados a sus
 *    rangos); un payload corrupto deja ese lado en `null`.
 */

/** La pareja completa: cualquiera de los dos experimentos puede faltar. */
export interface ExperimentPair {
  a: ExperimentInput | null
  b: ExperimentInput | null
}

/** Comparativa sin nada que comparar. */
export function pairIsBlank(p: ExperimentPair): boolean {
  return p.a === null && p.b === null
}

/** ¿Está completo (los dos lados)? */
export function pairIsComplete(p: ExperimentPair): boolean {
  return p.a !== null && p.b !== null
}

/** Valida un lado suelto: `null` si el payload no es fiable. */
function validSide(value: unknown): ExperimentInput | null {
  // Mismas exigencias que un payload de QR: versión, datos básicos y pesos.
  return parseExperiment(value)
}

/* ------------------------------- URL ------------------------------- */

/** Serializa la pareja para `?c=` (una sola pieza comprimida). */
export function encodeExperimentPair(p: ExperimentPair): string {
  return packJson(p)
}

/** Parsea y valida `?c=`. Devuelve `null` si no es fiable. */
export function decodeExperimentPair(payload: string): ExperimentPair | null {
  if (!payload || payload.length > 16384) return null
  try {
    const data = unpackJson(payload) as Partial<ExperimentPair> | null
    if (!data || typeof data !== 'object') return null
    return { a: validSide(data.a), b: validSide(data.b) }
  } catch {
    return null
  }
}

/** URL absoluta de la pareja: `<origin>/experimentacion?c=<payload>`. */
export function experimentPairUrl(p: ExperimentPair, origin: string): string {
  return `${origin}/experimentacion?c=${encodeExperimentPair(p)}`
}

/** Lee el payload del parámetro `c` de una URL cualquiera. */
export function experimentPairFromSearch(search: string): string | null {
  return new URLSearchParams(search).get('c')
}

/* ---------------------------- guardados ---------------------------- */

/** Clave de la lista de comparativas de experimentos guardadas con nombre. */
export const EXPERIMENT_PAIRS_KEY = 'swinglab.experiment.comparisons'

/** Una comparativa guardada: los dos lados como payload del experimento. */
export interface SavedExperimentPair {
  id: string
  name: string
  /** Payload del lado A (`null` si estaba vacío). */
  a: string | null
  /** Payload del lado B (`null` si estaba vacío). */
  b: string | null
  at: string
}

function now(): string {
  return new Date().toISOString()
}

function newId(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (c?.randomUUID) return c.randomUUID()
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function isSaved(value: unknown): value is SavedExperimentPair {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SavedExperimentPair>
  if (typeof item.id !== 'string' || typeof item.name !== 'string') return false
  if (item.a !== null && typeof item.a !== 'string') return false
  if (item.b !== null && typeof item.b !== 'string') return false
  // un lado que ya no decodifica se descarta entero: la pareja sin uno de
  // los dos no es una comparativa
  if (!item.a || !item.b) return false
  return decodeExperiment(item.a) !== null && decodeExperiment(item.b) !== null
}

/** Lista de guardadas, descartando cualquier entrada corrupta. */
export function readExperimentPairs(): SavedExperimentPair[] {
  const raw = readSetting(EXPERIMENT_PAIRS_KEY)
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.filter(isSaved)
  } catch {
    return []
  }
}

/** Añade (o reemplaza por nombre/id) una comparativa. Devuelve la nueva. */
export function saveExperimentPair(
  name: string,
  p: ExperimentPair,
  fromId?: string,
): SavedExperimentPair[] {
  const clean = name.trim() || defaultPairName(p)
  const lista = readExperimentPairs()
  // Id reutilizado (ver analysis/comparison): sin duplicados al actualizar.
  const previo = lista.find((i) => i.id === fromId) ?? lista.find((i) => i.name === clean)
  const list = lista.filter((i) => i.name !== clean && i.id !== previo?.id)
  const next: SavedExperimentPair[] = [
    {
      id: previo?.id ?? newId(),
      name: clean,
      a: p.a ? encodeExperiment(p.a) : null,
      b: p.b ? encodeExperiment(p.b) : null,
      at: now(),
    },
    ...list,
  ].slice(0, 30)
  writeSetting(EXPERIMENT_PAIRS_KEY, JSON.stringify(next))
  subirNube('experimentacion', next[0], 'comparacion')
  return next
}

/** Nombre por defecto si el usuario no escribe ninguno: A vs B. */
function defaultPairName(p: ExperimentPair): string {
  const tag = (input: ExperimentInput | null): string =>
    input?.base.racquet?.name ??
    input?.base.alias ??
    (input ? `${input.base.weightG ?? '?'} g` : '')
  return `${tag(p.a)} vs ${tag(p.b)}`
}

/** Elimina una guardada por id. Devuelve la nueva lista. */
export function removeExperimentPair(id: string): SavedExperimentPair[] {
  const next = readExperimentPairs().filter((item) => item.id !== id)
  writeSetting(EXPERIMENT_PAIRS_KEY, JSON.stringify(next))
  borrarNube('experimentacion', id)
  return next
}

/** Recupera la pareja de una guardada (cada lado ya validado). */
export function loadExperimentPair(item: SavedExperimentPair): ExperimentPair | null {
  const a = item.a ? decodeExperiment(item.a) : null
  const b = item.b ? decodeExperiment(item.b) : null
  if (!a && !b) return null
  return { a, b }
}
