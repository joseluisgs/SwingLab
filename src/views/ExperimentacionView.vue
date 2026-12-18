<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faMinus, faPlus, faUpload, faWrench } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import AnalysisForm from '@/components/analysis/AnalysisForm.vue'
import QrScanner from '@/components/analysis/QrScanner.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import CalibrationNotice from '@/components/ui/CalibrationNotice.vue'
import WeightStage from '@/components/experiment/WeightStage.vue'
import WeightEditor from '@/components/experiment/WeightEditor.vue'
import ExperimentReport from '@/components/experiment/ExperimentReport.vue'
import ExperimentComparisonPanel from '@/components/experiment/ExperimentComparisonPanel.vue'
import ReportData from '@/components/analysis/ReportData.vue'
import { buildReport, type AnalysisReport } from '@/services/analysis/report'
import { readLast, saveNamed, writeLast } from '@/services/experiment/store'
import { saveNamed as saveAnalysisNamed } from '@/services/analysis/store'
import { formatBalance } from '@/services/physics/units'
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
  type ExperimentInput,
  type PlacedWeight,
} from '@/services/experiment/schema'
import { compareExperiment, type ExperimentComparison } from '@/services/experiment/compute'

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

/**
 * «Actualizar» en la lista de ANÁLISIS que hay en esta pantalla: guarda la
 * ficha actual con ese nombre y **ese id** (reemplaza en el sitio, sin
 * duplicar). La lista de experimentos va por `saveExperiment`.
 */
function updateAnalysis(name: string, id?: string): void {
  saveAnalysisNamed(name, base.value, id)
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
  weights.value = []
  selectedId.value = null
  editorRef.value?.reset()
  scanError.value = false
  // Nada nuevo que actualizar: el campo de nombre se queda vacío.
  savedExpId.value = ''
  savedExpName.value = ''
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
  // Viene de un QR: no apunta a ningún experimento guardado con nombre.
  savedExpId.value = ''
  savedExpName.value = ''
  tab.value = 'weights'
  scrollToTop()
}

/* --------------------------------- pesos --------------------------------- */

/** Lista de colocaciones y la seleccionada: el resto del estado vive en
 *  `WeightEditor` (pieza compartida con la Directa, 15/12/2026). */
const weights = ref<PlacedWeight[]>([])
const selectedId = ref<string | null>(null)

/** Referencia al editor, para reiniciar su estado interno. */
const editorRef = ref<InstanceType<typeof WeightEditor> | null>(null)

/**
 * «Aplicar receta» (consejos): coloca en la escena los pesos del consejo —
 * reemplazando los que hubiera, porque la receta es el conjunto completo —
 * y salta a la pestaña «Pesos» para verlo y seguir editándolo.
 */
function aplicarReceta(tip: Tip): void {
  weights.value = tipWeights(tip).map((w) => ({ ...w }))
  selectedId.value = null
  editorRef.value?.reset()
  tab.value = 'weights'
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
 * Rótulo de la ficha de partida que encabeza el editor («partes de 300,0 g
 * encordada»): sin él, el peso de la ficha se lee como si ya incluyera lo
 * que no está montado. `null` mientras no haya comparación.
 */
const stateText = computed<string | null>(() => {
  const c = comparison.value
  if (!c) return null
  return t('experiment.weights.state', {
    mass: fmt(c.before.massG, 1),
    state: base.value.montaje.strung
      ? t('experiment.weights.stateStrung')
      : t('experiment.weights.stateUnstrung'),
  })
})

/**
 * Guarda el experimento actual con nombre en este dispositivo.
 *
 * `savedTick` sirve para refrescar la lista de guardados de la pestaña: si
 * no cambia, el componente sigue montado y no vuelve a leer el almacén.
 */
const savedTick = ref(0)

/** Id y nombre del experimento al que apunta la pantalla (vacío si ninguno). */
const savedExpId = ref('')
const savedExpName = ref('')

function saveExperiment(name: string, id?: string): void {
  // El id (de la fila de «actualizar» o del cargado) hace que se reemplace
  // en el sitio: ni duplicados al sincronizar ni entrada nueva por actualizar.
  const next = saveNamed(
    name,
    experimentInput.value,
    undefined,
    (id ?? savedExpId.value) || undefined,
  )
  const hecho = next[0]
  savedExpId.value = hecho?.id ?? ''
  savedExpName.value = hecho?.name ?? ''
  savedTick.value += 1
}

/** La lista dice qué experimento se cargó: su nombre va al campo. */
function onLoadedExp(meta: { id: string; name: string }): void {
  savedExpId.value = meta.id
  savedExpName.value = meta.name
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

/* ------------------- atajos de nodo: en `WeightEditor` ------------------- */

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
  scanError.value = false
  offerSaved.value = false
  // No es un guardado con nombre: no hay nada que actualizar.
  savedExpId.value = ''
  savedExpName.value = ''
  tab.value = 'weights'
  scrollToTop()
}

/** Carga un experimento de la lista de guardados: raqueta, pesos y pestaña. */
function loadExperiment(next: ExperimentInput): void {
  base.value = next.base
  weights.value = next.weights
  scanError.value = false
  selectedId.value = null
  offerSaved.value = false
  // Recién cargado de la lista: su id/nombre los pone `onLoadedExp`.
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

    <!-- calibración de la máquina (tarea 5): interruptor único -->
    <CalibrationNotice />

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
        <h2 class="sl-card__title">{{ t('analysis.report.data') }}</h2>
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
      <SavedList @load="loadNamed" @update="updateAnalysis" />
    </template>

    <!-- ======================= pestaña: pesos ======================= -->
    <template v-else-if="tab === 'weights'">
      <div class="sl-card">
        <!-- editor de colocaciones: pieza compartida con la pantalla
             Directa de Personalización (15/12/2026) -->
        <WeightEditor
          ref="editorRef"
          v-model:weights="weights"
          v-model:selected-id="selectedId"
          :strung="base.montaje.strung"
          :overgrip="base.montaje.overgrip"
          :hint="picked ? t('experiment.weights.hintChosen') : t('experiment.weights.hint')"
          :state="stateText"
          @start-new="startNew"
        />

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
          :save-name="savedExpName"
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
          @loaded="onLoadedExp"
          @update="saveExperiment"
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
  /* columna encogible: los hijos miden lo que mide la tarjeta (E11 en CI) */
  grid-template-columns: minmax(0, 1fr);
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
