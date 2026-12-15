import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { BALANCE_RULE, TYPICAL, WEIGHT_RULE } from '@/services/analysis/schema'
import { balanceMmToPoints, roundTo } from '@/services/physics/units'
import type { ExperimentInput } from './schema'
import type { ExperimentComparison } from './compute'

/**
 * Efectos de un experimento, en un solo sitio (contrato compartido entre el
 * informe de Experimentación y la pantalla Directa de Personalización,
 * 15/12/2026): mismas barras con la marca ANTERIOR en azul hueco detrás de
 * la actual, y mismas frases en lenguaje natural de «qué te ha aportado».
 *
 * Todo se lee a través de getters para que quien lo use pase sus propios
 * computados y la reactividad sea la del componente, no la de aquí.
 */

/* ------------------------------- barras ------------------------------- */

export interface ExperimentBar {
  id: string
  label: string
  /** Valor actual (el de después). */
  value: number
  /** Valor ANTES de los pesos: se dibuja como marca hueca azul. */
  ghost: number
  min: number
  max: number
  typical: readonly [number, number] | undefined
  unit: string
  decimals: number
}

/**
 * Las cuatro barras de rango del experimento (masa, balance, SW y TW), en
 * la unidad y el modo de balance configurados.
 */
export function useExperimentBars(
  getComparison: () => ExperimentComparison | null,
  getInput: () => ExperimentInput,
): ComputedRef<ExperimentBar[]> {
  const { t } = useI18n({ useScope: 'global' })
  const settings = useSettingsStore()

  const lengthCm = computed(() => getInput().base.lengthCm ?? 68.58)

  /** Barra del balance en la unidad del modo configurado (cm o pts HL). */
  function balanceBar(c: ExperimentComparison): ExperimentBar {
    const k = settings.units === 'metric' ? 10 : 25.4
    const unit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
    const base = {
      id: 'balance',
      label: t('analysis.field.balance'),
      min: BALANCE_RULE.min / k,
      max: BALANCE_RULE.max / k,
      typical: [TYPICAL.balanceMm[0] / k, TYPICAL.balanceMm[1] / k] as readonly [number, number],
      unit,
      decimals: 1,
    }
    if (settings.balance === 'points') {
      const lengthMm = lengthCm.value * 10
      const toPts = (mm: number): number => balanceMmToPoints(lengthMm, mm)
      return {
        ...base,
        value: roundTo(toPts(c.after.balanceCm * 10), 1),
        ghost: roundTo(toPts(c.before.balanceCm * 10), 1),
        min: roundTo(toPts(BALANCE_RULE.max), 1),
        max: roundTo(toPts(BALANCE_RULE.min), 1),
        typical: [roundTo(toPts(TYPICAL.balanceMm[1]), 1), roundTo(toPts(TYPICAL.balanceMm[0]), 1)],
        unit: t('analysis.unit.pt'),
      }
    }
    return {
      ...base,
      value: c.after.balanceCm / (settings.units === 'metric' ? 1 : 2.54),
      ghost: c.before.balanceCm / (settings.units === 'metric' ? 1 : 2.54),
      decimals: settings.units === 'metric' ? 1 : 2,
    }
  }

  return computed<ExperimentBar[]>(() => {
    const c = getComparison()
    if (!c) return []
    const input = getInput()
    const strung = input.base.montaje.strung
    const before = c.before
    const after = c.after
    return [
      {
        id: 'mass',
        label: t('learn.metric.weight'),
        value: after.massG,
        ghost: before.massG,
        min: WEIGHT_RULE.min,
        max: WEIGHT_RULE.max,
        typical: TYPICAL.weightG[strung ? 'strung' : 'unstrung'],
        unit: t('analysis.unit.g'),
        decimals: 1,
      },
      balanceBar(c),
      {
        id: 'sw',
        label: t('learn.metric.sw'),
        value: after.sw,
        ghost: before.sw,
        min: 100,
        max: 380,
        typical: TYPICAL.sw[strung ? 'strung' : 'unstrung'],
        unit: t('analysis.unit.kgcm2'),
        decimals: 1,
      },
      {
        id: 'tw',
        label: t('learn.metric.tw'),
        value: after.tw,
        ghost: before.tw,
        min: 1,
        max: 25,
        typical: TYPICAL.tw,
        unit: t('analysis.unit.kgcm2'),
        decimals: 2,
      },
    ]
  })
}

/* --------------------------- frases en palabras --------------------------- */

/**
 * Frases en lenguaje natural de **qué ha aportado** el cambio: no las cifras
 * (ya están en las barras), sino lo que significan para quien juega. Solo
 * entran las magnitudes que se han movido de verdad; si ninguna se mueve, se
 * dice de frente que el cambio se nota poco.
 */
export function useExperimentSummary(
  getComparison: () => ExperimentComparison | null,
): ComputedRef<string[]> {
  const { t } = useI18n({ useScope: 'global' })
  const settings = useSettingsStore()

  function fmt(value: number, decimals: number): string {
    return new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value)
  }

  return computed<string[]>(() => {
    const c = getComparison()
    if (!c) return []
    const d = c.delta
    const out: string[] = []

    const push = (key: string, value: string): void => {
      out.push(t(`experiment.report.effects.${key}`, { value }))
    }

    /** En «sube/baja» el signo sobra: la dirección ya la lleva el verbo. */
    const abs = (value: number, decimals: number): string => fmt(Math.abs(value), decimals)

    if (Math.abs(d.sw) >= 1) push(d.sw > 0 ? 'swUp' : 'swDown', abs(d.sw, 1))
    if (Math.abs(d.tw) >= 0.05) push(d.tw > 0 ? 'twUp' : 'twDown', abs(d.tw, 2))
    if (Math.abs(d.balanceMm) >= 1)
      push(d.balanceMm > 0 ? 'balanceUp' : 'balanceDown', `${abs(d.balanceMm, 1)} mm`)
    if (Math.abs(d.mgrI) >= 0.02) push(d.mgrI > 0 ? 'mgrUp' : 'mgrDown', abs(d.mgrI, 2))
    if (Math.abs(d.copMm) >= 1) push(d.copMm > 0 ? 'copUp' : 'copDown', `${abs(d.copMm, 1)} mm`)
    if (Math.abs(d.nodeMm) >= 1)
      push(d.nodeMm > 0 ? 'nodeUp' : 'nodeDown', `${abs(d.nodeMm, 1)} mm`)

    if (out.length === 0) out.push(t('experiment.report.effects.none'))
    return out
  })
}
