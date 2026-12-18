import { collection, onSnapshot, orderBy, query, type Unsubscribe } from 'firebase/firestore'
import { readSetting, writeSetting } from '@/services/storage/local'
import {
  BALANCE_MODES,
  TTL_DAYS,
  UNIT_SYSTEMS,
  useSettingsStore,
  type BalanceMode,
  type TtlDays,
  type UnitSystem,
} from '@/stores/settings'
import {
  CALIBRATION_KEY,
  clearCalibration,
  parseCalibration,
  readCalibration,
  writeCalibration,
} from '@/services/calibration'
import { authUser } from './auth'
import {
  db,
  escribirConfig,
  escribirLast,
  guardarItem,
  leerConfig,
  listarItems,
  uid,
  type CloudCol,
  type CloudConfig,
  type CloudItem,
} from './store'
import { marcarConfirmado, marcarPendiente, marcarSincronizado } from './sync'

export { borrarItem } from './store'

/**
 * Motor de sincronización (fase 4) — **REGLA DEL AUTOR (18/12/2026):
 * NO se pierde NADA de lo local**:
 *
 * 1. Por artículo manda el `updatedAt` más nuevo: lo local solo se
 *    sustituye si lo remoto es MÁS nuevo, y **solo ese artículo**.
 * 2. Un ausente en la nube **nunca borra** lo local: se sube.
 * 3. Primer arranque: la nube vacía se llena desde lo local (cero
 *    pérdida) y los ids locales se conservan (id del documento = id
 *    local → el mapeo es trivial).
 * 4. Error de red: no se toca nada en local; la cola de Firestore ya
 *    retoma la operación al volver la conexión.
 *
 * Sin sesión o sin backend configurado no hace nada: la app sigue
 * siendo100 % local.
 */

/** Listas locales: las claves de `localStorage` por tipo de guardado. */
type ListaKey = 'analisis' | 'comparaciones' | 'experimentos' | 'comparativas' | 'matching'

/** Origen de cada lista local: a qué colección de la nube sube. */
const ORIGENES: { col: CloudCol; clave: ListaKey; tipo: string }[] = [
  { col: 'analisis', clave: 'analisis', tipo: 'analisis' },
  { col: 'analisis', clave: 'comparaciones', tipo: 'comparacion' },
  { col: 'experimentacion', clave: 'experimentos', tipo: 'experimento' },
  { col: 'experimentacion', clave: 'comparativas', tipo: 'comparacion' },
  { col: 'igualacion', clave: 'matching', tipo: 'igualacion' },
]

/** Un artículo local: id y fecha siempre; el resto, campos del codec. */
type ItemLocal = { id: string; at: string; updatedAt?: string; [campo: string]: unknown }

function leerLista(clave: ListaKey): ItemLocal[] {
  const raw = readSetting(clave)
  if (!raw) return []
  try {
    const arr: unknown = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as ItemLocal[]) : []
  } catch {
    // lista corrupta: se ignora (nunca se pisa lo que hay)
    return []
  }
}

function escribirLista(clave: ListaKey, items: ItemLocal[]): void {
  writeSetting(clave, JSON.stringify(items))
}

/** ¿A qué lista local va un documento que llega de la nube? */
function claveDe(col: CloudCol, tipo: unknown, origin: unknown): ListaKey {
  if (col === 'analisis') return tipo === 'comparacion' ? 'comparaciones' : 'analisis'
  if (col === 'experimentacion') {
    if (origin === 'personalizacion') return 'experimentos'
    return tipo === 'comparacion' ? 'comparativas' : 'experimentos'
  }
  if (col === 'igualacion') return 'matching'
  return 'experimentos'
}

/** A qué colección sube un artículo local (Directa → personalizacion). */
function colDe(item: ItemLocal, porDefecto: CloudCol): CloudCol {
  return item.origin === 'personalizacion' ? 'personalizacion' : porDefecto
}

/**
 * Sube un artículo local a la nube (id local = id del documento). Sin
 * sesión o sin backend no hace nada: lo local queda como estaba.
 */
export async function subirItem(col: CloudCol, item: ItemLocal): Promise<void> {
  if (!authUser.value) return
  marcarPendiente()
  try {
    // el codec local garantiza `name` y `payload`; el tipo es laxo porque
    // las listas traen todos los campos del codec
    await guardarItem(col, item.id, item as unknown as CloudItem)
  } catch {
    // sin red la promesa no rechaza: se queda esperando y la cola del SDK
    // la confirma al volver. Si es un error real (permiso, dato inválido)
    // se descuenta igual para no dejar el contador clavado en «pendiente»
  } finally {
    marcarConfirmado()
  }
}

/**
 * Sube todo lo local que aún no esté en la nube (primer arranque y
 * guardados hechos sin conexión). Nunca baja ni borra nada.
 */
export async function subirPendientes(): Promise<void> {
  if (!authUser.value) return
  const destinos = new Map<CloudCol, { items: ItemLocal[]; tipo: string }>()
  for (const o of ORIGENES) {
    for (const crudo of leerLista(o.clave)) {
      const item: ItemLocal = { ...crudo, tipo: crudo.tipo ?? o.tipo }
      const col = colDe(item, o.col)
      const grupo = destinos.get(col) ?? { items: [], tipo: o.tipo }
      grupo.items.push(item)
      destinos.set(col, grupo)
    }
  }
  // se lanzan TODAS juntas y se esperan juntas: sin red la primera no
  // terminaría nunca y el resto se quedaría sin entrar en la cola
  const cola: Promise<void>[] = []
  for (const [col, grupo] of destinos) {
    let nubeIds: Set<string>
    try {
      nubeIds = new Set((await listarItems(col)).map((f) => f.id))
    } catch {
      continue // sin red y sin caché: se intentará al volver (evento online)
    }
    for (const item of grupo.items) {
      if (!nubeIds.has(item.id)) cola.push(subirItem(col, item))
    }
  }
  await Promise.allSettled(cola)
}

/** Aplica un documento remoto a su lista local por la regla del updatedAt. */
function aplicarRemoto(col: CloudCol, id: string, datos: Record<string, unknown>): void {
  const remoto = { id, ...datos } as ItemLocal
  const clave = claveDe(col, datos.tipo, datos.origin)
  const lista = leerLista(clave)
  const i = lista.findIndex((x) => x.id === id)
  if (i === -1) {
    // no existía localmente: se añade (regla 2: nada local se borra)
    escribirLista(clave, [remoto, ...lista])
    return
  }
  const local = lista[i] as ItemLocal
  if ((remoto.updatedAt ?? '') <= (local.updatedAt ?? '')) return // local igual o más nuevo
  lista[i] = remoto
  escribirLista(clave, lista)
}

/* ------------------------------ ajustes ------------------------------ */

/** Marca local de cuándo tocamos la config (para el cruce local↔nube). */
const CFG_AT = 'swinglab.sync.configAt'

/** true mientras se aplica la config remota: corta el eco de subida. */
let bajandoCfg = false

/** Unidades, modo de balance, caducidad y calibración: los ajustes. */
export async function subirConfig(parcial: Record<string, unknown>): Promise<void> {
  if (!authUser.value || bajandoCfg) return
  try {
    await escribirConfig(parcial as Omit<CloudConfig, 'updatedAt'>)
    writeSetting(CFG_AT, new Date().toISOString())
  } catch {
    // sin red o sin permiso: intacto; la cola lo retoma
  }
}

/** La config tal y como está hoy en este dispositivo. */
function configLocal(): Record<string, unknown> {
  const s = useSettingsStore()
  return {
    units: s.units,
    balanceMode: s.balance,
    ttlDias: s.ttlDias,
    calibration: readCalibration(),
  }
}

/**
 * Baja la config de la nube si es más nueva que la nuestra; si la nube
 * está vacía (primer arranque) o es más vieja, sube la nuestra. Nunca
 * pisa lo local sin comparar fechas.
 */
export async function bajarConfig(): Promise<void> {
  if (!authUser.value) return
  let nube: CloudConfig | null
  try {
    nube = await leerConfig()
  } catch {
    return // sin red: se intentará en la próxima sincronización
  }
  if (!nube) {
    await subirConfig(configLocal())
    return
  }
  const mio = readSetting(CFG_AT) ?? ''
  if ((nube.updatedAt ?? '') <= mio) return // local igual o más nuevo
  bajandoCfg = true
  try {
    const s = useSettingsStore()
    if (nube.units && (UNIT_SYSTEMS as readonly string[]).includes(nube.units)) {
      s.setUnits(nube.units as UnitSystem)
    }
    if (nube.balanceMode && (BALANCE_MODES as readonly string[]).includes(nube.balanceMode)) {
      s.setBalance(nube.balanceMode as BalanceMode)
    }
    if (
      typeof nube.ttlDias === 'number' &&
      (TTL_DAYS as readonly number[]).includes(nube.ttlDias)
    ) {
      s.setTtlDias(nube.ttlDias as TtlDays)
    }
    if ('calibration' in nube) {
      const bruto = nube.calibration ? JSON.stringify(nube.calibration) : ''
      if (bruto !== (readSetting(CALIBRATION_KEY) ?? '')) {
        const parsed = bruto ? parseCalibration(bruto) : null
        if (parsed) writeCalibration(parsed)
        else if (bruto === '') clearCalibration()
      }
    }
    writeSetting(CFG_AT, nube.updatedAt ?? new Date().toISOString())
  } finally {
    // se libera tras drenar los watchers: si algo cambió de verdad, la
    // subida de eco es la última y converge (mismos valores)
    setTimeout(() => {
      bajandoCfg = false
    }, 0)
  }
}

/* --------------------------- último estado --------------------------- */

/** Dónde se guarda en local el «último» de cada vista. */
const LAST_LOCAL: Record<string, string> = {
  analysis: 'swinglab.analysis.last',
  experiment: 'swinglab.experiment.last',
  matching: 'swinglab.matching.last',
  inverse: 'swinglab.inverse.last',
}

/** Marca local de cuándo se escribió el último (para el cruce). */
function lastAt(kind: string): string {
  return `swinglab.sync.lastAt.${kind}`
}

/** true mientras se aplica un «último» remoto: corta el eco de subida. */

/** Sube el último estado de una vista y apunta su momento. */
export async function subirUltimo(kind: string, payload: string): Promise<void> {
  if (!authUser.value) return
  try {
    const momento = new Date().toISOString()
    await escribirLast(kind, payload, momento)
    writeSetting(lastAt(kind), momento)
  } catch {
    // sin red o sin permiso: intacto; la cola lo retoma
  }
}

/** Baja un «último» remoto si es más nuevo que el nuestro. */
function aplicarLast(kind: string, datos: Record<string, unknown>): void {
  const clave = LAST_LOCAL[kind]
  const payload = typeof datos.payload === 'string' ? datos.payload : null
  if (!clave || !payload) return
  const momento = typeof datos.updatedAt === 'string' ? datos.updatedAt : ''
  if (momento <= (readSetting(lastAt(kind)) ?? '')) return
  // solo se toca el localStorage: nada dispara aquí otra subida, así que
  // no hay bucle (el eco lo corta la comparación de fechas)
  writeSetting(clave, payload)
  writeSetting(lastAt(kind), momento)
}

/**
 * Arranca los listeners de todas las colecciones y sube lo pendiente.
 * Devuelve la función que los cierra (al cerrar sesión).
 */
export function arrancarSync(): () => void {
  const cierres: Unsubscribe[] = []
  void bajarConfig()
  for (const col of [
    'analisis',
    'experimentacion',
    'igualacion',
    'personalizacion',
  ] as CloudCol[]) {
    try {
      const q = query(collection(db(), 'users', uid(), col), orderBy('at', 'desc'))
      cierres.push(
        onSnapshot(q, (snap) => {
          for (const d of snap.docs) aplicarRemoto(col, d.id, d.data() as Record<string, unknown>)
          if (!snap.empty) marcarSincronizado()
        }),
      )
    } catch {
      // sin backend configurado: la app se queda en local
    }
  }
  try {
    cierres.push(
      onSnapshot(query(collection(db(), 'users', uid(), 'last')), (snap) => {
        for (const d of snap.docs) aplicarLast(d.id, d.data() as Record<string, unknown>)
      }),
    )
  } catch {
    // sin backend configurado: la app se queda en local
  }
  void subirPendientes()
  return () => cierres.forEach((c) => c())
}
