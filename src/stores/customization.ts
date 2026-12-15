import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { ANALYSIS_INITIAL, type AnalysisInput } from '@/services/analysis/schema'
import { validateInput } from '@/services/analysis/validate'
import { buildReport, type AnalysisReport } from '@/services/analysis/report'
import { decodeAnalysis } from '@/services/analysis/codec'
import { pickRacquet as pickFromCatalog } from '@/services/analysis/fromCatalog'
import { decodeExperiment } from '@/services/experiment/codec'
import { compareExperiment, type ExperimentComparison } from '@/services/experiment/compute'
import {
  EXPERIMENT_VERSION,
  type ExperimentInput,
  type PlacedWeight,
} from '@/services/experiment/schema'
import { writeLast } from '@/services/experiment/store'
import { tipWeights, type Tip } from '@/services/experiment/tips'
import type { RacquetEntry, RacquetRef } from '@/services/racqix'

/**
 * Máquina de estado compartida de Personalización (P1 del plan §7.1: «unir
 * el flujo directo y el inverso en una sola máquina de estado: mismos datos
 * de entrada, dos salidas»).
 *
 * Aquí viven la **ficha** (`base`) y las **colocaciones** (`weights`), de las
 * que se deriva todo lo demás (informe, comparación, experimento completo).
 * La pantalla **Directa** la consume hoy; la futura **Inversa** (solver
 * objetivo → receta) escribirá en la MISMA máquina para que «Aplicar esta
 * receta» caiga en la escena de la directa — por eso el estado vive aquí y
 * no dentro de `DirectFlow`.
 *
 * No es un clon de Experimentación: aquella pestaña conserva su estado
 * propio (un experimento es una cosa que se comparte aparte). Este store es
 * el flujo de Personalización, que además persiste el último en el mismo
 * almacén que Experimentación.
 */
export const useCustomizationStore = defineStore('customization', () => {
  /* -------------------------------- estado -------------------------------- */

  const base = ref<AnalysisInput>({
    ...ANALYSIS_INITIAL,
    montaje: { ...ANALYSIS_INITIAL.montaje },
  })
  const weights = ref<PlacedWeight[]>([])
  const selectedId = ref<string | null>(null)

  /* ------------------------------ derivados ------------------------------- */

  /** Raqueta elegida: vive dentro de `base.racquet`, no se borra al cambiar nada. */
  const picked = computed<RacquetRef | null>(() => base.value.racquet ?? null)

  const baseIssues = computed(() => validateInput(base.value))
  const baseValid = computed(() => baseIssues.value.length === 0)

  /** Informe de los datos básicos si están completos: alimenta la tabla. */
  const dataSheet = computed<AnalysisReport | null>(() =>
    baseValid.value ? buildReport(base.value) : null,
  )

  /** El Δ en vivo: lo que la Directa pinta en «Lo que cambia». */
  const comparison = computed<ExperimentComparison | null>(() =>
    baseValid.value
      ? compareExperiment({ v: EXPERIMENT_VERSION, base: base.value, weights: weights.value })
      : null,
  )

  /** El experimento completo, tal y como está ahora (para el QR y el guardado). */
  const experimentInput = computed<ExperimentInput>(() => ({
    v: EXPERIMENT_VERSION,
    base: base.value,
    weights: weights.value,
  }))

  /* ------------------------------ acciones ------------------------------- */

  /** Rellena la ficha con una raqueta del catálogo (badge «De serie»). */
  function pickRacquet(entry: RacquetEntry): void {
    base.value = pickFromCatalog(base.value, entry)
  }

  /**
   * «Aplicar receta»: coloca en la escena los pesos del consejo —
   * reemplazando los que hubiera, porque la receta es el conjunto completo.
   * Lo usan la Directa (consejos) y, cuando llegue, la Inversa (solver).
   */
  function applyTip(tip: Tip): void {
    weights.value = tipWeights(tip).map((w) => ({ ...w }))
    selectedId.value = null
  }

  /** Carga un experimento completo (guardado, QR `?e=`, «último»). */
  function loadExperiment(next: ExperimentInput): void {
    base.value = next.base
    weights.value = next.weights
    selectedId.value = null
  }

  /**
   * «Empezar de cero»: reinicia TODO — datos, pesos y selección — no solo
   * la ficha (mismo criterio que en Experimentación y Análisis).
   */
  function reset(): void {
    base.value = { ...ANALYSIS_INITIAL, montaje: { ...ANALYSIS_INITIAL.montaje } }
    weights.value = []
    selectedId.value = null
  }

  /**
   * Abre un payload traído por un enlace o leído por la cámara: se intenta
   * como experimento (raqueta + pesos, `?e=`) y, si no, como análisis
   * (solo ficha, `?d=`). Devuelve `false` si no es reconocible.
   */
  function openPayload(raw: string): boolean {
    const exp = decodeExperiment(raw)
    if (exp) {
      loadExperiment(exp)
      return true
    }
    const analysis = decodeAnalysis(raw)
    if (analysis) {
      base.value = analysis
      weights.value = []
      selectedId.value = null
      return true
    }
    return false
  }

  /** El último experimento se recuerda al salir, como en Experimentación. */
  watch(
    experimentInput,
    (value) => {
      if (value.weights.length > 0) writeLast(value)
    },
    { deep: true },
  )

  return {
    base,
    weights,
    selectedId,
    picked,
    baseIssues,
    baseValid,
    dataSheet,
    comparison,
    experimentInput,
    pickRacquet,
    applyTip,
    loadExperiment,
    reset,
    openPayload,
  }
})
