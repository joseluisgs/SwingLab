<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import MatchingFlow from '@/components/matching/MatchingFlow.vue'
import CalibrationNotice from '@/components/ui/CalibrationNotice.vue'

/**
 * Igualación — la pantalla del matching de set (fase B, doc 23 §7): el lote
 * de raquetas, el objetivo común con sus tolerancias, los techos y el
 * resultado (ley de mínimos, cuello de botella y hasta tres planes).
 *
 * Mismo molde que el resto de vistas: h1 de la sección + entradilla (el
 * smoke E1 espera el h1 en todas las rutas) y el flujo debajo.
 */
const { t } = useI18n({ useScope: 'global' })
</script>

<template>
  <div class="sl-container sl-rise sl-flow">
    <header class="sl-flow__head">
      <h1>{{ t('sections.igualacion.title') }}</h1>
      <p class="sl-flow__intro">{{ t('sections.igualacion.text') }}</p>
    </header>

    <!-- calibración de la máquina (tarea 5): interruptor único -->
    <CalibrationNotice />

    <MatchingFlow />
  </div>
</template>

<style scoped>
.sl-flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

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
