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

export function writeSetting(key: string, value: string | number): void {
  if (typeof localStorage === 'undefined') return
  try {
    // setItem convierte a string: al leerlo, `readEnum` lo vuelve a casar
    // con el valor de la lista (números incluidos)
    localStorage.setItem(key, String(value))
  } catch {
    // Sin persistencia: la app sigue funcionando solo en memoria.
  }
}

/** Borra una clave (migraciones de formato). Sin persistencia, no hace nada. */
export function removeSetting(key: string): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(key)
  } catch {
    // Safari en modo privado lanza SecurityError: la clave se queda y ya.
  }
}

/** Lee un valor de entre los permitidos (claves de texto o números). */
export function readEnum<T extends string | number>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = readSetting(key)
  // se compara por texto (en localStorage todo es string) pero devuelve el
  // valor de la lista, así que un TTL numérico sigue siendo un número
  const found = raw === null ? undefined : allowed.find((v) => String(v) === raw)
  return found !== undefined ? found : fallback
}
