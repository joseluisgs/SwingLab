/**
 * Geometría de la raqueta SwingLab (D4 · Técnica) y puente cm ↔ unidades SVG.
 *
 * La raqueta va HORIZONTAL: base del puño a la izquierda (x = 14), punta a la
 * derecha (x = 665). El eje largo es la línea y = 150.
 *
 * Todas las capas (D2, D3, D4) comparten esta misma geometría, así que un
 * laboratorio puede cambiar de variante sin rehacer cálculos.
 *
 * Lienzo SVG compartido: **la raqueta, la regla del E4 y cualquier escena
 * usan el mismo ancho**. Si no, un cm de la regla no cae exactamente debajo
 * de ese mismo cm del dibujo (E4-5).
 */
export const VIEW = { w: 680, h: 300 } as const

export const RACQUET = {
  /** viewBox completo. */
  fullViewBox: `0 0 ${VIEW.w} ${VIEW.h}`,
  /** Extremos horizontales: base del puño → punta. */
  buttX: 14,
  tipX: 665,
  /** Eje largo (donde viaja la masa en N-S). */
  axisY: 150,
  /** Longitud total de la raqueta, en cm. */
  lengthCm: 68.58,
  /**
   * Cabeza ovalada (proporción real ≈ 1,34, medida en fotos de raquetas
   * comerciales; la anterior era 1,20 y salía demasiado redonda).
   *
   *  · exterior 2·headRx × 2·headRy = 35,6 × 26,6 cm
   *  · acaba EXACTAMENTE en la punta: headCx + headRx = 665 = tipX
   */
  headCx: 496,
  headRx: 169,
  headRy: 126,
} as const

/**
 * Recorte a la cabeza (para el eje este-oeste), con 5 unidades de aire
 * alrededor del aro. **Sale de la geometría**, no de números escritos a
 * mano: antes era `'340 12 330 276'` y quedaba desfasado en cuanto se
 * movía `headRx`/`headRy`.
 */
export const HEAD_VIEW_BOX = `${RACQUET.headCx - RACQUET.headRx - 5} ${
  RACQUET.axisY - RACQUET.headRy - 5
} ${2 * RACQUET.headRx + 10} ${2 * RACQUET.headRy + 10}`

/**
 * Lecho de cuerdas: la elipse **interior** del marco, en unidades SVG.
 *
 * La usan por duplicado —`RacquetArt` para recortar las cuerdas y `SweetSpotLab`
 * para recortar el halo y los contornos del E4—, así que **tiene que ser la
 * misma en los dos sitios**. Antes el E4 clavaba `145/117`, que son los valores
 * de la candidata técnica, y no coincidía con las `142/115` de las cuerdas: el
 * halo y los contornos se salían del cordaje.
 *
 * **Prototipo 100 in²**: `headRx − base.rx = 10` unidades = **1,0 cm de marco**
 * (antes 18 = 1,9 cm). El lecho mide 33,5 × 24,4 cm → **99,7 in²**.
 */
export const BED = {
  /** D2 línea y D3 overgrip (la definitiva): marco de 1 cm. */
  base: { rx: RACQUET.headRx - 10, ry: RACQUET.headRy - 10 },
  /**
   * D4 técnica: marco doble. El anillo interior va en `headRx − 13` con trazo
   * de 3, así que el lecho se queda 2 por dentro en X y 3 en Y — el mismo
   * holgura que tenía con la geometría anterior.
   */
  tecnica: { rx: RACQUET.headRx - 15, ry: RACQUET.headRy - 16 },
} as const

/**
 * Candidatas de `RacquetArt` (los valores del prop `design`), definidas aquí
 * para que `racquet.ts` no dependa del componente.
 */
export type DesignId = 'overgrip' | 'linea' | 'tecnica'

/**
 * Lecho que recorta las cuerdas de una candidata. **Único sitio** donde se
 * decide el tamaño del cordaje: `RacquetArt` lo usa para las cuerdas y
 * `SweetSpotLab` para el halo y los contornos del E4.
 *
 * D2 y D3 comparten la base; solo D4 (marco doble) abre un poco más.
 */
export function bedOf(design: DesignId): { rx: number; ry: number } {
  return design === 'tecnica' ? BED.tecnica : BED.base
}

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

/* --------------------- posiciones del aro (reloj) --------------------- */

/**
 * Distancia desde el eje largo hasta el **aro** (el centro del marco) en la
 * posición `xCm`. Es el `r` de las posiciones de reloj: el plomo va pegado al
 * marco, así que sale de la elipse y no de una tabla.
 *
 * E5-6 / E4-7: los tres `r` laterales estaban escritos a mano en dos sitios.
 * Al pasar la cabeza a 100 in² (más larga y estrecha) «10 y 2» quedó
 * **1,3 cm fuera del aro** —el plomo flotaba en el aire— y «11 y 1»,
 * **1,3 cm dentro**, sobre las cuerdas.
 */
export function hoopRAt(xCm: number): number {
  const dx = cmToX(xCm) - RACQUET.headCx
  const k = 1 - (dx / RACQUET.headRx) ** 2
  return k <= 0 ? 0 : (RACQUET.headRy * Math.sqrt(k)) / SVG_PER_CM
}

/* --------------------- brazos de la garganta --------------------- */

/**
 * Brazos de la garganta, en unidades SVG: la curva que sale del mango y se
 * engancha en la elipse. Es el `path` de `RacquetArt.vue`
 *
 * ```text
 * M194 134C260 133 316.1 108.1 359 76.5   ← arriba; el de abajo es su espejo
 * ```
 *
 * Igual que `GRIP`: **si cambia el dibujo, cambian estas cifras**. Medido en
 * el dibujo, la garganta estrecha en la salida del mango (±16 unidades =
 * 1,69 cm) y se abre hasta ±73,5 unidades = 7,74 cm donde se engancha en el
 * aro (36,3 cm desde la base del puño).
 */
export const ARM = {
  /** Salida del mango. */
  from: { x: 194, y: 134 },
  /** Punto de control 1. */
  c1: { x: 260, y: 133 },
  /** Punto de control 2. */
  c2: { x: 316.1, y: 108.1 },
  /** Enganche en la elipse. */
  to: { x: 359, y: 76.5 },
} as const

/** Valor de una cúbica de Bézier en `t` (0..1). */
function bezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
}

/**
 * Media anchura del brazo de la garganta, en cm desde el eje largo.
 *
 * La `x` de la curva es monótona (194 < 260 < 316,1 < 359), así que se
 * resuelve por bisección. Fuera del tramo devuelve 0: el mango no hereda el
 * ancho del brazo.
 */
export function armRAt(xCm: number): number {
  const x = cmToX(xCm)
  if (x < ARM.from.x || x > ARM.to.x) return 0
  let lo = 0
  let hi = 1
  for (let i = 0; i < 32; i++) {
    const t = (lo + hi) / 2
    if (bezier(ARM.from.x, ARM.c1.x, ARM.c2.x, ARM.to.x, t) < x) lo = t
    else hi = t
  }
  const t = (lo + hi) / 2
  const y = bezier(ARM.from.y, ARM.c1.y, ARM.c2.y, ARM.to.y, t)
  return Math.max(0, (RACQUET.axisY - y) / SVG_PER_CM)
}

/** Claves de las posiciones del reloj del aro. */
export type ClockId = 'none' | 'twelve' | 'elevenOne' | 'tenTwo' | 'threeNine'

/**
 * Posiciones del aro (doc 01 §5), **compartidas por el Exp 5 (eje E-O) y los
 * presets del Exp 4** (E4-7): mismas `x` y mismo `r` en los dos dibujos, y no
 * pueden volver a divergir.
 *
 *  · `x` → cm desde la base del puño (manda en el ΔSW)
 *  · `r` → cm de lateral desde el eje largo (manda en el ΔTW); sale de `hoopRAt`
 *  · `none` y `twelve` van con `r = 0`: están sobre el eje
 */
/**
 * cm desde la base del puño hasta el **centro del marco en la punta** de la
 * cabeza: ahí es donde va el plomo de las 12.
 *
 * Sale de la geometría, no de un número escrito a mano: `headCx + headRx` es
 * el borde exterior de la cabeza (665) y el marco mide 10 unidades, así que
 * el centro del marco en la punta queda en 660. Antes valía `66` y la bola
 * caía a 640,5 — **2,6 cm antes de la punta**, flotando sobre las cuerdas en
 * vez de en el aro.
 */
const TIP_CM = (RACQUET.headCx + RACQUET.headRx - 5 - RACQUET.buttX) / SVG_PER_CM

export const CLOCK: Record<
  ClockId,
  { readonly x: number; readonly r: number; readonly labelKey: string }
> = {
  none: { x: 0, r: 0, labelKey: 'learn.ss.none' },
  twelve: { x: TIP_CM, r: 0, labelKey: 'learn.clock.twelve' },
  elevenOne: { x: 63.5, r: hoopRAt(63.5), labelKey: 'learn.clock.elevenOne' },
  tenTwo: { x: 61, r: hoopRAt(61), labelKey: 'learn.clock.tenTwo' },
  threeNine: { x: 54, r: hoopRAt(54), labelKey: 'learn.clock.threeNine' },
}

/** Orden de las pestañas: de la punta hacia los lados (E5-5). */
export const CLOCK_ORDER: readonly ClockId[] = [
  'none',
  'twelve',
  'elevenOne',
  'tenTwo',
  'threeNine',
]

/* --------------------- zonas longitudinales (E3-3) --------------------- */

/**
 * Geometría del mango/tope en unidades SVG. **Debe coincidir** con el dibujo
 * de `RacquetArt.vue` (el `clipPath` del overgrip usa estas mismas cifras).
 */
export const GRIP = { x: 44, y: 124, w: 150, h: 52, rx: 10 } as const

/**
 * Límites de las zonas, en cm desde la base del puño. Salen todos de la
 * geometría, no de números escritos a mano en cada componente:
 *
 *  · `gripEnd`   → fin del mango: `GRIP.x + GRIP.w` = 194 → 19,0 cm
 *  · `headStart` → borde izquierdo de la cabeza: `headCx − headRx` = 327 → 33,0 cm
 *  · `tipStart`  → donde la cabeza se estrecha hasta la mitad de su ancho
 *                  máximo → 66,2 cm ( coincide con la estación 12 del doc 01 §5)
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
