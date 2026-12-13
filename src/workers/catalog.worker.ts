/**
 * Worker de fusión de catálogos (hilo secundario).
 *
 * Recibe las dos fuentes y devuelve el catálogo fusionado. El cruce cuesta
 * ~100 ms con los datos reales, así que aquí no se congela la interfaz
 * (ver `services/data/fusion.ts`).
 */
import { mergeWithTwu } from '@/services/data/merge'
import type { RacquetEntry } from '@/services/racqix'
import type { TwuRacquet } from '@/services/data/twu'

interface Peticion {
  id: number
  racqix: RacquetEntry[]
  twu: TwuRacquet[]
}

self.onmessage = (e: MessageEvent<Peticion>) => {
  const { id, racqix, twu } = e.data
  const merged = mergeWithTwu(racqix, twu)
  self.postMessage({ id, merged })
}
