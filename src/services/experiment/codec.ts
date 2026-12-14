import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { validateInput } from '@/services/analysis/validate'
import { EXPERIMENT_VERSION, normalizeWeights, type ExperimentInput } from './schema'

/**
 * Codec de la experimentación — convierte un experimento (datos básicos +
 * pesos colocados) en un texto corto y seguro para vivir dentro de una URL
 * (QR, enlace compartido) y lo devuelve validado.
 *
 * Mismo mecanismo que el informe de análisis (`analysis/codec.ts`): `lz-string`
 * con alfabeto seguro para URL. Al decodificar se valida TODO — la raqueta con
 * los datos básicos **y** cada peso, recortado a sus rangos—; un QR corrupto,
 * manipulado o de otra versión devuelve `null` y la vista pinta el error,
 * nunca un experimento inventado.
 *
 * Los pesos viajan **tal y como los colocó el usuario** (masa, posición y
 * lateral), así que al escanear el QR aparecen donde y como los puso.
 */

/** Serializa el experimento para la URL (sin envolver: la versión va dentro). */
export function encodeExperiment(input: ExperimentInput): string {
  return compressToEncodedURIComponent(JSON.stringify(input))
}

/** Parsea y valida un payload. Devuelve `null` si no es fiable. */
export function decodeExperiment(payload: string): ExperimentInput | null {
  if (!payload || payload.length > 8192) return null
  try {
    const json = decompressFromEncodedURIComponent(payload)
    if (!json) return null
    return parseExperiment(JSON.parse(json))
  } catch {
    return null
  }
}

/**
 * Valida un experimento **ya parseado** (el JSON de un payload o un lado
 * de la comparativa A/B, que viaja sin comprimir dentro de `?c=`).
 *
 * Compartido por el codec y por `experiment/comparison.ts`, para que los dos
 * camios exijan lo mismo: versión correcta, datos básicos sin errores y
 * pesos recortados a sus rangos.
 */
export function parseExperiment(value: unknown): ExperimentInput | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Partial<ExperimentInput>
  if (data.v !== EXPERIMENT_VERSION) return null
  if (!data.base || typeof data.base !== 'object') return null
  if (validateInput(data.base).length > 0) return null
  const weights = Array.isArray(data.weights) ? normalizeWeights(data.weights) : []
  return { v: EXPERIMENT_VERSION, base: data.base, weights }
}

/** URL absoluta del experimento: `<origin>/experimentacion?e=<payload>`. */
export function experimentUrl(input: ExperimentInput, origin: string): string {
  return `${origin}/experimentacion?e=${encodeExperiment(input)}`
}

/** Lee el payload del parámetro `e` de una URL cualquiera. */
export function payloadFromSearch(search: string): string | null {
  const params = new URLSearchParams(search)
  return params.get('e')
}
