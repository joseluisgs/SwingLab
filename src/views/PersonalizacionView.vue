<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import SectionPlaceholder from '@/components/SectionPlaceholder.vue'

/**
 * Personalización — los DOS flujos en una vista con pestañas (decisión del
 * autor, 08/12/2026): «directa» (las specs + componentes) y «inversa» (el
 * resultado buscado → receta). La fusión completa de los flujos queda
 * anotada como pendiente en `docs/estudio-twu/16-PLAN-IMPLEMENTACION.md`.
 *
 * La pestaña vive en `?tab=` para que la URL sea compartible; la ruta
 * antigua `/inversa` redirige aquí (ver `router/index.ts`).
 */
const { t } = useI18n({ useScope: 'global' })
const route = useRoute()
const router = useRouter()

type Flow = 'direct' | 'inverse'

const flow = ref<Flow>(route.query.tab === 'inversa' ? 'inverse' : 'direct')

watch(
  () => route.query.tab,
  (tab) => {
    flow.value = tab === 'inversa' ? 'inverse' : 'direct'
  },
)

function select(next: Flow): void {
  flow.value = next
  void router.replace({
    name: 'personalizacion',
    query: next === 'inverse' ? { tab: 'inversa' } : {},
  })
}

const TABS: readonly { id: Flow; labelKey: string }[] = [
  { id: 'direct', labelKey: 'sections.personalizacion.tabDirect' },
  { id: 'inverse', labelKey: 'sections.personalizacion.tabInverse' },
]

const section = computed(() => (flow.value === 'direct' ? 'personalizacion' : 'inversa'))
</script>

<template>
  <div class="sl-container sl-rise sl-flow">
    <div class="sl-flow__switch" role="tablist" :aria-label="t('sections.personalizacion.title')">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        class="sl-flow__btn"
        :class="{ 'is-active': flow === tab.id }"
        :aria-selected="flow === tab.id"
        role="tab"
        @click="select(tab.id)"
      >
        {{ t(tab.labelKey) }}
      </button>
    </div>

    <SectionPlaceholder :key="flow" :section="section" />
  </div>
</template>

<style scoped>
.sl-flow {
  display: grid;
  gap: var(--sl-space-4);
}

/* Interruptor de pestañas: mismo patrón segmentado que Configuración. */
.sl-flow__switch {
  display: flex;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  justify-self: start;
}

.sl-flow__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-5);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font: inherit;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}

.sl-flow__btn:hover {
  color: var(--sl-text);
}

.sl-flow__btn.is-active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}
</style>
