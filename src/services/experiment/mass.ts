/**
 * Textos de masa con la precisión justa (petición del autor): **los dos
 * decimales son válidos** y el texto nunca puede contradecir la suma —
 * «1,5 g» son «0,75» + «0,75», nunca «0,8» + «0,8» (que suman 1,6).
 */

/** Texto EXACTO: siempre `decimals` cifras decimales («0,75», «1,00»). */
export function massText(grams: number, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(grams)
}

/** Texto recortado: hasta `decimals` cifras («300 g», «1,5 g»). */
export function massTextMax(grams: number, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(grams)
}

/** La masa partida en dos bolas simétricas (3 y 9), SIEMPRE con dos decimales. */
export function splitMassText(massG: number, locale: string): string {
  return massText(massG / 2, 2, locale)
}
