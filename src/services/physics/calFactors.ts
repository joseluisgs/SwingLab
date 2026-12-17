import { ref } from 'vue'
import type { CalFactors } from '@/services/calibration'

/**
 * Factores de calibración que aplica la física (tarea 5, entrega 2).
 *
 * Módulo **hoja**: la física importa esto y `calibration.ts` publica aquí
 * lo que haya guardado — así no hay ciclo de imports (`calibration` sí
 * importa la física para calcular el teórico con las funciones en crudo).
 *
 * Es un `ref` de Vue **a propósito**: al activar o desactivar la
 * calibración, cualquier `computed` que toque la física (informes,
 * diagramas, el motor de igualación) se recalcula solo y el técnico ve
 * el cambio en el acto.
 *
 * Sin publicar nada (tests, o app sin calibrar) el factor es 1: modelo
 * teórico puro.
 */
const activos = ref<CalFactors | null>(null)

/** Publica los factores vigentes (los llama `calibration` al leer/escribir). */
export function setCalFactors(f: CalFactors | null): void {
  activos.value = f
}

/** Factor × de una magnitud; 1 = sin corrección. */
export function calFactor(mag: 'balance' | 'sw' | 'tw'): number {
  const a = activos.value
  if (!a) return 1
  const k = mag === 'tw' ? a.tw : a[mag]
  return k ?? 1
}
