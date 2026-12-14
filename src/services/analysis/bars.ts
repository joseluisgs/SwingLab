import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import {
  BALANCE_RULE,
  HEAD_RULE,
  LENGTH_RULE,
  TYPICAL,
  WEIGHT_RULE,
  fieldRule,
  type FieldId,
  type OptionalFieldId,
} from '@/services/analysis/schema'
import { balanceMmToPoints, roundTo } from '@/services/physics/units'
import type { AnalysisReport, Provenance } from '@/services/analysis/report'

/**
 * Barras de rango — «tu raqueta en comparación con la media».
 *
 * Vive fuera del informe para que la **comparativa A/B** pueda pintar el
 * mismo juego de barras en cada lado sin copiar la lógica: mismas escalas,
 * mismas bandas típicas y el balance en el modo de Configuración. Si algún
 * día cambia una banda típica, cambia en los dos sitios a la vez.
 */

/** Una barra ya traducida y escalada, lista para `<RangeBar>`. */
export interface BarSpec {
  id: FieldId
  label: string
  value: number
  min: number
  max: number
  typical: readonly [number, number] | undefined
  unit: string
  decimals: number
  provenance: Provenance
}

/** Magnitudes que merecen barra: tienen escala y banda típica. */
const BAR_IDS: readonly FieldId[] = [
  'weightG',
  'balanceMm',
  'sw',
  'tw',
  'lengthCm',
  'headIn2',
  'ra',
]

function ruleRange(id: FieldId): { min: number; max: number; step: number } {
  if (id === 'weightG') return WEIGHT_RULE
  if (id === 'balanceMm') return BALANCE_RULE
  if (id === 'lengthCm') return LENGTH_RULE
  if (id === 'headIn2') return HEAD_RULE
  const rule = fieldRule(id as OptionalFieldId)
  return rule ?? { min: 0, max: 100, step: 1 }
}

/** Banda típica del campo (peso y SW cambian según si va encordada). */
function typicalOf(id: FieldId, strung: boolean): readonly [number, number] | undefined {
  switch (id) {
    case 'weightG':
      return TYPICAL.weightG[strung ? 'strung' : 'unstrung']
    case 'sw':
      return TYPICAL.sw[strung ? 'strung' : 'unstrung']
    case 'balanceMm':
      return TYPICAL.balanceMm
    case 'tw':
      return TYPICAL.tw
    case 'lengthCm':
      return TYPICAL.lengthCm
    case 'headIn2':
      return TYPICAL.headIn2
    case 'ra':
      return TYPICAL.ra
    default:
      return undefined
  }
}

/**
 * Barras del informe. `getReport` es el acceso perezoso al informe: así la
 * composable se usa igual desde el informe (que siempre tiene uno) y desde
 * la comparativa (donde cada lado puede estar vacío → sin barras).
 */
export function useReportBars(getReport: () => AnalysisReport | null): ComputedRef<BarSpec[]> {
  const { t } = useI18n({ useScope: 'global' })
  const settings = useSettingsStore()

  function labelKeyOf(id: string): string {
    if (id === 'weightG') return 'analysis.field.weight'
    if (id === 'balanceMm') return 'analysis.field.balance'
    if (id === 'lengthCm') return 'analysis.field.length'
    if (id === 'headIn2') return 'analysis.field.head'
    return fieldRule(id as OptionalFieldId)?.labelKey ?? `analysis.field.${id}`
  }

  function unitOf(id: FieldId): string {
    if (id === 'weightG') return t('analysis.unit.g')
    // El balance lleva su unidad dentro del texto (cm/in · pts según Configuración).
    if (id === 'balanceMm') return ''
    if (id === 'lengthCm') return t('analysis.unit.cm')
    if (id === 'headIn2') return t('analysis.unit.in2')
    const key = fieldRule(id as OptionalFieldId)?.unitKey
    return key ? t(key) : ''
  }

  /**
   * Barra del balance en la unidad del modo configurado:
   *  · distancia → cm (o in en imperial), escala 25–37;
   *  · puntos → escala invertida (más mm = menos puntos HL) en pts.
   */
  function balanceBar(report: AnalysisReport, provenance: Provenance): BarSpec {
    const lengthMm = (report.input.lengthCm ?? 68.58) * 10
    const value = report.input.balanceMm
    const base = {
      id: 'balanceMm' as FieldId,
      label: t('analysis.field.balance'),
      provenance,
    }
    if (settings.balance === 'points') {
      const toPts = (mm: number) => balanceMmToPoints(lengthMm, mm)
      return {
        ...base,
        value: toPts(value),
        // escala invertida: 370 mm (más cabezota) son los puntos más bajos
        min: roundTo(toPts(BALANCE_RULE.max), 1),
        max: roundTo(toPts(BALANCE_RULE.min), 1),
        typical: [roundTo(toPts(TYPICAL.balanceMm[1]), 1), roundTo(toPts(TYPICAL.balanceMm[0]), 1)],
        unit: t('analysis.unit.pt'),
        decimals: 1,
      }
    }
    const k = settings.units === 'metric' ? 10 : 25.4
    const unit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
    return {
      ...base,
      value: value / k,
      min: BALANCE_RULE.min / k,
      max: BALANCE_RULE.max / k,
      typical: [TYPICAL.balanceMm[0] / k, TYPICAL.balanceMm[1] / k],
      unit,
      decimals: settings.units === 'metric' ? 1 : 2,
    }
  }

  return computed<BarSpec[]>(() => {
    const report = getReport()
    if (!report) return []

    return BAR_IDS.map((id) => {
      const metric = report.metrics.find((m) => m.id === id)
      if (!metric || typeof metric.value !== 'number') return null
      if (id === 'balanceMm') return balanceBar(report, metric.provenance)
      const { min, max, step } = ruleRange(id)
      return {
        id,
        label: t(labelKeyOf(id)),
        value: metric.value,
        min,
        max,
        typical: typicalOf(id, report.input.montaje.strung),
        unit: unitOf(id),
        // La longitud va con dos decimales: 68,58 cm, no 69 cm.
        decimals: id === 'lengthCm' ? 2 : step >= 1 ? 0 : 1,
        provenance: metric.provenance,
      } satisfies BarSpec
    }).filter((b): b is BarSpec => b !== null)
  })
}
