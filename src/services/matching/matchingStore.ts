import { borrarNube, subirNube, subirUltimo } from '@/services/backend/queue'
import { readSetting, writeSetting } from '@/services/storage/local'
import type { MatchZone, MatchingAddition, MatchingPin } from '@/services/matching/matching'
import type { RacquetRef } from '@/services/racqix'

/**
 * Persistencia del matching (FR-1.5): el lote y la configuración de la
 * pantalla se guardan en `swinglab.matching.last` y entran en la copia de
 * seguridad (la clave la valida `services/backup.ts` con ESTE parser, así
 * que un snapshot roto se rechaza entero en vez de restaurar media
 * pantalla).
 *
 * Mismo esquema que `experiment/inverseStore.ts`: un «último» en
 * `localStorage`, comprobado forma a forma. Si algo no cuadra, el parser
 * devuelve `null` y quien restaura prefiere no llevarse nada.
 */

/** Clave del último estado de la pantalla de Igualación. */
export const MATCHING_KEY = 'swinglab.matching.last'

/** Una raqueta del lote, tal y como se pinta (nombre visible incluido). */
export interface SavedRacquet {
  id: string
  /** Nombre visible: marca · modelo · año, o el que le haya puesto el usuario. */
  name: string
  /** Ficha del catálogo si salió de ahí (para la miniatura). */
  ref?: RacquetRef
  weightG: number
  /** Balance en cm desde la base del puno. */
  balanceCm: number
  /** Swingweight (sin cuerdas). Obligatorio: sin él no hay matching. */
  sw?: number
  /** Twistweight (solo se pinta en modo pro). */
  tw?: number
  /** Excluida temporalmente del cálculo. */
  excluded: boolean
  /** Masa fija ya puesta por el técnico (masa + posición en cm). */
  pins?: MatchingPin[]
}

/** Configuración de la pantalla (objetivo, tolerancias, techos, modo). */
/**
 * Orden en que se presentan los planes A/B/C (T5): por lejanía al cuello
 * (polarización del encordador), por menos piezas o por reparto equilibrado.
 */
export type PlanOrder = 'polar' | 'pieces' | 'even'

export interface SavedConfig {
  /** Reparto: solo objetivo · con plan. */
  mode: 'none' | 'live'
  /** Origen del objetivo. */
  targetMode: 'auto' | 'reference' | 'manual'
  /** Raqueta de referencia (modo `reference`). */
  referenceId: string
  /** Objetivo manual: `null` = ese eje no se fija (se busca solo). */
  manualBalanceCm: number | null
  manualSw: number | null
  manualTw: number | null
  /** Nivel del preset de tolerancia, o `null` si se ha tocado a mano. */
  preset: 'beginner' | 'advanced' | 'pro' | null
  /**
   * Igualación: `exacta` (todas llegan al objetivo y el peso común puede
   * subir) o `tolerancia` (manda la caja del usuario y el peso queda en el
   * mínimo). Decisión del autor, 16/12/2026.
   */
  igualacion: 'exacta' | 'tolerancia'
  /** Tolerancias: peso en g, balance en mm, SW y TW. */
  tolWeightG: number
  tolBalanceMm: number
  tolSw: number
  tolTw: number
  /** Paso de masa en gramos. */
  stepG: number
  /** Modo pro: el TW entra como cuarta métrica. */
  pro: boolean
  /** Zonas vetadas: ahí no va masa (vacío = las cuatro valen). */
  bannedZones: MatchZone['id'][]
  /** Techos configurables: `null` = sin techo. */
  limitWeightG: number | null
  limitBalanceCm: number | null
  limitSw: number | null
  limitTw: number | null
  /** Orden de presentación de los planes A/B/C. */
  planOrder: PlanOrder
}

/**
 * Configuración por defecto: la misma que arranca la pantalla. Es la
 * **fuente única** — el codec de la URL omite de su payload todo campo
 * que coincida con esto (para acortar el enlace) y quien lo lee la
 * rellena de vuelta con esta función.
 *
 * Se devuelve como **objeto nuevo** en cada llamada: `bannedZones` es un
 * array y, si se compartiera una referencia, mutar el veto de la pantalla
 * corrompería el default para siempre.
 */
export function defaultConfig(): SavedConfig {
  return {
    mode: 'none',
    targetMode: 'auto',
    referenceId: '',
    manualBalanceCm: null,
    manualSw: null,
    manualTw: null,
    preset: 'advanced',
    igualacion: 'exacta',
    tolWeightG: 0,
    tolBalanceMm: 6,
    tolSw: 5,
    tolTw: 3,
    stepG: 0.1,
    pro: false,
    bannedZones: [],
    limitWeightG: null,
    limitBalanceCm: null,
    limitSw: null,
    limitTw: null,
    planOrder: 'polar',
  }
}

/** Snapshot completo de la pantalla. */
export interface MatchingSaved {
  /** ISO de cuándo se guardó. */
  at: string
  racquets: SavedRacquet[]
  config: SavedConfig
  /**
   * Retoques del plan (T8): piezas movidas o cambiadas a mano, por plan y
   * raqueta. Lo opcional, opcional: sin esto el snapshot es el de antes.
   */
  edits?: MatchingEdits
}

/** `plan-1` → raqueta → piezas del motor retocadas a mano. */
export type MatchingEdits = Record<string, Record<string, MatchingAddition[]>>

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNullableNum(value: unknown): value is number | null {
  return value === null || isNum(value)
}

/**
 * Número u omiso. `sw` y `tw` son opcionales en la ficha: `JSON.stringify`
 * borra las claves con `undefined` y otras copias las traen en `null`. Sin
 * aceptarlas aquí el snapshot entero se rechazaba y el lote se perdía al
 * recargar.
 */
function isOptNum(value: unknown): boolean {
  return value === null || value === undefined || isNum(value)
}

function isStr(value: unknown): value is string {
  return typeof value === 'string'
}

/** Identificadores de zona que sabe el motor. */
const ZONE_IDS: readonly string[] = ['handle', 'throat', 'wide', 'shoulder', 'head']

/** ¿Es una lista de zonas válida? Lo ausente también vale (= nada vetado). */
function isZoneList(value: unknown): boolean {
  return Array.isArray(value) && value.every((z) => ZONE_IDS.includes(z as string))
}

/** ¿Es una lista de masa fija válida? Lo ausente también vale. */
function isPinList(value: unknown): boolean {
  if (value === undefined) return true
  if (!Array.isArray(value)) return false
  return value.every((p) => isObject(p) && isNum(p.massG) && isNum(p.xCm))
}

/** ¿Es una pieza válida (zona, posición y masa)? */
function isPiece(value: unknown): boolean {
  return (
    isObject(value) &&
    ZONE_IDS.includes(value.zone as string) &&
    isNum(value.xCm) &&
    isNum(value.rCm) &&
    isNum(value.massG)
  )
}

/**
 * ¿Es un mapa de retoques válido? Lo ausente también vale. Si viene roto,
 * se descarta SOLO el retoque: el lote y la configuración siguen valiendo.
 */
function isEdits(value: unknown): value is MatchingEdits | undefined {
  if (value === undefined) return true
  if (!isObject(value)) return false
  return Object.values(value).every(
    (porRaqueta) =>
      isObject(porRaqueta) &&
      Object.values(porRaqueta).every((piezas) => Array.isArray(piezas) && piezas.every(isPiece)),
  )
}

/** ¿Tiene la forma de una ficha del catálogo (lo opcional, opcional)? */
function isRef(value: unknown): boolean {
  if (value === undefined) return true
  if (!isObject(value)) return false
  return isStr(value.slug) && isStr(value.brand) && isStr(value.model) && isNum(value.year)
}

/**
 * Comprueba la forma del snapshot. Devuelve `null` si está roto: el que
 * restaura (o el backup) prefiere no llevarse nada antes que leer datos
 * que la pantalla no sabe pintar.
 */
export function parseMatching(raw: string): MatchingSaved | null {
  if (!raw) return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isObject(data)) return null
  if (!isStr(data.at) || Number.isNaN(Date.parse(data.at))) return null
  if (!Array.isArray(data.racquets)) return null
  if (!isObject(data.config)) return null

  for (const rq of data.racquets) {
    if (!isObject(rq)) return null
    if (!isStr(rq.id) || !isStr(rq.name)) return null
    if (!isNum(rq.weightG) || !isNum(rq.balanceCm)) return null
    if (!isOptNum(rq.sw) || !isOptNum(rq.tw)) return null
    if (!isPinList(rq.pins)) return null
    if (typeof rq.excluded !== 'boolean') return null
    if (!isRef(rq.ref)) return null
  }

  const c = data.config
  // `stepped` era el tercer modo, idéntico a `live`: se migra en vez de
  // rechazar el snapshot, que así se perdería el lote entero al recargar.
  const rawMode: unknown = c.mode === 'stepped' ? 'live' : c.mode
  if (rawMode !== 'none' && rawMode !== 'live') return null
  const mode = rawMode as SavedConfig['mode']
  if (c.targetMode !== 'auto' && c.targetMode !== 'reference' && c.targetMode !== 'manual') {
    return null
  }
  if (!isStr(c.referenceId)) return null
  if (!isNullableNum(c.manualBalanceCm) || !isNullableNum(c.manualSw)) return null
  if (!isNullableNum(c.manualTw)) return null
  if (
    c.preset !== null &&
    c.preset !== 'beginner' &&
    c.preset !== 'advanced' &&
    c.preset !== 'pro'
  ) {
    return null
  }
  // ausente en snapshots antiguos = el valor por defecto (exacta)
  const igualacion: unknown = c.igualacion ?? 'exacta'
  if (igualacion !== 'exacta' && igualacion !== 'tolerancia') return null
  if (!isNum(c.tolWeightG) || !isNum(c.tolBalanceMm) || !isNum(c.tolSw) || !isNum(c.tolTw)) {
    return null
  }
  if (!isNum(c.stepG) || typeof c.pro !== 'boolean') return null
  if (!isNullableNum(c.limitWeightG) || !isNullableNum(c.limitBalanceCm)) return null
  if (!isNullableNum(c.limitSw) || !isNullableNum(c.limitTw)) return null
  // ausente = nada vetado (snapshots antiguos y copias previas)
  if (c.bannedZones !== undefined && !isZoneList(c.bannedZones)) return null
  // retoques rotos: se caen ellos, no el snapshot entero
  const edits = isEdits(data.edits) ? (data.edits as MatchingEdits | undefined) : undefined

  // `null` y ausente dicen lo mismo («sin ese dato»): se normaliza aquí
  // para que la pantalla pueda mirar `!== undefined` sin sorpresas.
  const racquets: SavedRacquet[] = data.racquets.map((rq) => {
    const r = { ...(rq as unknown as SavedRacquet) }
    if (r.sw === null) r.sw = undefined
    if (r.tw === null) r.tw = undefined
    return r
  })

  return {
    at: data.at,
    racquets,
    ...(edits ? { edits } : {}),
    config: {
      ...(c as unknown as SavedConfig),
      mode,
      igualacion: igualacion as SavedConfig['igualacion'],
      bannedZones: (c.bannedZones as MatchZone['id'][] | undefined) ?? [],
      // un orden desconocido (o ausente en snapshots antiguos) vuelve al
      // de por defecto: es cosmético, no merece tirar el snapshot
      planOrder: c.planOrder === 'pieces' || c.planOrder === 'even' ? c.planOrder : 'polar',
    },
  }
}

/** Último estado válido, o `null` si no lo hay o está roto. */
export function readMatching(): MatchingSaved | null {
  const raw = readSetting(MATCHING_KEY)
  return raw ? parseMatching(raw) : null
}

/** Guarda el último estado (snapshot ya montado por la vista). */
export function writeMatching(saved: MatchingSaved): void {
  const payload = JSON.stringify(saved)
  writeSetting(MATCHING_KEY, payload)
  subirUltimo('matching', payload)
}

/* ------------------------- guardados con nombre ------------------------- */

/** Clave de la lista de «salvar como» (entra en la copia de seguridad). */
export const MATCHING_SAVED_KEY = 'swinglab.matching.saved'

/** Un informe de igualación guardado con nombre. */
export interface SavedMatching {
  /** Identificador estable (para borrar sin recorrer la lista). */
  id: string
  /** Nombre que le puso el técnico. */
  name: string
  /** Snapshot en JSON plano, validado con `parseMatching` al cargar. */
  payload: string
  /** Fecha ISO de guardado. */
  at: string
}

/** Nueva fecha de guardado, en ISO. */
function now(): string {
  return new Date().toISOString()
}

function newId(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (c?.randomUUID) return c.randomUUID()
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function isSavedMatching(value: unknown): value is SavedMatching {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SavedMatching>
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.payload === 'string' &&
    typeof item.at === 'string' &&
    !Number.isNaN(Date.parse(item.at)) &&
    parseMatching(item.payload) !== null
  )
}

/** Lista de guardados, descartando cualquier entrada corrupta. */
export function readSavedMatching(): SavedMatching[] {
  const raw = readSetting(MATCHING_SAVED_KEY)
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.filter(isSavedMatching)
  } catch {
    return []
  }
}

/**
 * Añade (o reemplaza por nombre/id) un informe a la lista. Devuelve la nueva.
 *
 * El id reutilizado hace que «actualizar» sobrescriba en la nube en vez de
 * dejar un duplicado, y permite cambiarle de nombre (18/12/2026).
 */
export function saveNamedMatching(
  name: string,
  snap: MatchingSaved,
  fromId?: string,
): SavedMatching[] {
  const clean = name.trim()
  if (!clean) return readSavedMatching()
  const lista = readSavedMatching()
  const previo = lista.find((i) => i.id === fromId) ?? lista.find((i) => i.name === clean)
  const list = lista.filter((i) => i.name !== clean && i.id !== previo?.id)
  const next: SavedMatching[] = [
    { id: previo?.id ?? newId(), name: clean, payload: JSON.stringify(snap), at: now() },
    ...list,
  ].slice(0, 30)
  writeSetting(MATCHING_SAVED_KEY, JSON.stringify(next))
  subirNube('igualacion', next[0], 'igualacion')
  return next
}

/** Elimina un guardado por id. Devuelve la nueva lista. */
export function removeSavedMatching(id: string): SavedMatching[] {
  const next = readSavedMatching().filter((item) => item.id !== id)
  writeSetting(MATCHING_SAVED_KEY, JSON.stringify(next))
  borrarNube('igualacion', id)
  return next
}

/** Recupera el snapshot de un guardado (`null` si está roto). */
export function loadSavedMatching(item: SavedMatching): MatchingSaved | null {
  return parseMatching(item.payload)
}
