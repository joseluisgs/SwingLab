<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import DirectFlow from '@/components/personalize/DirectFlow.vue'
import InverseFlow from '@/components/personalize/InverseFlow.vue'
import CalibrationNotice from '@/components/ui/CalibrationNotice.vue'

/**
 * Personalización — los DOS flujos en una vista con pestañas (decisión del
 * autor, 08/12/2026): «directa» (las specs + componentes) y «inversa» (el
 * resultado buscado → receta). La fusión completa de los flujos queda
 * anotada como pendiente en el plan de implementación (documentos de
 * estudio del proyecto, privados).
 *
 * Los dos flujos se montan con `v-show` (no `v-if`) para que al alternar
 * pestañas no se pierda lo que el usuario lleva montado: la máquina de
 * estado es compartida (`useCustomizationStore`), pero también la
 * interfaz —escena, formulario, acordeón, soluciones encontradas—.
 *
 * «Aplicar esta receta» de la Inversa escribe en la máquina compartida y
 * salta a la Directa (emit `applied`), donde el cambio se analiza en vivo.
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
</script>

<template>
  <div class="sl-container sl-rise sl-flow">
    <!-- cabecera como el resto de vistas: h1 de la sección + entradilla
         (el smoke E1 espera el h1 en todas las rutas) -->
    <header class="sl-flow__head">
      <h1>{{ t('sections.personalizacion.title') }}</h1>
      <p class="sl-flow__intro">{{ t('sections.personalizacion.text') }}</p>
    </header>

    <!-- calibración de la máquina (tarea 5): interruptor único -->
    <CalibrationNotice />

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

    <!-- los DOS flujos quedan montados (v-show): cambiar de pestaña no
         pierde ni lo montado en la Directa ni las soluciones de la Inversa -->
    <DirectFlow v-show="flow === 'direct'" />
    <InverseFlow v-show="flow === 'inverse'" @applied="select('direct')" />
  </div>
</template>

<style scoped>
.sl-flow {
  display: grid;
  gap: var(--sl-space-4);
}

/* Cabecera al estilo de las demás vistas (Experimentación, Análisis). */
.sl-flow__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-2);
}

.sl-flow__intro {
  margin: 0;
  max-width: 68ch;
  color: var(--sl-text-mute);
}
</style>
