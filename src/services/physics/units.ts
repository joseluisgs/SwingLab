import { BALANCE_POINT_MM, INCH_TO_CM, LB_TO_KG, OZ_TO_G } from './constants'

/** Redondea a `decimals` decimales sin sorpresas de coma flotante. */
export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals
  // `Number.EPSILON` compensa el error de representación binaria (p. ej. 1.005).
  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function inchesToCm(inches: number): number {
  return inches * INCH_TO_CM
}

export function cmToInches(cm: number): number {
  return cm / INCH_TO_CM
}

export function ozToG(ounces: number): number {
  return ounces * OZ_TO_G
}

export function gToOz(grams: number): number {
  return grams / OZ_TO_G
}

export function lbToKg(pounds: number): number {
  return pounds * LB_TO_KG
}

export function kgToLb(kg: number): number {
  return kg / LB_TO_KG
}

/** Puntos HL/HH → mm (1 punto = 1/8 plg = 3,175 mm). */
export function pointsToMm(points: number): number {
  return points * BALANCE_POINT_MM
}

export function mmToPoints(mm: number): number {
  return mm / BALANCE_POINT_MM
}

/**
 * Balance en mm → puntos.
 * `puntos = (L/2 − balance_mm) / 3,175` → **positivo = HL**, negativo = HH.
 *
 * Ejemplo Ezone: L = 685,8 mm, balance 330 mm → (342,9 − 330)/3,175 = 4,1 puntos HL.
 */
export function balanceMmToPoints(lengthMm: number, balanceMm: number): number {
  return (lengthMm / 2 - balanceMm) / BALANCE_POINT_MM
}

/** Inversa: puntos → balance en mm. `balance_mm = L/2 − puntos × 3,175`. */
export function pointsToBalanceMm(lengthMm: number, points: number): number {
  return lengthMm / 2 - points * BALANCE_POINT_MM
}

/** Puntos con signo legible: `+4.1 HL`, `−2.0 HH`, `0 EB` (en el centro). */
export function formatBalancePoints(points: number, decimals = 1): string {
  const value = roundTo(points, decimals)
  if (value > 0) return `${value} HL`
  if (value < 0) return `${Math.abs(value)} HH`
  return 'EB'
}

/** Modo de visualización del balance (Configuración). */
export type BalanceDisplay = 'distance' | 'points' | 'both'

/**
 * Balance formateado según el modo configurado (decisión del autor):
 *
 *  · `distance` — «32,0 cm» (métrico) o «12,60 in» (imperial);
 *  · `points`   — «7,2 pts HL» (convención TWU: 1 pt = 1/8 plg desde el
 *                 centro geométrico; sufijo HL/HH explícito, nunca forzado);
 *  · `both`     — «32,0 cm · 7,2 pts HL».
 *
 * El locale solo afecta al separador decimal; las unidades son iguales en
 * ambos idiomas (cm/in/pts/HL/HH son convención de la materia).
 *
 * `decimals` (por defecto 1) sube la precisión del modo `distance` en métrico:
 * la experimentación pide 2, porque con 1 el antes y el después no cuadran con
 * el delta en milímetros (32,0 → 32,2 con +2,4 mm; con 2 decimales,
 * 32,00 → 32,24 y +2,4 mm cierran).
 */
export function formatBalance(opts: {
  lengthMm: number
  balanceMm: number
  mode: BalanceDisplay
  units: 'metric' | 'imperial'
  locale: string
  decimals?: number
}): string {
  const { lengthMm, balanceMm, mode, units, locale } = opts
  const decimals = opts.decimals ?? 1
  const num = (value: number, places: number): string =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: places,
      maximumFractionDigits: places,
    }).format(value)

  const distance =
    units === 'metric' ? `${num(balanceMm / 10, decimals)} cm` : `${num(balanceMm / 25.4, 2)} in`

  const points = balanceMmToPoints(lengthMm, balanceMm)
  const pointsAbs = num(Math.abs(roundTo(points, 1)), 1)
  const side = points > 0.05 ? 'HL' : points < -0.05 ? 'HH' : 'EB'
  const pointsText = side === 'EB' ? `0 pts EB` : `${pointsAbs} pts ${side}`

  if (mode === 'distance') return distance
  if (mode === 'points') return pointsText
  return `${distance} · ${pointsText}`
}
