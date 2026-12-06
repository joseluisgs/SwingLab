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

/* --------------------- zonas longitudinales (E3-3) --------------------- */

/**
 * Geometría del mango/tope en unidades SVG. **Debe coincidir** con el dibujo
 * de `RacquetArt.vue` (el `clipPath` del overgrip usa estas mismas cifras).
 */
export const GRIP = { x: 44, y: 124, w: 172, h: 52, rx: 10 } as const

/**
 * Límites de las zonas, en cm desde la base del puño. Salen todos de la
 * geometría, no de números escritos a mano en cada componente:
 *
 *  · `gripEnd`   → fin del mango: `GRIP.x + GRIP.w` = 216 → 21,3 cm
 *  · `headStart` → borde izquierdo de la cabeza: `headCx − headRx` = 345 → 34,9 cm
 *  · `tipStart`  → donde la cabeza se estrecha hasta la mitad de su ancho
 *                  máximo → 66,3 cm ( coincide con la estación 12 del doc 01 §5)
 */
export const ZONE = {
  buttEnd: (GRIP.x - RACQUET.buttX) / SVG_PER_CM,
  gripEnd: (GRIP.x + GRIP.w - RACQUET.buttX) / SVG_PER_CM,
  headStart: (RACQUET.headCx - RACQUET.headRx - RACQUET.buttX) / SVG_PER_CM,
  tipStart:
    (RACQUET.headCx + RACQUET.headRx * Math.sqrt(1 - 0.5 ** 2) - RACQUET.buttX) / SVG_PER_CM,
} as const

export type ZoneId = 'butt' | 'grip' | 'throat' | 'head' | 'tip'

/**
 * Zona longitudinal en la que está una posición (cm desde la base del puño).
 *
 * Sustituye a las listas de umbrales que había escritas a mano en
 * `BalanceSlider` y `AxisSlider`: esas decían «garganta» a 15 cm, que sigue
 * siendo mango, y «garganta» a 40 cm, que ya es cabeza.
 *
 * Nota: `threeNine` y `tenTwo` eran posiciones **laterales** (reloj del aro),
 * no zonas longitudinales — en un slider que recorre la largura no caben.
 */
export function zoneAt(cm: number): ZoneId {
  if (cm < ZONE.buttEnd) return 'butt'
  if (cm < ZONE.gripEnd) return 'grip'
  if (cm < ZONE.headStart) return 'throat'
  if (cm < ZONE.tipStart) return 'head'
  return 'tip'
}

/* --------------------- física de las lecturas (E3-1) --------------------- */

/** Raqueta de referencia del laboratorio: masa y balance de fábrica. */
export const SPEC = { massG: 300, balanceCm: 32, axisCm: 10 } as const

/**
 * ΔBalance que produce **1 gramo** puesto en `xCm`, en **milímetros**.
 *
 * Al añadir `m` gramos en `x`, el nuevo balance es
 * `h' = (M·h + m·x) / (M + m)`, así que
 *
 * ```
 * Δh = m·(x − h) / (M + m)   [cm]   →   Δh = 10·m·(x − h) / (M + m)   [mm]
 * ```
 *
 * **Era ×1000 y tenía que ser ×10**: de ahí el `+73,09 mm` del Exp 3, cuando
 * en realidad 1 g a 54 cm solo mueve el balance **0,73 mm** (y 5 g, 3,61 mm).
 * El factor 10 es la conversión cm → mm; el 1000 solo aparece en ΔSW, que va
 * en kg·cm².
 *
 * Con `m = 1 g` en `x = 32 cm` (el equilibrio) da exactamente 0.
 */
export function balanceDeltaMm(
  xCm: number,
  massG = 1,
  hCm = SPEC.balanceCm,
  baseMassG = SPEC.massG,
): number {
  return (10 * massG * (xCm - hCm)) / (baseMassG + massG)
}

/**
 * ΔSwingweight que produce `massG` gramos en `xCm`, en kg·cm².
 * `ΔSW = (m/1000)·(x − a)²` con `a` = eje de SW (10 cm de la base del puño).
 */
export function swingDeltaPerGram(xCm: number, massG = 1, axisCm = SPEC.axisCm): number {
  return (massG / 1000) * (xCm - axisCm) ** 2
}
