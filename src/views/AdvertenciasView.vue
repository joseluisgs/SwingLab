<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
/** Un bloque (d4) cambia de texto según el sistema de unidades activo. */
const isMetric = computed(() => settings.units === 'metric')

/** Bloques del doc 10 §2.3 — claves `disclaimer.d*` tipadas en compilación. */
type BlockId = 'd1' | 'd2' | 'd3' | 'd4' | 'd5'

const BLOCKS: readonly BlockId[] = ['d1', 'd2', 'd3', 'd4', 'd5']

function body(id: BlockId): string {
  if (id === 'd4') return t(isMetric.value ? 'disclaimer.d4.bMetric' : 'disclaimer.d4.bImperial')
  return t(`disclaimer.${id}.b`)
}
</script>

<template>
  <article class="sl-disclaimer sl-container sl-rise">
    <header class="sl-disclaimer__head">
      <p class="sl-disclaimer__badge">{{ t('nav.advertencias') }}</p>
      <h1>{{ t('disclaimer.title') }}</h1>
      <p class="sl-disclaimer__lead">{{ t('disclaimer.lead') }}</p>
    </header>

    <ol class="sl-disclaimer__list">
      <li v-for="id in BLOCKS" :key="id" class="sl-disclaimer__block">
        <span class="sl-disclaimer__num" aria-hidden="true">
          {{ BLOCKS.indexOf(id) + 1 }}
        </span>
        <div class="sl-disclaimer__text">
          <h2>{{ t(`disclaimer.${id}.t`) }}</h2>
          <p>{{ body(id) }}</p>
        </div>
      </li>
    </ol>
  </article>
</template>

<style scoped>
.sl-disclaimer {
  display: grid;
  gap: var(--sl-space-6);
}

.sl-disclaimer__head {
  display: grid;
  gap: var(--sl-space-3);
  max-width: 74ch;
}

.sl-disclaimer__badge {
  justify-self: start;
  margin: 0;
  padding: var(--sl-space-1) var(--sl-space-3);
  border-radius: var(--sl-radius-xs);
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.sl-disclaimer__lead {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

.sl-disclaimer__list {
  display: grid;
  gap: var(--sl-space-4);
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: adv;
}

.sl-disclaimer__block {
  display: flex;
  gap: var(--sl-space-4);
  padding: var(--sl-space-4) var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-disclaimer__num {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-disclaimer__text {
  display: grid;
  gap: var(--sl-space-2);
  min-width: 0;
}

.sl-disclaimer__text h2 {
  margin: 0;
  font-size: var(--sl-text-base);
}

.sl-disclaimer__text p {
  margin: 0;
  color: var(--sl-text-mute);
}

@media (max-width: 560px) {
  .sl-disclaimer__block {
    flex-direction: column;
    gap: var(--sl-space-3);
    padding: var(--sl-space-4);
  }
}
</style>
