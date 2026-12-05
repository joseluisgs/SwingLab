<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches } from '@/services/physics/units'
import RacquetArt from './RacquetArt.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { RACQUET, cmToX } from './racquet'

/**
 * Laboratorio por eje (doc 01 §3.1 y §5), sobre la raqueta real D4.
 *
 * - `ns`  → eje norte-sur: dónde colocas la masa a lo largo de la raqueta y
 *            cuánto SW y cuánto balance aporta cada gramo ahí.
 * - `ew`  → eje este-oeste: en qué posición del aro (12 · 10 y 2 · 3 y 9) y
 *            cuánto TW y cuánto SW aporta cada gramo. Solo se dibuja la cabeza,
 *            que es donde ocurre la torsión.
 *
 * Todas las cifras salen de las fórmulas verificadas, no de tablas
 * hardcodeadas.
 */
const props = withDefaults(defineProps<{ axis?: 'ns' | 'ew' }>(), { axis: 'ns' })

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const H_CM = 32 // balance de la base de fábrica, en cm
const AXIS_CM = 10 // eje de SW: 10 cm de la base del puño

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/* --------------------------- eje N-S --------------------------- */
/** Posiciones de referencia (doc 01 §3.1), en cm desde la base del puño. */
const ZONES = [
  { x: 5, key: 'learn.zone.grip' },
  { x: 10, key: 'learn.zone.grip' },
  { x: 40, key: 'learn.zone.throat' },
  { x: 54, key: 'learn.zone.threeNine' },
  { x: 62, key: 'learn.zone.tenTwo' },
  { x: 67.5, key: 'learn.zone.tip' },
] as const

const xCm = ref(54)

const zoneKey = computed(() => {
  const zone = [...ZONES].reverse().find((z) => z.x <= xCm.value + 0.01)
  return zone?.key ?? 'learn.zone.tip'
})

/** ΔSW por gramo en esa posición: (x − 10)² / 1000 */
const swPerGram = computed(() => (xCm.value - AXIS_CM) ** 2 / 1000)

/** ΔBalance por gramo en esa posición, en mm: (x − h) · 1000 / (M + 1) */
const balPerGram = computed(() => ((xCm.value - H_CM) * 1000) / (300 + 1))

const massX = computed(() => cmToX(xCm.value))

const xLabel = computed(() =>
  isMetric.value ? `${fmt(xCm.value, 1)} cm` : `${fmt(cmToInches(xCm.value), 2)} in`,
)

/* --------------------------- eje E-W --------------------------- */
interface Stop {
  readonly key: 'twelve' | 'tenTwo' | 'threeNine'
  readonly labelKey: string
  /** x desde la base del puño (cm) — para el ΔSW. */
  readonly x: number
  /** Distancia al eje largo (cm) — para el ΔTW. */
  readonly r: number
}

const STOPS: readonly Stop[] = [
  { key: 'twelve', labelKey: 'learn.clock.twelve', x: 66, r: 0 },
  { key: 'tenTwo', labelKey: 'learn.clock.tenTwo', x: 61, r: 7.7 },
  { key: 'threeNine', labelKey: 'learn.clock.threeNine', x: 54, r: 13 },
]

/**
 * Puntos del aro en el SVG, en coordenadas de la cabeza.
 * El racquet va horizontal con la punta a la derecha, así que el 12 queda en la
 * punta, el 3 abajo y el 9 arriba (raqueta vertical → 90° horario).
 */
const MARKS = [
  { key: 'twelve', cx: 665, cy: RACQUET.axisY },
  { key: 'tenTwo', cx: 585, cy: RACQUET.axisY - 115 },
  { key: 'tenTwo', cx: 585, cy: RACQUET.axisY + 115 },
  { key: 'threeNine', cx: RACQUET.headCx, cy: RACQUET.axisY - 133 },
  { key: 'threeNine', cx: RACQUET.headCx, cy: RACQUET.axisY + 133 },
] as const

/** Pestaña activa del aro (clave, no índice: así encaja con `SlTabs`). */
const stopKey = ref('threeNine')
const stopIndex = computed(() =>
  Math.max(
    0,
    STOPS.findIndex((s) => s.key === stopKey.value),
  ),
)
const stop = computed(() => STOPS[stopIndex.value] ?? STOPS[0]!)

/** ΔSW por gramo en esa posición del aro. */
const ewSwPerGram = computed(() => (stop.value.x - AXIS_CM) ** 2 / 1000)
/** ΔTW por gramo en esa posición del aro: r² / 1000. */
const ewTwPerGram = computed(() => stop.value.r ** 2 / 1000)

const isNs = computed(() => props.axis === 'ns')

const ewPosLabel = computed(() => {
  const r = stop.value.r
  if (isMetric.value) return `r = ${fmt(r, 1)} cm`
  return `r = ${fmt(r / 2.54, 2)} in`
})
</script>

<template>
  <div class="sl-axislab">
    <!-- ======================= N-S ======================= -->
    <template v-if="isNs">
      <div class="sl-axislab__control">
        <label class="sl-axislab__label" for="sl-ns-range">
          {{ t(zoneKey) }} · <strong class="sl-num">{{ xLabel }}</strong>
        </label>
        <input
          id="sl-ns-range"
          v-model.number="xCm"
          class="sl-axislab__range"
          type="range"
          min="5"
          max="67.5"
          step="0.5"
        />
      </div>

      <div class="sl-axislab__stage">
        <svg
          class="sl-axislab__svg"
          :viewBox="RACQUET.fullViewBox"
          fill="none"
          role="img"
          :aria-label="`${t('learn.ns.hint')}: ${t(zoneKey)}`"
        >
          <RacquetArt inline :strings="true" />

          <!-- la masa recorre toda la raqueta, pegada al eje -->
          <g class="sl-axislab__mass">
            <circle :cx="massX" :cy="RACQUET.axisY" r="15" />
            <text :x="massX" :y="RACQUET.axisY + 5" text-anchor="middle">1 g</text>
          </g>
        </svg>
      </div>

      <div class="sl-readouts">
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.ns.sw') }}</span>
          <span class="sl-stat__v sl-num">{{ fmt(swPerGram, 2) }}</span>
          <span class="sl-stat__u">kg·cm²</span>
        </div>
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.ns.bal') }}</span>
          <span class="sl-stat__v sl-num">
            {{ balPerGram > 0 ? '+' : '' }}{{ fmt(balPerGram, 2) }}
          </span>
          <span class="sl-stat__u">mm</span>
        </div>
      </div>

      <footer class="sl-exp__foot">
        <h3>{{ t('learn.whyTitle') }}</h3>
        <p>{{ t('learn.axisNSWhat') }}</p>
        <p>{{ t('learn.axisNSFeel') }}</p>
      </footer>
    </template>

    <!-- ======================= E-W ======================= -->
    <template v-else>
      <SlTabs
        :model-value="stopKey"
        :items="STOPS.map((s) => ({ key: s.key, label: t(s.labelKey) }))"
        :label="t('learn.ew.title')"
        @update:model-value="stopKey = $event"
      >
        <div class="sl-axislab__stage sl-axislab__stage--head">
          <svg
            class="sl-axislab__svg"
            :viewBox="RACQUET.headViewBox"
            fill="none"
            role="img"
            :aria-label="`${t('learn.ew.title')}: ${t(stop.labelKey)}`"
          >
            <RacquetArt variant="head" inline :strings="true" />

            <!-- cada punto se pinta UNA vez y se marca según el stop activo -->
            <g
              v-for="(m, i) in MARKS"
              :key="`${m.key}-${i}`"
              class="sl-axislab__mark"
              :class="{ 'is-active': m.key === stop.key }"
            >
              <circle :cx="m.cx" :cy="m.cy" r="9" />
            </g>

            <text
              :x="RACQUET.headCx"
              :y="RACQUET.axisY + 5"
              text-anchor="middle"
              class="sl-axislab__hint"
            >
              {{ t(stop.labelKey) }} · {{ ewPosLabel }}
            </text>
          </svg>
        </div>

        <div class="sl-readouts">
          <div class="sl-stat">
            <span class="sl-stat__k">{{ t('learn.ew.tw') }}</span>
            <span class="sl-stat__v sl-num">{{ fmt(ewTwPerGram, 2) }}</span>
            <span class="sl-stat__u">kg·cm²</span>
          </div>
          <div class="sl-stat">
            <span class="sl-stat__k">{{ t('learn.ew.sw') }}</span>
            <span class="sl-stat__v sl-num">{{ fmt(ewSwPerGram, 2) }}</span>
            <span class="sl-stat__u">kg·cm²</span>
          </div>
        </div>
      </SlTabs>

      <footer class="sl-exp__foot">
        <h3>{{ t('learn.whyTitle') }}</h3>
        <p>{{ t('learn.axisEWWhat') }}</p>
        <p>{{ t('learn.axisEWFeel') }}</p>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.sl-axislab {
  display: grid;
  gap: var(--sl-space-4);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
}

.sl-axislab__control {
  display: grid;
  gap: var(--sl-space-2);
}
.sl-axislab__control--buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  justify-self: center;
  gap: var(--sl-space-1);
}

.sl-axislab__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
.sl-axislab__label strong {
  color: var(--sl-accent);
}

.sl-axislab__range {
  width: 100%;
  min-height: var(--sl-tap);
  accent-color: var(--sl-accent);
  cursor: pointer;
}

.sl-axislab__btn {
  min-height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-bg-elv);
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-axislab__btn.is-active {
  background: var(--sl-accent);
  color: var(--sl-accent-contrast);
}

.sl-axislab__stage {
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg-elv);
  padding: var(--sl-space-3);
  color: var(--sl-art);
}
.sl-axislab__stage--head {
  max-width: 340px;
  justify-self: center;
  width: 100%;
}
.sl-axislab__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.sl-axislab__mass circle {
  fill: var(--sl-accent);
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
  transition: cx var(--sl-dur-base) var(--sl-ease-out);
}
.sl-axislab__mass text {
  fill: var(--sl-accent-contrast);
  font-family: var(--sl-font-mono);
  font-size: 14px;
  font-weight: var(--sl-weight-bold);
}

.sl-axislab__mark circle {
  fill: var(--sl-border-hard);
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
  transition: fill var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-axislab__mark.is-active circle {
  fill: var(--sl-accent);
}

.sl-axislab__hint {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}

.sl-axislab__readouts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-2);
}
.sl-axislab__stat {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: var(--sl-space-2);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg-elv);
  text-align: center;
  min-width: 0;
}
.sl-axislab__k {
  font-size: var(--sl-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--sl-text-subtle);
}
.sl-axislab__v {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
}
.sl-axislab__u {
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}
</style>
