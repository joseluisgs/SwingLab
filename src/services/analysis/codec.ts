import { decompressFromEncodedURIComponent, compressToEncodedURIComponent } from 'lz-string'
import { ANALYSIS_VERSION, type AnalysisInput } from './schema'
import { validateInput } from './validate'

/**
 * Codec del informe — convierte un análisis en un texto corto y seguro para
 * vivir dentro de una URL (QR, enlace compartido) y lo devuelve validado.
 *
 * `lz-string` ya era dependencia de la app; su alfabeto es seguro para URL.
 * Al decodificar se valida TODO: un QR corrupto, manipulado o de otra
 * versión devuelve `null` y la vista pinta el error, nunca un informe
 * inventado.
 */

/** Serializa el análisis para la URL (sin envolver: la versión va dentro). */
export function encodeAnalysis(input: AnalysisInput): string {
  return compressToEncodedURIComponent(JSON.stringify(input))
}

/** Parsea y valida un payload. Devuelve `null` si no es fiable. */
export function decodeAnalysis(payload: string): AnalysisInput | null {
  if (!payload || payload.length > 4096) return null
  try {
    const json = decompressFromEncodedURIComponent(payload)
    if (!json) return null
    const data = JSON.parse(json) as AnalysisInput
    if (!data || typeof data !== 'object' || data.v !== ANALYSIS_VERSION) return null
    if (validateInput(data).length > 0) return null
    return data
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
