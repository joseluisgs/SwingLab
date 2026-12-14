/**
 * Catálogo TWU: `public/data/twu.json`, generado por `npm run twu:sync`
 * (scripts/twu-sync.mjs) y desplegado por **nuestro** hosting.
 *
 * El navegador nunca habla con racquetfinder.com: el rastreo lo hace el
 * script (y el cron de GitHub Actions). Aquí solo se descarga nuestro
 * propio fichero — 84-103 KB en gzip, sin CORS y sin WAF
 * (docs/estudio-twu/22-FUENTES-DATOS-RACQUETFINDER.md).
 *
 * TWU publica **todo encordado** («Strung Weight», banco RDC), así que la
 * conversión a nuestro estado pasa por `sanitizeSpec` con
 * `{ encordado: true }`: peso −18 g, SW −28,8 y balance por paralelogramo.
 */
import { normalize, sanitizeSpec, type RacquetEntry, type TwuExtras } from '@/services/racqix'

/** Ficha tal cual la escribe `scripts/twu-sync.mjs` (encordada). */
export interface TwuRacquet {
  slug: string
  pcode: string | null
  brand: string
  model: string
  /** 0 = sin año en el nombre = modelo actual. */
  year: number
  name: string
  /** gramos encordados */
  weightG: number | null
  /** puntos firmados (HL positivo, HH negativo) */
  balancePts: number | null
  /** mm desde la empuñadura, encordado */
  balanceMm: number | null
  swingweight: number | null
  ra: number | null
  headSizeIn2: number | null
  lengthIn: number | null
  beamMm: number | null
  stringPattern: string | null
  mainSkip: string | null
  tension: string | null
  composition: string | null
  powerLevel: string | null
  tipShaft: string | null
}

export interface TwuCatalog {
  /** p. ej. «2026-12-13»: la fecha del volcado. */
  version: string
  generatedAt: string
  count: number
  racquets: TwuRacquet[]
}

const TWU_URL = '/data/twu.json'

/** Ficha utilizable: identidad completa y peso numérico (o nulo). */
function valida(raw: unknown): raw is TwuRacquet {
  const t = raw as TwuRacquet | null
  return (
    !!t &&
    typeof t.slug === 'string' &&
    typeof t.name === 'string' &&
    typeof t.brand === 'string' &&
    typeof t.model === 'string' &&
    (t.weightG === null || typeof t.weightG === 'number')
  )
}

/** Descarga el volcado desde nuestro propio hosting. */
export async function fetchTwuCatalog(): Promise<TwuCatalog> {
  const res = await fetch(TWU_URL)
  if (!res.ok) throw new Error(`catálogo TWU: HTTP ${res.status}`)
  const body = (await res.json()) as Partial<TwuCatalog>
  const racquets = (Array.isArray(body.racquets) ? body.racquets : []).filter(valida)
  if (racquets.length === 0) throw new Error('catálogo TWU vacío')
  return {
    version: typeof body.version === 'string' ? body.version : '',
    generatedAt: typeof body.generatedAt === 'string' ? body.generatedAt : '',
    count: racquets.length,
    racquets,
  }
}

/**
 * Perfil del marco en tres puntos: punta · ancho · garganta (en mm).
 *
 * TWU lo publica en dos campos separados: `Tip/Shaft` («24.5mm / 23.0mm»)
 * y `Beam Width` («26.5mm»). Aquí se combinan en un solo array
 * `[punta, ancho, garganta]`. `null` si falta cualquiera de los tres.
 */
function beamProfile(t: TwuRacquet): readonly [number, number, number] | null {
  if (t.beamMm === null || !t.tipShaft) return null
  const m = t.tipShaft.match(/([\d.]+)\s*mm\s*\/\s*([\d.]+)\s*mm/i)
  if (!m) return null
  const tip = Number(m[1])
  const shaft = Number(m[2])
  if (!Number.isFinite(tip) || !Number.isFinite(shaft)) return null
  return [tip, t.beamMm, shaft]
}

/** Extra de TWU presente en la ficha fusionada (nulo si falta el dato). */
function extras(t: TwuRacquet): TwuExtras {
  return {
    lengthIn: t.lengthIn ?? null,
    beamMm: t.beamMm ?? null,
    beamProfileMm: beamProfile(t),
    composition: t.composition ?? null,
    powerLevel: t.powerLevel ?? null,
    mainSkip: t.mainSkip ?? null,
    tension: t.tension ?? null,
    tipShaft: t.tipShaft ?? null,
    balancePts: t.balancePts ?? null,
    yearTwu: t.year || undefined,
  }
}

/**
 * Ficha TWU → ficha nuestra: identidad de TWU, magnitudes **ya convertidas
 * a sin encordar**. `null` si no hay peso (5 de 2731 fichas).
 */
export function toTwuEntry(t: TwuRacquet): RacquetEntry | null {
  if (t.weightG === null) return null
  const spec = sanitizeSpec(t.weightG, t.balanceMm, t.swingweight, { encordado: true })
  return {
    slug: t.slug,
    brand: t.brand,
    model: t.model,
    year: t.year,
    weightG: spec.weightG,
    swingweight: spec.swingweight,
    ra: t.ra,
    balanceMm: spec.balanceMm,
    headSizeIn2: t.headSizeIn2,
    stringPattern: t.stringPattern,
    origen: 'twu',
    twu: extras(t),
  }
}

/** «Yonex Ezone 100» = «yonex ezone 100» (mismo criterio que el buscador). */
export function twuKey(brand: string, model: string): string {
  return normalize(`${brand} ${model}`)
}
