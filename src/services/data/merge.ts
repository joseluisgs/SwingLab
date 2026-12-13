/**
 * Fusión de las dos fuentes en un único catálogo canónico.
 *
 * Principios (docs/estudio-twu/22-FUENTES-DATOS-RACQUETFINDER.md, §10):
 *
 * - **identidad de Racqix**: slug, modelo, año y foto no se tocan (el CDN
 *   de Racqix funciona; el de TWU da 404 en los modelos actuales);
 * - **magnitudes de TWU si hay pareja**: su SW es una medición real de
 *   banco RDC en el 100 % de las fichas (Racqix: ~8 % utilizable tras
 *   sanear), y si TWU no publica algún dato se queda el de Racqix;
 * - **TWU-only entra también**: las fichas de TWU sin pareja en Racqix
 *   (modelos antiguos, marcas ausentes) se añaden al catálogo con su slug
 *   `twu-…` y el marcador de «sin foto» que ya existe en la app.
 */
import type { RacquetEntry } from '@/services/racqix'
import { buildTwuIndex, findTwuMatch } from './match'
import { toTwuEntry, type TwuRacquet } from './twu'

/**
 * Catálogo Racqix + fichas TWU → catálogo de la app.
 *
 * `origen` queda en `'twu'` para las fichas cuyas magnitudes vienen del
 * banco de Tennis Warehouse (badge «TWU · banco RDC»).
 */
export function mergeWithTwu(
  racqix: readonly RacquetEntry[],
  twu: readonly TwuRacquet[],
): RacquetEntry[] {
  if (twu.length === 0) return [...racqix]

  const index = buildTwuIndex(twu)
  const usados = new Set<string>()
  const fusión: RacquetEntry[] = racqix.map((e) => {
    const t = findTwuMatch(index, e)
    if (!t) return e
    const w = toTwuEntry(t)
    // sin peso en TWU (5 de 2731) → se queda la ficha de Racqix tal cual
    if (!w) return e
    usados.add(t.slug)
    return {
      ...e,
      weightG: w.weightG,
      balanceMm: w.balanceMm ?? e.balanceMm,
      swingweight: w.swingweight ?? e.swingweight,
      ra: w.ra ?? e.ra,
      headSizeIn2: w.headSizeIn2 ?? e.headSizeIn2,
      stringPattern: w.stringPattern ?? e.stringPattern,
      origen: 'twu' as const,
      twu: w.twu,
    }
  })

  // las fichas de TWU sin pareja: al final del catálogo, sin romper el orden
  for (const t of twu) {
    if (usados.has(t.slug)) continue
    const w = toTwuEntry(t)
    if (!w) continue
    // doble seguridad: no repetir slug (182 fichas de TWU van sin pcode)
    if (fusión.some((e) => e.slug === w.slug)) continue
    fusión.push(w)
  }

  return fusión
}
