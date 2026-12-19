import { openDB, type IDBPDatabase } from 'idb'

/**
 * Acceso a IndexedDB (opción 3 · híbrida elegida por el autor, ver
 * los documentos de estudio del proyecto, privados, §12):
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

/**
 * Todas las entradas (clave → valor) para la **copia de seguridad**: el
 * almacén es de pares clave→valor, así que se lee entero tal cual está.
 * Nunca lanza: sin IndexedDB devuelve un objeto vacío.
 */
export async function idbAll(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {}
  if (!hasIndexedDb()) return out
  try {
    const database = await db()
    const keys = await database.getAllKeys(STORE)
    for (const key of keys) out[String(key)] = await database.get(STORE, key)
  } catch {
    // la copia saldrá sin catálogo: se puede regenerar de la red
  }
  return out
}

/**
 * Restaura el almacén completo: escribe lo que trae la copia y **borra lo
 * que no viene en ella** (así «sobrescribir» significa de verdad: el
 * navegador queda igual que cuando se exportó). Devuelve las entradas
 * escritas; `0` si IndexedDB no está disponible.
 */
export async function idbReplace(entries: Record<string, unknown>): Promise<number> {
  if (!hasIndexedDb()) return 0
  try {
    const database = await db()
    const tx = database.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const existentes = await store.getAllKeys()
    for (const key of existentes) {
      if (!(String(key) in entries)) await store.delete(key)
    }
    for (const [key, value] of Object.entries(entries)) await store.put(value, key)
    await tx.done
    return Object.keys(entries).length
  } catch {
    return 0
  }
}
