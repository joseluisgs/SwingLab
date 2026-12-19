import { lateralRAt } from './compute'

/**
 * Recetas de la pestaña «consejos», en números y no en prosa.
 *
 * El texto de `experiment.advice.*` sigue mandando (es el que revisó el
 * autor), pero ahí no hay con qué dibujar ni con qué aplicar: «2 g a las 3 y
 * 2 g a las 9» es una frase, no una colocación. Aquí cada receta se define
 * como lo que es — una masa en una posición — para poder pintar la mini
 * raqueta y para poder **aplicarla** de verdad al experimento.
 *
 * La regla de simetría del Exp 5 gobierna el reparto: una colocación con
 * desplazamiento lateral en garganta/cabeza se parte en dos bolas (3 y 9),
 * así que «2 g a las 3 y 2 g a las 9 (4 g en total)» es UNA colocación de
 * 4 g sobre el aro, no dos.
 */

/** Colocación que aplica una receta. */
export interface RecipePlacement {
  /** Posición desde la base del puño, en cm. */
  xCm: number
  /** Desplazamiento lateral desde el eje largo, en cm. */
  rCm: number
  /** Masa total de la colocación, en gramos. */
  massG: number
}

/** Zonas del reloj sobre la cara, en cm desde la base del puño.
 *
 * Sale de la geometría del dibujo: el aro arranca en 33 cm, su punto más
 * ancho está en 51 cm y la punta en 67 cm.
 */
export const CLOCK = {
  /** 12 — punta. */
  tip: 67,
  /** 3 y 9 — lado más ancho de la cabeza. */
  wide: 51,
  /** 2 y 10 — esquina superior. */
  upper: 60,
  /** 6 — garganta, donde la cabeza se encuentra con el mango. */
  throat: 35,
  /** mango / puño. */
  grip: 12,
  /** base del puño (contrapeso). */
  butt: 2,
} as const

/** Masa repartida en los dos lados (3 y 9, o 2 y 10). */
export function pair(xCm: number, massG: number): RecipePlacement {
  return { xCm, rCm: lateralRAt(xCm), massG }
}

/** Masa sobre el eje largo (una sola bola). */
export function axis(xCm: number, massG: number): RecipePlacement {
  return { xCm, rCm: 0, massG }
}
