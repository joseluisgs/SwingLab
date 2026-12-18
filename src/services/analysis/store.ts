import { readSetting, writeSetting } from '@/services/storage/local'
import { borrarNube, subirNube, subirUltimo } from '@/services/backend/queue'
import { decodeAnalysis, encodeAnalysis } from './codec'
import type { AnalysisInput } from './schema'

/**
 * Persistencia de los informes de análisis.
 *
 * Dos niveles (decisión del autor):
 *
 *  · **último** — el informe que estabas viendo, para no perderlo al salir;
 *    se ofrece con un botón al volver a entrar, no se abre solo;
 *  · **guardados** — la lista de «salvar como»: varios informes con nombre
 *    en este dispositivo, para volver cuando quieras.
 *
 * Todo viaja por el mismo codec que el QR: si el contenido está roto o es
 * de otra versión, se ignora en silencio en vez de pintar un informe
 * inventado.
 */

/** Clave del último informe visto. */
export const LAST_KEY = 'swinglab.analysis.last'

/** Clave de la lista de informes guardados con nombre. */
export const SAVED_KEY = 'swinglab.analysis.saved'

/** Un informe guardado con nombre. */
export interface SavedAnalysis {
  /** Identificador estable (para borrar sin recorrer la lista). */
  id: string
  /** Nombre que le puso el usuario. */
  name: string
  /** Payload codificado (el mismo que viaja por QR). */
  payload: string
  /** Fecha ISO de guardado. */
  at: string
}

/** Nueva fecha de guardado, en ISO (para tests deterministas se inyecta). */
function now(): string {
  return new Date().toISOString()
}

function newId(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (c?.randomUUID) return c.randomUUID()
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** Último informe válido, o `null` si no lo hay o está roto. */
export function readLast(): AnalysisInput | null {
  const raw = readSetting(LAST_KEY)
  return raw ? decodeAnalysis(raw) : null
}

/** Guarda el último informe visto (payload ya validado por `report`). */
export function writeLast(input: AnalysisInput): void {
  const payload = encodeAnalysis(input)
  writeSetting(LAST_KEY, payload)
  subirUltimo('analysis', payload)
}

function isSaved(value: unknown): value is SavedAnalysis {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SavedAnalysis>
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.payload === 'string' &&
    decodeAnalysis(item.payload) !== null
  )
}

/** Lista de guardados, descartando cualquier entrada corrupta. */
export function readSaved(): SavedAnalysis[] {
  const raw = readSetting(SAVED_KEY)
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.filter(isSaved)
  } catch {
    return []
  }
}

/**
 * Añade un informe a la lista. Devuelve la nueva.
 *
 * **Reutiliza el id** del guardado que se estaba editando (`fromId`) o del
 * que ya tenga ese nombre: si cada guardado creara un id nuevo, «actualizar»
 * dejaría el documento viejo en la nube y, al bajarlo, aparecía el duplicado
 * (bug confirmado por el autor, 18/12/2026: «si le doy a actualizar lo va
 * duplicando»). Con el mismo id, la nube se sobrescribe y además sirve para
 * **cambiar de nombre** sin crear otra entrada.
 */
export function saveNamed(name: string, input: AnalysisInput, fromId?: string): SavedAnalysis[] {
  const clean = name.trim() || defaultName(input)
  const payload = encodeAnalysis(input)
  const lista = readSaved()
  const previo = lista.find((i) => i.id === fromId) ?? lista.find((i) => i.name === clean)
  const list = lista.filter((i) => i.name !== clean && i.id !== previo?.id)
  const next: SavedAnalysis[] = [
    { id: previo?.id ?? newId(), name: clean, payload, at: now() },
    ...list,
  ].slice(0, 30)
  writeSetting(SAVED_KEY, JSON.stringify(next))
  subirNube('analisis', next[0], 'analisis')
  return next
}

/** Nombre por defecto si el usuario no escribe ninguno. */
function defaultName(input: AnalysisInput): string {
  return input.alias?.trim() || `${input.weightG} g · ${input.balanceMm} mm`
}

/** Elimina un guardado por id. Devuelve la nueva lista. */
export function removeSaved(id: string): SavedAnalysis[] {
  const next = readSaved().filter((item) => item.id !== id)
  writeSetting(SAVED_KEY, JSON.stringify(next))
  borrarNube('analisis', id)
  return next
}

/** Recupera el análisis de un guardado (payload ya validado). */
export function loadSaved(item: SavedAnalysis): AnalysisInput | null {
  return decodeAnalysis(item.payload)
}
