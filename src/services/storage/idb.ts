import { openDB, type IDBPDatabase } from 'idb'

/**
 * Acceso a IndexedDB (opción 3 · híbrida elegida por el autor, ver
 * `docs/ESTUDIO-VIABILIDAD-RACQIX.md` §12):
 *
 *  · **ajustes y avisos** (≈100 B) → siguen en `localStorage` (`storage/local.ts`);
 *  · **catálogos grandes** (raquetas 240 kB, de aquí a cuerdas e imágenes) →
 *    **aquí**, porque `localStorage` tiene techo de 5 MB y su API síncrona
 *    bloquea el hilo principal (medido: 0,6-5,5 ms por lectura).
 *
 * Reglas del módulo (mismas que `local.ts`): **nunca explota**. Sin
 * IndexedDB (entornos de test, modo privado, navegador viejo) o con la base
 * caída, devuelve `null` al leer y traga el error al escribir: la caché es
 * una optimización, la app siempre puede volver a la red.
 */

const DB_NAME = 'swinglab'
const DB_VERSION = 1
/** Única almacén: pares clave→valor, con claves con namespace (`cat.racqix`). */
const STORE = 'kv'

let dbPromise: Promise<IDBPDatabase> | null = null

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

/** Conexión perezosa: se abre en la primera lectura/escritura. */
function db(): Promise<IDBPDatabase> {
  if (dbPromise === null) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE)
      },
    }).catch((e) => {
      dbPromise = null // se reintenta en la siguiente operación
      throw e
    })
  }
  return dbPromise
}

/** Lee una entrada; `null` si no existe o si IndexedDB no está disponible. */
export async function idbGet<T>(key: string): Promise<T | null> {
  if (!hasIndexedDb()) return null
  try {
    const value = await (await db()).get(STORE, key)
    return (value ?? null) as T | null
  } catch {
    return null
  }
}

/** Escribe una entrada (structured clone: sin `JSON.stringify`). Nunca lanza. */
export async function idbSet(key: string, value: unknown): Promise<void> {
  if (!hasIndexedDb()) return
  try {
    await (await db()).put(STORE, value, key)
  } catch {
    // sin permiso o cuota llena: la copia local se pierde, nada más.
  }
}

/** Borra una entrada. Nunca lanza. */
export async function idbDel(key: string): Promise<void> {
  if (!hasIndexedDb()) return
  try {
    await (await db()).delete(STORE, key)
  } catch {
    // idem.
  }
}

/** Solo para tests: cierra la conexión y olvida el estado. */
export function idbReset(): void {
  dbPromise = null
}
