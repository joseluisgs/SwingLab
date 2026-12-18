import { ref } from 'vue'

/**
 * Estado de la sincronización remota (fase 4 del plan): qué hay en la
 * nube y cuándo se actualizó por última vez. La zona «Mi cuenta» lo
 * enseña; mientras no exista subida (hoy), el estado es `sin-datos`.
 */
export type SyncEstado = 'sin-datos' | 'pendiente' | 'actualizado'

export const syncEstado = ref<{ estado: SyncEstado; momento: string | null }>({
  estado: 'sin-datos',
  momento: null,
})

/** Hay subida pendiente de volcar (operaciones en cola). */
export function marcarPendiente(): void {
  syncEstado.value = { estado: 'pendiente', momento: syncEstado.value.momento }
}

/** La nube y lo local están igual: se apunta el momento (por defecto, ahora). */
export function marcarSincronizado(momento: string = new Date().toISOString()): void {
  syncEstado.value = { estado: 'actualizado', momento }
}
