import { ref } from 'vue'

/**
 * Estado de la sincronización remota (fases 4 y 5 del plan): qué hay en
 * la nube, cuándo se actualizó por última vez y si ahora mismo hay red.
 *
 * La zona «Mi cuenta» enseña lo primero; el chip de la cabecera usa lo
 * segundo y lo tercero. Todo es local al módulo: sin sesión o sin
 * backend configurado los valores no se mueven y la app sigue en local.
 */
export type SyncEstado = 'sin-datos' | 'pendiente' | 'actualizado'

export const syncEstado = ref<{ estado: SyncEstado; momento: string | null }>({
  estado: 'sin-datos',
  momento: null,
})

/** Escrituras que han salido y todavía no ha confirmado el servidor. */
export const pendientes = ref(0)

/** Hay subida pendiente de volcar (operaciones en cola). */
export function marcarPendiente(): void {
  pendientes.value += 1
  syncEstado.value = { estado: 'pendiente', momento: syncEstado.value.momento }
}

/** El servidor confirmó una escritura de la cola. */
export function marcarConfirmado(): void {
  if (pendientes.value === 0) return
  pendientes.value -= 1
  if (pendientes.value === 0) marcarSincronizado()
}

/** La nube y lo local están igual: se apunta el momento (por defecto, ahora). */
export function marcarSincronizado(momento: string = new Date().toISOString()): void {
  // el contador NO se toca aquí: solo lo mueven marcarPendiente y
  // marcarConfirmado, así que nunca se pierde una escritura a medias
  syncEstado.value = { estado: 'actualizado', momento }
}

/* --------------------------------- red --------------------------------- */

/** ¿Hay red ahora mismo? El chip de la cabecera la pinta. */
export const conexion = ref<'online' | 'offline'>('online')

let escuchandoRed = false
let alVolver: (() => void) | null = null

/**
 * Escucha `online`/`offline` del navegador. `onBack` se ejecuta al volver
 * la red (para reintentar la cola de subida). Se llama desde App.vue.
 */
export function startConexion(onBack?: () => void): void {
  if (escuchandoRed || typeof window === 'undefined') return
  escuchandoRed = true
  alVolver = onBack ?? null
  const pintar = (): void => {
    conexion.value = navigator.onLine === false ? 'offline' : 'online'
  }
  const volver = (): void => {
    pintar()
    alVolver?.()
  }
  window.addEventListener('online', volver)
  window.addEventListener('offline', pintar)
  pintar()
}

/**
 * Estado que ve Firestore de verdad (fase 6): `navigator.onLine` solo
 * dice que hay interfaz, no que haya internet — con Wi‑Fi a un portal de
 * pago sigue diciendo «conectado» y el servidor no responde. Los
 * listeners llaman a esto con el resultado real de sus operaciones.
 */
export function marcarConexion(estado: 'online' | 'offline'): void {
  if (conexion.value !== estado) conexion.value = estado
}
