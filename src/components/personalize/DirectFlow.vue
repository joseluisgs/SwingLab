<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowsLeftRight, faPencil, faPlus, faUpload } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import { useRacquetsStore } from '@/stores/racquets'
import { useCustomizationStore } from '@/stores/customization'
import AnalysisForm from '@/components/analysis/AnalysisForm.vue'
import MgrBar from '@/components/analysis/MgrBar.vue'
import QrPanel from '@/components/analysis/QrPanel.vue'
import QrScanner from '@/components/analysis/QrScanner.vue'
import RacquetDiagram from '@/components/analysis/RacquetDiagram.vue'
import RangeBar from '@/components/analysis/RangeBar.vue'
import ReportData from '@/components/analysis/ReportData.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import WeightEditor from '@/components/experiment/WeightEditor.vue'
import DeltaTable from '@/components/personalize/DeltaTable.vue'
import { metricsByProvenance, type Provenance } from '@/services/analysis/report'
import { payloadFromSearch as analysisPayloadFromSearch } from '@/services/analysis/codec'
import {
  encodeExperiment,
  payloadFromSearch as experimentPayloadFromSearch,
} from '@/services/experiment/codec'
import { encodeExperimentPair } from '@/services/experiment/comparison'
import { readLast, saveNamed } from '@/services/experiment/store'
import { type ExperimentInput } from '@/services/experiment/schema'
import { useExperimentBars, useExperimentSummary } from '@/services/experiment/effects'
import type { RacquetEntry } from '@/services/racqix'

/**
 * Personalización · pestaña **Directa** (especificación aprobada por el
 * autor, 14-15/12/2026): **una sola pantalla de bloques apilados, sin
 * pestañas internas**, que responde a «he puesto 4 g a 3 y 9, ¿qué me ha
 * cambiado?» moviendo los plomos y analizando el camino recorrido.
 *
 * NO es una copia de Experimentación (que sigue siendo el banco de trabajo
 * con sus pestañas): aquí el recorrido es un relato numerado —
 *
 *  1. **Tu raqueta** — identidad con foto, perfil del marco, badges de
 *     procedencia y «Comparar A/B» (carga esta configuración en el lado A
 *     de la comparativa de Experimentación);
 *  2. **Tus datos** — la MISMA tabla-resumen que el informe de análisis
 *     (`ReportData`), el formulario colapsable y la lectura por QR `?d=`;
 *  3. **Lo que le pones** — `WeightEditor`, la pieza compartida con la
 *     pestaña Pesos (escena arrastrable, píldoras, masa, lista) y el
 *     total añadido;
 *  4. **Lo que cambia** — el corazón: veredicto en palabras, la ficha
 *     **antes → después** magnitud a magnitud con su Δ coloreado (azul si
 *     manda la original, naranja si manda lo que has añadido), el MGR/I de
 *     los dos lados, las barras contra lo típico y el diagrama con las
 *     bolas;
 *  5. **Guardar y compartir** — QR `?e=` · enlace · PDF · nombre, y la
 *     lista de experimentos guardados.
 *
 * Las **recetas** (consejos con «Aplicar») NO viven aquí: van en
 * Experimentación (pestaña Consejos), que es donde se experimenta con
 * ellas (criterio del autor, 15/12/2026).
 *
 * El estado vive en `useCustomizationStore` (P1 del plan §7.1: mismos
 * datos de entrada, dos salidas), para que la futura Inversa escriba su
 * receta en la misma máquina y caiga en esta escena.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()
const router = useRouter()

const K = 'sections.personalizacion.direct'

/** Máquina compartida: ficha + pesos + Δ (aquí solo se monta la pantalla). */
const store = useCustomizationStore()

/* ------------------------------ identidad ------------------------------ */

/** Perfil del marco (TWU) de la raqueta elegida: solo si la ficha lo trae. */
const dataBeam = computed<readonly [number, number, number] | null>(() => {
  const slug = store.base.racquet?.slug
  if (!slug) return null
  return racquets.findBySlug(slug)?.twu?.beamProfileMm ?? null
})

/** Procedencia de cada dato (badges «De serie», «Introducido»…). */
const PROVENANCES: readonly Provenance[] = ['introduced', 'catalog', 'default', 'estimated']
const counts = computed(() => {
  if (!store.dataSheet) return []
  const by = metricsByProvenance(store.dataSheet)
  return PROVENANCES.map((p) => ({ id: p, count: by[p].length })).filter((x) => x.count > 0)
})

/* --------------------------- estado de interfaz --------------------------- */

const showForm = ref(false)
const scanError = ref(false)
const offerSaved = ref(false)
const savedTick = ref(0)
/** Id y nombre del experimento cargado desde la lista (vacío si ninguno). */
const savedId = ref('')
const savedName = ref('')
const editorRef = ref<InstanceType<typeof WeightEditor> | null>(null)

/** Pista y rótulo del editor: dependen de la ficha, no del componente. */
const editorHint = computed(() =>
  store.picked ? t('experiment.weights.hintChosen') : t('experiment.weights.hint'),
)

const stateText = computed<string | null>(() => {
  const c = store.comparison
  if (!c) return null
  return t('experiment.weights.state', {
    mass: fmt(c.before.massG, 1),
    state: store.base.montaje.strung
      ? t('experiment.weights.stateStrung')
      : t('experiment.weights.stateUnstrung'),
  })
})

/* --------------------------- lo que cambia --------------------------- */

/** Mismas barras que el informe de Experimentación (`effects.ts`). */
const bars = useExperimentBars(
  () => store.comparison,
  () => store.experimentInput,
)

/** Mismas frases en palabras que el informe de Experimentación. */
const summary = useExperimentSummary(() => store.comparison)

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Total añadido y número de colocaciones (bloque «Lo que le pones»). */
const added = computed(() => {
  const c = store.comparison
  if (!c || store.weights.length === 0) return null
  return {
    mass: fmt(c.after.massG - c.before.massG, 1),
    count: store.weights.length,
  }
})

/** Diagrama: el estado sin pesos (azul) y el actual con las bolas (naranja). */
const diagram = computed(() => {
  const c = store.comparison
  if (!c) return null
  return {
    balanceMm: c.after.balanceCm * 10,
    copCm: c.after.copCm,
    nodeCm: c.after.nodeCm,
    lengthCm: store.base.lengthCm ?? 68.58,
    before: {
      balanceMm: c.before.balanceCm * 10,
      copCm: c.before.copCm,
      nodeCm: c.before.nodeCm,
    },
    balls: c.balls,
  }
})

/* ---------------------------- acciones ---------------------------- */

/** Rellena la ficha con una raqueta del catálogo (badge «De serie»). */
function onPickRacquet(entry: RacquetEntry): void {
  store.pickRacquet(entry)
}

function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: 'auto' })
}

/**
 * «Comparar A/B»: abre la comparativa de Experimentación con ESTA
 * configuración ya cargada en el lado A (azul); el lado B se rellena allí
 * con otro experimento guardado o con «Usar el actual».
 */
function goToCompare(): void {
  if (!store.baseValid) return
  void router.push({
    path: '/experimentacion',
    query: { c: encodeExperimentPair({ a: store.experimentInput, b: null }) },
  })
}

/* --------------------------- guardar y abrir --------------------------- */

/** URL que abre ESTA pantalla con la configuración actual (QR y enlace). */
const shareUrl = computed(
  () => `${window.location.origin}/personalizacion?e=${encodeExperiment(store.experimentInput)}`,
)

function saveExperiment(name: string, id?: string): void {
  // `origin` la manda a su colección en la nube y permite que la zona
  // «Personalización» la liste aparte (fase 2 del plan). El id hace que se
  // reemplace en el sitio: ni duplicados ni pérdida del `origin` (18/12/2026)
  const clean = name.trim() || savedName.value || name
  const next = saveNamed(
    clean,
    store.experimentInput,
    'personalizacion',
    (id ?? savedId.value) || undefined,
  )
  const hecho = next[0]
  savedId.value = hecho?.id ?? ''
  savedName.value = hecho?.name ?? ''
  savedTick.value += 1
}

/** La lista dice qué experimento se cargó: su nombre va al campo. */
function onLoaded(meta: { id: string; name: string }): void {
  savedId.value = meta.id
  savedName.value = meta.name
}

/** Carga un experimento de la lista de guardados: raqueta y pesos. */
function loadExperiment(next: ExperimentInput): void {
  store.loadExperiment(next)
  scanError.value = false
  offerSaved.value = false
  scrollToTop()
}

/** Carga el último experimento guardado en este dispositivo. */
function loadLast(): void {
  const last = readLast()
  if (!last) return
  store.loadExperiment(last)
  scanError.value = false
  offerSaved.value = false
  // No es un guardado con nombre: no hay nada que actualizar.
  savedId.value = ''
  savedName.value = ''
  scrollToTop()
}

/**
 * «Empezar de cero»: reinicia TODO — datos, pesos, selección y enlace — no
 * solo la ficha (mismo criterio que en Experimentación y Análisis).
 */
function startNew(): void {
  store.reset()
  editorRef.value?.reset()
  scanError.value = false
  showForm.value = false
  offerSaved.value = false
  // Se suelta el guardado cargado: lo de ahora es algo nuevo y guarda
  // como entrada nueva (no pisa el anterior — bug del autor, 18/12/2026)
  savedId.value = ''
  savedName.value = ''
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname)
  }
  scrollToTop()
}

/**
 * Texto leído por la cámara: puede ser la URL completa (`…/personalizacion?e=…`)
 * o el payload suelto. Se decodifica con el MISMO codec que el enlace.
 */
function onScan(text: string): void {
  scanError.value = false
  const search = text.includes('?') ? `?${text.split('?')[1]}` : ''
  const raw = search
    ? (experimentPayloadFromSearch(search) ?? analysisPayloadFromSearch(search) ?? text)
    : text
  if (!store.openPayload(raw)) {
    scanError.value = true
    return
  }
  // Viene de un QR/enlace: no apunta a ningún guardado con nombre.
  savedId.value = ''
  savedName.value = ''
}

onMounted(() => {
  // Catálogo de raquetas (perezoso: se descarga una vez y queda en IndexedDB).
  void racquets.ensureCatalog()

  const search = window.location.search
  const expPayload = experimentPayloadFromSearch(search)
  if (expPayload !== null) {
    if (!store.openPayload(expPayload)) scanError.value = true
    return
  }
  const anPayload = analysisPayloadFromSearch(search)
  if (anPayload !== null) {
    if (!store.openPayload(anPayload)) scanError.value = true
    return
  }
  // sin enlace: se ofrece recuperar el último (no se abre solo, como en análisis)
  offerSaved.value = readLast() !== null
})
</script>

<template>
  <article class="sl-direct">
    <!-- aviso de último experimento: se indica, no se abre solo (como en
         análisis y experimentación) -->
    <aside v-if="offerSaved" class="sl-direct__offer no-print" role="status">
      <div class="sl-direct__offerText">
        <strong>{{ t('experiment.offer.last') }}</strong>
        <span>{{ t('experiment.offer.hint') }}</span>
      </div>
      <div class="sl-direct__offerActions">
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

    <!-- ============ 1 · tu raqueta ============ -->
    <section class="sl-direct__sec" aria-labelledby="sl-direct-identity">
      <header class="sl-direct__head">
        <span class="sl-direct__num" aria-hidden="true">1</span>
        <h2 id="sl-direct-identity" class="sl-direct__title">
          {{ t(`${K}.identity`) }}
        </h2>
      </header>

      <div class="sl-direct__hero">
        <RacquetPhoto v-if="store.picked" class="sl-direct__photo" :entry="store.picked" only />
        <div class="sl-direct__heroText">
          <p v-if="store.picked" class="sl-direct__name">
            <span class="sl-direct__nameMain">
              {{ store.picked.name ?? `${store.picked.brand} ${store.picked.model}` }}
            </span>
            <span v-if="store.picked.year" class="sl-direct__year sl-num">
              {{ store.picked.year }}
            </span>
          </p>
          <p v-else class="sl-direct__empty">{{ t(`${K}.empty`) }}</p>

          <p v-if="dataBeam" class="sl-direct__beam sl-num">
            {{ t('analysis.report.beamProfile') }}:
            {{ dataBeam.map((v) => fmt(v, 1)).join(' / ') }} mm
          </p>

          <ul v-if="counts.length" class="sl-direct__counts">
            <li v-for="c in counts" :key="c.id">
              <span class="sl-badge" :class="`sl-badge--${c.id}`">{{ c.count }}</span>
              {{ t(`analysis.badge.${c.id}`) }}
            </li>
          </ul>
        </div>

        <div class="sl-direct__heroActions no-print">
          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            :disabled="!store.baseValid"
            @click="goToCompare"
          >
            <FontAwesomeIcon :icon="faArrowsLeftRight" aria-hidden="true" />
            {{ t(`${K}.compare`) }}
          </button>
          <p class="sl-direct__small">{{ t(`${K}.compareHint`) }}</p>
        </div>
      </div>

      <div class="sl-direct__search no-print">
        <RacquetSearch @select="onPickRacquet" />
        <p class="sl-direct__small">{{ t(`${K}.searchHint`) }}</p>
      </div>
    </section>

    <div class="sl-direct__grid">
      <!-- ============ 2 · tus datos ============ -->
      <section class="sl-direct__sec" aria-labelledby="sl-direct-data">
        <header class="sl-direct__head">
          <span class="sl-direct__num" aria-hidden="true">2</span>
          <h2 id="sl-direct-data" class="sl-direct__title">{{ t(`${K}.data`) }}</h2>
        </header>

        <section v-if="store.dataSheet" class="sl-card">
          <h3 class="sl-card__title">{{ t('analysis.report.data') }}</h3>
          <ReportData :report="store.dataSheet" :beam="dataBeam" />
        </section>

        <div class="no-print">
          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            :aria-expanded="showForm"
            @click="showForm = !showForm"
          >
            <FontAwesomeIcon :icon="faPencil" aria-hidden="true" />
            {{ showForm ? t(`${K}.editHide`) : t(`${K}.editShow`) }}
          </button>

          <AnalysisForm
            v-if="showForm"
            v-model="store.base"
            :issues="store.baseIssues"
            generate-label-key="experiment.data.next"
            @generate="showForm = false"
            @reset="startNew"
          />
        </div>

        <div class="sl-direct__scan no-print">
          <h3 class="sl-direct__scanTitle">{{ t('analysis.scan.title') }}</h3>
          <p class="sl-direct__small">{{ t('analysis.scan.hint') }}</p>
          <QrScanner @scan="onScan" />
          <p v-if="scanError" class="sl-direct__error" role="alert">
            {{ t('analysis.error.load') }}
          </p>
        </div>
      </section>

      <!-- ============ 3 · lo que le pones ============ -->
      <section
        id="sl-direct-weights"
        class="sl-direct__sec"
        aria-labelledby="sl-direct-weights-title"
      >
        <header class="sl-direct__head">
          <span class="sl-direct__num" aria-hidden="true">3</span>
          <h2 id="sl-direct-weights-title" class="sl-direct__title">
            {{ t(`${K}.weights`) }}
          </h2>
        </header>

        <div class="sl-card">
          <WeightEditor
            ref="editorRef"
            v-model:weights="store.weights"
            v-model:selected-id="store.selectedId"
            :strung="store.base.montaje.strung"
            :overgrip="store.base.montaje.overgrip"
            :hint="editorHint"
            :state="stateText"
            @start-new="startNew"
          />

          <p v-if="added" class="sl-direct__total">
            {{ t(`${K}.added`, { mass: added.mass }) }}
            · {{ t(`${K}.placements`, added.count) }}
          </p>
        </div>
      </section>
    </div>

    <!-- ============ 4 · lo que cambia ============ -->
    <section
      id="sl-direct-changes"
      class="sl-direct__sec"
      aria-labelledby="sl-direct-changes-title"
    >
      <header class="sl-direct__head">
        <span class="sl-direct__num" aria-hidden="true">4</span>
        <h2 id="sl-direct-changes-title" class="sl-direct__title">
          {{ t(`${K}.changes`) }}
        </h2>
      </header>
      <p class="sl-direct__small">{{ t(`${K}.changesHint`) }}</p>

      <p v-if="!store.comparison || store.weights.length === 0" class="sl-direct__empty">
        {{ t(`${K}.noWeights`) }}
      </p>

      <template v-else>
        <!-- veredicto en palabras -->
        <ul class="sl-direct__summary">
          <li v-for="(phrase, i) in summary" :key="i" class="sl-direct__summaryItem">
            {{ phrase }}
          </li>
        </ul>

        <!-- la ficha original (azul) frente a la personalizada (naranja):
             cada magnitud con su Δ — es el corazón de la pantalla.
             Tabla compartida con la Inversa (`DeltaTable`) -->
        <div class="sl-card">
          <DeltaTable :comparison="store.comparison" :length-cm="store.base.lengthCm ?? 68.58" />
        </div>

        <!-- MGR/I de los dos lados: azul lo que había, naranja lo que hay -->
        <div class="sl-card">
          <MgrBar
            :value="store.comparison.before.mgrI"
            :polarization="store.comparison.before.polarization"
            :alt="store.comparison.after.mgrI"
            :alt-polarization="store.comparison.after.polarization"
          />
        </div>

        <!-- barras contra lo típico: azul lo que había, naranja lo que hay -->
        <div class="sl-card">
          <div class="sl-direct__bars">
            <RangeBar
              v-for="b in bars"
              :key="b.id"
              :label="b.label"
              :value="b.value"
              :ghost="b.ghost"
              :min="b.min"
              :max="b.max"
              :typical="b.typical"
              :unit="b.unit"
              :decimals="b.decimals"
            />
          </div>
        </div>

        <!-- diagrama: la raqueta original en azul y la personalizada con las
             bolas de los pesos, en naranja -->
        <div v-if="diagram" class="sl-card">
          <RacquetDiagram
            :balance-mm="diagram.balanceMm"
            :cop-cm="diagram.copCm"
            :node-cm="diagram.nodeCm"
            :length-cm="diagram.lengthCm"
            :strung="store.base.montaje.strung"
            :overgrip="store.base.montaje.overgrip"
            :before="diagram.before"
            :balls-after="diagram.balls"
          />
        </div>
      </template>
    </section>

    <!-- ============ 5 · guardar y compartir ============ -->
    <section class="sl-direct__sec" aria-labelledby="sl-direct-save-title">
      <header class="sl-direct__head">
        <span class="sl-direct__num" aria-hidden="true">5</span>
        <h2 id="sl-direct-save-title" class="sl-direct__title">{{ t(`${K}.save`) }}</h2>
      </header>

      <QrPanel
        :input="store.base"
        :url="shareUrl"
        :name-initial="savedName"
        title-key="experiment.report.save"
        hint-key="experiment.report.saveHint"
        file-name-base="swinglab-personalizacion"
        @save="saveExperiment"
      />

      <div class="sl-card">
        <SavedList
          :key="savedTick"
          kind="experiment"
          title-key="experiment.save.list"
          empty-key="experiment.save.empty"
          @load-experiment="loadExperiment"
          @loaded="onLoaded"
          @update="saveExperiment"
        />
      </div>
    </section>
  </article>
</template>

<style scoped>
.sl-direct {
  display: grid;
  /* Pista con suelo a cero: sin esto la columna crece hasta el min-content
     de los hijos y las cajas se salen del contenedor a 320 px (mismo fallo
     que tuvieron /experimentacion y /configuracion). */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

/* Dos columnas en pantallas anchas: datos a la izquierda, pesos a la
   derecha. Por debajo de 1080 px, todo apilado (una columna). */
.sl-direct__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

@media (min-width: 1080px) {
  .sl-direct__grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
  }
}

/* ------------------------------ secciones ------------------------------ */

.sl-direct__sec {
  display: grid;
  gap: var(--sl-space-3);
  /* suelo a cero en cada sección: la tabla y el escenario no deben
     empujar la caja de su lado */
  grid-template-columns: minmax(0, 1fr);
}

.sl-direct__head {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
}

/* Número de bloque: la pantalla se lee como un recorrido, no como una
   lista de tarjetas sueltas. */
.sl-direct__num {
  display: inline-grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  flex: 0 0 auto;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent);
  color: var(--sl-on-accent, #fff);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-direct__title {
  margin: 0;
  font-size: var(--sl-text-h2);
}

.sl-direct__small {
  margin: 0;
  max-width: 70ch;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-direct__empty {
  margin: 0;
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
  color: var(--sl-text-mute);
  text-align: center;
}

/* --------------------------------- hero --------------------------------- */

.sl-direct__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-4);
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

.sl-direct__photo :deep(.sl-photo__thumb),
.sl-direct__photo :deep(.sl-photo__ph) {
  width: 76px;
  height: 106px;
}

.sl-direct__heroText {
  display: grid;
  gap: var(--sl-space-1);
  flex: 1 1 16rem;
  min-width: 0;
}

/* La raqueta elegida, en letras grandes: identificar de un vistazo. */
.sl-direct__name {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: clamp(1.35rem, 4vw, 2rem);
  font-weight: var(--sl-weight-bold, 700);
  line-height: 1.15;
}

.sl-direct__year {
  color: var(--sl-accent);
  font-size: 0.6em;
}

.sl-direct__beam {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-direct__counts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-direct__counts li {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-direct__heroActions {
  display: grid;
  gap: var(--sl-space-1);
  justify-items: center;
  text-align: center;
}

.sl-direct__search {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

/* -------------------------------- tarjetas ------------------------------- */

.sl-card {
  display: grid;
  /* columna encogible: los hijos miden lo que mide la tarjeta, nunca más
     (mismo criterio que el panel del QR; E11 en CI, 15/12/2026) */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-card__title {
  margin: 0;
  font-size: var(--sl-text-base);
  text-align: center;
}

/* --------------------------------- aviso --------------------------------- */

.sl-direct__offer {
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

.sl-direct__offerText {
  display: grid;
  gap: 2px;
  font-size: var(--sl-text-sm);
}

.sl-direct__offerText strong {
  font-weight: var(--sl-weight-bold);
}

.sl-direct__offerText span {
  color: var(--sl-text-mute);
}

.sl-direct__offerActions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

/* ------------------------------ escanear ------------------------------ */

.sl-direct__scan {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: start;
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

.sl-direct__scanTitle {
  margin: 0;
  font-size: var(--sl-text-base);
}

.sl-direct__error {
  margin: 0;
  padding: var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}

/* --------------------------- lo que le pones --------------------------- */

.sl-direct__total {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

/* ---------------------------- lo que cambia ---------------------------- */

/* Resumen en palabras: viñeta naranja, igual que el informe. */
.sl-direct__summary {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-direct__summaryItem {
  position: relative;
  max-width: 78ch;
  padding-left: var(--sl-space-4);
}

.sl-direct__summaryItem::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.55em;
  width: 8px;
  height: 8px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-after);
}

/* Barras contra lo típico: dos por fila en pantalla ancha. */
.sl-direct__bars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: var(--sl-space-4);
}

/* ------------------------------------------------------------------
   Impresión: la Directa se imprime desde «Descargar PDF» del QR, como
   el informe de análisis. Se queda con identidad, tabla, qué cambia y
   el QR; se van los controles.
   ------------------------------------------------------------------ */
@media print {
  .sl-direct {
    gap: 8px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sl-direct__sec {
    gap: 6px;
  }

  .sl-card {
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    break-inside: avoid;
  }

  /* dentro del editor solo quedan la escena, el rótulo y la lista */
  .sl-direct :deep(.sl-exp__pos),
  .sl-direct :deep(.sl-exp__controls),
  .sl-direct :deep(.sl-exp__actions),
  .sl-direct :deep(.sl-exp__item--clear),
  .sl-direct :deep(.sl-exp__remove) {
    display: none !important;
  }
}
</style>
