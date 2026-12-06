<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches } from '@/services/physics/units'
import RacquetArt from './RacquetArt.vue'
import MassDot from './MassDot.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { RACQUET, balanceDeltaMm, cmToX, lateralToY, swingDeltaPerGram, zoneAt } from './racquet'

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

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/* --------------------------- eje N-S --------------------------- */
/** Posición inicial: punto de equilibrio de fábrica (N-1). */
const xCm = ref(32)

/** Zona real derivada de la geometría (E3-3), no de umbrales escritos a mano. */
const zoneKey = computed(() => `learn.zone.${zoneAt(xCm.value)}`)

/** ΔSW por gramo en esa posición: (x − 10)² / 1000 */
const swPerGram = computed(() => swingDeltaPerGram(xCm.value))

/**
 * ΔBalance por gramo en esa posición, en mm (E3-1).
 * Antes iba `×1000` y decía `+73,09 mm`; el factor correcto es `×10`
 * (cm → mm) → `+0,73 mm`.
 */
const balPerGram = computed(() => balanceDeltaMm(xCm.value))

const massX = computed(() => cmToX(xCm.value))

const xLabel = computed(() =>
  isMetric.value ? `${fmt(xCm.value, 1)} cm` : `${fmt(cmToInches(xCm.value), 2)} in`,
)

/* --------------------------- eje E-W --------------------------- */
type StopKey = 'none' | 'twelve' | 'elevenOne' | 'tenTwo' | 'threeNine'

interface Stop {
  readonly key: StopKey
  readonly labelKey: string
  /** x desde la base del puño (cm) — para el ΔSW. */
  readonly x: number
  /** Distancia **lateral desde el eje largo** (cm) — para el ΔTW. */
  readonly r: number
}

/**
 * Posiciones del aro, **de la punta hacia los lados**: E5-4 (faltaba
 * `11 y 1`) y E5-5 (orden `12 · 11 y 1 · 10 y 2 · 9 y 3`).
 *
 * E5-7: se antepone **«sin plomo»**, igual que en el Exp 4, para poder volver
 * al estado neutro y comparar.
 *
 * E5-6: el `7,7` que había en `tenTwo` **no era una distancia**: era el
 * ΔSW de la tabla del doc 09 §5 (columna `+7,7`), usado como si fuera `r`.
 * Aquí `r` sale de la elipse.
 */
const STOPS: readonly Stop[] = [
  { key: 'none', labelKey: 'learn.ss.none', x: 0, r: 0 },
  { key: 'twelve', labelKey: 'learn.clock.twelve', x: 66, r: 0 },
  { key: 'elevenOne', labelKey: 'learn.clock.elevenOne', x: 63.5, r: 8 },
  { key: 'tenTwo', labelKey: 'learn.clock.tenTwo', x: 61, r: 12.13 },
  { key: 'threeNine', labelKey: 'learn.clock.threeNine', x: 54, r: 13 },
]

/**
 * Puntos del aro en el SVG, **derivados de (x, r)**: así el marcador y el
 * número que se lee nunca pueden discordar (E5-6).
 *
 * «Sin plomo» no dibuja nada (E5-7).
 *
 * El racquet va horizontal con la punta a la derecha, así que el 12 queda en
 * la punta, el 3 abajo y el 9 arriba (raqueta vertical → 90° horario).
 */
const MARKS = computed(() =>
  STOPS.filter((s) => s.key !== 'none').flatMap((s): { key: StopKey; cx: number; cy: number }[] =>
    s.r === 0
      ? [{ key: s.key, cx: cmToX(s.x), cy: RACQUET.axisY }]
      : ([1, -1] as const).map((side) => ({
          key: s.key,
          cx: cmToX(s.x),
          cy: lateralToY(s.r, side),
        })),
  ),
)

/** Pestaña activa del aro (clave, no índice: así encaja con `SlTabs`).
 *  Por defecto **«sin plomo»**, igual que en el Exp 4: se arranca en el
 *  estado neutro para poder comparar desde cero. */
const stopKey = ref('none')
const stopIndex = computed(() =>
  Math.max(
    0,
    STOPS.findIndex((s) => s.key === stopKey.value),
  ),
)
const stop = computed(() => STOPS[stopIndex.value] ?? STOPS[0]!)

/** ΔSW por gramo en esa posición del aro. Con «sin plomo» no hay Δ (E5-7). */
const ewSwPerGram = computed(() =>
  stop.value.key === 'none' ? 0 : swingDeltaPerGram(stop.value.x),
)
/** ΔTW por gramo en esa posición del aro: r² / 1000. */
const ewTwPerGram = computed(() => (stop.value.key === 'none' ? 0 : stop.value.r ** 2 / 1000))

const isNs = computed(() => props.axis === 'ns')

const ewPosLabel = computed(() => {
  const r = stop.value.r
  if (isMetric.value) return `r = ${fmt(r, 1)} cm`
  return `r = ${fmt(r / 2.54, 2)} in`
})

/**
 * La masa, **pintada en el gráfico** (M-1): el Exp 5 solo decía «por gramo»
 * en las lecturas y no pintaba el plomo.
 *
 * Son **1 g en total**: sobre el eje va una sola bola («1 g») y en las
 * posiciones laterales van **dos, de 0,5 g cada una** — que es como se
 * pega el plomo, en los dos lados del aro.
 */
const leadDots = computed(() => {
  const s = stop.value
  if (s.key === 'none') return [] // sin plomo no hay bola (E5-7)
  const total = 1 // g — los readouts son «por gramo»
  /** «1 g» y «0,5 g»: sin decimal si es entero, con uno si no. */
  const g = (v: number) => `${fmt(v, Number.isInteger(v) ? 0 : 1)} g`
  if (s.r === 0) {
    return [{ x: cmToX(s.x), y: lateralToY(s.r), label: g(total) }]
  }
  return ([1, -1] as const).map((side) => ({
    x: cmToX(s.x),
    y: lateralToY(s.r, side),
    label: g(total / 2),
  }))
})
</script>

<template>
  <div class="sl-axislab">
    <!-- ======================= N-S ======================= -->
    <template v-if="isNs">
      <div class="sl-axislab__control">
        <label class="sl-axislab__label" for="sl-ns-range">
          {{ t('learn.exp.posLabel') }}: <strong class="sl-num">{{ xLabel }}</strong> ·
          {{ t(zoneKey) }}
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

      <div class="sl-exp__stage">
        <svg
          class="sl-axislab__svg"
          :viewBox="RACQUET.fullViewBox"
          fill="none"
          role="img"
          :aria-label="`${t('learn.ns.hint')}: ${t(zoneKey)}`"
        >
          <RacquetArt inline :strings="true" />

          <!-- la masa recorre toda la raqueta, pegada al eje -->
          <MassDot :x="massX" :y="RACQUET.axisY" />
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
        <!-- rótulo FUERA del SVG: sobre el cordaje no se leía (E5-2) -->
        <p class="sl-axislab__label">
          {{ t('learn.exp.posLabel') }}: {{ t(stop.labelKey) }} ·
          <strong class="sl-num">{{ ewPosLabel }}</strong>
        </p>
        <div class="sl-exp__stage">
          <svg
            class="sl-axislab__svg"
            :viewBox="RACQUET.fullViewBox"
            fill="none"
            role="img"
            :aria-label="`${t('learn.ew.title')}: ${t(stop.labelKey)}`"
          >
            <RacquetArt inline :strings="true" />

            <!-- cada punto se pinta UNA vez y se marca según el stop activo -->
            <g
              v-for="(m, i) in MARKS"
              :key="`${m.key}-${i}`"
              class="sl-axislab__mark"
              :class="{ 'is-active': m.key === stop.key }"
            >
              <circle :cx="m.cx" :cy="m.cy" r="9" />
            </g>

            <!-- la masa en la posición activa (M-1):1 g en total —0,5 g por
                 lado cuando la posición es lateral, como se pega el plomo -->
            <MassDot v-for="(d, i) in leadDots" :key="i" :x="d.x" :y="d.y" :label="d.label" />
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
/* Raíz sin fondo ni padding: el único recuadro gris es .sl-exp__stage (G-6). */
.sl-axislab {
  display: grid;
  gap: var(--sl-space-4);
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

.sl-axislab__svg {
  width: 100%;
  height: auto;
  overflow: visible;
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
