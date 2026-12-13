/**
 * Fusión de las dos fuentes **fuera del hilo principal**.
 *
 * Medido con datos reales (13/12/2026): cruzar 1264 fichas de Racqix con
 * 2731 de TWU cuesta **~100 ms** — si se hace en el hilo principal, la
 * interfaz se congela justo al abrir. El worker se crea una vez y se
 * reutiliza; si el entorno no lo admite (tests, navegador antiguo), se
 * fusiona en el sitio: mismo resultado, un poco más de pausa.
 *
 * Vite convierte `new Worker(new URL(…))` en un fichero con hash, así que
 * entra en el build sin configuración extra.
 */
import { toRaw } from 'vue'
import { mergeWithTwu } from './merge'
import type { RacquetEntry } from '@/services/racqix'
import type { TwuRacquet } from './twu'

export interface FusionInput {
  racqix: readonly RacquetEntry[]
  twu: readonly TwuRacquet[]
}

interface Peticion extends FusionInput {
  id: number
}
interface Respuesta {
  id: number
  merged: RacquetEntry[]
}

let worker: Worker | null = null
let pendiente = 0
const esperas = new Map<number, (r: RacquetEntry[]) => void>()

/**
 * Des-enreda los proxies de Vue: `postMessage` usa *structured clone*, que
 * **no admite proxies** (`DataCloneError`) — medido en el navegador: sin
 * esto, el catálogo entero fallaba al fusionar y la búsqueda quedaba vacía.
 * `toRaw` devuelve el objeto original (el mismo si ya era plano).
 */
function crudo<T>(lista: readonly T[]): T[] {
  return lista.map((e) => toRaw(e))
}

function crearWorker(): Worker | null {
  try {
    const w = new Worker(new URL('../../workers/catalog.worker.ts', import.meta.url), {
      type: 'module',
    })
    w.onmessage = (e: MessageEvent<Respuesta>) => {
      const r = esperas.get(e.data.id)
      if (r) {
        esperas.delete(e.data.id)
        r(e.data.merged)
      }
    }
    w.onerror = () => {
      // si el worker falla, se cae a la fusión en el sitio
      w.terminate()
      worker = null
    }
    return w
  } catch {
    return null
  }
}

/**
 * Catálogo fusionado. Usa el worker si existe; si no, fusiona aquí.
 * Nunca lanza: un fallo inesperado devuelve Racqix sin TWU antes que
 * dejar la pantalla vacía.
 */
export async function fusionar(input: FusionInput): Promise<RacquetEntry[]> {
  if (input.twu.length === 0) return [...input.racqix]
  if (typeof Worker === 'undefined') return mergeWithTwu(input.racqix, input.twu)

  if (!worker) worker = crearWorker()
  if (!worker) return mergeWithTwu(input.racqix, input.twu)

  const id = ++pendiente
  return new Promise<RacquetEntry[]>((resolve) => {
    const limite = setTimeout(() => {
      if (esperas.has(id)) {
        esperas.delete(id)
        resolve(mergeWithTwu(input.racqix, input.twu))
      }
    }, 3000)
    esperas.set(id, (merged) => {
      clearTimeout(limite)
      resolve(merged)
    })
    const mensaje: Peticion = {
      id,
      racqix: crudo(input.racqix),
      twu: crudo(input.twu),
    }
    try {
      worker?.postMessage(mensaje)
    } catch {
      // no se pudo enviar (p. ej. algo no clonable): se fusiona aquí mismo
      esperas.delete(id)
      clearTimeout(limite)
      resolve(mergeWithTwu(input.racqix, input.twu))
    }
  })
}
