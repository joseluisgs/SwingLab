<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { formatBalance } from '@/services/physics/units'
import { fieldRule, type OptionalFieldId } from '@/services/analysis/schema'
import type { AnalysisReport } from '@/services/analysis/report'

/**
 * Tabla «Datos de la raqueta»: las métricas del informe con su badge de
 * procedencia y, si la ficha lo trae, el **perfil del marco** (TWU).
 *
 * Es la misma tabla del informe de análisis, sacada a su propia pieza para
 * poder pintarla en otro sitio **sin copiarla** (petición del autor,
 * 14/12/2026: en Experimentación «faltan datos… la maquetación y la
 * información no es la misma»). Así Análisis y Experimentación enseñan
 * exactamente lo mismo, fila a fila.
 */
const props = defineProps<{
  /** Informe de análisis montado sobre los datos de la raqueta. */
  report: AnalysisReport
  /** Perfil del marco (punta · ancho · garganta), en mm; `null` si la ficha no lo trae. */
  beam: readonly [number, number, number] | null
}>()

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

/* --------------------------- etiquetas --------------------------- */

function labelKeyOf(id: string): string {
  if (id === 'weightG') return 'analysis.field.weight'
  if (id === 'balanceMm') return 'analysis.field.balance'
  if (id === 'lengthCm') return 'analysis.field.length'
  if (id === 'headIn2') return 'analysis.field.head'
  return fieldRule(id as OptionalFieldId)?.labelKey ?? `analysis.field.${id}`
}

function unitOf(id: string): string {
  if (id === 'weightG') return t('analysis.unit.g')
  // El balance lleva su unidad dentro del texto (cm/in · pts según Configuración).
  if (id === 'balanceMm') return ''
  if (id === 'lengthCm') return t('analysis.unit.cm')
  if (id === 'headIn2') return t('analysis.unit.in2')
  // La rigidez se lee mejor con su clase (blando / rígido) que con «ra».
  if (id === 'ra') return t(`analysis.raClass.${props.report.raClass}`)
  const key = fieldRule(id as OptionalFieldId)?.unitKey
  return key ? t(key) : ''
}

function format(value: number | string): string {
  if (typeof value === 'string') return value
  return new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 1 }).format(value)
}

/** Siempre un decimal (24,5 / 26,5 / 23,0) para que las tres cifras casen. */
function fmt1(value: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)
}

/** Longitud con sus dos decimales: 68,58 cm no es 69 cm. */
function metricText(m: { id: string; value: number | string }): string {
  if (m.id === 'lengthCm' && typeof m.value === 'number') {
    return new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(m.value)
  }
  return format(m.value)
}

/** Balance completo según el modo de Configuración (cm/in · pts HL/HH). */
const balanceText = computed(() =>
  formatBalance({
    lengthMm: (props.report.input.lengthCm ?? 68.58) * 10,
    balanceMm: props.report.input.balanceMm,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)
</script>

<template>
  <dl class="sl-table">
    <div v-for="m in report.metrics" :key="m.id" class="sl-table__row">
      <dt>{{ t(labelKeyOf(m.id)) }}</dt>
      <dd class="sl-num">
        {{ m.id === 'balanceMm' ? balanceText : metricText(m) }}
        <span v-if="unitOf(m.id)" class="sl-table__unit">{{ unitOf(m.id) }}</span>
        <span class="sl-badge" :class="`sl-badge--${m.provenance}`">
          {{ t(`analysis.badge.${m.provenance}`) }}
        </span>
      </dd>
    </div>
    <!-- perfil del marco: dato de ficha, no editable -->
    <div v-if="beam" class="sl-table__row">
      <dt>{{ t('analysis.report.beamProfile') }}</dt>
      <dd class="sl-num">
        {{ beam.map((v) => fmt1(v)).join(' / ') }}
        <span class="sl-table__unit">mm</span>
        <span class="sl-badge sl-badge--catalog">{{ t('analysis.badge.catalog') }}</span>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.sl-table {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
}

.sl-table__row {
  display: flex;
  /* wrap: sin él, el mínimo de la fila era etiqueta + valor + badge SUMADOS
     y con fuentes anchas (CI) la tabla empujaba la tarjeta 19 px fuera de su
     caja (E11). Con wrap, cuando no cabe, el valor baja a su propia línea. */
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding: var(--sl-space-2) 0;
  border-bottom: 1px solid var(--sl-divider);
}

.sl-table__row:last-child {
  border-bottom: none;
}

.sl-table__row dt {
  display: flex;
  align-items: baseline;
  gap: var(--sl-space-3);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-table__unit {
  margin-left: 0.4em;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-table__row dd {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
  /* si la fila se parte, el valor sigue alineado a la derecha */
  margin-left: auto;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
}

/* --------------------------- impresión --------------------------- */

@media print {
  .sl-table__row {
    /* una fila entera: nunca a caballo entre dos páginas */
    break-inside: avoid;
    border-bottom: 1px solid #ddd;
  }

  .sl-table__row dt {
    color: #333;
  }
}
</style>
