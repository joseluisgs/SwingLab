import { ref } from 'vue'
import { collection, onSnapshot, orderBy, query, type Unsubscribe } from 'firebase/firestore'
import { readSetting, removeSetting, writeSetting } from '@/services/storage/local'
import { decodeAnalysis } from '@/services/analysis/codec'
import { decodeExperiment } from '@/services/experiment/codec'
import { parseMatching } from '@/services/matching/matchingStore'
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
import {
  db,
  escribirConfig,
  escribirLast,
  guardarItem,
  haySesion,
  leerConfig,
  listarItems,
  uid,
  type CloudCol,
  type CloudConfig,
  type CloudItem,
} from './store'
import { marcarConexion, marcarConfirmado, marcarPendiente, marcarSincronizado } from './sync'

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

/**
 * Listas locales: las claves REALES de `localStorage`, las mismas que leen
 * las vistas. Antes de la fase 6 este motor usaba claves propias sin
 * prefijo (`analisis`, `comparaciones`…) y lo que bajaba de la nube
 * acababa en listas que nadie leía: la nube decía «actualizado» y las
 * secciones salían vacías.
 */
type ListaKey =
  | 'swinglab.analysis.saved'
  | 'swinglab.analysis.comparisons'
  | 'swinglab.experiment.saved'
  | 'swinglab.experiment.comparisons'
  | 'swinglab.matching.saved'

/** Origen de cada lista local: a qué colección de la nube sube. */
const ORIGENES: { col: CloudCol; clave: ListaKey; tipo: string }[] = [
  { col: 'analisis', clave: 'swinglab.analysis.saved', tipo: 'analisis' },
  { col: 'analisis', clave: 'swinglab.analysis.comparisons', tipo: 'comparacion' },
  { col: 'experimentacion', clave: 'swinglab.experiment.saved', tipo: 'experimento' },
  { col: 'experimentacion', clave: 'swinglab.experiment.comparisons', tipo: 'comparacion' },
  { col: 'igualacion', clave: 'swinglab.matching.saved', tipo: 'igualacion' },
]

/** Un artículo local: id y fecha siempre; el resto, campos del codec. */
type ItemLocal = { id: string; at: string; updatedAt?: string; [campo: string]: unknown }

function leerLista(clave: string): ItemLocal[] {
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

/**
 * Contador que sube cada vez que cambia una lista local: las pantallas
 * (la zona de «Mi cuenta», por ejemplo) lo miran para repintar cuando
 * baja algo de la nube o se borra un artículo.
 */
export const syncTick = ref(0)

function escribirLista(clave: string, items: ItemLocal[]): void {
  writeSetting(clave, JSON.stringify(items))
  syncTick.value += 1
}

/**
 * Claves antiguas (fase 4–5, sin prefijo) → clave real. Lo que hubiera
 * ahí se fusiona por id en la lista que sí leen las vistas y la clave
 * vieja se borra: nada local se pierde.
 */
const CLAVES_VIEJAS: { vieja: string; nueva: ListaKey }[] = [
  { vieja: 'analisis', nueva: 'swinglab.analysis.saved' },
  { vieja: 'comparaciones', nueva: 'swinglab.analysis.comparisons' },
  { vieja: 'experimentos', nueva: 'swinglab.experiment.saved' },
  { vieja: 'comparativas', nueva: 'swinglab.experiment.comparisons' },
  { vieja: 'matching', nueva: 'swinglab.matching.saved' },
]

/** Fusiona las claves viejas en las reales y depura lo que no abre. */
function migrarClavesViejas(): void {
  for (const { vieja, nueva } of CLAVES_VIEJAS) {
    const antiguas = leerLista(vieja)
    if (antiguas.length === 0) continue
    const merge = leerLista(nueva)
    for (const item of antiguas) {
      const i = merge.findIndex((x) => x.id === item.id)
      if (i === -1) {
        merge.push(item)
        continue
      }
      const actual = merge[i]
      if (actual && (item.updatedAt ?? '') > (actual.updatedAt ?? '')) merge[i] = item
    }
    merge.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
    escribirLista(nueva, merge)
    removeSetting(vieja)
  }
  depurarListas()
}

/**
 * Quita de las listas lo que esta versión no sabe abrir: es el mismo
 * criterio que aplican las vistas al leer, así el almacenamiento coincide
 * siempre con lo que se ve (ninguna entrada muerta a la que luego llegue
 * un guardado nuevo la reescribiría). Lo que se quita sigue en la nube:
 * aquí solo se toca lo local.
 */
function depurarListas(): void {
  for (const o of ORIGENES) {
    const items = leerLista(o.clave)
    const validos = items.filter((i) => abrible(o.col, o.tipo, i))
    if (validos.length !== items.length) escribirLista(o.clave, validos)
  }
}

/**
 * ¿Sabe ESTA versión de la app abrir el artículo? Se usa tanto al bajar
 * de la nube como al subir: una lista local jamás contiene algo que las
 * vistas van a descartar (eso era lo que hacía que «dice que hay cosas»
 * con las secciones vacías). El documento que no abre se ignora, no se
 * borra: sigue en la nube para la versión que lo entienda.
 */
function abrible(col: CloudCol, tipo: unknown, datos: Record<string, unknown>): boolean {
  if (typeof datos.name !== 'string' || !datos.name) return false
  const texto = (campo: string): string =>
    typeof datos[campo] === 'string' ? (datos[campo] as string) : ''
  if (tipo === 'comparacion') {
    // una pareja sin sus dos lados no es una pareja (mismo criterio que
    // los lectores de las vistas)
    const a = texto('a')
    const b = texto('b')
    if (!a || !b) return false
    return col === 'analisis'
      ? decodeAnalysis(a) !== null && decodeAnalysis(b) !== null
      : decodeExperiment(a) !== null && decodeExperiment(b) !== null
  }
  const payload = texto('payload')
  if (col === 'igualacion') return parseMatching(payload) !== null
  if (col === 'analisis') return decodeAnalysis(payload) !== null
  // experimentación y personalización: el experimento suelto
  return decodeExperiment(payload) !== null
}

/** ¿A qué lista local va un documento que llega de la nube? */
function claveDe(col: CloudCol, tipo: unknown): ListaKey {
  if (col === 'analisis') {
    return tipo === 'comparacion' ? 'swinglab.analysis.comparisons' : 'swinglab.analysis.saved'
  }
  if (col === 'igualacion') return 'swinglab.matching.saved'
  // experimentación y personalización comparten lista local: la Directa
  // guarda con `origin` pero en el mismo almacén de experimentos
  if (tipo === 'comparacion') return 'swinglab.experiment.comparisons'
  return 'swinglab.experiment.saved'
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
  if (!haySesion()) return
  marcarPendiente()
  try {
    // el codec local garantiza `name` y `payload`; el tipo es laxo porque
    // las listas traen todos los campos del codec
    await guardarItem(col, item.id, item as unknown as CloudItem)
    // el servidor la confirmó: hay red de verdad
    marcarConexion('online')
    marcarConfirmado()
  } catch (e) {
    // `unavailable` = el servidor no responde aunque el navegador diga que
    // hay conexión: se queda CONTADA (el chip avisa) hasta que entre
    if ((e as { code?: string } | null)?.code === 'unavailable') {
      marcarConexion('offline')
      return
    }
    // error real (permiso, dato inválido): se descuenta para no dejar el
    // contador clavado en «pendiente» — esto no lo va a arreglar la red
    marcarConfirmado()
  }
}

/**
 * Sube todo lo local que aún no esté en la nube (primer arranque y
 * guardados hechos sin conexión). Nunca baja ni borra nada.
 */
export async function subirPendientes(): Promise<void> {
  if (!haySesion()) return
  migrarClavesViejas()
  const destinos = new Map<CloudCol, { items: ItemLocal[]; tipo: string }>()
  for (const o of ORIGENES) {
    for (const crudo of leerLista(o.clave)) {
      const item: ItemLocal = { ...crudo, tipo: crudo.tipo ?? o.tipo }
      const col = colDe(item, o.col)
      if (!abrible(col, item.tipo, item)) continue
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
  if (!abrible(col, datos.tipo, datos)) return
  const remoto = { id, ...datos } as ItemLocal
  const clave = claveDe(col, datos.tipo)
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
  if (!haySesion() || bajandoCfg) return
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
  if (!haySesion()) return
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
  if (!haySesion()) return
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
  migrarClavesViejas()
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
        onSnapshot(
          q,
          // sin esto, cuando los datos ya están en la caché el servidor
          // no vuelve a notificar y jamás sabríamos que hay red
          { includeMetadataChanges: true },
          (snap) => {
            const delServidor = !snap.metadata.fromCache
            if (delServidor) {
              marcarConexion('online')
              if (!snap.empty) marcarSincronizado()
            }
            for (const d of snap.docs) aplicarRemoto(col, d.id, d.data() as Record<string, unknown>)
          },
          (err) => {
            // `unavailable` = sin respuesta del servidor (red sin internet)
            if (err.code === 'unavailable') marcarConexion('offline')
          },
        ),
      )
    } catch {
      // sin backend configurado: la app se queda en local
    }
  }
  try {
    cierres.push(
      onSnapshot(
        query(collection(db(), 'users', uid(), 'last')),
        { includeMetadataChanges: true },
        (snap) => {
          // la caché también se aplica (restaura el estado sin red); solo
          // el snapshot del servidor prueba que hay conexión
          if (!snap.metadata.fromCache) marcarConexion('online')
          for (const d of snap.docs) aplicarLast(d.id, d.data() as Record<string, unknown>)
        },
        (err) => {
          if (err.code === 'unavailable') marcarConexion('offline')
        },
      ),
    )
  } catch {
    // sin backend configurado: la app se queda en local
  }
  void subirPendientes()
  return () => cierres.forEach((c) => c())
}
