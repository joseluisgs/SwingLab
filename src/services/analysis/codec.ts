import { packJson, unpackJson } from '@/services/codec'
import { ANALYSIS_VERSION, type AnalysisInput } from './schema'
import { validateInput } from './validate'

/**
 * Codec del informe — convierte un análisis en un texto corto y seguro para
 * vivir dentro de una URL (QR, enlace compartido) y lo devuelve validado.
 *
 * El empaquetado es el envoltorio común (`services/codec.ts`): deflate +
 * base64url con prefijo `z.`, que adelgaza bastante el enlace. Al
 * decodificar se valida TODO: un QR corrupto, manipulado o de otra
 * versión devuelve `null` y la vista pinta el error, nunca un informe
 * inventado.
 */

/** Serializa el análisis para la URL (sin envolver: la versión va dentro). */
export function encodeAnalysis(input: AnalysisInput): string {
  return packJson(input)
}

/** Parsea y valida un payload. Devuelve `null` si no es fiable. */
export function decodeAnalysis(payload: string): AnalysisInput | null {
  if (!payload || payload.length > 4096) return null
  try {
    const data = unpackJson(payload)
    if (!data || typeof data !== 'object' || (data as AnalysisInput).v !== ANALYSIS_VERSION) {
      return null
    }
    const input = data as AnalysisInput
    if (validateInput(input).length > 0) return null
    return input
  } catch {
    return null
  }
}

/** URL absoluta del informe: `<origin>/analisis?d=<payload>`. */
export function analysisUrl(input: AnalysisInput, origin: string): string {
  return `${origin}/analisis?d=${encodeAnalysis(input)}`
}

/** Lee el payload del parámetro `d` de una URL cualquiera. */
export function payloadFromSearch(search: string): string | null {
  const params = new URLSearchParams(search)
  return params.get('d')
}
