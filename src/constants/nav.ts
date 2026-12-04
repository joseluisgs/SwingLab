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
 * Orden lógico del menú:
 * 1) los tres flujos de trabajo → 2) gestión del set → 3) conocimiento →
 * 4) seguridad → 5) configuración → 6) «Acerca de» cierra la lista.
 */
export const NAV_ITEMS = [
  { name: 'directo', labelKey: 'nav.directo' },
  { name: 'inverso', labelKey: 'nav.inverso' },
  { name: 'consejero', labelKey: 'nav.consejero' },
  { name: 'matching', labelKey: 'nav.matching' },
  { name: 'bitacora', labelKey: 'nav.bitacora' },
  { name: 'fisica', labelKey: 'nav.fisica' },
  { name: 'aprendizaje', labelKey: 'nav.aprendizaje' },
  { name: 'advertencias', labelKey: 'nav.advertencias' },
  { name: 'ajustes', labelKey: 'nav.ajustes' },
  { name: 'acerca', labelKey: 'nav.acerca' },
] as const satisfies readonly NavItem[]
