import { packJson, unpackJson } from '@/services/codec'
import { borrarNube, subirNube } from '@/services/backend/queue'
import { readSetting, writeSetting } from '@/services/storage/local'
import { decodeAnalysis, encodeAnalysis } from './codec'
import { ANALYSIS_VERSION, type AnalysisInput } from './schema'
import { validateInput } from './validate'

/**
 * Comparativa A/B — dos análisis lado a lado.
 *
 * Mismo contrato que el informe único, aplicado a la pareja:
 *
 *  · **URL** — `?c=<payload>` con el envoltorio común (`services/codec.ts`,
 *    deflate + base64url): el enlace y el QR abren la comparativa completa
 *    en otro dispositivo (mismo camino que `?d=` pero con los dos lados
 *    dentro);
 *  · **guardados** — lista con nombre en este dispositivo, con la misma
 *    forma (`id`, `name`, `at`) que los análisis y experimentos, para que
 *    la experiencia de «salvar como» sea idéntica en las tres piezas;
 *  · **nunca inventa** — al decodificar se valida cada lado por separado:
 *    un payload corrupto o de otra versión deja ese lado en `null`, no
 *    pinta un informe inventado.
 */

/** La pareja completa: cualquiera de los dos lados puede faltar. */
export interface Comparison {
  a: AnalysisInput | null
  b: AnalysisInput | null
}

/** Comparativa sin nada que comparar. */
export function isBlank(c: Comparison): boolean {
  return c.a === null && c.b === null
}

/** ¿Está completo (los dos lados)? */
export function isComplete(c: Comparison): boolean {
  return c.a !== null && c.b !== null
}

/** Valida un lado suelto: versión correcta y sin campos inválidos. */
function validSide(value: unknown): AnalysisInput | null {
  if (!value || typeof value !== 'object') return null
  const data = value as AnalysisInput
  if (data.v !== ANALYSIS_VERSION) return null
  if (validateInput(data).length > 0) return null
  return data
}

/* ------------------------------- URL ------------------------------- */

/** Serializa la pareja para `?c=` (una sola pieza comprimida). */
export function encodeComparison(c: Comparison): string {
  return packJson(c)
}

/** Parsea y valida `?c=`. Devuelve `null` si no es fiable. */
export function decodeComparison(payload: string): Comparison | null {
  if (!payload || payload.length > 8192) return null
  try {
    const data = unpackJson(payload) as Partial<Comparison> | null
    if (!data || typeof data !== 'object') return null
    return { a: validSide(data.a), b: validSide(data.b) }
  } catch {
    return null
  }
}

/** URL absoluta de la comparativa: `<origin>/analisis?c=<payload>`. */
export function comparisonUrl(c: Comparison, origin: string): string {
  return `${origin}/analisis?c=${encodeComparison(c)}`
}

/** Lee el payload del parámetro `c` de una URL cualquiera. */
export function comparisonFromSearch(search: string): string | null {
  return new URLSearchParams(search).get('c')
}

/* ---------------------------- guardados ---------------------------- */

/** Clave de la lista de comparativas guardadas con nombre. */
export const COMPARISONS_KEY = 'swinglab.analysis.comparisons'

/** Una comparativa guardada: los dos lados como payload del informe. */
export interface SavedComparison {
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
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function isSaved(value: unknown): value is SavedComparison {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SavedComparison>
  if (typeof item.id !== 'string' || typeof item.name !== 'string') return false
  if (item.a !== null && typeof item.a !== 'string') return false
  if (item.b !== null && typeof item.b !== 'string') return false
  // un lado que ya no decodifica se descarta entero: la pareja sin uno
  // de los dos no es una comparativa
  if (!item.a || !item.b) return false
  return decodeAnalysis(item.a) !== null && decodeAnalysis(item.b) !== null
}

/** Lista de guardadas, descartando cualquier entrada corrupta. */
export function readComparisons(): SavedComparison[] {
  const raw = readSetting(COMPARISONS_KEY)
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
export function saveComparison(name: string, c: Comparison, fromId?: string): SavedComparison[] {
  const clean = name.trim() || defaultName(c)
  const lista = readComparisons()
  // Id reutilizado: sin esto, «actualizar» dejaba el documento viejo en la
  // nube y al sincronizar salía el duplicado.
  const previo = lista.find((i) => i.id === fromId) ?? lista.find((i) => i.name === clean)
  const list = lista.filter((i) => i.name !== clean && i.id !== previo?.id)
  const next: SavedComparison[] = [
    {
      id: previo?.id ?? newId(),
      name: clean,
      a: c.a ? encodeAnalysis(c.a) : null,
      b: c.b ? encodeAnalysis(c.b) : null,
      at: now(),
    },
    ...list,
  ].slice(0, 30)
  writeSetting(COMPARISONS_KEY, JSON.stringify(next))
  subirNube('analisis', next[0], 'comparacion')
  return next
}

/** Nombre por defecto si el usuario no escribe ninguno: A vs B. */
function defaultName(c: Comparison): string {
  const tag = (input: AnalysisInput | null): string =>
    input?.racquet?.name ?? input?.alias ?? `${input?.weightG ?? '?'} g`
  return `${tag(c.a)} vs ${tag(c.b)}`
}

/** Elimina una guardada por id. Devuelve la nueva lista. */
export function removeComparison(id: string): SavedComparison[] {
  const next = readComparisons().filter((item) => item.id !== id)
  writeSetting(COMPARISONS_KEY, JSON.stringify(next))
  borrarNube('analisis', id)
  return next
}

/** Recupera la pareja de una guardada (cada lado ya validado). */
export function loadComparison(item: SavedComparison): Comparison | null {
  const a = item.a ? decodeAnalysis(item.a) : null
  const b = item.b ? decodeAnalysis(item.b) : null
  if (!a && !b) return null
  return { a, b }
}
