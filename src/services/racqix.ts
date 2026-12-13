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
import { COMPONENT_DEFAULT, COMPONENT_POSITION, WEIGHT_RULE } from '@/services/analysis/schema'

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
  /**
   * Procedencia de las magnitudes físicas. `twu` = racquetfinder.com
   * (banco RDC de Tennis Warehouse); ausente o `racqix` = la API.
   * Sirve para el badge de la ficha y la línea de procedencia del informe.
   */
  origen?: 'racqix' | 'twu'
  /** Campos que solo publica racquetfinder.com (TWU). */
  twu?: TwuExtras
}

/** Lo que TWU publica y Racqix no (todo encordado, ver `sanitizeSpec`). */
export interface TwuExtras {
  /** pulgadas (27, 27.25…). */
  lengthIn: number | null
  beamMm: number | null
  composition: string | null
  powerLevel: string | null
  mainSkip: string | null
  tension: string | null
  tipShaft: string | null
  /** Balance en puntos tal cual lo publica TWU (HL positivo, HH negativo). */
  balancePts: number | null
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
  /**
   * Nombre visible completo (marca + modelo + variante del slug, p. ej.
   * «Babolat Pure Drive VS»). Opcional: los enlaces antiguos no lo traen y
   * entonces se pinta `brand + model`.
   */
  name?: string
  /**
   * De dónde salió la ficha: `twu` cuando las medidas vienen del volcado
   * de banco (racquetfinder.com). Opcional: los análisis guardados antes
   * del 13/12/2026 no lo traen y entonces no se pinta el badge.
   */
  origen?: 'racqix' | 'twu'
}

/** Extrae la identidad de una ficha del catálogo. */
export function racquetRefOf(entry: RacquetEntry): RacquetRef {
  return {
    slug: entry.slug,
    brand: entry.brand,
    model: entry.model,
    year: entry.year,
    name: displayName(entry),
    origen: entry.origen,
  }
}

const CATALOG_URL = '/api/racqix/racquets?mode=minimal'

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/* ----------------------- sanidad de los datos ----------------------- */

/** Resultado de sanear una ficha: los tres números que usa el formulario. */
export interface SanitizedSpec {
  weightG: number
  balanceMm: number | null
  swingweight: number | null
}

/**
 * Ficha publicada por el catálogo → **ficha en nuestro estado** (sin
 * encordar, que es como arranca el formulario).
 *
 * Medido sobre las 1301 fichas (11/12/2026): 715 traen SW, de las cuales
 *
 * - **577 (81 %) son SW = 320 exacto** repartidos en **48 pesos distintos**:
 *   es un **relleno**, no una medición;
 * - **78** traen SW de encordar con peso de fábrica (320 con 300 g);
 * - **12** traen **la pareja entera encordada** (317 g + SW 320);
 * - **42** son físicamente imposibles para su peso;
 * - solo **18** son pares coherentes (6 sin encordar, 12 encordados ya
 *   contados).
 *
 * Regla (propuesta **a**, elegida por el autor el 11/12/2026), sobre
 * `d = sw − peso`:
 *
 * 1. `d` fuera de **[−20, +30]** → **sin SW** (que lo estime el motor,
 *    badge «Estimado»): aquí cae el relleno y lo imposible;
 * 2. **+8 < d ≤ +30** → SW de encordar con peso de fábrica → **−28,8**
 *    (`deltaSw(18 g, 50 cm)`) → 320 − 28,8 = **291,2**; peso y balance no
 *    se tocan (ya están sin encordar);
 * 3. **−8 < d ≤ +8** → **pareja entera encordada** → se le quitan las
 *    cuerdas a los tres: peso **−18 g**, SW **−28,8** y balance por
 *    paralelogramo `bal' = (W·bal − 18·500) / (W − 18)` mm →
 *    317 g/330 mm/320 → **299 g/319,8 mm/291,2**;
 * 4. el resto (`d ≤ −8`) → pareja sin encordar: **tal cual**.
 *
 * Comprobación: la ficha de la tienda da 318 g y 33,0 cm encordados y
 * **(318·330 − 18·500)/300 = 319,8 mm** = el 32,0 cm que publica sin
 * encordar; y **315 − 28,8 = 286,2** = la base de nuestro motor.
 *
 * **Todo sigue siendo editable a mano** (sale de `catalog` y pasa a
 * «Introducido»), así que quien desconfíe del número lo corrige.
 *
 * `opts.encordado` = **la fuente garantiza que la pareja va encordada**
 * (es el caso de TWU: su campo se llama «Strung Weight» y su banco mide con
 * cuerdas). Entonces no hace falta inferir nada: se le quitan las cuerdas a
 * los tres siempre (regla 3). Sin esa pista, sanear datos de TWU con las
 * reglas 1 y 2 habría anulado el SW de **627 de 2731 fichas** y habría
 * dejado el peso 18 g encordado en otras **835** (medido 13/12/2026).
 */
export function sanitizeSpec(
  weightG: number,
  balanceMm: number | null,
  sw: number | null,
  opts: { encordado?: boolean } = {},
): SanitizedSpec {
  const valido = sw !== null && Number.isFinite(sw)
  const fuera: SanitizedSpec = { weightG, balanceMm, swingweight: valido ? sw : null }

  const m = COMPONENT_DEFAULT.stringWeightG
  const xMm = COMPONENT_POSITION.stringWeightG * 10

  // fuente que garantiza la pareja encordada: quitar cuerdas a los tres
  // (aunque no publique SW: el peso y el balance también van encordados)
  if (opts.encordado) {
    const sinCuerdas = weightG - m
    if (sinCuerdas < WEIGHT_RULE.min) return fuera
    const bal =
      balanceMm !== null && sinCuerdas > 0
        ? Math.round(((weightG * balanceMm - m * xMm) / sinCuerdas) * 10) / 10
        : balanceMm
    const swSinCuerdas = valido
      ? Math.round((sw - deltaSw(m, COMPONENT_POSITION.stringWeightG)) * 10) / 10
      : null
    return { weightG: sinCuerdas, balanceMm: bal, swingweight: swSinCuerdas }
  }

  if (!valido) return fuera

  const d = sw - weightG
  // relleno o dato imposible: mejor sin SW
  if (d < -20 || d > 30) return { ...fuera, swingweight: null }

  const swSinCuerdas = Math.round((sw - deltaSw(m, COMPONENT_POSITION.stringWeightG)) * 10) / 10

  // SW de encordar con peso de fábrica: solo baja el SW
  if (d > 8) return { ...fuera, swingweight: swSinCuerdas }

  // pareja entera encordada: quitar las cuerdas a los tres
  if (d > -8) {
    const sinCuerdas = weightG - m
    // Si quitar las cuerdas deja el marco por debajo del mínimo de la app,
    // la ficha no es una pareja encordada de adulta (medido con el catálogo
    // real, 12/12/2026: la junior B-Fly de 155 g habría salido a 137 g y
    // con un balance de 196,8 mm, ambos fuera de rango) → se queda tal cual.
    if (sinCuerdas < WEIGHT_RULE.min) return fuera
    const bal =
      balanceMm !== null && sinCuerdas > 0
        ? Math.round(((weightG * balanceMm - m * xMm) / sinCuerdas) * 10) / 10
        : balanceMm
    return { weightG: sinCuerdas, balanceMm: bal, swingweight: swSinCuerdas }
  }

  return fuera
}

/** Convierte un objeto crudo del API en una entrada; `null` si no es usable. */
export function toEntry(raw: Record<string, unknown>): RacquetEntry | null {
  const slug = typeof raw.slug === 'string' ? raw.slug : ''
  const weightG = num(raw.weight)
  if (!slug || weightG === null) return null
  const year = Number(raw.year)
  const spec = sanitizeSpec(weightG, num(raw.balance_mm), num(raw.swingweight))
  return {
    slug,
    brand: typeof raw.brand === 'string' ? raw.brand : '',
    model: typeof raw.model === 'string' ? raw.model : '',
    year: Number.isFinite(year) ? year : 0,
    weightG: spec.weightG,
    swingweight: spec.swingweight,
    ra: num(raw.ra),
    balanceMm: spec.balanceMm,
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

/* --------------------- nombre visible (variante) --------------------- */

/** «gt» → «GT», «plus» → «Plus», «a» → «A»: los trozos cortos van en mayúsculas. */
function variantCase(token: string): string {
  return token.length <= 2 ? token.toUpperCase() : token[0]!.toUpperCase() + token.slice(1)
}

/**
 * La **variante que solo está en el `slug`**: el modelo de la API viene
 * incompleto en el 91 % de las fichas (medido: 1186 de 1301), así que la
 * pantalla salía con varias «Babolat Pure Drive» idénticas.
 *
 * Regla (propuesta a, 11/12/2026): se quedan los trozos del `slug` que **no
 * explican ni la marca, ni el modelo, ni un campo conocido** (año, tamaño de
 * cabeza, peso, patrón) — esos números **ya se muestran en la línea de
 * specs**, así que no hacen falta en el nombre. Se aplica **ficha a ficha**,
 * no con una lista global de palabras prohibidas, y **si no queda nada, no
 * se inventa nada**.
 *
 * - `babolat-pure-drive-vs-2019` (model «Pure Drive») → **VS**
 * - `babolat-aero-pro-drive-gt-plus-2010` (model «Aero») → **Pro Drive GT Plus**
 * - `babolat-pure-drive-98-2025` (cabeza 98) → **nada** (el 98 ya se ve)
 */
export function variantOf(entry: RacquetEntry): string {
  // El slug de las fichas que vienen solo de TWU es un identificador
  // interno («twu-yez100»), no una variante: de ahí no se saca nada.
  if (entry.slug.startsWith('twu-')) return ''

  const conocidos = new Set<string>()
  const anadir = (texto: string): void => {
    for (const t of normalize(texto)
      .split(/[^a-z0-9]+/)
      .filter(Boolean))
      conocidos.add(t)
  }
  anadir(entry.brand)
  anadir(entry.model)
  anadir(String(entry.year))
  if (entry.headSizeIn2 !== null) {
    anadir(String(entry.headSizeIn2))
    anadir('in')
  }
  if (entry.weightG) {
    anadir(String(entry.weightG))
    anadir('g')
  }
  if (entry.stringPattern) anadir(entry.stringPattern.replace(/[x×*]/g, ' '))

  return normalize(entry.slug)
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !conocidos.has(t))
    .map(variantCase)
    .join(' ')
}

/** Nombre visible: marca + modelo + variante (si la hay). */
export function displayName(entry: RacquetEntry): string {
  const base = `${entry.brand} ${entry.model}`.trim()
  const variante = variantOf(entry)
  return variante ? `${base} ${variante}` : base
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
 *
 * **Orden** (no por orden del catálogo):
 *
 * 0. primero las fichas con **identidad y foto de Racqix**; las que solo
 *    vienen de TWU (`twu-…`) van detrás aunque su modelo encaje mejor —
 *    medido: con «ezone 100» salían 18 seguidas de TWU y la de Racqix la 19;
 * 1. el modelo empieza por lo buscado («pure drive» → «Pure Drive»);
 * 2. el modelo contiene todos los términos;
 * 3. solo el slug (la variante que el modelo no trae).
 *
 * A igualdad se conserva el orden del catálogo. `index` es el que devuelve
 * `buildIndex` (opcional por comodidad en tests).
 */
export function searchRacquets(
  list: readonly RacquetEntry[],
  query: string,
  limit = 20,
  index?: readonly string[],
): RacquetEntry[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  const out: { entry: RacquetEntry; score: number; pos: number; prio: number }[] = []
  for (let i = 0; i < list.length; i++) {
    const r = list[i]
    if (!r) continue
    const hay = index ? (index[i] ?? '') : normalize(`${r.brand} ${r.model} ${r.slug} ${r.year}`)
    if (!terms.every((t) => hay.includes(t))) continue
    out.push({ entry: r, score: rankScore(r, terms), pos: i, prio: esTwuSolo(r) ? 1 : 0 })
  }
  out.sort((a, b) => a.prio - b.prio || a.score - b.score || a.pos - b.pos)
  return out.slice(0, limit).map((x) => x.entry)
}

/** Ficha que entra sola desde TWU: sin contrapartida en Racqix (sin foto). */
function esTwuSolo(entry: RacquetEntry): boolean {
  return entry.slug.startsWith('twu-')
}

/** Puntuación de relevancia: 0 modelo exacto/prefijo · 1 modelo · 2 solo slug. */
function rankScore(entry: RacquetEntry, terms: string[]): number {
  const modelo = normalize(entry.model)
  const frase = terms.join(' ')
  if (modelo === frase || modelo.startsWith(frase)) return 0
  if (terms.every((t) => modelo.includes(t))) return 1
  return 2
}
