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
    <!-- misma píldora que el resto de la app: .sl-tablist / .sl-tab de
         lab.css. -->
    <div class="sl-tablist" role="tablist" :aria-label="t('sections.personalizacion.title')">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        class="sl-tab"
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
</style>
