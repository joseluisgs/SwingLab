import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'

/**
 * Envoltorio de los payloads que viven en una URL (QR, enlace compartido).
 *
 * **Formato**: `z.` + base64url(deflate(JSON)). `fflate` (deflate)
 * aprieta bastante más que el `lz-string` de antes, así que el enlace se
 * parte a la mitad o menos — p. ej. un lote de 4 raquetas de ~956 a ~450
 * caracteres (medido). El prefijo `.` marca el formato: el alfabeto de lo
 * anterior no contenía puntos, así que un payload ajeno ni siquiera se
 * llega a interpretar.
 *
 * **Sin red de compatibilidad** (decisión del autor, 17/12/2026: «la app
 * no está en producción, no habrá enlaces antiguos… todo funciona con lo
 * nuevo»): solo se lee este formato. Un payload de otra versión o
 * corrupto devuelve `null`.
 *
 * Este módulo solo empaqueta y desempaqueta **JSON**: la validación de
 * forma y contenido la hace cada codec de vista (`analysis`, `experiment`,
 * `matching`), que es quien sabe qué es un informe válido.
 */

/** Prefijo del formato (marca de versión: otro prefijo = otro formato). */
const PREFIX = 'z.'

/** Texto → base64url (alfabeto seguro para URL, sin relleno). */
function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i] as number)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** base64url → bytes, o `null` si el texto no es base64 válido. */
function fromBase64Url(text: string): Uint8Array | null {
  try {
    const pad = '='.repeat((4 - (text.length % 4)) % 4)
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/') + pad)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

/** Serializa un valor para vivir dentro de una URL. */
export function packJson(value: unknown): string {
  const bytes = deflateSync(strToU8(JSON.stringify(value)), { level: 6 })
  return PREFIX + toBase64Url(bytes)
}

/**
 * Lee un payload de URL y devuelve el JSON ya parseado, o `null` si no
 * decodifica: un QR corrupto, manipulado o de otro formato nunca llega a
 * la validación de la vista como «dato raro».
 */
export function unpackJson(payload: string): unknown | null {
  if (!payload || !payload.startsWith(PREFIX)) return null
  try {
    const bytes = fromBase64Url(payload.slice(PREFIX.length))
    if (!bytes) return null
    return JSON.parse(strFromU8(inflateSync(bytes)))
  } catch {
    return null
  }
}
