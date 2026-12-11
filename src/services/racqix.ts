/**
 * Catálogo de raquetas Racqix (datos reales).
 *
 * La app NUNCA habla con racqix.com directamente: pide `/api/racqix/...`,
 * que en producción resuelve el proxy de `netlify.toml` y en local el proxy
 * de Vite (`vite.config.ts`). Así el fetch es siempre de mismo origen y no
 * hay CORS (ver docs/ESTUDIO-VIABILIDAD-RACQIX.md).
 *
 * Solo se usan los 10 campos que necesitan los formularios: los resúmenes
 * de texto y las listas de jugadores (el grueso del megabyte) no se bajan.
 */

import { deltaSw } from '@/services/physics/swingweight'
import { COMPONENT_DEFAULT, COMPONENT_POSITION } from '@/services/analysis/schema'

export interface RacquetEntry {
  slug: string
  brand: string
  model: string
  year: number
  /** Peso sin encordar, en gramos (como el formulario). */
  weightG: number
  /** kg·cm² — nulo en ~45 % de los modelos. */
  swingweight: number | null
  /** Rigidez RA. */
  ra: number | null
  /** Balance desde la empuñadura, en milímetros (el formulario usa cm). */
  balanceMm: number | null
  /** in². */
  headSizeIn2: number | null
  /** «16x19». */
  stringPattern: string | null
}

export interface RacquetCatalog {
  /** p. ej. «2026.1». */
  version: string
  /** p. ej. «2026-07-04». */
  updatedAt: string
  racquets: RacquetEntry[]
}

/**
 * Identidad de la raqueta elegida en el buscador: lo mínimo para poder
 * volver a pintar su foto y su nombre. **Viaja dentro del análisis** (como
 * `given` o `catalog`) para que la selección **no se borre** al generar el
 * informe, al recargar o al compartirlo por QR (petición del autor,
 * 11/12/2026).
 */
export interface RacquetRef {
  slug: string
  brand: string
  model: string
  year: number
}

/** Extrae la identidad de una ficha del catálogo. */
export function racquetRefOf(entry: RacquetEntry): RacquetRef {
  return { slug: entry.slug, brand: entry.brand, model: entry.model, year: entry.year }
}

const CATALOG_URL = '/api/racqix/racquets?mode=minimal'

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/* ----------------------- sanidad de los datos ----------------------- */

/**
 * SW publicado por el catálogo → **SW usable en nuestro estado** (sin
 * encordar, que es como arranca el formulario).
 *
 * Medido sobre las 1301 fichas (11/12/2026):
 *
 * - **577 de 715 (81 %) traen SW = 320 exacto** repartidos en **48 pesos
 *   distintos** (de 255 a 315 g): es un **relleno**, no una medición;
 * - de las 138 restantes, **78** traen SW de encordar con peso de fábrica
 *   (p. ej. SW 320 con 300 g) — el caso que detectó el autor;
 * - **42** son físicamente imposibles para su peso (SW 312 con 255 g…);
 * - solo **18** son pares coherentes (6 sin encordar, 12 encordados).
 *
 * Regla (propuesta **a**, elegida por el autor el 11/12/2026):
 *
 * 1. `sw − peso` fuera de **[−20, +30]** → **sin SW**: que lo estime el
 *    motor (badge «Estimado»). Aquí cae el 320 de relleno de las raquetas
 *    ligeras y los datos imposibles;
 * 2. `sw − peso` **> +8** → el SW viene **encordado** y el peso no: se le
 *    descuentan las cuerdas con **nuestra propia fórmula**
 *    (`deltaSw(18 g, 50 cm)` = **28,8 kg·cm²**) → 320 − 28,8 = **291,2**;
 * 3. el resto → se queda tal cual.
 *
 * Comprobación: la ficha de la tienda da SW 315 encordado y
 * **315 − 28,8 = 286,2** = exactamente la base de nuestro motor.
 *
 * **Todo sigue siendo editable a mano** (sale de `catalog` y pasa a
 * «Introducido»), así que quien desconfíe del número lo corrige.
 */
export function sanitizeSw(weightG: number, sw: number | null): number | null {
  if (sw === null || !Number.isFinite(sw)) return null
  const d = sw - weightG
  if (d < -20 || d > 30) return null
  if (d > 8) {
    const cuerdas = deltaSw(COMPONENT_DEFAULT.stringWeightG, COMPONENT_POSITION.stringWeightG)
    return Math.round((sw - cuerdas) * 10) / 10
  }
  return sw
}

/** Convierte un objeto crudo del API en una entrada; `null` si no es usable. */
export function toEntry(raw: Record<string, unknown>): RacquetEntry | null {
  const slug = typeof raw.slug === 'string' ? raw.slug : ''
  const weightG = num(raw.weight)
  if (!slug || weightG === null) return null
  const year = Number(raw.year)
  return {
    slug,
    brand: typeof raw.brand === 'string' ? raw.brand : '',
    model: typeof raw.model === 'string' ? raw.model : '',
    year: Number.isFinite(year) ? year : 0,
    weightG,
    swingweight: sanitizeSw(weightG, num(raw.swingweight)),
    ra: num(raw.ra),
    balanceMm: num(raw.balance_mm),
    headSizeIn2: num(raw.head_size),
    stringPattern: typeof raw.string_pattern === 'string' ? raw.string_pattern : null,
  }
}

/** Descarga y recorta el catálogo completo (una sola llamada). */
export async function fetchCatalog(): Promise<RacquetCatalog> {
  const res = await fetch(CATALOG_URL)
  if (!res.ok) throw new Error(`catálogo racqix: HTTP ${res.status}`)
  const body = (await res.json()) as {
    dataset_version?: unknown
    last_updated?: unknown
    racquets?: unknown
  }
  const racquets = (Array.isArray(body.racquets) ? body.racquets : [])
    .map((r) => toEntry(r as Record<string, unknown>))
    .filter((r): r is RacquetEntry => r !== null)
  if (racquets.length === 0) throw new Error('catálogo racqix vacío')
  return {
    version: typeof body.dataset_version === 'string' ? body.dataset_version : '',
    updatedAt: typeof body.last_updated === 'string' ? body.last_updated : '',
    racquets,
  }
}

/** Minúsculas y sin acentos: «Yonex Ezone» = «yonex ezone». */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/* --------------------------- fotos (opción A) --------------------------- */

/**
 * URL de la foto de una raqueta en el CDN de Racqix (§11 del estudio):
 * `https://img.racqix.com/racquets/<marca>/<año>/<fichero>.webp`.
 *
 * El fichero no es único: en unas es el `slug` y en otras
 * `<marca>-<año>-<modelo>`. Se prueban las **dos candidatas** (medido:
 * 36/40 = 90 %); donde falten, **sin foto** — nunca un hueco roto.
 */
export function racquetImageUrl(entry: RacquetRef, variant: 'slug' | 'brand-year-model'): string {
  const brand = normalize(entry.brand).replace(/\s+/g, '-')
  const file =
    variant === 'slug'
      ? normalize(entry.slug)
      : normalize(`${entry.brand}-${entry.year}-${entry.model}`).replace(/\s+/g, '-')
  return `https://img.racqix.com/racquets/${brand}/${entry.year}/${file}.webp`
}

/** Las dos candidatas, en orden de probabilidad (slug primero). */
export function racquetImageCandidates(entry: RacquetRef): string[] {
  return [racquetImageUrl(entry, 'slug'), racquetImageUrl(entry, 'brand-year-model')]
}

/**
 * Texto de búsqueda precargado por raqueta (marca + modelo + slug + año).
 * Se calcula UNA vez al cargar el catálogo, no en cada tecla — a esta escala
 * (1301 raquetas) una búsqueda lineal tarda < 1 ms y no compensa un índice
 * invertido; esto elimina el único coste real (normalizar).
 */
export function buildIndex(list: readonly RacquetEntry[]): string[] {
  return list.map((r) => normalize(`${r.brand} ${r.model} ${r.slug} ${r.year}`))
}

/**
 * Búsqueda local: TODOS los términos deben aparecer en el texto de la
 * raqueta (búsqueda por tokens, tolerante a acentos y mayúsculas).
 * `index` es el que devuelve `buildIndex` (opcional por comodidad en tests).
 */
export function searchRacquets(
  list: readonly RacquetEntry[],
  query: string,
  limit = 20,
  index?: readonly string[],
): RacquetEntry[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  const out: RacquetEntry[] = []
  for (let i = 0; i < list.length; i++) {
    const r = list[i]
    if (!r) continue
    const hay = index ? (index[i] ?? '') : normalize(`${r.brand} ${r.model} ${r.slug} ${r.year}`)
    if (terms.every((t) => hay.includes(t))) {
      out.push(r)
      if (out.length >= limit) break
    }
  }
  return out
}
