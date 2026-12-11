import { normalizePattern } from '@/services/analysis/validate'
import type { AnalysisInput, FieldId } from '@/services/analysis/schema'
import { racquetRefOf, type RacquetEntry } from '@/services/racqix'

/**
 * Rellena la ficha del formulario al elegir una raqueta del catálogo Racqix.
 *
 * Reglas (decisiones del autor, 11/12/2026):
 *
 *  · **solo lo que el catálogo trae**: lo ausente no se inventa (longitud,
 *    puño y componentes siguen por defecto con su badge);
 *  · **SW solo si lo trae** (55 % de los modelos); si no, el motor lo
 *    estimará con su badge «Estimado»;
 *  · cada campo rellenado se apunta en `catalog` para el badge
 *    **«Del catálogo»**; si el usuario lo cambia a mano después, pasa a
 *    «Introducido» (lo hace el formulario);
 *  · **todo es editable**: esto es un punto de partida, no un candado.
 *
 * Devuelve el parche (parcial) para mezclar con el input actual.
 */
export function racquetPatch(entry: RacquetEntry): Partial<AnalysisInput> {
  const patch: Partial<AnalysisInput> = {}
  const catalog: FieldId[] = []

  patch.weightG = entry.weightG
  catalog.push('weightG')

  if (entry.balanceMm !== null) {
    patch.balanceMm = entry.balanceMm
    catalog.push('balanceMm')
  }
  if (entry.headSizeIn2 !== null) {
    patch.headIn2 = entry.headSizeIn2
    catalog.push('headIn2')
  }
  if (entry.stringPattern) {
    patch.pattern = normalizePattern(entry.stringPattern)
    catalog.push('pattern')
  }
  if (entry.ra !== null) {
    patch.ra = entry.ra
    catalog.push('ra')
  }
  if (entry.swingweight !== null) {
    patch.sw = entry.swingweight
    catalog.push('sw')
  }

  patch.catalog = catalog
  // La identidad viaja con el dato: así la elección no se borra al generar
  // el informe, al recargar o al compartirlo (marca · modelo · año).
  patch.racquet = racquetRefOf(entry)
  return patch
}

/**
 * Mezcla un parche de catálogo en el input actual **sin pisar lo que el
 * usuario haya tecleado a mano** (`given`): su dato manda; el del catálogo
 * solo entra si el campo no estaba introducido. Devuelve el input nuevo.
 */
export function pickRacquet(current: AnalysisInput, entry: RacquetEntry): AnalysisInput {
  const patch = racquetPatch(entry)
  const given = current.given ?? []
  const safe: Record<string, unknown> = {}
  const catalog = new Set<string>(current.catalog ?? [])

  for (const key of Object.keys(patch)) {
    // `catalog` es la lista de procedencia y `racquet` es la identidad: ni
    // uno ni otro son campos con badge, se tratan aparte.
    if (key === 'catalog' || key === 'racquet') continue
    if (given.includes(key as FieldId)) continue // lo tecleó él: no se toca
    const value = (patch as Record<string, unknown>)[key]
    if (value !== undefined) safe[key] = value
    catalog.add(key)
  }

  // Elegir una raqueta siempre la deja marcada (aunque solo rellene una
  // parte de la ficha): es la selección actual.
  safe.racquet = patch.racquet

  return { ...current, ...safe, catalog: [...catalog] } as AnalysisInput
}
