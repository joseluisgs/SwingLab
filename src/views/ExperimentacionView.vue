<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faMinus, faPlus, faTrash, faUpload, faWrench } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import AnalysisForm from '@/components/analysis/AnalysisForm.vue'
import QrScanner from '@/components/analysis/QrScanner.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import WeightStage from '@/components/experiment/WeightStage.vue'
import ExperimentReport from '@/components/experiment/ExperimentReport.vue'
import ExperimentComparisonPanel from '@/components/experiment/ExperimentComparisonPanel.vue'
import ReportData from '@/components/analysis/ReportData.vue'
import { buildReport, type AnalysisReport } from '@/services/analysis/report'
import { readLast, saveNamed, writeLast } from '@/services/experiment/store'
import { formatBalance } from '@/services/physics/units'
import { zoneAt } from '@/components/lab/racquet'
import { decodeAnalysis, payloadFromSearch } from '@/services/analysis/codec'
import { pickRacquet } from '@/services/analysis/fromCatalog'
import { TIPS, tipDeltas, tipWeights, type Tip } from '@/services/experiment/tips'
import { ANALYSIS_INITIAL, type AnalysisInput } from '@/services/analysis/schema'
import { validateInput } from '@/services/analysis/validate'
import type { RacquetEntry, RacquetRef } from '@/services/racqix'
import { useRacquetsStore } from '@/stores/racquets'
import {
  decodeExperiment,
  payloadFromSearch as experimentPayloadFromSearch,
} from '@/services/experiment/codec'
import { decodeExperimentPair, experimentPairFromSearch } from '@/services/experiment/comparison'
import {
  EXPERIMENT_VERSION,
  LATERAL_RULE,
  MASS_RULE,
  POS_RULE,
  type ExperimentInput,
  type PlacedWeight,
} from '@/services/experiment/schema'
import {
  canPair,
  compareExperiment,
  expandWeight,
  lateralRAt,
  type ExperimentComparison,
} from '@/services/experiment/compute'
import { splitMassText } from '@/services/experiment/mass'

/**
 * Experimentación (decisión del autor, 08/12/2026) — tres pestañas:
 *
 *  · **datos** — la misma ficha que el análisis (peso, balance, longitud y
 *    superficie de cabeza, más los secundarios), reutilizando `AnalysisForm`
 *    tal cual, con entrada por QR y cargando desde los informes guardados;
 *  · **pesos** — cualquier masa de 0,1 a 5 g en cualquier posición, **arrastrable**
 *    en el lienzo, editable y recalculado sobre la marcha. En garganta y
 *    cabeza la masa se parte en dos bolas simétricas (autor, confirmado);
 *  · **consejos** — qué buscas y qué recetas existen, con su efecto y su
 *    cuidado, y los números del doc 01 §5.
 *
 * Todo el cálculo vive en `services/experiment/compute.ts`; aquí solo se pinta.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()

type Tab = 'data' | 'weights' | 'advice' | 'compare'
const tab = ref<Tab>('data')

/** Lados de la comparativa A/B (petición del autor, 14/12/2026). */
const cmpA = ref<ExperimentInput | null>(null)
const cmpB = ref<ExperimentInput | null>(null)

/* ------------------------------- datos base ------------------------------- */

const base = ref<AnalysisInput>({
  ...ANALYSIS_INITIAL,
  montaje: { ...ANALYSIS_INITIAL.montaje },
})
/** Raqueta elegida: vive dentro de `base.racquet`, no se borra al cambiar de pestaña. */
const picked = computed<RacquetRef | null>(() => base.value.racquet ?? null)
const baseIssues = computed(() => validateInput(base.value))
const baseValid = computed(() => baseIssues.value.length === 0)

/* ------------------ tabla-resumen de la ficha ------------------ */

/** Informe de los datos básicos si están completos: alimenta la tabla. */
const dataSheet = computed<AnalysisReport | null>(() =>
  validateInput(base.value).length === 0 ? buildReport(base.value) : null,
)

/** Perfil del marco (TWU) de la raqueta elegida: solo si la ficha lo trae. */
const dataBeam = computed<readonly [number, number, number] | null>(() => {
  const slug = base.value.racquet?.slug
  if (!slug) return null
  return racquets.findBySlug(slug)?.twu?.beamProfileMm ?? null
})
const scanError = ref(false)

/** Pasa a la pestaña de pesos con los datos ya validados. */
function goWeights(): void {
  if (!baseValid.value) return
  // quien pulsa «Siguiente» sigue con el experimento actual: la oferta de
  // recuperar el último se descarta (así no quedan dos «Nuevo experimento»)
  offerSaved.value = false
  tab.value = 'weights'
  scrollToTop()
}

/** Carga un análisis guardado como datos de la raqueta. */
function loadNamed(next: AnalysisInput): void {
  base.value = next
  scanError.value = false
  tab.value = 'weights'
  scrollToTop()
}

/** Rellena la ficha con una raqueta del catálogo (badge «De serie»). */
function onPickRacquet(entry: RacquetEntry): void {
  base.value = pickRacquet(base.value, entry)
}

/**
 * «Empezar de cero» del formulario: reinicia TODO el experimento — datos,
 * pesos, selección y pestaña — no solo la ficha (bug del autor, 11/12/2026:
 * el botón dejaba los pesos y el informe en pantalla).
 */
function resetExperiment(): void {
  clearWeights()
  draft.value = { id: '', massG: 2, xCm: 54, rCm: lateralRAt(54) }
  scanError.value = false
  tab.value = 'data'
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname)
  }
  scrollToTop()
}

/**
 * Texto leído por la cámara: puede ser la URL completa (`…/analisis?d=…`)
 * o el payload suelto. Se decodifica con el MISMO codec que el enlace.
 */
function onScan(text: string): void {
  scanError.value = false
  let payload = text
  if (text.includes('?')) {
    payload = payloadFromSearch(`?${text.split('?')[1]}`) ?? ''
  }
  const decoded = decodeAnalysis(payload)
  if (!decoded) {
    scanError.value = true
    return
  }
  base.value = decoded
  tab.value = 'weights'
  scrollToTop()
}

/* --------------------------------- pesos --------------------------------- */

const weights = ref<PlacedWeight[]>([])
const selectedId = ref<string | null>(null)
let seq = 0

function newId(): string {
  seq += 1
  return `w${seq}`
}

/** Estado del «añadir» cuando no hay nada seleccionado. */
const draft = ref<PlacedWeight>({ id: '', massG: 2, xCm: 54, rCm: lateralRAt(54) })

/** La colocación que se está editando, o `null` para estar preparando una nueva. */
const editing = computed(() => weights.value.find((w) => w.id === selectedId.value) ?? null)

function select(id: string): void {
  selectedId.value = id
}

function deselect(): void {
  selectedId.value = null
}

function addWeight(): void {
  const w: PlacedWeight = { ...draft.value, id: newId() }
  weights.value = [...weights.value, w]
  selectedId.value = w.id
}

function removeWeight(id: string): void {
  weights.value = weights.value.filter((w) => w.id !== id)
  if (selectedId.value === id) selectedId.value = null
}

function clearWeights(): void {
  weights.value = []
  selectedId.value = null
}

/**
 * «Aplicar receta» (consejos): coloca en la escena los pesos del consejo —
 * reemplazando los que hubiera, porque la receta es el conjunto completo —
 * y salta a la pestaña «Pesos» para verlo y seguir editándolo.
 */
function aplicarReceta(tip: Tip): void {
  weights.value = tipWeights(tip).map((w) => ({ ...w }))
  selectedId.value = null
  posicionForzada.value = null
  tab.value = 'weights'
}

/** Mueve una colocación arrastrándola en el lienzo. */
function onMove(id: string, xCm: number, rCm: number): void {
  // arrastrar es decidir a mano: la posición deja de ser una píldora
  posicionForzada.value = null
  // la posición llega hasta el final de la raqueta; donde el aro ya no da
  // para las dos bolas, la masa se queda sobre el eje
  const r = canPair(xCm) ? rCm : 0
  weights.value = weights.value.map((w) => (w.id === id ? { ...w, xCm, rCm: r } : w))
}

/** Actualiza un campo de la colocación seleccionada. */
function patch(partial: Partial<PlacedWeight>): void {
  const id = selectedId.value
  if (!id) {
    draft.value = { ...draft.value, ...partial }
    return
  }
  weights.value = weights.value.map((w) => (w.id === id ? { ...w, ...partial } : w))
}

/**
 * Cambia la posición. Si la lateral estaba **en su valor automático** (pegada
 * al aro), la nueva posición la vuelve a calcular; si el usuario la había
 * movido a mano, se respeta su decisión — salvo que la posición deje de
 * admitir pareja (punta estrecha, mango), donde vuelve al eje.
 */
function patchX(xCm: number): void {
  const id = selectedId.value
  const base = id ? (weights.value.find((w) => w.id === id) ?? draft.value) : draft.value
  const auto = base.rCm === lateralRAt(base.xCm)
  const r = auto ? lateralRAt(xCm) : canPair(xCm) ? base.rCm : 0
  if (!id) {
    draft.value = { ...draft.value, xCm, rCm: r }
    return
  }
  weights.value = weights.value.map((w) => (w.id === id ? { ...w, xCm, rCm: r } : w))
}

/** El lateral solo existe donde el aro da para las dos bolas; si no, al eje. */
function patchR(rCm: number): void {
  const x = editing.value?.xCm ?? draft.value.xCm
  patch({ rCm: canPair(x) ? rCm : 0 })
}

/* ------------------------------- lecturas -------------------------------- */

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

/**
 * Guarda el experimento actual con nombre en este dispositivo.
 *
 * `savedTick` sirve para refrescar la lista de guardados de la pestaña: si
 * no cambia, el componente sigue montado y no vuelve a leer el almacén.
 */
const savedTick = ref(0)

function saveExperiment(name: string): void {
  saveNamed(name, experimentInput.value)
  savedTick.value += 1
}

/** El último experimento se recuerda al salir, como en análisis. */
watch(
  experimentInput,
  (value) => {
    if (value.weights.length > 0) writeLast(value)
  },
  { deep: true },
)

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

function signed(value: number, decimals: number): string {
  if (Math.abs(value) < 10 ** -decimals) return '±0'
  return `${value > 0 ? '+' : '−'}${fmt(Math.abs(value), decimals)}`
}

function balanceLabel(cm: number): string {
  const lengthMm = (base.value.lengthCm ?? 68.58) * 10
  return formatBalance({
    lengthMm,
    balanceMm: cm * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
    // dos decimales: con uno, el antes y el después no cuadran con el delta
    // en milímetros (32,0 → 32,2 con +2,4 mm)
    decimals: 2,
  })
}

/** Celdas de la barra de lecturas: antes → después con su Δ. */
const readouts = computed(() => {
  const c = comparison.value
  if (!c) return []
  return [
    {
      id: 'mass',
      label: t('learn.metric.weight'),
      before: `${fmt(c.before.massG, 1)} g`,
      after: `${fmt(c.after.massG, 1)} g`,
      delta: signed(c.delta.massG, 1),
    },
    {
      id: 'balance',
      label: t('learn.metric.balance'),
      before: balanceLabel(c.before.balanceCm),
      after: balanceLabel(c.after.balanceCm),
      delta: `${signed(c.delta.balanceMm, 1)} mm`,
    },
    {
      id: 'sw',
      label: t('learn.metric.sw'),
      before: fmt(c.before.sw, 1),
      after: fmt(c.after.sw, 1),
      delta: signed(c.delta.sw, 1),
    },
    {
      id: 'tw',
      label: t('learn.metric.tw'),
      before: fmt(c.before.tw, 2),
      after: fmt(c.after.tw, 2),
      delta: signed(c.delta.tw, 2),
    },
    {
      id: 'cop',
      label: t('learn.ss.cop'),
      before: `${fmt(c.before.copCm, 1)} cm`,
      after: `${fmt(c.after.copCm, 1)} cm`,
      delta: `${signed(c.delta.copMm, 1)} mm`,
    },
    {
      id: 'mgr',
      label: 'MGR/I',
      before: fmt(c.before.mgrI, 2),
      after: fmt(c.after.mgrI, 2),
      delta: signed(c.delta.mgrI, 2),
    },
  ]
})

const zoneLabel = computed(() => {
  const x = editing.value?.xCm ?? draft.value.xCm
  return t(`learn.zone.${zoneAt(x)}`)
})

const lateralEnabled = computed(() => {
  const x = editing.value?.xCm ?? draft.value.xCm
  return canPair(x)
})

const massValue = computed({
  get: () => editing.value?.massG ?? draft.value.massG,
  set: (v: number) => patch({ massG: v }),
})

/** Masa a paso de 0,1 g con los botones del campo (sin deslizador). */
function pasoMasa(dir: -1 | 1): void {
  const next = Math.round((massValue.value + dir * MASS_RULE.step) * 10) / 10
  massValue.value = Math.min(MASS_RULE.max, Math.max(MASS_RULE.min, next))
}

/** El campo solo acepta números: lo vacío no pone la masa a 0. */
function onMassInput(evt: Event): void {
  const el = evt.target as HTMLInputElement
  if (el.value === '') return
  const v = Number(el.value)
  if (Number.isFinite(v)) massValue.value = v
}

/** Al salir del campo, el valor se recorta al rango y el texto se recompone. */
function clampMass(evt: Event): void {
  const el = evt.target as HTMLInputElement
  if (el.value === '') {
    el.value = String(massValue.value)
    return
  }
  massValue.value = Math.min(MASS_RULE.max, Math.max(MASS_RULE.min, Number(el.value)))
  el.value = String(massValue.value)
}

const posValue = computed({
  get: () => editing.value?.xCm ?? draft.value.xCm,
  set: (v: number) => patchX(v),
})

const lateralValue = computed({
  get: () => editing.value?.rCm ?? draft.value.rCm,
  set: (v: number) => patchR(v),
})

/* ------------------- atajos de nodo (idea del «mod lab») ------------------- */

/**
 * Nodos con nombre: la misma idea que el simulador que pasó el autor — en
 * lugar de arrastrar, se preselecciona una posición conocida (12 en punto,
 * 10 y 2, 3 y 9, garganta, tapón del puño) y el usuario solo elige la masa.
 */
const NODOS = [
  { id: 'tip', xCm: 67, rCm: 0 },
  { id: 'upper', xCm: 60, rCm: lateralRAt(60) },
  { id: 'wide', xCm: 51, rCm: lateralRAt(51) },
  { id: 'throat', xCm: 35, rCm: 0 },
  { id: 'butt', xCm: 2, rCm: 0 },
] as const

/** Nodo que coincide con la posición actual (para marcarlo como activo). */
const nodoActivo = computed(() => {
  const x = posValue.value
  const r = lateralValue.value
  return NODOS.find((n) => Math.abs(n.xCm - x) < 0.05 && Math.abs(n.rCm - r) < 0.05)?.id ?? null
})

/**
 * Modo de la posición (decisión del autor, 11/12/2026): con una píldora
 * elegida **no hay deslizadores** de posición ni de lateral; solo aparecen en
 * «Posición libre».
 *
 *  · `true`  → el usuario ha pulsado «Posición libre»;
 *  · `false` → ha pulsado una píldora;
 *  · `null`  → sin decisión (arrastre o carga): se decide solo, según si la
 *              posición coincide con alguna píldora.
 */
const posicionForzada = ref<boolean | null>(null)

/**
 * ¿Se muestran activos los deslizadores de posición y de lateral?
 *
 * Solo se apagan al pulsar una píldora. **No se ocultan**: si desaparecen, la
 * fila salta y el arrastre se corta a mitad (bug del autor, 11/12/2026: «los
 * controles se mueven» y «el deslizador se vuelve loco»). Arrastrar pone la
 * decisión a `null` y los vuelve a dejar operativos.
 */
const libre = computed(() => posicionForzada.value !== false || nodoActivo.value === null)

/** Píldora «Posición libre»: vuelven los deslizadores. */
function aplicarLibre(): void {
  posicionForzada.value = true
}

/** Preselecciona un nodo: pone posición y lateral; la masa la elige él. */
function aplicarNodo(n: (typeof NODOS)[number]): void {
  posicionForzada.value = false
  posValue.value = n.xCm
  lateralValue.value = n.rCm
}

function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: 'auto' })
}

/** Aviso de que hay un último experimento en el dispositivo (igual que en análisis). */
const offerSaved = ref(false)

/** Carga el último experimento guardado: raqueta, pesos y pestaña. */
function loadLast(): void {
  const last = readLast()
  if (!last) return
  base.value = last.base
  weights.value = last.weights
  // los ids restaurados no deben chocar con los que salgan del contador
  seq = last.weights.reduce((max, w) => Math.max(max, Number(w.id.slice(1)) || 0), seq)
  scanError.value = false
  offerSaved.value = false
  tab.value = 'weights'
  scrollToTop()
}

/** Carga un experimento de la lista de guardados: raqueta, pesos y pestaña. */
function loadExperiment(next: ExperimentInput): void {
  base.value = next.base
  weights.value = next.weights
  // los ids restaurados no deben chocar con los que salgan del contador
  seq = next.weights.reduce((max, w) => Math.max(max, Number(w.id.slice(1)) || 0), seq)
  scanError.value = false
  selectedId.value = null
  offerSaved.value = false
  tab.value = 'weights'
  scrollToTop()
}

/**
 * «Nuevo experimento»: reinicia SOLO lo de pantalla (datos, pesos, selección
 * y pestaña) — el mismo rótulo que en la oferta, como «Nuevo análisis» en
 * Análisis. Lo guardado en el dispositivo sigue ahí, por si quiere volver
 * atrás.
 */
function startNew(): void {
  resetExperiment()
  offerSaved.value = false
}

/**
 * Un enlace/QR de experimentación (`?e=`) manda sobre el estado guardado:
 * se restauran la raqueta Y cada peso en su sitio, tal y como los colocó.
 */
onMounted(() => {
  // Catálogo de raquetas (perezoso: se descarga una vez y queda en IndexedDB).
  void racquets.ensureCatalog()

  // Un enlace de comparativa A/B (`?c=`) manda sobre todo lo demás: abre
  // directamente la pestaña con los dos lados cargados (mismo criterio que
  // en análisis).
  const pairPayload = experimentPairFromSearch(window.location.search)
  if (pairPayload !== null) {
    const pair = decodeExperimentPair(pairPayload)
    if (pair) {
      cmpA.value = pair.a
      cmpB.value = pair.b
      tab.value = 'compare'
      return
    }
  }

  const payload = experimentPayloadFromSearch(window.location.search)
  if (payload === null) {
    // sin enlace: se ofrece recuperar el último (no se abre solo, como en análisis)
    offerSaved.value = readLast() !== null
    return
  }
  const decoded = decodeExperiment(payload)
  if (decoded) {
    base.value = decoded.base
    weights.value = decoded.weights
    tab.value = 'weights'
    scanError.value = false
  } else {
    scanError.value = true
  }
})

/* ----------------------------- pestaña consejos ---------------------------- */

/** Acordeón: un consejo abierto a la vez (null = ninguno). */
const abierto = ref<string | null>(null)

/** Δ con signo y decimales al locale («+9,8» / «−3,7»). */
function fmtDelta(value: number, decimals: number): string {
  const n = new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(value))
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${n}`
}

/** Ancho de barra proporcional a un techo razonable de cada magnitud. */
function pct(value: number, tope: number): number {
  return Math.min(100, Math.round((Math.abs(value) / tope) * 100))
}

/** Las tres barras del gráfico de un consejo (efecto sobre 300 g · 32 cm). */
function barras(tip: Tip): { id: string; label: string; value: string; pct: number }[] {
  const d = tipDeltas(tip)
  return [
    {
      id: 'sw',
      label: t('experiment.tips.chart.sw'),
      value: fmtDelta(d.sw, 1),
      pct: pct(d.sw, 12),
    },
    {
      id: 'tw',
      label: t('experiment.tips.chart.tw'),
      value: fmtDelta(d.tw, 2),
      pct: pct(d.tw, 0.6),
    },
    {
      id: 'balance',
      label: t('experiment.tips.chart.balance'),
      value: `${fmtDelta(d.balanceMm, 1)} mm`,
      pct: pct(d.balanceMm, 6),
    },
  ]
}
</script>

<template>
  <section class="sl-container sl-rise sl-exp">
    <header class="sl-exp__head">
      <h1>{{ t('sections.experimentacion.title') }}</h1>
      <p class="sl-exp__intro">{{ t('sections.experimentacion.text') }}</p>
    </header>

    <!-- barra de pestañas centrada y pegajosa: misma píldora que el resto de
         la app (.sl-tablist / .sl-tab de lab.css) -->
    <div class="sl-exp__tabs">
      <div class="sl-tablist" role="tablist" :aria-label="t('experiment.title')">
        <button
          v-for="id in ['data', 'weights', 'advice', 'compare'] as const"
          :key="id"
          type="button"
          class="sl-tab"
          :class="{ 'is-active': tab === id }"
          role="tab"
          :aria-selected="tab === id"
          @click="tab = id"
        >
          {{ t(`experiment.tabs.${id}`) }}
        </button>
      </div>
    </div>

    <!-- la raqueta elegida: fuera de la pestaña de datos, para que NO se
         pierda al pasar a pesos o consejos (petición del autor) -->
    <div v-if="tab !== 'data' && tab !== 'compare' && picked" class="sl-exp__picked">
      <RacquetPhoto :entry="picked" />
    </div>

    <!-- aviso de último experimento: se indica, no se abre solo (como en análisis) -->
    <aside v-if="offerSaved && tab !== 'compare'" class="sl-exp__offer" role="status">
      <div class="sl-exp__offerText">
        <strong>{{ t('experiment.offer.last') }}</strong>
        <span>{{ t('experiment.offer.hint') }}</span>
      </div>
      <div class="sl-exp__offerActions">
        <button type="button" class="sl-btn sl-btn--primary" @click="loadLast">
          <FontAwesomeIcon :icon="faUpload" aria-hidden="true" />
          {{ t('experiment.offer.load') }}
        </button>
        <button type="button" class="sl-btn sl-btn--ghost" @click="startNew">
          <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
          {{ t('experiment.offer.new') }}
        </button>
      </div>
    </aside>

    <!-- ======================= pestaña: comparativa A/B ======================= -->
    <template v-if="tab === 'compare'">
      <ExperimentComparisonPanel v-model:a="cmpA" v-model:b="cmpB" :current="experimentInput" />
    </template>

    <!-- ======================= pestaña: datos ======================= -->
    <template v-if="tab === 'data'">
      <p class="sl-exp__hint">{{ t('experiment.data.hint') }}</p>

      <p v-if="scanError" class="sl-exp__error" role="alert">
        {{ t('analysis.error.load') }}
      </p>

      <div class="sl-exp__search">
        <RacquetSearch @select="onPickRacquet" />
        <!-- la elegida, marcada debajo: mismo sitio que en análisis -->
        <RacquetPhoto v-if="picked" :entry="picked" />
      </div>

      <!-- tabla-resumen de la ficha: la MISMA que el informe de análisis,
           con el perfil del marco (petición del autor, 14/12/2026:
           «faltan datos… la información no es la misma»). Se actualiza sola
           mientras se teclea. -->
      <section v-if="dataSheet" class="sl-card">
        <h3 class="sl-card__title">{{ t('analysis.report.data') }}</h3>
        <ReportData :report="dataSheet" :beam="dataBeam" />
      </section>

      <AnalysisForm
        v-model="base"
        :issues="baseIssues"
        generate-label-key="experiment.data.next"
        @generate="goWeights"
        @reset="resetExperiment"
      />

      <!-- misma maquetación que en análisis: recuadro discontinuo con su
           título y su pista, y la lista de guardados como tarjeta aparte -->
      <div class="sl-exp__scan">
        <h2 class="sl-exp__scanTitle">{{ t('analysis.scan.title') }}</h2>
        <p class="sl-exp__scanHint">{{ t('analysis.scan.hint') }}</p>
        <QrScanner @scan="onScan" />
      </div>
      <SavedList @load="loadNamed" />
    </template>

    <!-- ======================= pestaña: pesos ======================= -->
    <template v-else-if="tab === 'weights'">
      <div class="sl-card">
        <!-- pista de la pestaña Pesos: con raqueta elegida no se habla de la
             ficha de fábrica (no es la que está en pantalla) -->
        <p class="sl-exp__hint">
          {{ picked ? t('experiment.weights.hintChosen') : t('experiment.weights.hint') }}
        </p>

        <WeightStage
          :weights="weights"
          :selected-id="selectedId"
          :locale="settings.locale"
          :alt="t('experiment.weights.stageAlt')"
          :strung="base.montaje.strung"
          :overgrip="base.montaje.overgrip"
          @select="select"
          @move="onMove"
        />

        <!-- estado de la raqueta de partida: sin este rótulo, el peso de la
             ficha se lee como si ya incluyera lo que no está montado -->
        <p v-if="comparison" class="sl-exp__state">
          {{
            t('experiment.weights.state', {
              mass: fmt(comparison.before.massG, 1),
              state: base.montaje.strung
                ? t('experiment.weights.stateStrung')
                : t('experiment.weights.stateUnstrung'),
            })
          }}
        </p>

        <!-- posición: mismos tabs-píldora que Aprendizaje y las secciones de
             Datos/Pesos/Consejos (.sl-tablist / .sl-tab de lab.css, 12/12/2026);
             los deslizadores solo se activan en «Posición libre» -->
        <div class="sl-exp__pos">
          <span class="sl-exp__posLabel">{{ t('experiment.weights.positionLabel') }}</span>
          <div class="sl-tablist" role="group" :aria-label="t('experiment.weights.nodesLabel')">
            <button
              v-for="n in NODOS"
              :key="n.id"
              type="button"
              class="sl-tab sl-exp__node"
              :class="{ 'is-active': !libre && nodoActivo === n.id }"
              :aria-pressed="!libre && nodoActivo === n.id"
              @click="aplicarNodo(n)"
            >
              {{ t(`experiment.weights.nodes.${n.id}`) }}
            </button>
            <button
              type="button"
              class="sl-tab sl-exp__node"
              :class="{ 'is-active': libre }"
              :aria-pressed="libre"
              @click="aplicarLibre"
            >
              {{ t('experiment.weights.nodes.free') }}
            </button>
          </div>
          <!-- con una píldora no hay deslizador: aquí se ve la posición que
               ha fijado la píldora -->
          <p v-if="!libre" class="sl-exp__posValue sl-num">
            {{ fmt(posValue, 1) }} cm · {{ zoneLabel }}
          </p>
        </div>

        <!-- control único: edita la seleccionada o prepara la siguiente -->
        <div class="sl-exp__controls">
          <!-- masa: campo con botones de ±0,1 g. Sin deslizador (decisión del
               autor, 11/12/2026): el rango es de 0,1 a 5 g y el deslizador
               medía 668 px en un modo y 128 px en el otro -->
          <fieldset class="sl-exp__group sl-exp__group--mass">
            <legend>
              {{ t('experiment.weights.mass') }}:
              <strong class="sl-num">{{ fmt(massValue, 1) }} g</strong>
            </legend>
            <div class="sl-exp__row">
              <button
                type="button"
                class="sl-exp__step"
                :disabled="massValue <= MASS_RULE.min"
                :aria-label="t('experiment.weights.stepDown')"
                @click="pasoMasa(-1)"
              >
                <FontAwesomeIcon :icon="faMinus" aria-hidden="true" />
              </button>
              <input
                :value="massValue"
                class="sl-exp__number sl-num"
                type="number"
                inputmode="decimal"
                :min="MASS_RULE.min"
                :max="MASS_RULE.max"
                :step="MASS_RULE.step"
                :aria-label="t('experiment.weights.mass')"
                @input="onMassInput"
                @blur="clampMass"
              />
              <span class="sl-exp__unit" aria-hidden="true">g</span>
              <button
                type="button"
                class="sl-exp__step"
                :disabled="massValue >= MASS_RULE.max"
                :aria-label="t('experiment.weights.stepUp')"
                @click="pasoMasa(1)"
              >
                <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
              </button>
            </div>
          </fieldset>

          <fieldset
            class="sl-exp__group sl-exp__group--grow"
            :disabled="!libre"
            :aria-hidden="!libre"
          >
            <legend>
              {{ t('experiment.weights.position') }}:
              <strong class="sl-num">{{ fmt(posValue, 1) }} cm</strong>
              · {{ zoneLabel }}
            </legend>
            <input
              :value="posValue"
              class="sl-exp__range"
              type="range"
              :min="POS_RULE.min"
              :max="POS_RULE.max"
              :step="POS_RULE.step"
              :aria-label="t('experiment.weights.position')"
              @input="posValue = Number(($event.target as HTMLInputElement).value)"
            />
          </fieldset>

          <fieldset
            class="sl-exp__group sl-exp__group--grow"
            :disabled="!lateralEnabled"
            :aria-hidden="!lateralEnabled"
          >
            <legend>
              {{ t('experiment.weights.lateral') }}:
              <strong class="sl-num">
                {{ lateralEnabled ? `${fmt(lateralValue, 1)} cm` : t('experiment.weights.axis') }}
              </strong>
            </legend>
            <input
              :value="lateralValue"
              class="sl-exp__range"
              type="range"
              min="0"
              :max="LATERAL_RULE.max"
              :step="LATERAL_RULE.step"
              :aria-label="t('experiment.weights.lateral')"
              @input="lateralValue = Number(($event.target as HTMLInputElement).value)"
            />
          </fieldset>

          <!-- acciones en SU PROPIA FILA: dentro de la fila de controles, el
               botón «Añadir peso» (uno solo) repartía el espacio distinto que
               «Dejar de editar + Quitar» y toda la fila cambiaba de ancho
               (medido: 352 ↔ 251 px; petición del autor, 11/12/2026) -->
        </div>

        <div class="sl-exp__actions">
          <button v-if="editing" type="button" class="sl-btn sl-btn--ghost" @click="deselect">
            {{ t('experiment.weights.deselect') }}
          </button>
          <button
            v-if="editing"
            type="button"
            class="sl-btn sl-btn--ghost"
            @click="removeWeight(editing.id)"
          >
            <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            {{ t('experiment.weights.remove') }}
          </button>
          <button v-else type="button" class="sl-btn sl-btn--primary" @click="addWeight">
            <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
            {{ t('experiment.weights.add') }}
          </button>
        </div>

        <div v-if="weights.length === 0" class="sl-exp__empty">
          {{ t('experiment.weights.empty') }}
        </div>

        <ul v-else class="sl-exp__list">
          <li
            v-for="w in weights"
            :key="w.id"
            class="sl-exp__item"
            :class="{ 'is-selected': w.id === selectedId }"
          >
            <button type="button" class="sl-exp__pick" @click="select(w.id)">
              <span class="sl-num">
                <template v-if="expandWeight(w)[0]?.paired">
                  {{
                    t('experiment.weights.twoBalls', {
                      mass: splitMassText(w.massG, settings.locale),
                    })
                  }}
                </template>
                <template v-else>{{ fmt(w.massG, 1) }} g</template>
                · {{ fmt(w.xCm, 1) }} cm · {{ t(`learn.zone.${zoneAt(w.xCm)}`) }} ·
                {{ w.rCm > 0 ? `${fmt(w.rCm, 1)} cm` : t('experiment.weights.axis') }}
              </span>
            </button>
            <button
              type="button"
              class="sl-exp__remove"
              :aria-label="t('experiment.weights.remove')"
              @click="removeWeight(w.id)"
            >
              <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            </button>
          </li>
          <li class="sl-exp__item sl-exp__item--clear">
            <button type="button" class="sl-btn sl-btn--ghost" @click="clearWeights">
              <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
              {{ t('experiment.weights.clear') }}
            </button>
            <!-- empezar de cero SIN irse a la pestaña de datos -->
            <button type="button" class="sl-btn sl-btn--ghost" @click="startNew">
              <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
              {{ t('experiment.weights.new') }}
            </button>
          </li>
        </ul>

        <!-- lecturas: antes → después, en vivo. Van DESPUÉS de la lista de
             pesos, que es lo que pidió el autor (11/12/2026) -->
        <div class="sl-readouts">
          <div v-for="r in readouts" :key="r.id" class="sl-stat">
            <span class="sl-stat__k">{{ r.label }}</span>
            <span class="sl-stat__v sl-num">{{ r.after }}</span>
            <!-- sin pesos no hay «antes» que tachar (petición del autor,
                 12/12/2026) -->
            <span v-if="weights.length > 0" class="sl-stat__d sl-num">
              <span class="sl-stat__before">{{ r.before }}</span>
              {{ r.delta }}
            </span>
          </div>
        </div>
      </div>

      <!-- informe: sale en cuanto hay un peso, con el antes y el después
           superpuestos en la misma gráfica -->
      <div v-if="comparison && weights.length > 0" class="sl-card">
        <ExperimentReport
          :comparison="comparison"
          :input="experimentInput"
          @save="saveExperiment"
        />
      </div>

      <!-- guardados: la MISMA lista que en Análisis, con los experimentos de
           este dispositivo (unificación pedida por el autor, 12/12/2026).
           `savedTick` la recrea al guardar, para que el nombre recién
           escrito aparezca sin cambiar de pestaña -->
      <div class="sl-card">
        <SavedList
          :key="savedTick"
          kind="experiment"
          title-key="experiment.save.list"
          empty-key="experiment.save.empty"
          @load-experiment="loadExperiment"
        />
      </div>
    </template>

    <!-- ======================= pestaña: consejos =======================
         Condición explícita (antes era un `v-else` colgando de «el resto»):
         con la comparativa A/B fuera de la cadena, al abrir esa pestaña se
         cumplían los dos falsos y caía aquí, pintando consejos debajo de la
         comparativa (fallos del autor, 14/12/2026). -->
    <template v-else-if="tab === 'advice'">
      <div class="sl-card">
        <h2 class="sl-card__title">{{ t('experiment.tips.title') }}</h2>
        <p class="sl-exp__hint">{{ t('experiment.tips.intro') }}</p>

        <!-- acordeón: uno abierto a la vez; al abrir, texto + mini raqueta + gráfico -->
        <ul class="sl-tips">
          <li v-for="tip in TIPS" :key="tip.id" class="sl-tips__item">
            <button
              type="button"
              class="sl-tips__head"
              :aria-expanded="abierto === tip.id"
              :aria-controls="`sl-tip-${tip.id}`"
              @click="abierto = abierto === tip.id ? null : tip.id"
            >
              <span class="sl-tips__title">{{ t(`experiment.tips.${tip.id}.title`) }}</span>
              <span class="sl-tips__mark" aria-hidden="true">
                <FontAwesomeIcon :icon="abierto === tip.id ? faMinus : faPlus" />
              </span>
            </button>

            <div v-if="abierto === tip.id" :id="`sl-tip-${tip.id}`" class="sl-tips__body">
              <p class="sl-tips__text">{{ t(`experiment.tips.${tip.id}.text`) }}</p>

              <div class="sl-tips__grid">
                <!-- mini raqueta con las mods del consejo -->
                <div class="sl-tips__stage">
                  <WeightStage
                    :weights="tipWeights(tip)"
                    :selected-id="null"
                    :locale="settings.locale"
                    :alt="t('experiment.tips.alt')"
                    :strung="base.montaje.strung"
                    :overgrip="base.montaje.overgrip"
                    readonly
                  />
                </div>

                <!-- gráfico: qué cambia con estos gramos -->
                <div class="sl-tips__chart">
                  <p class="sl-tips__chartHint">{{ t('experiment.tips.chart.hint') }}</p>
                  <div v-for="b in barras(tip)" :key="b.id" class="sl-tips__bar">
                    <span class="sl-tips__barLabel">{{ b.label }}</span>
                    <span class="sl-tips__barTrack">
                      <span class="sl-tips__barFill" :style="{ width: `${b.pct}%` }" />
                    </span>
                    <span class="sl-tips__barValue sl-num">{{ b.value }}</span>
                  </div>
                </div>
              </div>

              <p class="sl-tips__care">⚠ {{ t(`experiment.tips.${tip.id}.care`) }}</p>

              <div class="sl-tips__apply">
                <button type="button" class="sl-btn sl-btn--primary" @click="aplicarReceta(tip)">
                  <FontAwesomeIcon :icon="faWrench" aria-hidden="true" />
                  {{ t('experiment.tips.apply') }}
                </button>
              </div>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sl-exp {
  display: grid;
  /* Pista con suelo a cero: sin esto la columna crece hasta el min-content
     de los hijos y todas las cajas se salen 3 px del contenedor a 320 px
     (mismo fallo que el fieldset de /configuracion, medido 11/12/2026). */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

/* Tarjeta contenedora (mismo aspecto que las del informe). */
.sl-card {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-card__title {
  margin: 0;
  font-size: var(--sl-text-h2);
  text-align: center;
}

.sl-exp__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-2);
}

.sl-exp__intro {
  margin: 0;
  max-width: 68ch;
  color: var(--sl-text-mute);
}

.sl-exp__hint {
  margin: 0;
  color: var(--sl-text-mute);
}

.sl-exp__error {
  margin: 0;
  padding: var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  /* tokens que existen: con `--sl-danger-soft` (inexistente) el fondo caía en
     el azul de acento y el error se veía como un aviso */
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}

/* Recuadro de «cargar los datos»: MISMA maquetación que en análisis
   (título, pista y botón a la izquierda sobre fondo discontinuo). */
.sl-exp__scan {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
  justify-items: start;
}

.sl-exp__scanTitle {
  margin: 0;
  font-size: var(--sl-text-h2);
}

.sl-exp__scanHint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* La raqueta elegida, visible también en las pestañas que no son «datos». */
.sl-exp__picked {
  display: grid;
  justify-items: start;
}

/* Aviso de que hay un último experimento guardado en este dispositivo
   (mismo estilo que el de análisis). */
.sl-exp__offer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding: var(--sl-space-3) var(--sl-space-4);
  border: 1px solid var(--sl-accent);
  border-radius: var(--sl-radius-md);
  background: var(--sl-accent-soft);
}

.sl-exp__offerText {
  display: grid;
  gap: 2px;
  font-size: var(--sl-text-sm);
}

.sl-exp__offerText strong {
  font-weight: var(--sl-weight-bold);
}

.sl-exp__offerText span {
  color: var(--sl-text-mute);
}

.sl-exp__offerActions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

/* Buscador de raquetas reales: por encima del formulario de datos, y
   debajo la ficha de la raqueta elegida (marca · modelo · año + foto). */
.sl-exp__search {
  display: grid;
  gap: var(--sl-space-4);
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

/* Barra de pestañas: centrada y pegajosa bajo la cabecera REAL (token
   `--sl-header-real`, medido en App.vue). Con la altura fija de 60 px se
   metían debajo de la navegación en escritorio, donde la cabecera mide
   113 px — el mismo fallo que ya tuvieron las de Aprendizaje. */
.sl-exp__tabs {
  position: sticky;
  top: var(--sl-header-real);
  z-index: 30;
  display: flex;
  justify-content: center;
  padding-block: var(--sl-space-2);
  background: var(--sl-bg-soft);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--sl-divider);
}

/* El aspecto de los botones lo manda `.sl-tablist` / `.sl-tab` de lab.css:
   aquí solo va la barra pegajosa. */

/* --------------------------------- controles --------------------------------- */

/* Estado de la raqueta de partida: sin este rótulo, el peso de la ficha se
   lee como si ya incluyera lo que no está montado. Centrado, igual que las
   píldoras y los botones (petición del autor, 12/12/2026). */
.sl-exp__state {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

/* Bloque de posición: rótulo, píldoras y la posición que fija la píldora. */
.sl-exp__pos {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: center;
}

.sl-exp__posLabel {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Píldoras de posición: el aspecto lo manda `.sl-tablist` / `.sl-tab` de
   lab.css (mismos tabs que Aprendizaje y las secciones de Datos, Pesos y
   Consejos, 12/12/2026). `.sl-exp__node` queda SOLO como gancho de test. */

/* Posición que ha fijado la píldora: con ella no hay deslizador que la
   muestre, así que va en su propia línea. */
.sl-exp__posValue {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
  /* todas las cajas a la misma altura: antes cada una llevaba la suya y los
     controles no quedaban en línea (petición del autor, 11/12/2026) */
  align-items: stretch;
  /* centrado como el resto de la pestaña (píldoras, rótulos): cuando la fila
     se parte en resoluciones pequeñas, las cajas quedan sueltas a la
     izquierda y el desbarajuste era enorme (autor, 12/12/2026) */
  justify-content: center;
}

.sl-exp__group {
  display: grid;
  /* el control, abajo del todo: así las tres filas quedan alineadas aunque
     una leyenda («Masa…») se parta en dos líneas */
  align-content: end;
  gap: var(--sl-space-2);
  min-width: min(100%, 15rem);
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
}

.sl-exp__group--grow {
  flex: 1 1 15rem;
}

/* masa: caja de ANCHO FIJO — no debe estirarse ni encogerse según lo que
   diga la leyenda (medido: 272 ↔ 372 px según el reparto, y eso movía el
   resto de la fila; petición del autor, 11/12/2026) */
.sl-exp__group--mass {
  flex: 0 0 auto;
  width: min(100%, 17rem);
  min-width: min(100%, 17rem);
}

.sl-exp__group legend {
  padding-inline: var(--sl-space-1);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__group:disabled {
  opacity: 0.55;
}

.sl-exp__range {
  width: 100%;
}

/* masa: el deslizador y el campo numérico van de la mano, para poder
   teclear «0,3» sin apartar la vista del control. Los dos se apoyan en la
   MISMA línea de abajo: el campo es más alto que el deslizador y, centrado,
   lo dejaba 14 px por encima de los otros dos (petición del autor).
   Los botones van CENTRADOS dentro de la caja (petición del autor,
   12/12/2026): la caja mide 17 rem y los cuatro elementos no la llenan. */
.sl-exp__row {
  display: flex;
  gap: var(--sl-space-2);
  align-items: center;
  justify-content: center;
}

/* botones ± del campo de masa: 44 px, toque cómodo en móvil */
.sl-exp__step {
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  flex: 0 0 auto;
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
  color: var(--sl-text);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}

.sl-exp__step:disabled {
  opacity: 0.45;
  cursor: default;
}

.sl-exp__unit {
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
}

.sl-exp__row .sl-exp__range {
  flex: 1;
  min-width: 0;
}

.sl-exp__number {
  width: 6rem;
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-2);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm, var(--sl-radius-md));
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
  text-align: center;
}

.sl-exp__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  /* fila propia: siempre en el mismo sitio, con el mismo ancho, y centrada
     como el resto de la pestaña (petición del autor, 12/12/2026) */
  justify-content: center;
  margin-top: var(--sl-space-3);
}

/* --------------------------------- lista --------------------------------- */

.sl-exp__empty {
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text-mute);
  text-align: center;
}

.sl-exp__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exp__item {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  padding: var(--sl-space-1) var(--sl-space-2);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-exp__item.is-selected {
  outline: 2px solid var(--sl-accent);
}

.sl-exp__item--clear {
  justify-content: center;
  background: transparent;
}

.sl-exp__pick {
  flex: 1;
  min-height: var(--sl-tap);
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.sl-exp__remove {
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
  cursor: pointer;
}

.sl-exp__remove:hover {
  color: var(--sl-danger, var(--sl-text));
}

/* --------------------------------- lecturas --------------------------------- */

.sl-readouts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: var(--sl-space-3);
}

.sl-stat {
  display: grid;
  gap: var(--sl-space-1);
  padding: var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-stat__k {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.sl-stat__v {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
}

.sl-stat__d {
  font-size: var(--sl-text-sm);
  color: var(--sl-accent);
}

.sl-stat__before {
  color: var(--sl-text-mute);
  text-decoration: line-through;
}

/* --------------------------------- consejos --------------------------------- */

/* Acordeón: cabecera con el título y, al abrir, texto + mini raqueta + gráfico. */
.sl-tips {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-tips__item {
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-tips__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  width: 100%;
  min-height: var(--sl-tap);
  padding: var(--sl-space-3) var(--sl-space-4);
  border: 0;
  border-radius: var(--sl-radius-md);
  background: transparent;
  color: var(--sl-text);
  font: inherit;
  font-weight: var(--sl-weight-bold);
  text-align: left;
  cursor: pointer;
}

.sl-tips__head:hover {
  background: var(--sl-accent-soft);
}

.sl-tips__head:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: -2px;
}

.sl-tips__mark {
  flex: none;
  color: var(--sl-accent);
  font-size: var(--sl-text-xl);
  line-height: 1;
}

.sl-tips__apply {
  display: flex;
  justify-content: flex-end;
}

.sl-tips__body {
  display: grid;
  gap: var(--sl-space-3);
  padding: 0 var(--sl-space-4) var(--sl-space-4);
}

.sl-tips__text {
  margin: 0;
  max-width: 70ch;
  color: var(--sl-text-mute);
}

.sl-tips__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: var(--sl-space-4);
  align-items: center;
}

@media (max-width: 700px) {
  .sl-tips__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Controles de Pesos en configuraciones pequeñas: los TRES cajas uno debajo
   del otro y las dos de deslizador con el mismo ancho. Medido: la fila se
   partía en 2+1 (masa y posición arriba, lateral a todo el ancho abajo) entre
   760 y 860 px de ventana, y las cajas salían 272 / 412 / 696 (petición del
   autor, 11 y 12/12/2026). Por debajo de 879 px todo va apilado. */
@media (max-width: 879px) {
  .sl-exp__controls {
    flex-direction: column;
    align-items: center;
  }

  /* en columna, el flex-basis sería la ALTURA: hay que anularlo */
  .sl-exp__group,
  .sl-exp__group--grow {
    flex: 0 0 auto;
    width: 100%;
    min-width: 0;
  }

  /* la masa no es un deslizador: se queda en su ancho y se centra */
  .sl-exp__group--mass {
    flex: 0 0 auto;
    width: min(100%, 17rem);
    min-width: 0;
  }
}

.sl-tips__stage {
  padding: var(--sl-space-2);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

/* Gráfico de efecto: tres barras con su cifra. */
.sl-tips__chart {
  display: grid;
  gap: var(--sl-space-2);
  align-content: start;
}

.sl-tips__chartHint {
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-tips__bar {
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr) 5rem;
  align-items: center;
  gap: var(--sl-space-2);
  font-size: var(--sl-text-sm);
}

.sl-tips__barLabel {
  color: var(--sl-text-mute);
}

.sl-tips__barTrack {
  display: block;
  height: 8px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  overflow: hidden;
}

.sl-tips__barFill {
  display: block;
  height: 100%;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent);
}

.sl-tips__barValue {
  text-align: right;
  font-weight: var(--sl-weight-bold);
}

.sl-tips__care {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* ------------------------------------------------------------------
   Impresión: A4 con la escena, las lecturas y el informe. Fuera la
   navegación (pestañas), los controles de edición y las ayudas de uso:
   en papel no se arrastra nada. Los colores de la raqueta (azul del
   «antes», naranja del «después») salen con `print-color-adjust`.
   ------------------------------------------------------------------ */
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  .sl-exp {
    gap: 8px;
    width: auto;
    margin: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Navegación y controles: no van al papel. */
  .sl-exp__tabs,
  .sl-exp__hint,
  .sl-exp__error,
  .sl-exp__offer,
  .sl-exp__controls,
  .sl-tips,
  .sl-exp__list,
  .sl-btn {
    display: none !important;
  }

  .sl-card {
    break-inside: avoid;
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 8px 10px;
  }

  .sl-exp__intro,
  .sl-exp__why,
  .sl-exp__recipeEffect,
  .sl-exp__recipeCare {
    color: #333;
  }

  .sl-exp__recipe {
    background: #f4f4f4;
    break-inside: avoid;
  }
}
</style>
