/**
 * Secciones navegables de la app.
 * La unión tipada permite usar `t(\`sections.${id}.title\`)` con claves
 * comprobadas en tiempo de compilación (D17: TS estricto).
 */
export const SECTIONS = [
  'personalizacion',
  'inversa',
  'igualacion',
  'analisis',
  'experimentacion',
  'fisica',
  'aprendizaje',
  'acerca',
  'advertencias',
  'configuracion',
] as const

export type SectionId = (typeof SECTIONS)[number]

export function isSectionId(value: string): value is SectionId {
  return (SECTIONS as readonly string[]).includes(value)
}
