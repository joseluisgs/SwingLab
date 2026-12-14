<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MassBreakdown } from '@/services/analysis/estimate'
import { useSettingsStore } from '@/stores/settings'

/**
 * Barra de masa apilada: cuánto de lo que pesa la raqueta es marco y cuánto
 * es lo que lleva montado (cuerdas, overgrip, antivibrador).
 *
 * Es el gráfico que explica el truco de la balanza: pesar con cuerdas no es
 * pesar la raqueta. Los segmentos salen del desglose del motor, no de sumas
 * escritas en la plantilla.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{
  mass: MassBreakdown
  /** Peso medido total (el que suma la barra). */
  totalG: number
  /**
   * Lado de la comparativa A/B: el segmento del marco (el «peso») va en
   * azul en A y en naranja en B, igual que el resto de la app.
   */
  side?: 'a' | 'b'
}>()

interface Segment {
  id: string
  grams: number
  labelKey: string
}

const segments = computed<Segment[]>(() => [
  { id: 'frame', grams: Math.max(props.mass.frameG, 0), labelKey: 'analysis.mass.frame' },
  { id: 'strings', grams: props.mass.stringsG, labelKey: 'analysis.mass.strings' },
  { id: 'overgrip', grams: props.mass.overgripG, labelKey: 'analysis.mass.overgrip' },
  { id: 'damper', grams: props.mass.damperG, labelKey: 'analysis.mass.damper' },
])

const visible = computed(() => segments.value.filter((s) => s.grams > 0))

/** % de cada segmento sobre el peso medido (redondeado para que sume 100). */
function share(grams: number): number {
  if (props.totalG <= 0) return 0
  return Math.round((grams / props.totalG) * 1000) / 10
}

const totalLabel = computed(() =>
  new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 1 }).format(props.totalG),
)
</script>

<template>
  <div class="sl-mass" :class="{ 'sl-mass--b': side === 'b' }">
    <div
      class="sl-mass__bar"
      role="img"
      :aria-label="t('analysis.mass.alt', { total: totalLabel })"
    >
      <span
        v-for="s in visible"
        :key="s.id"
        class="sl-mass__seg"
        :class="`sl-mass__seg--${s.id}`"
        :style="{ width: `${share(s.grams)}%` }"
        :title="`${t(s.labelKey)} · ${s.grams} g`"
      />
    </div>

    <dl class="sl-mass__legend">
      <div v-for="s in visible" :key="s.id" class="sl-mass__item">
        <dt>
          <span class="sl-mass__dot" :class="`sl-mass__dot--${s.id}`" aria-hidden="true" />
          {{ t(s.labelKey) }}
        </dt>
        <dd class="sl-num">
          {{ s.grams }} g<span class="sl-mass__pct"> · {{ share(s.grams) }} %</span>
        </dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.sl-mass {
  display: grid;
  gap: var(--sl-space-3);

  /* Color del segmento del marco (el «peso») y de su punto en la leyenda:
     azul en el lado A y naranja en el B, el mismo par de colores de toda
     la comparativa. */
  --sl-mass-frame: var(--sl-accent-bg);
}
.sl-mass--b {
  --sl-mass-frame: var(--sl-after);
}

.sl-mass__bar {
  display: flex;
  height: 16px;
  border-radius: var(--sl-radius-pill);
  overflow: hidden;
  background: var(--sl-control);
}

.sl-mass__seg {
  height: 100%;
}

.sl-mass__seg--frame {
  background: var(--sl-mass-frame);
}
.sl-mass__seg--strings {
  background: var(--sl-success);
}
.sl-mass__seg--overgrip {
  background: var(--sl-warning);
}
.sl-mass__seg--damper {
  background: var(--sl-art);
}

.sl-mass__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sl-space-2) var(--sl-space-4);
  margin: 0;
}

.sl-mass__item {
  display: flex;
  align-items: baseline;
  gap: var(--sl-space-2);
  margin: 0;
}

.sl-mass__item dt {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-mass__item dd {
  margin: 0;
  font-size: var(--sl-text-sm);
}

.sl-mass__pct {
  color: var(--sl-text-subtle);
}

.sl-mass__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.sl-mass__dot--frame {
  background: var(--sl-mass-frame);
}
.sl-mass__dot--strings {
  background: var(--sl-success);
}
.sl-mass__dot--overgrip {
  background: var(--sl-warning);
}
.sl-mass__dot--damper {
  background: var(--sl-art);
}
</style>
