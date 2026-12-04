/**
 * Twistweight (doc 01 §4): rigidez torsional respecto al eje longitudinal.
 *
 * ```
 * ΔTW = (m/1000) · r²      [kg·cm²]
 * r   = distancia lateral de la masa al eje central, en cm
 * ```
 *
 * Verificado (ejemplos reales):
 * - 2 g por lado a 3 y 9 con r ≈ 13 cm → **+0,68**
 * - 4 g a 10 y 2 con r ≈ 10 cm → **+0,40**
 * - 4 g a las 12 (r = 0) → **+0**
 *
 * ⚠️ El TW absoluto tiene ambigüedad de convención en la literatura: la app
 * calcula **solo ΔTW** y lo suma al base que introduzca el usuario.
 */
export function deltaTw(massG: number, lateralDistanceCm: number): number {
  return (massG / 1000) * lateralDistanceCm * lateralDistanceCm
}

/** ΔTW de varias masas repartidas lateralmente. */
export function totalDeltaTw(
  items: readonly { massG: number; lateralDistanceCm: number }[],
): number {
  return items.reduce((sum, item) => sum + deltaTw(item.massG, item.lateralDistanceCm), 0)
}

/** ΔTW repartiendo `massG` en dos lados simétricos (p. ej. «3 y 9»). */
export function deltaTwPair(totalMassG: number, lateralDistanceCm: number): number {
  return 2 * deltaTw(totalMassG / 2, lateralDistanceCm)
}
