<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus, faUpload } from '@fortawesome/free-solid-svg-icons'
import AnalysisForm from '@/components/analysis/AnalysisForm.vue'
import AnalysisReport from '@/components/analysis/AnalysisReport.vue'
import ComparisonPanel from '@/components/analysis/ComparisonPanel.vue'
import QrScanner from '@/components/analysis/QrScanner.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import CalibrationNotice from '@/components/ui/CalibrationNotice.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { decodeAnalysis, payloadFromSearch } from '@/services/analysis/codec'
import { comparisonFromSearch, decodeComparison } from '@/services/analysis/comparison'
import { pickRacquet } from '@/services/analysis/fromCatalog'
import { buildReport } from '@/services/analysis/report'
import { ANALYSIS_INITIAL, type AnalysisInput } from '@/services/analysis/schema'
import { readLast, saveNamed, writeLast } from '@/services/analysis/store'
import { validateInput } from '@/services/analysis/validate'
import type { RacquetEntry, RacquetRef } from '@/services/racqix'
import { useRacquetsStore } from '@/stores/racquets'

/**
 * Vista Análisis — formulario → informe estático.
 *
 * Orden de carga del estado (decisión del autor):
 *
 *  1. `?d=` — un QR escaneado manda y pinta el informe directamente;
 *  2. `localStorage` — si hay un análisis guardado **se avisa** con un botón
 *     para cargarlo y otro para empezar uno nuevo: nunca se abre solo;
 *  3. el preset Yonex Ezone 100 (2025) — con lo mínimo ya relleno.
 *
 * Un payload corrupto o de otra versión no inventa nada: se muestra un
 * error limpio y se continúa con el formulario.
 */
const { t } = useI18n({ useScope: 'global' })
const racquets = useRacquetsStore()

const input = ref<AnalysisInput>({
  ...ANALYSIS_INITIAL,
  montaje: { ...ANALYSIS_INITIAL.montaje },
})
const mode = ref<'form' | 'report'>('form')
/**
 * Pestaña activa. La comparativa vive **en la misma vista** para que el
 * análisis actual pueda trasladarse a un lado sin salir de aquí, y para que
 * las dos piezas compartan la cabecera y la impresión.
 */
const tab = ref<string>('analysis')
const tabs = computed(() => [
  { key: 'analysis', label: t('sections.analisis.title') },
  { key: 'compare', label: t('analysis.compare.tab') },
])
/** Los dos lados de la comparativa A/B (cualquiera puede estar vacío). */
const cmpA = ref<AnalysisInput | null>(null)
const cmpB = ref<AnalysisInput | null>(null)
/**
 * Raqueta elegida: **no es un estado aparte**, vive dentro del propio
 * análisis (`input.racquet`), así que no se borra al generar el informe, al
 * editar, al recargar ni al escanear el QR (petición del autor, 11/12/2026).
 */
const picked = computed<RacquetRef | null>(() => input.value.racquet ?? null)
const loadError = ref(false)
/** Hay un informe guardado y aún no se ha ofrecido cargarlo en esta visita. */
const offerSaved = ref(false)

const issues = computed(() => validateInput(input.value))
const report = computed(() => (issues.value.length === 0 ? buildReport(input.value) : null))

/** Pasa al informe (y lo deja como «último» para la próxima visita). */
function generate(): void {
  if (issues.value.length > 0) return
  writeLast(input.value)
  offerSaved.value = false
  mode.value = 'report'
  scrollToTop()
}

function edit(): void {
  offerSaved.value = false
  mode.value = 'form'
  scrollToTop()
}

/** Carga el informe guardado que se ofrecía en el aviso. */
function loadLast(): void {
  const last = readLast()
  offerSaved.value = false
  if (!last) return
  input.value = last
  // No es un guardado con nombre: nada que actualizar ni que poner en el
  // campo (si no, «salvar como» sobrescribiría otro sin querer).
  savedId.value = ''
  savedName.value = ''
  mode.value = 'report'
  scrollToTop()
}

/** Reinicio completo: al formulario con los datos por defecto, sin heredar nada. */
function resetAll(): void {
  input.value = {
    ...ANALYSIS_INITIAL,
    montaje: { ...ANALYSIS_INITIAL.montaje },
    given: [],
    catalog: [],
  }
  mode.value = 'form'
  offerSaved.value = false
  loadError.value = false
  // Empieza algo nuevo: el campo de nombre se queda vacío y nada se
  // sobrescribe sobre el guardado anterior sin decirlo.
  savedId.value = ''
  savedName.value = ''
  // Si el informe venía de un QR/enlace (?d=), se limpia la URL: si no, una
  // recarga volvería a pintar el informe viejo y el reinicio parecería no valer.
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname)
  }
  scrollToTop()
}

/** Empieza un informe nuevo sin tocar lo que había guardado. */
function startNew(): void {
  // Solo resetea lo de pantalla: el guardado sigue en el dispositivo (y en
  // la lista «salvar como»). El aviso NO vuelve a aparecer en esta visita —
  // si reapareciera al instante, parecería que el botón no borra nada
  // (bug confirmado por el autor, 11/12/2026). En la próxima visita se
  // volverá a ofrecer.
  resetAll()
}

/**
 * «Empezar de cero» del FORMULARIO (botón interno de `AnalysisForm`).
 *
 * Sin esto, la vista seguía ligada al informe cargado: el nombre seguía en
 * el campo y «salvar como» **sobrescribía el guardado anterior** (bug del
 * autor, 18/12/2026: «si le doy a empezar desde cero desde otro informe…
 * lo sobrescribe»). Al reiniciar los campos, se suelta también el enlace:
 * lo de ahora es algo nuevo y guarda como entrada nueva.
 */
function onFormReset(): void {
  savedId.value = ''
  savedName.value = ''
  offerSaved.value = false
}

/** Carga uno de los guardados con nombre (lista «salvar como»). */
function loadNamed(next: AnalysisInput): void {
  input.value = next
  mode.value = 'report'
  scrollToTop()
}

/**
 * La lista dice **qué** se acaba de cargar: su nombre va al campo de
 * «salvar como» (bug del autor, 18/12/2026: «si cargo un informe o lo
 * recargo su nombre debe ir en el campo») y su id sirve para actualizarlo
 * o renombrarlo sin crear otro guardado.
 */
function onLoaded(meta: { id: string; name: string }): void {
  savedId.value = meta.id
  savedName.value = meta.name
}

/**
 * Guarda el análisis actual con nombre en este dispositivo.
 *
 * `fromId` es el guardado al que pertenece lo de pantalla (el cargado, o
 * el de la fila de «actualizar»): con su id se **reemplaza en el sitio** —
 * ni duplicados en la nube ni entradas nuevas por actualizar.
 *
 * `savedTick` sirve para refrescar la lista de guardados: si no cambia, el
 * componente sigue montado y no vuelve a leer el almacén.
 */
const savedTick = ref(0)

/** Id y nombre del guardado al que apunta la pantalla (vacío si ninguno). */
const savedId = ref('')
const savedName = ref('')

/** «salvar como» desde el informe (y «actualizar» desde la lista). */
function saveAs(name: string, id?: string): void {
  // Nombre vacío = el que ya tiene: nunca se renombra a la fuerza a un
  // valor por defecto (así «salvar como» con el campo limpio no cambia el
  // nombre de lo que hay cargado ni pisa otro guardado por casualidad).
  const efectivo = name.trim() || savedName.value || name
  const next = saveNamed(efectivo, input.value, (id ?? savedId.value) || undefined)
  const hecho = next[0]
  savedId.value = hecho?.id ?? ''
  savedName.value = hecho?.name ?? ''
  // refresca la lista de guardados que va junto al informe: si no cambia,
  // el componente sigue montado y no vuelve a leer el almacén (mismo
  // mecanismo que en experimentación — igualar comportamientos, 12/12/2026)
  savedTick.value++
}

function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: 'auto' })
}

/**
 * Al elegir una raqueta del catálogo se rellena la ficha (badge «De
 * serie»). Lo que el usuario ya haya escrito a mano **no se pisa**.
 */
function onPickRacquet(entry: RacquetEntry): void {
  // la identidad queda dentro del propio análisis (`input.racquet`)
  input.value = pickRacquet(input.value, entry)
}

/* --------------------------- escáner de cámara --------------------------- */

const scanError = ref(false)

/**
 * Texto leído por la cámara: puede ser la URL completa del informe
 * (`…/analisis?d=…`) o el payload suelto. Se decodifica con el MISMO codec
 * que el enlace, así que un QR corrupto avisa en vez de inventar datos.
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
  input.value = decoded
  mode.value = 'report'
  offerSaved.value = false
  // Viene de un QR: no apunta a ningún guardado con nombre.
  savedId.value = ''
  savedName.value = ''
  writeLast(decoded)
  scrollToTop()
}

onMounted(() => {
  // Catálogo de raquetas (perezoso: la primera visita lo descarga y lo
  // guarda en IndexedDB; después busca en memoria sin red).
  void racquets.ensureCatalog()

  // 1. Comparativa compartida (?c=): los dos lados en un solo payload.
  const cmpPayload = comparisonFromSearch(window.location.search)
  if (cmpPayload !== null) {
    const decoded = decodeComparison(cmpPayload)
    if (decoded) {
      cmpA.value = decoded.a
      cmpB.value = decoded.b
      tab.value = 'compare'
    } else {
      loadError.value = true
    }
    return
  }

  // 2. QR / enlace compartido de un solo análisis (?d=).
  const payload = payloadFromSearch(window.location.search)
  if (payload !== null) {
    const decoded = decodeAnalysis(payload)
    if (decoded) {
      input.value = decoded
      mode.value = 'report'
      writeLast(decoded)
    } else {
      loadError.value = true
    }
    return
  }

  // 3. Solo se ofrece el último guardado: cargarlo es decisión del usuario.
  offerSaved.value = readLast() !== null
})

/**
 * Persiste el último informe válido. Se guarda el payload codificado (el
 * mismo que viaja por QR), así que leerlo pasa por la misma validación.
 */
watch(
  report,
  (value) => {
    if (!value || mode.value !== 'report') return
    writeLast(value.input)
  },
  { immediate: true },
)
</script>

<template>
  <article class="sl-analysis sl-container sl-rise">
    <header class="sl-analysis__head">
      <h1>{{ t('sections.analisis.title') }}</h1>
      <p class="sl-analysis__intro">{{ t('sections.analisis.text') }}</p>
    </header>

    <!-- calibración de la máquina (tarea 5): interruptor único -->
    <CalibrationNotice />

    <p v-if="loadError" class="sl-analysis__error" role="alert">
      {{ t('analysis.error.load') }}
    </p>

    <SlTabs v-model="tab" :items="tabs" :label="t('analysis.tabs.label')">
      <template v-if="tab === 'analysis'">
        <!-- aviso de análisis guardado: se indica, no se abre solo -->
        <aside v-if="mode === 'form' && offerSaved" class="sl-analysis__offer" role="status">
          <div class="sl-analysis__offerText">
            <strong>{{ t('analysis.save.last') }}</strong>
            <span>{{ t('analysis.save.lastHint') }}</span>
          </div>
          <div class="sl-analysis__offerActions">
            <button type="button" class="sl-btn sl-btn--primary" @click="loadLast">
              <FontAwesomeIcon :icon="faUpload" aria-hidden="true" />
              {{ t('analysis.save.loadLast') }}
            </button>
            <button type="button" class="sl-btn sl-btn--ghost" @click="startNew">
              <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
              {{ t('analysis.save.new') }}
            </button>
          </div>
        </aside>

        <div v-if="mode === 'form'" class="sl-analysis__search">
          <RacquetSearch @select="onPickRacquet" />
          <!-- la elegida, marcada debajo: no se pierde al informe ni al recargar -->
          <RacquetPhoto v-if="picked" :entry="picked" />
        </div>

        <AnalysisForm
          v-if="mode === 'form'"
          v-model="input"
          :issues="issues"
          @generate="generate"
          @reset="onFormReset"
        />

        <!-- escáner con la cámara: carga el informe desde el QR impreso/pantalla -->
        <div v-if="mode === 'form'" class="sl-analysis__scan">
          <h2 class="sl-analysis__scanTitle">{{ t('analysis.scan.title') }}</h2>
          <p class="sl-analysis__scanHint">{{ t('analysis.scan.hint') }}</p>
          <QrScanner @scan="onScan" />
          <p v-if="scanError" class="sl-analysis__error" role="alert">
            {{ t('analysis.scan.bad') }}
          </p>
        </div>
        <SavedList v-if="mode === 'form'" @load="loadNamed" @loaded="onLoaded" @update="saveAs" />

        <template v-else-if="report">
          <AnalysisReport
            :report="report"
            :save-name="savedName"
            @edit="edit"
            @reset="resetAll"
            @save="saveAs"
          />

          <!-- guardados junto al informe: al guardar aparecen sin volver al
               formulario ni recargar, igual que en experimentación -->
          <SavedList :key="savedTick" @load="loadNamed" @loaded="onLoaded" @update="saveAs" />
        </template>
      </template>

      <!-- Comparativa A/B: los dos lados, la tabla con Δ y su propio
           guardar/compartir/PDF. El análisis de la otra pestaña se puede
           trasladar a cualquier lado desde aquí. -->
      <ComparisonPanel
        v-else
        v-model:a="cmpA"
        v-model:b="cmpB"
        :current="report ? report.input : null"
      />
    </SlTabs>
  </article>
</template>

<style scoped>
.sl-analysis {
  display: grid;
  /* Suelo a cero en la pista: evita que la columna crezca hasta el
     min-content de un hijo y las cajas se salgan del contenedor (320 px). */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-5);
}

.sl-analysis__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-2);
  max-width: 74ch;
}

.sl-analysis__head h1 {
  margin: 0;
}

.sl-analysis__intro {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

/* Buscador de raquetas reales: por encima del formulario, y debajo la
   ficha de la raqueta elegida (marca · modelo · año + foto). */
.sl-analysis__search {
  display: grid;
  gap: var(--sl-space-4);
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

.sl-analysis__scan {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
  justify-items: start;
}

.sl-analysis__scanTitle {
  margin: 0;
  font-size: var(--sl-text-h2);
}

.sl-analysis__scanHint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-analysis__error {
  margin: 0;
  padding: var(--sl-space-3) var(--sl-space-4);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
  font-size: var(--sl-text-sm);
}

/* Aviso de que hay un análisis guardado en este dispositivo. */
.sl-analysis__offer {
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

.sl-analysis__offerText {
  display: grid;
  gap: 2px;
  font-size: var(--sl-text-sm);
}

.sl-analysis__offerText strong {
  font-weight: var(--sl-weight-bold);
}

.sl-analysis__offerText span {
  color: var(--sl-text-mute);
}

.sl-analysis__offerActions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

/* ------------------------------------------------------------------
   Impresión: solo el informe. La cabecera de la vista, el aviso y el
   formulario nunca van al papel (el informe lleva el suyo).
   ------------------------------------------------------------------ */
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  .sl-analysis {
    gap: 8px;
    width: auto;
    margin: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sl-analysis__head,
  .sl-analysis__error,
  .sl-analysis__offer,
  .sl-analysis__search,
  .sl-tablist {
    display: none;
  }
}
</style>
