import { idbAll, idbReplace } from '@/services/storage/idb'
import { decodeAnalysis } from '@/services/analysis/codec'
import { decodeExperiment } from '@/services/experiment/codec'
import { parseInverse } from '@/services/experiment/inverseStore'
import { parseMatching } from '@/services/matching/matchingStore'

/**
 * Copia de seguridad: exportar e importar **todo** lo que la app guarda en
 * el navegador (petición del autor, 14/12/2026): «exporta datos de
 * raquetas, todos los informes de todos los lados, TODO hasta
 * configuraciones de unidades, tema, TODO».
 *
 * Qué entra:
 *
 *  · **`localStorage`** — todo lo que empieza por `swinglab.` (tema, idioma,
 *    unidades, modo de balance, caducidad, análisis y experimentos
 *    guardados, su último estado y las comparativas A/B) más el aviso de
 *    primera visita (`sl-…`);
 *  · **`IndexedDB`** — el almacén `kv` entero: la caché del catálogo de
 *    raquetas (Racqix + TWU), que es lo que ocupa y lo que tarda en
 *    volver a bajarse.
 *
 * Reglas:
 *
 *  · **integridad antes de tocar nada** (`parseBackup`): el fichero tiene
 *    que ser JSON, con el sello `app`, la `version` soportada, la fecha y
 *    las dos partes bien formadas; además las claves conocidas (listas de
 *    guardados y últimos estados) tienen que contener JSON válido. Si algo
 *    falla, se devuelve `null` y **no se escribe una sola clave**;
 *  · **permiso antes de sobreescribir**: la vista muestra cuánto contiene
 *    el fichero y cuánto hay ahora, y solo restaura si el autor lo
 *    confirma;
 *  · **sobrescribir de verdad**: se borra lo que no venga en la copia, así
 *    el navegador queda como cuando se exportó.
 */

/** Claves de `localStorage` que son de la app. */
const LOCAL_PREFIXES = ['swinglab.', 'sl-']

/** Sello del fichero: otro origen no se cuela por accidente. */
export const BACKUP_APP = 'swinglab'
/** Versión del formato. Cambios no compatibles → subir y avisar. */
export const BACKUP_VERSION = 1

/** Fichero de copia (el JSON que se descarga y se vuelve a importar). */
export interface BackupFile {
  app: typeof BACKUP_APP
  version: typeof BACKUP_VERSION
  /** ISO 8601 de cuándo se exportó. */
  exportedAt: string
  /** `localStorage`: clave → valor (siempre texto). */
  local: Record<string, string>
  /** `IndexedDB`: entrada del almacén `kv` → valor. */
  idb: Record<string, unknown>
}

/**
 * Claves cuyo contenido tiene que ser **una lista JSON**: los análisis,
 * experimentos y comparativas guardados (`JSON.stringify` de un array).
 */
const JSON_LIST_KEYS: readonly string[] = [
  'swinglab.analysis.saved',
  'swinglab.analysis.comparisons',
  'swinglab.experiment.saved',
  'swinglab.experiment.comparisons',
  'swinglab.matching.saved',
]

/**
 * Últimos estados: viajan **comprimidos** con el envoltorio común
 * (`services/codec.ts`: deflate + base64url, el mismo payload del QR), así
 * que se validan con el **propio codec de la app**: si no decodifica, el
 * fichero no es íntegro — o se estarían restaurando datos que la app no
 * va a poder leer.
 *
 * La Inversa entra también (petición del autor, 15/12/2026): su snapshot
 * se valida con el parser de `inverseStore`, que a su vez pasa el escena
 * por `decodeExperiment`.
 */
const PAYLOAD_KEYS: readonly [key: string, decode: (p: string) => unknown][] = [
  ['swinglab.analysis.last', decodeAnalysis],
  ['swinglab.experiment.last', decodeExperiment],
  ['swinglab.inverse.last', parseInverse],
  ['swinglab.matching.last', parseMatching],
]

/* ------------------------------ exportar ------------------------------ */

/** Lee `localStorage` entero (solo las claves de la app). */
function readLocal(): Record<string, string> {
  const out: Record<string, string> = {}
  if (typeof localStorage === 'undefined') return out
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !LOCAL_PREFIXES.some((p) => key.startsWith(p))) continue
      out[key] = localStorage.getItem(key) ?? ''
    }
  } catch {
    // modo privado: la copia saldrá vacía de ajustes, nada más
  }
  return out
}

/** Construye la copia completa del navegador actual. */
export async function createBackup(): Promise<BackupFile> {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    local: readLocal(),
    idb: await idbAll(),
  }
}

/** Número de claves de ajustes/datos y de entradas de catálogo. */
export function backupCounts(b: BackupFile): { local: number; idb: number } {
  return { local: Object.keys(b.local).length, idb: Object.keys(b.idb).length }
}

/** Descarga la copia como `swinglab-copia-<fecha>.json`. */
export function downloadBackup(b: BackupFile): void {
  const json = JSON.stringify(b, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `swinglab-copia-${b.exportedAt.slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/* ------------------------------ importar ------------------------------ */

/**
 * Comprueba la integridad del fichero ANTES de importarlo. Devuelve la copia
 * lista para restaurar o `null` si algo no cuadra: otra app, otra versión,
 * JSON roto, tipos equivocados o una lista de guardados que no es JSON.
 */
export function parseBackup(raw: string): BackupFile | null {
  if (!raw || raw.length > 60_000_000) return null

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null

  const b = data as Partial<BackupFile>
  if (b.app !== BACKUP_APP) return null
  if (b.version !== BACKUP_VERSION) return null
  if (typeof b.exportedAt !== 'string' || Number.isNaN(Date.parse(b.exportedAt))) return null

  if (!b.local || typeof b.local !== 'object' || Array.isArray(b.local)) return null
  if (!b.idb || typeof b.idb !== 'object' || Array.isArray(b.idb)) return null

  for (const [key, value] of Object.entries(b.local)) {
    if (typeof value !== 'string') return null
    // las listas de guardados tienen que ser JSON y en forma de lista
    if (JSON_LIST_KEYS.includes(key)) {
      try {
        const list: unknown = JSON.parse(value)
        if (!Array.isArray(list)) return null
      } catch {
        return null
      }
    }
    // los últimos estados, comprimidos: que decodifiquen con nuestro codec
    const payload = PAYLOAD_KEYS.find(([k]) => k === key)
    if (payload && value !== '' && payload[1](value) === null) return null
  }

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: b.exportedAt,
    local: b.local,
    idb: b.idb,
  }
}

/**
 * Restaura la copia: escribe sus claves, **borra las de la app que no
 * traiga** (sobrescribir de verdad) y rehace el almacén de IndexedDB.
 * Devuelve cuánto se ha escrito. Solo llamar tras el permiso del autor.
 */
export async function restoreBackup(b: BackupFile): Promise<{ local: number; idb: number }> {
  const keep = new Set(Object.keys(b.local))

  if (typeof localStorage !== 'undefined') {
    try {
      const borrar: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && LOCAL_PREFIXES.some((p) => key.startsWith(p)) && !keep.has(key)) borrar.push(key)
      }
      for (const key of borrar) localStorage.removeItem(key)
      for (const [key, value] of Object.entries(b.local)) localStorage.setItem(key, value)
    } catch {
      // sin persistencia: seguimos con IndexedDB
    }
  }

  const idb = await idbReplace(b.idb)
  return { local: keep.size, idb }
}
