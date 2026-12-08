<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TYPICAL, type FieldId } from '@/services/analysis/schema'
import type { AnalysisReport } from '@/services/analysis/report'
import { useSettingsStore } from '@/stores/settings'

/**
 * Lecturas del modelo (lista 2 del autor): lo que el motor ya calcula pero
 * que hasta ahora no se contaba. Cinco bloques:
 *
 *  · A — Δ de cada componente (qué le aporta SW y balance *ese* componente);
 *  · B — Δ de balance por gramo según dónde pongas la masa (doc 01 §5);
 *  · C — reparto de la masa del marco entre aro y mango (estimado);
 *  · E — veredicto de cada magnitud frente a su banda típica;
 *  · F — sensación cualitativa a partir de SW + balance + MGR/I.
 *
 * Todo es o bien cálculo del motor o bien la tabla verificada del doc 01 §5;
 * lo estimado se declara como estimado (R: honestidad de datos).
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{ report: AnalysisReport }>()

/* ------------------------------ A · componentes ---------------------------- */

const deltas = computed(() =>
  props.report.componentDeltas.map((d) => ({
    ...d,
    label: t(d.labelKey),
    swText: `${d.dSw > 0 ? '+' : d.dSw < 0 ? '−' : '±'}${fmt(Math.abs(d.dSw), 1)}`,
    balText: `${d.dBalanceMm > 0.05 ? '+' : d.dBalanceMm < -0.05 ? '−' : '±'}${fmt(Math.abs(d.dBalanceMm), 1)}`,
  })),
)

/* --------------------------------- B · zonas ------------------------------- */

/** Δ de balance por gramo según la zona (doc 01 §5, base 300 g @ 32 cm). */
const ZONES = [
  { id: 'twelve', dSw: 3.1, dBal: 1.1 },
  { id: 'tenTwo', dSw: 2.6, dBal: 1.0 },
  { id: 'threeNine', dSw: 1.9, dBal: 0.7 },
  { id: 'throat', dSw: 0.9, dBal: 0.3 },
  { id: 'handle', dSw: 0, dBal: -0.7 },
  { id: 'butt', dSw: 0, dBal: -1.0 },
] as const

const zones = computed(() =>
  ZONES.map((z) => ({
    ...z,
    label: t(`analysis.zones.${z.id}`),
    dSwText: z.dSw === 0 ? '±0' : `+${fmt(z.dSw, 1)}`,
    dBalText: `${z.dBal > 0 ? '+' : '−'}${fmt(Math.abs(z.dBal), 1)}`,
  })),
)

/* --------------------------------- C · aro --------------------------------- */

const hoopPct = computed(() => props.report.hoopPct)

/* ------------------------------- E · veredicto ----------------------------- */

/** Banda típica de las magnitudes que la tienen (mismo criterio que las barras. */
const TYPICAL_OF: Partial<Record<FieldId, readonly [number, number]>> = {
  weightG: TYPICAL.weightG.strung,
  sw: TYPICAL.sw.strung,
  tw: TYPICAL.tw,
  lengthCm: TYPICAL.lengthCm,
  headIn2: TYPICAL.headIn2,
  tensionKg: TYPICAL.tensionKg,
  ra: TYPICAL.ra,
}

type Verdict = 'low' | 'ok' | 'high'

function verdictOf(value: number, band: readonly [number, number]): Verdict {
  if (value < band[0]) return 'low'
  if (value > band[1]) return 'high'
  return 'ok'
}

const verdicts = computed(() => {
  const strung = props.report.input.montaje.strung
  const band = (id: FieldId): readonly [number, number] | undefined => {
    if (id === 'weightG') return TYPICAL.weightG[strung ? 'strung' : 'unstrung']
    if (id === 'sw') return TYPICAL.sw[strung ? 'strung' : 'unstrung']
    return TYPICAL_OF[id]
  }
  const ids: FieldId[] = ['weightG', 'sw', 'tw', 'lengthCm', 'headIn2', 'tensionKg', 'ra']
  const labelOf: Record<string, string> = {
    weightG: 'analysis.field.weight',
    sw: 'analysis.field.sw',
    tw: 'analysis.field.tw',
    lengthCm: 'analysis.field.length',
    headIn2: 'analysis.field.head',
    tensionKg: 'analysis.field.tension',
    ra: 'analysis.field.ra',
  }
  return ids
    .map((id) => {
      const m = props.report.metrics.find((x) => x.id === id)
      const b = band(id)
      if (!m || typeof m.value !== 'number' || !b) return null
      const value: number = m.value
      return {
        id,
        label: t(labelOf[id] ?? `analysis.field.${id}`),
        value: fmt(value, 0),
        verdict: verdictOf(value, b),
      }
    })
    .filter((v): v is NonNullable<typeof v> => v !== null)
})

/* ------------------------------ F · sensación ------------------------------ */

/**
 * Sensación a partir de SW + balance + MGR/I: heurística nuestra (no física
 * medida), con el mismo criterio de aviso que la sección de Advertencias.
 */
const feelKey = computed(() => {
  const sw = typeof props.report.sw.value === 'number' ? props.report.sw.value : 300
  const balanceMm = props.report.input.balanceMm
  const mgr = props.report.mgrI
  if (sw >= 330) return balanceMm >= 335 ? 'heavy' : 'stable'
  if (sw < 280) return 'fast'
  if (mgr > 21.5) return 'block'
  if (balanceMm <= 315) return 'maneuver'
  return 'balanced'
})

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}
</script>

<template>
  <div class="sl-insights">
    <h3 class="sl-insights__title">{{ t('analysis.insights.title') }}</h3>

    <!-- A · Δ por componente -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.insights.components') }}</h3>
      <p class="sl-card__note">{{ t('analysis.insights.componentsNote') }}</p>
      <div class="sl-insights__rows">
        <div v-for="d in deltas" :key="d.id" class="sl-insights__row">
          <span class="sl-insights__name">{{ d.label }}</span>
          <span class="sl-insights__val sl-num"
            >{{ d.massG }} g · {{ fmt(d.positionCm, 1) }} cm</span
          >
          <span class="sl-insights__val sl-num">ΔSW {{ d.swText }}</span>
          <span class="sl-insights__val sl-num">Δbal {{ d.balText }} mm</span>
        </div>
        <p v-if="deltas.length === 0" class="sl-card__note">
          {{ t('analysis.insights.componentsEmpty') }}
        </p>
      </div>
    </section>

    <!-- B · Δ de balance por gramo y zona -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.insights.zones') }}</h3>
      <p class="sl-card__note">{{ t('analysis.insights.zonesNote') }}</p>
      <div class="sl-insights__table">
        <div class="sl-insights__row sl-insights__row--head">
          <span>{{ t('analysis.insights.zoneCol') }}</span>
          <span>ΔSW/g</span>
          <span>Δbal/g</span>
        </div>
        <div v-for="z in zones" :key="z.id" class="sl-insights__row">
          <span class="sl-insights__name">{{ z.label }}</span>
          <span class="sl-insights__val sl-num">{{ z.dSwText }}</span>
          <span class="sl-insights__val sl-num">{{ z.dBalText }} mm</span>
        </div>
      </div>
    </section>

    <!-- C · reparto aro ↔ mango + F · sensación -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.insights.split') }}</h3>
      <p class="sl-card__note">
        {{ t('analysis.insights.splitNote', { pct: fmt(hoopPct, 1) }) }}
      </p>
      <p class="sl-insights__feel">
        <strong>{{ t('analysis.insights.feel') }}:</strong>
        {{ t(`analysis.feel.${feelKey}`) }}
      </p>
      <p class="sl-card__note">{{ t('analysis.insights.feelNote') }}</p>
    </section>

    <!-- E · veredicto por magnitud -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.insights.verdicts') }}</h3>
      <p class="sl-card__note">{{ t('analysis.insights.verdictsNote') }}</p>
      <ul class="sl-insights__verdicts">
        <li v-for="v in verdicts" :key="v.id" class="sl-insights__verdict">
          <span class="sl-insights__name">{{ v.label }}</span>
          <span class="sl-insights__val sl-num">{{ v.value }}</span>
          <span class="sl-badge" :class="`sl-insights__mark--${v.verdict}`">
            {{ t(`analysis.insights.${v.verdict}`) }}
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.sl-insights {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-insights__title {
  margin: 0;
  font-size: var(--sl-text-base);
  text-align: center;
}

/* Mismo aspecto de tarjeta que las del informe. */
.sl-card {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-card__title {
  margin: 0;
  font-size: var(--sl-text-base);
  text-align: center;
}

.sl-card__note {
  margin: 0;
  max-width: 68ch;
  margin-inline: auto;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

.sl-insights__rows,
.sl-insights__table {
  display: grid;
  gap: var(--sl-space-1);
}

.sl-insights__row {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(0, 1fr));
  gap: var(--sl-space-2);
  align-items: center;
  padding: var(--sl-space-2) 0;
  border-bottom: 1px solid var(--sl-divider);
  font-size: var(--sl-text-sm);
}

.sl-insights__row:last-child {
  border-bottom: none;
}

.sl-insights__row--head {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.sl-insights__name {
  color: var(--sl-text-mute);
}

.sl-insights__val {
  text-align: right;
  font-weight: var(--sl-weight-medium);
}

.sl-insights__feel {
  margin: 0;
  font-size: var(--sl-text-sm);
}

.sl-insights__feel strong {
  color: var(--sl-accent);
}

.sl-insights__verdicts {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-insights__verdict {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: var(--sl-space-3);
  align-items: center;
  padding: var(--sl-space-2) 0;
  border-bottom: 1px solid var(--sl-divider);
  font-size: var(--sl-text-sm);
}

.sl-insights__verdict:last-child {
  border-bottom: none;
}

.sl-insights__mark--low {
  background: var(--sl-control);
  color: var(--sl-text-mute);
}

.sl-insights__mark--ok {
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
}

.sl-insights__mark--high {
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
}

@media (max-width: 560px) {
  .sl-insights__row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .sl-insights__val {
    text-align: left;
  }
}

@media print {
  .sl-card {
    break-inside: avoid;
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 8px 10px;
  }
}
</style>
