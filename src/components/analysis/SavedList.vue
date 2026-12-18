<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowsRotate, faBoxOpen, faTrash, faUpload } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import type { AnalysisInput } from '@/services/analysis/schema'
import type { Comparison } from '@/services/analysis/comparison'
import {
  loadSaved as loadAnalysis,
  readSaved as readAnalysis,
  removeSaved as removeAnalysis,
  type SavedAnalysis,
} from '@/services/analysis/store'
import type { ExperimentInput } from '@/services/experiment/schema'
import {
  loadSaved as loadExperiment,
  readSaved as readExperiment,
  removeSaved as removeExperiment,
  type SavedExperiment,
} from '@/services/experiment/store'
import {
  loadComparison,
  readComparisons,
  removeComparison,
  type SavedComparison,
} from '@/services/analysis/comparison'

import {
  loadExperimentPair,
  readExperimentPairs,
  removeExperimentPair,
  type ExperimentPair,
  type SavedExperimentPair,
} from '@/services/experiment/comparison'
import {
  loadSavedMatching,
  readSavedMatching,
  removeSavedMatching,
  type SavedMatching,
} from '@/services/matching/matchingStore'
import type { MatchingSaved } from '@/services/matching/matchingStore'

/**
 * Lista de lo guardado con «salvar como» en este dispositivo.
 *
 * **Una sola pieza para las cinco listas** (petición del autor, 12/12/2026:
 * «debes unificar la experiencia de usuario y la funcionalidad», y
 * 14/12/2026 para las comparativas: «tampoco sale el listado de comparativas
 * guardadas como en análisis, debes unificar eso también»): Análisis,
 * Experimentación, las dos comparativas (A/B de análisis y A/B de
 * experimentos) e Igualación pintan exactamente lo mismo, con su almacén y
 * sus rótulos. Todas tienen la misma forma (`id`, `name`, `at`), así que no
 * hace falta duplicar nada.
 *
 * Cargar uno vuelve a la pinta; borrar no toca el último.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = withDefaults(
  defineProps<{
    /** Cuál de las cinco listas es. */
    kind?: 'analysis' | 'experiment' | 'comparison' | 'experiment-pair' | 'matching'
    /** Clave del título. */
    titleKey?: string
    /** Clave del texto cuando la lista está vacía. */
    emptyKey?: string
  }>(),
  {
    kind: 'analysis',
    titleKey: 'analysis.save.list',
    emptyKey: 'analysis.save.empty',
  },
)

/** Carga con la lista que corresponde a `kind`. */
const emit = defineEmits<{
  load: [input: AnalysisInput]
  loadExperiment: [input: ExperimentInput]
  /** La comparativa son DOS análisis: la pareja entera. */
  loadComparison: [value: Comparison]
  /** La comparativa de experimentos son DOS experimentos. */
  loadExperimentPair: [value: ExperimentPair]
  /** El informe de Igualación: lote + configuración. */
  loadMatching: [value: MatchingSaved]
  /**
   * «Actualizar guardado» (petición del autor, 17/12/2026): sobrescribe
   * ese nombre con lo que hay ahora en pantalla. Los cinco «salvar como»
   * ya reemplazan por nombre, así que la vista solo repite su guardado.
   * Lleva el id de la fila: con él el guardado se **reemplaza en el sitio**
   * (mismo id, sin duplicados en la nube) y sirve para cambiarle de nombre.
   */
  update: [name: string, id: string]
  /** Qué se cargó: para que la vista rellene el campo de nombre. */
  loaded: [meta: { id: string; name: string }]
}>()

type Item = SavedAnalysis | SavedExperiment | SavedComparison | SavedExperimentPair | SavedMatching

function readOf(kind: string): Item[] {
  if (kind === 'experiment') return readExperiment()
  if (kind === 'comparison') return readComparisons()
  if (kind === 'experiment-pair') return readExperimentPairs()
  if (kind === 'matching') return readSavedMatching()
  return readAnalysis()
}

const items = ref<Item[]>(readOf(props.kind))

/**
 * «Actualizar guardado»: la vista guarda de forma síncrona al recibir el
 * evento, así que al volver a leer la lista ya está con la fecha nueva
 * (el id de la fila hace que se reemplace en el sitio: no se duplica nada).
 */
function actualizar(name: string, id: string): void {
  emit('update', name, id)
  items.value = readOf(props.kind)
}

function remove(id: string): void {
  if (props.kind === 'experiment') items.value = removeExperiment(id)
  else if (props.kind === 'comparison') items.value = removeComparison(id)
  else if (props.kind === 'experiment-pair') items.value = removeExperimentPair(id)
  else if (props.kind === 'matching') items.value = removeSavedMatching(id)
  else items.value = removeAnalysis(id)
}

function load(item: Item): void {
  // Primero el nombre: la vista lo pone en el campo de «salvar como» para
  // que se vea qué se carga y se pueda actualizar o renombrar desde ahí.
  emit('loaded', { id: item.id, name: item.name })
  if (props.kind === 'experiment') {
    const input = loadExperiment(item as SavedExperiment)
    if (input) emit('loadExperiment', input)
    return
  }
  if (props.kind === 'comparison') {
    const value = loadComparison(item as SavedComparison)
    if (value) emit('loadComparison', value)
    return
  }
  if (props.kind === 'experiment-pair') {
    const value = loadExperimentPair(item as SavedExperimentPair)
    if (value) emit('loadExperimentPair', value)
    return
  }
  if (props.kind === 'matching') {
    const value = loadSavedMatching(item as SavedMatching)
    if (value) emit('loadMatching', value)
    return
  }
  const input = loadAnalysis(item as SavedAnalysis)
  if (input) emit('load', input)
}

/**
 * Fecha y hora legibles en el idioma de la app (13/12/2026, 17:56:10).
 *
 * Lleva segundos igual que en Fuentes de datos: así, si se actualiza dos
 * veces seguidas, **se ve que el texto ha cambiado**.
 */
function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(settings.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}
</script>

<template>
  <!-- La lista de guardados es cosa de pantalla: NUNCA va al papel (en el
     PDF se colaba sobre el informe — fallo del autor 18/12/2026). -->
  <section class="sl-saved no-print">
    <h3 class="sl-saved__title">{{ t(props.titleKey) }}</h3>

    <p v-if="items.length === 0" class="sl-saved__empty">
      <FontAwesomeIcon :icon="faBoxOpen" aria-hidden="true" />
      {{ t(props.emptyKey) }}
    </p>

    <ul v-else class="sl-saved__list">
      <li v-for="item in items" :key="item.id" class="sl-saved__item">
        <span class="sl-saved__name">{{ item.name }}</span>
        <span class="sl-saved__date sl-num">{{ formatDate(item.at) }}</span>
        <span class="sl-saved__actions">
          <button type="button" class="sl-btn sl-btn--ghost" @click="load(item)">
            <FontAwesomeIcon :icon="faUpload" aria-hidden="true" />
            {{ t('analysis.save.load') }}
          </button>
          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            :aria-label="`${t('analysis.save.update')}: ${item.name}`"
            data-testid="saved-update"
            @click="actualizar(item.name, item.id)"
          >
            <FontAwesomeIcon :icon="faArrowsRotate" aria-hidden="true" />
            {{ t('analysis.save.update') }}
          </button>
          <button
            type="button"
            class="sl-saved__delete"
            :aria-label="`${t('analysis.save.delete')}: ${item.name}`"
            @click="remove(item.id)"
          >
            <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
          </button>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.sl-saved {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

.sl-saved__title {
  margin: 0;
  font-size: var(--sl-text-base);
}

.sl-saved__empty {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
}

.sl-saved__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-saved__item {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  flex-wrap: wrap;
  padding: var(--sl-space-2) 0;
  border-bottom: 1px solid var(--sl-divider);
}

.sl-saved__item:last-child {
  border-bottom: none;
}

.sl-saved__name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sl-saved__date {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-saved__actions {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-saved__actions .sl-btn {
  min-height: 36px;
  padding: 0 var(--sl-space-3);
  font-size: var(--sl-text-sm);
}

.sl-saved__delete {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  color: var(--sl-text-mute);
  font-size: var(--sl-text-base);
  line-height: 1;
  cursor: pointer;
}

.sl-saved__delete:hover {
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}
</style>
