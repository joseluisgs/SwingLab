/**
 * Geometría de la raqueta SwingLab (D4 · Técnica) y puente cm ↔ unidades SVG.
 *
 * La raqueta va HORIZONTAL: base del puño a la izquierda (x = 14), punta a la
 * derecha (x = 665). El eje largo es la línea y = 150.
 *
 * Todas las capas (D2, D3, D4) comparten esta misma geometría, así que un
 * laboratorio puede cambiar de variante sin rehacer cálculos.
 */
export const RACQUET = {
  /** viewBox completo. */
  fullViewBox: '0 0 680 300',
  /** Recorte a la cabeza (para el eje este-oeste). */
  headViewBox: '340 12 330 276',
  /** Extremos horizontales: base del puño → punta. */
  buttX: 14,
  tipX: 665,
  /** Eje largo (donde viaja la masa en N-S). */
  axisY: 150,
  /** Longitud total de la raqueta, en cm. */
  lengthCm: 68.58,
  /** Cabeza ovalada. */
  headCx: 505,
  headRx: 160,
  headRy: 133,
} as const

/** Unidades SVG por centímetro: 651 unidades / 68,58 cm. */
export const SVG_PER_CM = (RACQUET.tipX - RACQUET.buttX) / RACQUET.lengthCm

/** cm desde la base del puño → coordenada X en el SVG. */
export function cmToX(xCm: number): number {
  return RACQUET.buttX + xCm * SVG_PER_CM
}

/**
 * Distancia lateral (cm, eje este-oeste) → desplazamiento en Y del SVG.
 * `side` = 1 hacia el 3 (abajo), -1 hacia el 9 (arriba).
 */
export function lateralToY(rCm: number, side: 1 | -1 = 1): number {
  return RACQUET.axisY + side * rCm * SVG_PER_CM
}
