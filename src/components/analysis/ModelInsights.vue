<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AnalysisReport } from '@/services/analysis/report'
import { useSettingsStore } from '@/stores/settings'

/**
 * «Lo que dice el modelo» — solo lo que el motor ya calcula y no se contaba:
 * el Δ de SW y de balance que aporta CADA componente del montaje sobre el
 * resto ya montado (lista 2 · A (mía)).
 *
 * El resto de bloques (dónde poner masa, reparto aro↔mango, sensación,
 * veredicto frente a lo típico) se han retirado: irán en la sección
 * «Consejero» cuando se construya.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{ report: AnalysisReport }>()

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

const deltas = computed(() =>
  props.report.componentDeltas.map((d) => ({
    ...d,
    label: t(d.labelKey),
    swText: `${d.dSw > 0 ? '+' : d.dSw < 0 ? '−' : '±'}${fmt(Math.abs(d.dSw), 1)}`,
    balText: `${d.dBalanceMm > 0.05 ? '+' : d.dBalanceMm < -0.05 ? '−' : '±'}${fmt(Math.abs(d.dBalanceMm), 1)}`,
  })),
)
</script>

<template>
  <div class="sl-insights">
    <h3 class="sl-insights__title">{{ t('analysis.insights.title') }}</h3>
    <p class="sl-insights__note">{{ t('analysis.insights.componentsNote') }}</p>

    <div v-if="deltas.length > 0" class="sl-insights__table">
      <div class="sl-insights__row sl-insights__row--head">
        <span class="sl-insights__cell sl-insights__cell--left">
          {{ t('analysis.insights.colComponent') }}
        </span>
        <span class="sl-insights__cell">{{ t('analysis.insights.colMass') }}</span>
        <span class="sl-insights__cell">Δsw</span>
        <span class="sl-insights__cell">Δ{{ t('analysis.field.balance') }}</span>
      </div>
      <div v-for="d in deltas" :key="d.id" class="sl-insights__row">
        <span class="sl-insights__name">{{ d.label }}</span>
        <span class="sl-insights__val sl-num"
          >{{ fmt(d.massG, 1) }} g · {{ fmt(d.positionCm, 1) }} cm</span
        >
        <span class="sl-insights__val sl-num">{{ d.swText }} kg·cm²</span>
        <span class="sl-insights__val sl-num">{{ d.balText }} mm</span>
      </div>
    </div>
    <p v-else class="sl-insights__note">{{ t('analysis.insights.componentsEmpty') }}</p>
  </div>
</template>

<style scoped>
.sl-insights {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-insights__title {
  margin: 0;
  font-size: var(--sl-text-base);
  text-align: center;
}

.sl-insights__note {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

/* Tabla alineada: la MISMA rejilla en cabecera y filas, con cada celda
   alineada igual que su columna (rótulo a la izquierda, números a la
   derecha) — así las cabeceras caen exactamente sobre los valores. */
.sl-insights__table {
  display: grid;
  gap: 0;
}

.sl-insights__row {
  display: grid;
  grid-template-columns:
    minmax(0, 1.3fr) minmax(0, 1.2fr) minmax(0, 0.9fr)
    minmax(0, 0.9fr);
  gap: var(--sl-space-3);
  align-items: baseline;
  padding: var(--sl-space-2) var(--sl-space-1);
  border-bottom: 1px solid var(--sl-divider);
  font-size: var(--sl-text-sm);
}

.sl-insights__row:last-child {
  border-bottom: none;
}

.sl-insights__row--head {
  /* al mismo cuerpo que sus datos (14): la cabecera no se lee menor */
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
  letter-spacing: 0.04em;
  border-bottom-color: var(--sl-text-subtle);
}

/* Celda numérica: alineada a la derecha igual que su valor. */
.sl-insights__cell {
  text-align: right;
}

.sl-insights__cell--left,
.sl-insights__name {
  text-align: left;
}

.sl-insights__name {
  color: var(--sl-text);
}

.sl-insights__val {
  text-align: right;
  font-weight: var(--sl-weight-medium);
}

@media (max-width: 560px) {
  .sl-insights__row {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 2px;
  }

  .sl-insights__row--head {
    display: none;
  }

  .sl-insights__val {
    text-align: right;
  }
}

@media print {
  .sl-insights__row {
    break-inside: avoid;
  }
}
</style>
