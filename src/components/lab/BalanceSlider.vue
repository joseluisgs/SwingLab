<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches } from '@/services/physics/units'
import { deltaSw } from '@/services/physics/swingweight'
import RacquetArt from './RacquetArt.vue'
import { RACQUET, cmToX, zoneAt } from './racquet'

/**
 * Experimento 2 — «¿qué pasa si muevo el plomo por la raqueta?»
 *
 * Un gramo recorre el eje norte-sur. La raqueta se inclina sobre su punto de
 * equilibrio (hasta ±10°, rango amplificado para que se vea; el signo es el
 * físico) y se leen las tres magnitudes:
 *
 *  · **Balance** → `(M·h + m·x) / (M+m)`, se va con la masa.
 *  · **SW**      → `ΔSW = (m/1000)·(x−10)²`, crece con el cuadrado de la
 *                   distancia al eje de la mano.
 *  · **TW**      → **no se entera**: la masa viaja sobre el eje largo (r = 0),
 *                   y `ΔTW = (m/1000)·r² = 0`. Ese es el puente al
 *                   experimento 5 (este-oeste).
 *
 * Todo sale de las fórmulas verificadas del doc 01.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const BASE_MASS = 300 // g
const BASE_BAL_CM = 32.0 // cm
const BASE_SW = 286.2 // kg·cm²
const MASS_G = 1 // g — el gramo que recorre la raqueta

/** Posición inicial: punto de equilibrio de fábrica (N-1). */
const xCm = ref(32)

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Balance resultante en cm. */
const balanceCm = computed(
  () => (BASE_MASS * BASE_BAL_CM + MASS_G * xCm.value) / (BASE_MASS + MASS_G),
)

/** ΔSW en kg·cm² por el gramo en esa posición. */
const deltaSwValue = computed(() => deltaSw(MASS_G, xCm.value))

/** Desplazamiento del balance respecto a la base, en mm. */
const balanceDeltaMm = computed(() => (balanceCm.value - BASE_BAL_CM) * 10)

/**
 * Inclinación en grados. El rango real del balance con 1 g es ≈ −3,0…+3,5 mm,
 * así que se amplifica linealmente hasta ±10° para que se vea. El SIGNO sí es
 * el físico: masa hacia la punta → punta abajo.
 */
const TILT_GAIN = 10 / 3.5
const tiltDeg = computed(() => {
  const raw = balanceDeltaMm.value * TILT_GAIN
  return Math.max(-10, Math.min(10, raw))
})

const balanceLabel = computed(() =>
  isMetric.value
    ? `${fmt(balanceCm.value * 10, 1)} mm`
    : `${fmt(cmToInches(balanceCm.value), 2)} in`,
)

const deltaBalLabel = computed(() => {
  const v = balanceDeltaMm.value
  const sign = v > 0.05 ? '+' : v < -0.05 ? '−' : '±'
  return isMetric.value
    ? `${sign}${fmt(Math.abs(v), 1)} mm`
    : `${sign}${fmt(Math.abs(v) / 25.4, 3)} in`
})

const swLabel = computed(() => `${fmt(BASE_SW + deltaSwValue.value, 1)} kg·cm²`)
const deltaSwLabel = computed(() => {
  const v = deltaSwValue.value
  return `${v >= 0.005 ? '+' : '±'}${fmt(v, 2)} kg·cm²`
})
const twLabel = '±0,0 kg·cm²'

const xLabel = computed(() =>
  isMetric.value ? `${fmt(xCm.value, 1)} cm` : `${fmt(cmToInches(xCm.value), 2)} in`,
)

/** Zona real derivada de la geometría (E3-3), no de umbrales escritos a mano. */
const zoneKey = computed(() => `learn.zone.${zoneAt(xCm.value)}`)

const massX = computed(() => cmToX(xCm.value))

/** Escena: la raqueta cabe entera con margen para inclinarse. */
const SCENE = '0 -46 680 396'
</script>

<template>
  <div class="sl-tilt">
    <div class="sl-tilt__control">
      <label class="sl-tilt__label" for="sl-tilt-range">
        {{ t('learn.exp.posLabel') }}: <strong class="sl-num">{{ xLabel }}</strong> ·
        {{ t(zoneKey) }}
      </label>
      <input
        id="sl-tilt-range"
        v-model.number="xCm"
        class="sl-tilt__range"
        type="range"
        min="2"
        max="67.5"
        step="0.5"
      />
    </div>

    <div class="sl-exp__stage sl-tilt__stage">
      <svg
        class="sl-tilt__svg"
        :viewBox="SCENE"
        fill="none"
        role="img"
        :aria-label="t('learn.exp.a2')"
      >
        <!-- fulcro + suelo: NO giran -->
        <g class="sl-tilt__ground">
          <line x1="222" y1="300" x2="414" y2="300" />
          <path d="M317.8 200 L354 300 L282 300 Z" />
        </g>

        <!-- la raqueta gira sobre el fulcro; la masa viaja con ella -->
        <RacquetArt inline :rotate="tiltDeg" :strings="true">
          <g class="sl-tilt__mass">
            <circle :cx="massX" :cy="RACQUET.axisY" r="14" />
            <text :x="massX" :y="RACQUET.axisY + 5" text-anchor="middle">1 g</text>
          </g>
        </RacquetArt>

        <!-- ángulo, fijo abajo -->
        <text x="317.8" y="330" text-anchor="middle" class="sl-tilt__angle sl-num">
          {{ tiltDeg > 0.05 ? '+' : tiltDeg < -0.05 ? '−' : '' }}{{ fmt(Math.abs(tiltDeg), 1) }}°
        </text>
      </svg>
    </div>

    <div class="sl-readouts">
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('learn.metric.balance') }}</span>
        <span class="sl-stat__v sl-num">{{ balanceLabel }}</span>
        <span class="sl-stat__d sl-num">{{ deltaBalLabel }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('learn.metric.sw') }}</span>
        <span class="sl-stat__v sl-num">{{ swLabel }}</span>
        <span class="sl-stat__d sl-num">{{ deltaSwLabel }}</span>
      </div>
      <div class="sl-stat sl-stat--hl">
        <span class="sl-stat__k">{{ t('learn.metric.tw') }}</span>
        <span class="sl-stat__v sl-num">{{ twLabel }}</span>
        <span class="sl-stat__d">{{ t('learn.exp.twNoMove') }}</span>
      </div>
    </div>

    <footer class="sl-exp__foot">
      <h3>{{ t('learn.whyTitle') }}</h3>
      <p>{{ t('learn.exp.obs2') }}</p>
    </footer>
  </div>
</template>

<style scoped>
.sl-tilt {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-tilt__control {
  display: grid;
  gap: var(--sl-space-2);
}
.sl-tilt__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
.sl-tilt__label strong {
  color: var(--sl-accent);
}
.sl-tilt__range {
  width: 100%;
  min-height: var(--sl-tap);
  accent-color: var(--sl-accent);
  cursor: pointer;
}

/* overflow va aquí y no en la escena compartida: solo el Exp 2 se inclina y
   su raqueta no debe salirse del recuadro (G-6). */
.sl-tilt__stage {
  overflow: hidden;
}
.sl-tilt__svg {
  width: 100%;
  height: auto;
  overflow: visible;
  color: var(--sl-art);
}

.sl-tilt__ground {
  stroke: var(--sl-border-hard);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: var(--sl-bg-elv);
}
.sl-tilt__angle {
  fill: var(--sl-accent);
  font-family: var(--sl-font-mono);
  font-size: 22px;
  font-weight: var(--sl-weight-bold);
}

.sl-tilt__mass circle {
  fill: var(--sl-accent);
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
  transition: cx var(--sl-dur-slow) var(--sl-ease-out);
}
.sl-tilt__mass text {
  fill: var(--sl-accent-contrast);
  font-family: var(--sl-font-mono);
  font-size: 13px;
  font-weight: var(--sl-weight-bold);
}

.sl-tilt__readouts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sl-space-3);
}
.sl-tilt__stat {
  display: grid;
  gap: 2px;
  justify-items: center;
  padding: var(--sl-space-3) var(--sl-space-2);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  text-align: center;
  min-width: 0;
}
.sl-tilt__stat--still {
  background: var(--sl-accent-soft);
}
.sl-tilt__k {
  font-size: var(--sl-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--sl-text-subtle);
}
.sl-tilt__v {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}
.sl-tilt__stat--still .sl-tilt__v {
  color: var(--sl-accent);
}
.sl-tilt__d {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}
.sl-tilt__stat--still .sl-tilt__d {
  color: var(--sl-accent);
}

.sl-tilt__note {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

@media (max-width: 560px) {
  .sl-tilt__readouts {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
