import { packJson, unpackJson } from '@/services/codec'
import { defaultConfig, parseMatching } from './matchingStore'
import type { MatchingSaved, SavedConfig } from './matchingStore'

/**
 * Codec del matching — el informe de `/igualacion` que vive en su URL
 * (`?m=`): el QR y «Copiar enlace» abren la pantalla con el lote y la
 * configuración tal y como se compartieron (T9).
 *
 * Dos piezas, además del envoltorio común (`services/codec.ts`, deflate +
 * base64url):
 *
 *  · **config por omisión** — todo campo igual al default (`defaultConfig`)
 *    no viaja; quien recibe lo rellena. Con 14 campos, el ahorro es
 *    considerable en un payload corto;
 *  · **números redondeados** a 3 decimales: los datos no tienen más
 *    precisión (g con paso 0,1; cm con 0,01) y así no viajan los restos
 *    de coma flotante (`31.999999999999996`).
 *
 * Al final, el snapshot pasa por `parseMatching` (el mismo validador que
 * el «último» de la pantalla): forma completa o `null`. Un enlace roto o
 * manipulado nunca pinta un lote inventado.
 */

/** Redondea todo número del árbol a 3 decimales. */
function roundNums(value: unknown): unknown {
  if (typeof value === 'number') return Math.round(value * 1000) / 1000
  if (Array.isArray(value)) return value.map(roundNums)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = roundNums(v)
    return out
  }
  return value
}

/** Solo los campos de configuración distintos del default. */
function slimConfig(config: SavedConfig): Partial<SavedConfig> {
  const def = defaultConfig()
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(def) as (keyof SavedConfig)[]) {
    const a: unknown = config[key]
    const b: unknown = def[key]
    const same =
      Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : a === b
    if (!same) out[key] = a
  }
  return out as Partial<SavedConfig>
}

/** Serializa el snapshot para la URL. */
export function encodeMatching(snap: MatchingSaved): string {
  return packJson(
    roundNums({ at: snap.at, racquets: snap.racquets, config: slimConfig(snap.config) }),
  )
}

/** Parsea y valida `?m=`. Devuelve `null` si no es fiable. */
export function decodeMatching(payload: string): MatchingSaved | null {
  if (!payload || payload.length > 8192) return null
  const value = unpackJson(payload)
  if (!value || typeof value !== 'object') return null
  const data = value as { at?: unknown; racquets?: unknown; config?: unknown }
  if (typeof data.at !== 'string' || Number.isNaN(Date.parse(data.at))) return null
  if (!Array.isArray(data.racquets)) return null
  const cfg = data.config && typeof data.config === 'object' ? data.config : {}
  return parseMatching(
    JSON.stringify({
      at: data.at,
      racquets: data.racquets,
      config: { ...defaultConfig(), ...cfg },
    }),
  )
}

/** URL absoluta del informe: `<origin>/igualacion?m=<payload>`. */
export function matchingUrl(snap: MatchingSaved, origin: string): string {
  return `${origin}/igualacion?m=${encodeMatching(snap)}`
}

/** Lee el payload del parámetro `m` de una URL cualquiera. */
export function matchingPayloadFromSearch(search: string): string | null {
  return new URLSearchParams(search).get('m')
}
