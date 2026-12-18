import type { CloudCol } from './store'

/**
 * Cola de subida perezosa (fase 4): el SDK de Firestore entra en el bundle
 * SOLO cuando hay algo que subir. Los almacenes locales llaman a esto tras
 * cada guardado y no cargan nada si no hay sesión.
 *
 * Cualquier fallo (sin backend configurado, sin red, sin permiso) se traga:
 * lo local ya está escrito antes de llegar aquí, así que **nunca se pierde
 * nada**; la cola de Firestore retoma la operación cuando vuelva la red.
 */

function cargar(fn: (m: typeof import('./syncEngine')) => Promise<void>): void {
  void import('./syncEngine').then(fn).catch(() => {
    /* sin backend o sin red: nada que hacer, lo local manda */
  })
}

/** Sube un artículo local a su colección (`tipo` lo etiqueta en la nube). */
export function subirNube(col: CloudCol, item: unknown, tipo?: string): void {
  cargar(async (m) => {
    await m.subirItem(col, { ...(item as object), ...(tipo ? { tipo } : {}) } as never)
  })
}

/** Sube un cambio de ajustes (unidades · balance · caducidad · calibración). */
export function subirConfig(parcial: Record<string, unknown>): void {
  cargar(async (m) => {
    await m.subirConfig(parcial)
  })
}

/** Borra un artículo de la nube (la fila ya se quitó de local). */
export function borrarNube(col: CloudCol, id: string): void {
  cargar(async (m) => {
    await m.borrarItem(col, id)
  })
}

/** Sube el «último» de una vista (`last/{kind}`). */
export function subirUltimo(kind: string, payload: string): void {
  cargar(async (m) => {
    await m.subirUltimo(kind, payload)
  })
}
