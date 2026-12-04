/**
 * Acceso seguro a `localStorage`.
 *
 * La app es 100 % cliente, pero los stores se importan también en Vitest con
 * entorno Node, donde `localStorage` no existe. Nunca debe explotar.
 */
export function readSetting(key: string): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem(key)
  } catch {
    // Safari en modo privado lanza SecurityError al acceder a localStorage.
    return null
  }
}

export function writeSetting(key: string, value: string): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, value)
  } catch {
    // Sin persistencia: la app sigue funcionando solo en memoria.
  }
}

export function readEnum<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const raw = readSetting(key)
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback
}
