import { removeSetting } from '@/services/storage/local'
import { backendConfigured } from '@/services/backend/session'

/**
 * «Borrar todo lo de este navegador»: el arranque de cero real.
 *
 * Borra **lo de la nube primero y lo local después**: así la
 * sincronización no vuelve a bajar nada de lo recién borrado, y si la nube
 * falla **no se toca lo local** (nada se pierde a medias; el aviso lo dice
 * y se puede volver a intentar).
 *
 * Se conservan las **preferencias**: tema, idioma y los ajustes de cálculo
 * (unidades, modo de balance, caducidad, calibración), más el catálogo de
 * raquetas descargado. Se borra todo lo demás: listas de guardados,
 * comparativas, últimos estados, el aviso de primera visita y las claves
 * viejas que pudieran quedar de versiones anteriores.
 */

/** Claves de datos que se borran (nunca tema ni idioma). */
const CLAVES_DATO: readonly string[] = [
  // listas y últimos estados
  'swinglab.analysis.saved',
  'swinglab.analysis.comparisons',
  'swinglab.analysis.last',
  'swinglab.experiment.saved',
  'swinglab.experiment.comparisons',
  'swinglab.experiment.last',
  'swinglab.inverse.last',
  'swinglab.matching.saved',
  'swinglab.matching.last',
  // aviso de primera visita: como recién instalado
  'sl-notice-ack',
  // claves de versiones anteriores (por si quedó alguna sin migrar)
  'analisis',
  'comparaciones',
  'experimentos',
  'comparativas',
  'matching',
]

/** Resultado del borrado: para el aviso en pantalla. */
export interface WipeResult {
  /** Claves quitadas de `localStorage`. */
  local: number
  /** Documentos quitados de la nube (0 si no hay sesión). */
  nube: number
}

/**
 * Ejecuta el borrado completo.
 *
 * Sin sesión no hay nube que borrar: se limpia solo lo local y se devuelve
 * `nube: 0`. Si la nube falla, se lanza el error **sin haber tocado nada**
 * y la UI lo traduce.
 */
export async function borrarTodo(): Promise<WipeResult> {
  let nube = 0
  // el SDK de Firestore entra aquí, con import perezoso: sin
  // configuración de backend (la realidad desplegada) no se descarga
  // nada y Configuración no arrastra los 533 kB del módulo de nube
  if (backendConfigured()) {
    const { borrarTodoNube, haySesion } = await import('@/services/backend/store')
    if (haySesion()) {
      // primero la nube: si falla, se corta aquí y lo local sigue intacto
      nube = await borrarTodoNube()
    }
  }
  let local = 0
  for (const key of CLAVES_DATO) {
    if (localStorage.getItem(key) === null) continue
    removeSetting(key)
    local++
  }
  return { local, nube }
}
