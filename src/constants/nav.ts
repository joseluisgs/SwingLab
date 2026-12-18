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
 * Orden lógico del menú (9 secciones): 1) personalización (con sus dos
 * pestañas: directa e inversa) → 2) igualación y análisis → 3) conocimiento
 * (Aprendizaje, Física) → 4) seguridad → 5) configuración → 6) ayuda →
 * 7) «Acerca de».
 */
export const NAV_ITEMS = [
  { name: 'personalizacion', labelKey: 'nav.personalizacion' },
  { name: 'igualacion', labelKey: 'nav.igualacion' },
  { name: 'analisis', labelKey: 'nav.analisis' },
  { name: 'experimentacion', labelKey: 'nav.experimentacion' },
  { name: 'aprendizaje', labelKey: 'nav.aprendizaje' },
  { name: 'fisica', labelKey: 'nav.fisica' },
  { name: 'advertencias', labelKey: 'nav.advertencias' },
  { name: 'configuracion', labelKey: 'nav.configuracion' },
  { name: 'ayuda', labelKey: 'nav.ayuda' },
  { name: 'acerca', labelKey: 'nav.acerca' },
] as const satisfies readonly NavItem[]
