<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Laboratorio por eje (doc 01 §3.1 y §5).
 *
 * - `ns`  → eje norte-sur: dónde colocas la masa a lo largo de la raqueta y
 *            cuánto SW y cuánto balance aporta cada gramo ahí.
 * - `ew`  → eje este-oeste: en qué posición del aro (12 · 10 y 2 · 3 y 9) y
 *            cuánto TW y cuánto SW aporta cada gramo.
 *
 * Todas las cifras salen de las fórmulas verificadas, no de tablas hardcodeadas.
 */
const props = withDefaults(defineProps<{ axis?: 'ns' | 'ew' }>(), { axis: 'ns' })

const { t } = useI18n({ useScope: 'global' })

const H_CM = 32 // balance de la base de fábrica, en cm

/* --------------------------- eje N-S --------------------------- */
/** Posiciones de referencia (doc 01 §3.1), en cm desde la base del puño. */
const ZONES = [
  { x: 5, key: 'learn.zone.butt' },
  { x: 10, key: 'learn.zone.grip' },
  { x: 40, key: 'learn.zone.throat' },
  { x: 54, key: 'learn.zone.threeNine' },
  { x: 62, key: 'learn.zone.tenTwo' },
  { x: 67.5, key: 'learn.zone.tip' },
] as const

const xCm = ref(54)

const zoneLabel = computed(() => {
  const zone = [...ZONES].reverse().find((z) => z.x <= xCm.value + 0.01)
  return t(zone?.key ?? 'learn.zone.tip')
})

/** ΔSW por gramo en esa posición: (x − 10)² / 1000 */
const swPerGram = computed(() => (xCm.value - 10) ** 2 / 1000)

/** ΔBalance por gramo en esa posición, en mm: (x − h) / 30 */
const balPerGram = computed(() => (xCm.value - H_CM) / 30)

/* --------------------------- eje E-W --------------------------- */
interface Stop {
  readonly key: 'twelve' | 'tenTwo' | 'threeNine'
  readonly labelKey: string
  readonly x: number
  readonly r: number
}

const STOPS: readonly Stop[] = [
  { key: 'twelve', labelKey: 'learn.clock.twelve', x: 66, r: 0 },
  { key: 'tenTwo', labelKey: 'learn.clock.tenTwo', x: 61, r: 7.7 },
  { key: 'threeNine', labelKey: 'learn.clock.threeNine', x: 54, r: 13 },
]

/** Puntos del aro: uno por lado (12 es solo el de arriba). */
const MARKS = [
  { key: 'twelve', cx: 100, cy: 21 },
  { key: 'tenTwo', cx: 155, cy: 52 },
  { key: 'tenTwo', cx: 45, cy: 52 },
  { key: 'threeNine', cx: 158, cy: 95 },
  { key: 'threeNine', cx: 42, cy: 95 },
] as const

const stopIndex = ref(2)
const stop = computed(() => STOPS[stopIndex.value] ?? STOPS[0]!)

/** ΔSW por gramo en esa posición del aro. */
const ewSwPerGram = computed(() => (stop.value.x - 10) ** 2 / 1000)
/** ΔTW por gramo en esa posición del aro: r² / 1000. */
const ewTwPerGram = computed(() => stop.value.r ** 2 / 1000)

const isNs = computed(() => props.axis === 'ns')

/* --------------------------- formato --------------------------- */
function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}
const fmt2 = (v: number) => fmt(v, 2)

/* --------------------------- SVG --------------------------- */
const NS_LEFT = 30
const NS_SPAN = 340

/** x en cm → píxeles en el eje horizontal de la raqueta. */
function px(x: number): number {
  return NS_LEFT + ((x - 2) / (68.58 - 2)) * NS_SPAN
}
</script>

<template>
  <div class="sl-axislab">
    <!-- ======================= N-S ======================= -->
    <template v-if="isNs">
      <div class="sl-axislab__control">
        <label class="sl-axislab__label" for="sl-ns-range">{{ zoneLabel }}</label>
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

      <svg
        class="sl-axislab__svg"
        viewBox="0 0 420 176"
        role="img"
        :aria-label="`${t('learn.ns.hint')}: ${zoneLabel}`"
      >
        <defs>
          <clipPath id="sl-ns-head">
            <ellipse cx="329" cy="88" rx="81" ry="74" />
          </clipPath>
        </defs>

        <!-- base del puño + empuñadura -->
        <path d="M20 71 v34" class="sl-axislab__cap" />
        <rect x="24" y="76" width="114" height="24" rx="12" class="sl-axislab__grip" />

        <!-- garganta: dos brazos con grosor, no un triángulo -->
        <path d="M138 82 Q 200 74 258 52 M138 94 Q 200 102 258 124" class="sl-axislab__arm" />

        <!-- cabeza (vista en planta) -->
        <ellipse cx="329" cy="88" rx="81" ry="74" class="sl-axislab__head" />

        <!-- cordaje: 10 verticales + 7 cruzadas, recortado por la cabeza -->
        <g clip-path="url(#sl-ns-head)" class="sl-axislab__strings">
          <path
            d="M256 14 v148 M272 8 v160 M288 5 v166 M304 3 v170 M320 2 v172 M336 3 v170 M352 5 v166 M368 8 v160 M384 14 v148 M400 24 v128"
          />
          <path
            d="M248 34 h162 M246 52 h166 M245 70 h168 M244 88 h170 M245 106 h168 M246 124 h166 M248 142 h162"
          />
        </g>

        <!-- la masa recorre toda la raqueta -->
        <g class="sl-axislab__mass">
          <circle :cx="px(xCm)" cy="88" r="15" />
          <text :x="px(xCm)" y="93" text-anchor="middle">1 g</text>
        </g>
      </svg>

      <div class="sl-axislab__readouts">
        <div class="sl-axislab__stat">
          <span class="sl-axislab__k">{{ t('learn.ns.sw') }}</span>
          <span class="sl-axislab__v sl-num">{{ fmt2(swPerGram) }}</span>
          <span class="sl-axislab__u">kg·cm²</span>
        </div>
        <div class="sl-axislab__stat">
          <span class="sl-axislab__k">{{ t('learn.ns.bal') }}</span>
          <span class="sl-axislab__v sl-num">
            {{ balPerGram > 0 ? '+' : '' }}{{ fmt(balPerGram, 2) }}
          </span>
          <span class="sl-axislab__u">mm</span>
        </div>
      </div>
    </template>

    <!-- ======================= E-W ======================= -->
    <template v-else>
      <div class="sl-axislab__control sl-axislab__control--buttons" role="group">
        <button
          v-for="(s, i) in STOPS"
          :key="s.key"
          type="button"
          class="sl-axislab__btn"
          :class="{ 'is-active': stopIndex === i }"
          :aria-pressed="stopIndex === i"
          @click="stopIndex = i"
        >
          {{ t(s.labelKey) }}
        </button>
      </div>

      <svg class="sl-axislab__svg sl-axislab__svg--hoop" viewBox="0 0 200 190" role="img">
        <ellipse cx="100" cy="95" rx="58" ry="74" class="sl-axislab__frame" />
        <line x1="100" y1="21" x2="100" y2="169" class="sl-axislab__throat" />

        <!-- Cada punto se renderiza UNA vez y se marca según el stop activo -->
        <g
          v-for="(m, i) in MARKS"
          :key="`${m.key}-${i}`"
          class="sl-axislab__mark"
          :class="{ 'is-active': m.key === stop.key }"
        >
          <circle :cx="m.cx" :cy="m.cy" r="7" />
        </g>

        <text x="100" y="186" text-anchor="middle" class="sl-axislab__hint">
          {{ t(stop.labelKey) }}
        </text>
      </svg>

      <div class="sl-axislab__readouts">
        <div class="sl-axislab__stat">
          <span class="sl-axislab__k">{{ t('learn.ew.tw') }}</span>
          <span class="sl-axislab__v sl-num">{{ fmt2(ewTwPerGram) }}</span>
          <span class="sl-axislab__u">kg·cm²</span>
        </div>
        <div class="sl-axislab__stat">
          <span class="sl-axislab__k">{{ t('learn.ew.sw') }}</span>
          <span class="sl-axislab__v sl-num">{{ fmt2(ewSwPerGram) }}</span>
          <span class="sl-axislab__u">kg·cm²</span>
        </div>
      </div>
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
  gap: var(--sl-space-1);
}

.sl-axislab__label {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
}

.sl-axislab__range {
  width: 100%;
  min-height: var(--sl-tap);
  accent-color: var(--sl-accent);
  cursor: pointer;
}

.sl-axislab__btn {
  flex: 1;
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
.sl-axislab__svg--hoop {
  max-width: 200px;
  justify-self: center;
}

.sl-axislab__frame {
  fill: none;
  stroke: var(--sl-border-hard);
  stroke-width: 3;
  stroke-linecap: round;
}
.sl-axislab__cap {
  stroke: var(--sl-border-hard);
  stroke-width: 7;
  stroke-linecap: round;
}
.sl-axislab__arm {
  fill: none;
  stroke: var(--sl-border-hard);
  stroke-width: 8;
  stroke-linecap: round;
}
.sl-axislab__grip {
  fill: var(--sl-divider);
  stroke: var(--sl-border-hard);
  stroke-width: 4;
}
.sl-axislab__head {
  fill: var(--sl-bg-elv);
  stroke: var(--sl-border-hard);
  stroke-width: 6;
}
.sl-axislab__strings {
  fill: none;
  stroke: var(--sl-border-hard);
  stroke-width: 1.3;
  stroke-opacity: 0.6;
}
.sl-axislab__throat {
  stroke: var(--sl-border-hard);
  stroke-width: 2;
}
.sl-axislab__hint {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 13px;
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
  font-size: 13px;
  font-weight: var(--sl-weight-bold);
}

.sl-axislab__mark circle {
  fill: var(--sl-border-hard);
  stroke: var(--sl-bg-elv);
  stroke-width: 2;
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
