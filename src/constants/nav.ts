import type { SectionId } from '@/types/sections'

/**
 * Elementos de la navegación principal, en el orden en que se muestran.
 * `labelKey` es literal → `t(item.labelKey)` se comprueba en compilación.
 */
export interface NavItem {
  readonly name: SectionId
  readonly labelKey: `nav.${SectionId}`
}

/**
 * Orden lógico del menú (9 secciones):
 * 1) los dos flujos de personalización → 2) igualación y análisis →
 * 3) conocimiento (Física, Aprendizaje) → 4) seguridad →
 * 5) configuración → 6) «Acerca de» cierra la lista.
 */
export const NAV_ITEMS = [
  { name: 'personalizacion', labelKey: 'nav.personalizacion' },
  { name: 'inversa', labelKey: 'nav.inversa' },
  { name: 'igualacion', labelKey: 'nav.igualacion' },
  { name: 'analisis', labelKey: 'nav.analisis' },
  { name: 'fisica', labelKey: 'nav.fisica' },
  { name: 'aprendizaje', labelKey: 'nav.aprendizaje' },
  { name: 'advertencias', labelKey: 'nav.advertencias' },
  { name: 'configuracion', labelKey: 'nav.configuracion' },
  { name: 'acerca', labelKey: 'nav.acerca' },
] as const satisfies readonly NavItem[]
