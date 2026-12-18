import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  type Firestore,
} from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { getFirebase } from './firebase'

/**
 * Modelo de datos en Firestore (fase 2 del plan privado, aprobado por el
 * autor el18/12/2026): **una colección por tipo, anidadas bajo
 * `users/{uid}` y con el uid como clave — nunca el correo** (el correo
 * puede cambiar y las reglas comparan `request.auth.uid`).
 *
 * ```
 * users/{uid}                 · perfil (email, nombre, foto, alta)
 * users/{uid}/config/main     · unidades · modo de balance · calibración
 * users/{uid}/analisis/{id}   · guardados de Análisis y sus comparativas
 * users/{uid}/experimentacion/{id}
 * users/{uid}/igualacion/{id}
 * users/{uid}/personalizacion/{id}
 * users/{uid}/last/{kind}     · último estado por vista
 * ```
 *
 * Cada guardado es **un documento de KB** (nunca se acerca al límite de
 * 1 MiB de Firestore), así dos dispositivos guardando cosas distintas no
 * se pisan: el conflicto es por artículo y gana el `updatedAt` más
 * reciente. El `payload` es el MISMO string que ya se guarda la app en
 * local, así que cargar de la nube es `parse*` de siempre.
 *
 * Todas las funciones exigen sesión; sin backend configurado lanzan
 * `backend/not-configured` (que la UI traduce).
 */

/** Secciones de la zona privada: una colección por tipo. */
export type CloudCol = 'analisis' | 'experimentacion' | 'igualacion' | 'personalizacion'

/** Un guardado en la nube. */
export interface CloudItem {
  /** Subtipo para las acciones (`analisis`, `comparacion`, …). */
  tipo?: string
  name: string
  /** Payload crudo del codec local (string). */
  payload: string
  /** Fecha del guardado (la de la lista). */
  at: string
  /** Momento de la subida/bajada: es lo que resuelve conflictos. */
  updatedAt: string
}

/** Fila de la lista: el item con su id de Firestore. */
export type CloudRow = CloudItem & { id: string }

/** Ajustes que se sincronizan (los de cálculo; tema e idioma no). */
export interface CloudConfig {
  units?: string
  balanceMode?: string
  ttlDias?: number
  calibration?: unknown
  updatedAt: string
}

/** Perfil de la cuenta (solo lectura/display: el correo NO es clave). */
export interface CloudPerfil {
  email: string
  displayName?: string | null
  photoURL?: string | null
  createdAt: string
  updatedAt: string
}

let dba: Firestore | null = null

/**
 * Instia única de Firestore con **caché en disco** (fase 5 · offline):
 * `persistentLocalCache` guarda en IndexedDB lo que ya se ha leído, así
 * que sin red la app abre y enseña lo de antes en lugar de esperar o
 * fallar. Las escrituras mientras no hay red quedan en la cola del SDK y
 * se vuelcan al volver.
 *
 * Si IndexedDB está bloqueado o no existe, `initializeFirestore` lanza y
 * se cae a la caché en memoria: la app sigue igual que siempre.
 */
function db(): Firestore {
  const fb = getFirebase()
  if (!fb) throw new Error('backend/not-configured')
  if (dba) return dba
  try {
    dba = initializeFirestore(fb, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  } catch {
    // ya inicializada por otra vía o sin IndexedDB: caché en memoria
    dba = getFirestore(fb)
  }
  return dba
}

/**
 * uid de la sesión; sin sesión, error traducible.
 *
 * Se lee del SDK (`getAuth().currentUser`) y **no del ref de Vue**: el ref
 * vive en `auth.ts`, que puede cargarse dos veces durante el desarrollo
 * (Vite mete un `?t=` al invalidar un módulo) y entonces el motor veía
 * «sin sesión» y no subía nada en silencio. El SDK es uno solo por app.
 */
function uid(): string {
  const u = sesion()
  if (!u) throw new Error('auth/no-user')
  return u
}

/** uid si hay sesión en el SDK; `null` en caso contrario. */
function sesion(): string | null {
  const fb = getFirebase()
  const user = fb ? getAuth(fb).currentUser : null
  return user ? user.uid : null
}

/** ¿Hay sesión ahora mismo? Lo usa el motor sin depender de ningún ref. */
export function haySesion(): boolean {
  return sesion() !== null
}

export { db, uid }

function ahora(): string {
  return new Date().toISOString()
}

/* ------------------------------- guardados ------------------------------- */

export async function guardarItem(col: CloudCol, id: string, item: CloudItem): Promise<void> {
  // el updatedAt del artículo es su momento de modificación (si lo trae);
  // solo se pone «ahora» si no lo trae — así el cruce local↔nube es
  // estable y no entra en bucle de subidas y bajadas
  await setDoc(doc(db(), 'users', uid(), col, id), {
    ...item,
    updatedAt: item.updatedAt ?? ahora(),
  })
}

export async function listarItems(col: CloudCol): Promise<CloudRow[]> {
  const snap = await getDocs(query(collection(db(), 'users', uid(), col), orderBy('at', 'desc')))
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CloudItem) }))
}

export async function leerItem(col: CloudCol, id: string): Promise<CloudItem | null> {
  const snap = await getDoc(doc(db(), 'users', uid(), col, id))
  return snap.exists() ? (snap.data() as CloudItem) : null
}

export async function borrarItem(col: CloudCol, id: string): Promise<void> {
  await deleteDoc(doc(db(), 'users', uid(), col, id))
}

/* -------------------------------- ajustes -------------------------------- */

export async function leerConfig(): Promise<CloudConfig | null> {
  const snap = await getDoc(doc(db(), 'users', uid(), 'config', 'main'))
  return snap.exists() ? (snap.data() as CloudConfig) : null
}

export async function escribirConfig(cfg: Omit<CloudConfig, 'updatedAt'>): Promise<void> {
  await setDoc(
    doc(db(), 'users', uid(), 'config', 'main'),
    { ...cfg, updatedAt: ahora() },
    { merge: true },
  )
}

/* --------------------------------- perfil -------------------------------- */

export async function escribirPerfil(
  datos: Pick<CloudPerfil, 'email' | 'displayName' | 'photoURL'>,
): Promise<void> {
  await setDoc(
    doc(db(), 'users', uid()),
    { ...datos, createdAt: ahora(), updatedAt: ahora() },
    { merge: true },
  )
}

export async function leerPerfil(): Promise<CloudPerfil | null> {
  const snap = await getDoc(doc(db(), 'users', uid()))
  return snap.exists() ? (snap.data() as CloudPerfil) : null
}

/* ---------------------------- último estado ----------------------------- */

/** `kind` = la vista: `analysis`, `experiment`, `inverse`, `matching`. */
export async function escribirLast(
  kind: string,
  payload: string,
  updatedAt: string = ahora(),
): Promise<void> {
  await setDoc(doc(db(), 'users', uid(), 'last', kind), { payload, updatedAt })
}

export async function leerLast(kind: string): Promise<string | null> {
  const snap = await getDoc(doc(db(), 'users', uid(), 'last', kind))
  if (!snap.exists()) return null
  const data = snap.data() as { payload?: unknown }
  return typeof data.payload === 'string' ? data.payload : null
}

export async function borrarLast(kind: string): Promise<void> {
  await deleteDoc(doc(db(), 'users', uid(), 'last', kind))
}

/**
 * Borra **todos los documentos del usuario**: los cuatro guardados y los
 * últimos estados. Es lo que usa «Borrar todo lo de este navegador».
 *
 * Se repite la barrida mientras quede algo: entre listar y borrar, la cola
 * de sincronización podría haber subido otro pendiente y ese no saldría de
 * la primera pasada.
 *
 * No toca `config/main` (unidades, modo de balance, calibración) ni el
 * perfil: son ajustes de la cuenta, no datos guardados.
 *
 * Devuelve cuántos documentos ha borrado.
 */
export async function borrarTodoNube(): Promise<number> {
  const cols: CloudCol[] = ['analisis', 'experimentacion', 'igualacion', 'personalizacion']
  const kinds = ['analysis', 'experiment', 'inverse', 'matching']
  let total = 0
  for (let pasada = 0; pasada < 3; pasada++) {
    let borrados = 0
    for (const col of cols) {
      const rows = await listarItems(col)
      for (const r of rows) {
        await borrarItem(col, r.id)
        borrados++
      }
    }
    total += borrados
    if (borrados === 0) break
  }
  for (const kind of kinds) await borrarLast(kind)
  return total
}
