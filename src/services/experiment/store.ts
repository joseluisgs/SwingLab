import { readSetting, writeSetting } from '@/services/storage/local'
import { borrarNube, subirNube, subirUltimo } from '@/services/backend/queue'
import { decodeExperiment, encodeExperiment } from './codec'
import type { ExperimentInput } from './schema'

/**
 * Persistencia de los experimentos.
 *
 * Mismo esquema que la persistencia del análisis (`analysis/store.ts`):
 *
 *  · **último** — el experimento que estabas viendo, para no perderlo al
 *    salir; se ofrece con un botón al volver a entrar, no se abre solo;
 *  · **guardados** — la lista de «salvar como»: varios experimentos con
 *    nombre en este dispositivo, para volver cuando quieras.
 *
 * Todo viaja por el mismo codec que el QR: si el contenido está roto o es
 * de otra versión, se ignora en silencio en vez de pintar un experimento
 * inventado. Al recargar, **cada peso vuelve donde y como lo puso el usuario**
 * (autor, 08/12/2026).
 */

/** Clave del último experimento visto. */
export const LAST_KEY = 'swinglab.experiment.last'

/** Clave de la lista de experimentos guardados con nombre. */
export const SAVED_KEY = 'swinglab.experiment.saved'

/** Un experimento guardado con nombre. */
export interface SavedExperiment {
  /** Identificador estable (para borrar sin recorrer la lista). */
  id: string
  /** Nombre que le puso el usuario. */
  name: string
  /** Payload codificado (el mismo que viaja por QR). */
  payload: string
  /** Fecha ISO de guardado. */
  at: string
  /**
   * Quién lo guardó: `personalizacion` si salió de la Directa. Viaja a la
   * nube para que acabe en su colección (`users/{uid}/personalizacion`)
   * y no en la de experimentos (plan, fase 2).
   */
  origin?: string
}

/** Nueva fecha de guardado, en ISO. */
function now(): string {
  return new Date().toISOString()
}

function newId(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (c?.randomUUID) return c.randomUUID()
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** Último experimento válido, o `null` si no lo hay o está roto. */
export function readLast(): ExperimentInput | null {
  const raw = readSetting(LAST_KEY)
  return raw ? decodeExperiment(raw) : null
}

/** Guarda el último experimento visto (payload ya validado por la vista). */
export function writeLast(input: ExperimentInput): void {
  const payload = encodeExperiment(input)
  writeSetting(LAST_KEY, payload)
  subirUltimo('experiment', payload)
}

function isSaved(value: unknown): value is SavedExperiment {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SavedExperiment>
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.payload === 'string' &&
    decodeExperiment(item.payload) !== null
  )
}

/** Lista de guardados, descartando cualquier entrada corrupta. */
export function readSaved(): SavedExperiment[] {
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

/** Añade (o reemplaza por nombre) un experimento a la lista. Devuelve la nueva. */
export function saveNamed(
  name: string,
  input: ExperimentInput,
  origin?: string,
  fromId?: string,
): SavedExperiment[] {
  const clean = name.trim() || defaultName(input)
  const payload = encodeExperiment(input)
  const lista = readSaved()
  // Id reutilizado (ver analysis/store): «actualizar» sobrescribe en la nube
  // en vez de dejar un duplicado, y sirve para cambiar de nombre.
  const previo = lista.find((i) => i.id === fromId) ?? lista.find((i) => i.name === clean)
  const list = lista.filter((i) => i.name !== clean && i.id !== previo?.id)
  // Si se reemplaza otro, se conserva su `origin`: sin esto, actualizar un
  // experimento de Personalización lo mandaba a Experimentación.
  const origen = origin ?? previo?.origin
  const item: SavedExperiment = {
    id: previo?.id ?? newId(),
    name: clean,
    payload,
    at: now(),
    ...(origen ? { origin: origen } : {}),
  }
  const next: SavedExperiment[] = [item, ...list].slice(0, 30)
  writeSetting(SAVED_KEY, JSON.stringify(next))
  subirNube(
    origin === 'personalizacion' ? 'personalizacion' : 'experimentacion',
    item,
    'experimento',
  )
  return next
}

/** Nombre por defecto si el usuario no escribe ninguno. */
function defaultName(input: ExperimentInput): string {
  const alias = input.base.alias?.trim()
  const n = input.weights.length
  if (alias) return `${alias} · ${n} ${n === 1 ? 'peso' : 'pesos'}`
  return `${input.base.weightG} g · ${n} ${n === 1 ? 'peso' : 'pesos'}`
}

/** Elimina un guardado por id. Devuelve la nueva lista. */
export function removeSaved(id: string): SavedExperiment[] {
  const next = readSaved().filter((item) => item.id !== id)
  writeSetting(SAVED_KEY, JSON.stringify(next))
  borrarNube('experimentacion', id)
  return next
}

/** Recupera el experimento de un guardado (payload ya validado). */
export function loadSaved(item: SavedExperiment): ExperimentInput | null {
  return decodeExperiment(item.payload)
}
