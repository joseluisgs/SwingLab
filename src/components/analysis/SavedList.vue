<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import type { AnalysisInput } from '@/services/analysis/schema'
import { loadSaved, readSaved, removeSaved, type SavedAnalysis } from '@/services/analysis/store'

/**
 * Lista de los análisis guardados con «salvar como» en este dispositivo.
 * Cargar uno vuelve a la pinta del informe; borrar no toca el último.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const emit = defineEmits<{ load: [input: AnalysisInput] }>()

const items = ref<SavedAnalysis[]>(readSaved())

function remove(id: string): void {
  items.value = removeSaved(id)
}

function load(item: SavedAnalysis): void {
  const input = loadSaved(item)
  if (input) emit('load', input)
}

/** Fecha legible en el idioma de la app. */
function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(settings.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
</script>

<template>
  <section class="sl-saved">
    <h3 class="sl-saved__title">{{ t('analysis.save.list') }}</h3>

    <p v-if="items.length === 0" class="sl-saved__empty">
      {{ t('analysis.save.empty') }}
    </p>

    <ul v-else class="sl-saved__list">
      <li v-for="item in items" :key="item.id" class="sl-saved__item">
        <span class="sl-saved__name">{{ item.name }}</span>
        <span class="sl-saved__date sl-num">{{ formatDate(item.at) }}</span>
        <span class="sl-saved__actions">
          <button type="button" class="sl-btn sl-btn--ghost" @click="load(item)">
            {{ t('analysis.save.load') }}
          </button>
          <button
            type="button"
            class="sl-saved__delete"
            :aria-label="`${t('analysis.save.delete')}: ${item.name}`"
            @click="remove(item.id)"
          >
            ×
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
  width: 36px;
  height: 36px;
  border: none;
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}

.sl-saved__delete:hover {
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}
</style>
