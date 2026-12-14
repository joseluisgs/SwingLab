import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches } from '@/services/physics/units'
import type { AnalysisReport } from '@/services/analysis/report'

/**
 * Números sueltos de «Cómo se comporta»: retroceso, CoP, nodo, banda del
 * punto dulce y SW.
 *
 * Extraído del informe para que la comparativa A/B pinte el mismo bloque en
 * cada lado — mismas unidades, mismo redondeo y el mismo modo cm/in de
 * Configuración — sin copiar la lógica.
 */

/** Un dato suelto, ya traducido y formateado. */
export interface DerivedStat {
  id: 'recoil' | 'cop' | 'node' | 'band' | 'sw'
  label: string
  value: string
  unit: string
  /**
   * Cifra cruda para restar en la comparativa A/B (Δ = A − B). `null` en la
   * banda del punto dulce, que es un rango de dos números y no se le resta.
   */
  num: number | null
}

export function useReportDerived(
  getReport: () => AnalysisReport | null,
): ComputedRef<DerivedStat[]> {
  const { t } = useI18n({ useScope: 'global' })
  const settings = useSettingsStore()

  function format(value: number): string {
    return new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 1 }).format(value)
  }

  return computed<DerivedStat[]>(() => {
    const r = getReport()
    if (!r) return []

    /** Longitud en la unidad del sistema configurado (cm o in). */
    const len = (cm: number): { value: string; unit: string } =>
      settings.units === 'metric'
        ? { value: format(cm), unit: t('analysis.unit.cm') }
        : {
            value: new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 2 }).format(
              cmToInches(cm),
            ),
            unit: 'in',
          }

    const cop = len(r.copCm)
    const node = len(r.nodeCm)
    const bandFrom = len(r.band.fromCm)
    const bandTo = len(r.band.toCm)
    // La distancia entre los dos extremos: es lo que se compara en la
    // comparativa A/B (la banda es una ZONA, no un punto).
    const bandDec = settings.units === 'metric' ? 1 : 2
    const bandWidthCm = r.band.toCm - r.band.fromCm
    const bandWidth = settings.units === 'metric' ? bandWidthCm : cmToInches(bandWidthCm)
    const bandWidthText = new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: bandDec,
      maximumFractionDigits: bandDec,
    }).format(bandWidth)

    return [
      {
        id: 'recoil',
        label: t('analysis.derived.recoil'),
        value: format(r.recoil),
        unit: t('analysis.unit.kgcm2'),
        num: r.recoil,
      },
      {
        id: 'cop',
        label: t('analysis.derived.cop'),
        value: cop.value,
        unit: cop.unit,
        num: r.copCm,
      },
      {
        id: 'node',
        label: t('analysis.derived.node'),
        value: node.value,
        unit: node.unit,
        num: r.nodeCm,
      },
      {
        id: 'band',
        label: t('analysis.derived.band'),
        value: `${bandFrom.value} – ${bandTo.value} · ${bandWidthText}`,
        unit: bandFrom.unit,
        num: null,
      },
      {
        id: 'sw',
        label: t('analysis.field.sw'),
        value: typeof r.sw.value === 'number' ? format(r.sw.value) : '—',
        unit: t('analysis.unit.kgcm2'),
        num: typeof r.sw.value === 'number' ? r.sw.value : null,
      },
    ]
  })
}
