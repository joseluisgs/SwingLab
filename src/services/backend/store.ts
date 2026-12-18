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
import { getFirebase } from './firebase'
import { authUser } from './auth'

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

/** uid de la sesión; sin sesión, error traducible. */
function uid(): string {
  const u = authUser.value
  if (!u) throw new Error('auth/no-user')
  return u.uid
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
