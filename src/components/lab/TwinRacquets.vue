<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches, formatBalance, gToOz } from '@/services/physics/units'
import { mgrI, polarizationOf, recoilWeight } from '@/services/physics/polarization'
import RacquetArt from './RacquetArt.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { RACQUET } from './racquet'

/**
 * «Mismo peso y mismo balance, SW distinto» — doc 14 §2.1 (A).
 *
 * Dos repartos de los MISMOS 30 g sobre la misma raqueta de fábrica
 * (300 g · 320 mm · SW 286,2): el peso y el balance salen idénticos y el
 * swingweight no. Es la demostración interactiva de que M·h es un momento
 * de primer orden y SW es de segundo.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

type RepartoId = 'A' | 'B'
const reparto = ref<RepartoId>('A')

/** `SlTabs` emite `string`; aquí se estrecha al tipo de los repartos. */
function setReparto(key: string) {
  reparto.value = key as RepartoId
}

const BASE_MASS = 300 // g
const BASE_BAL_CM = 32.0 // cm
const BASE_SW = 286.2
const LENGTH_CM = 68.58
const TIP_CM = 67.5
const BUTT_CM = 2
const EQUILIBRIUM_CM = 32.0

/** Masa añadida en ambos repartos: lo habitual en una personalización. */
const ADDED_G = 10

interface Placement {
  readonly g: number
  readonly x: number
}

/**
 * Reparto A: los 10 g justo sobre el punto de equilibrio → no lo mueve.
 * Reparto B: entre punta y base, con la masa en RAZÓN INVERSA a los brazos
 * sobre el punto de equilibrio (punta +35,5 cm · base −30,0 cm), para que el
 * balance siga exactamente en 320 mm. Con 5/5 el balance se iría a 320,9 mm
 * y el SW a 303,1 en vez de los 301,7 documentados.
 *   67,5·m₁ + 2·(10 − m₁) = 320  →  m₁ = 4,58 g  ·  m₂ = 5,42 g
 */
const REPARTOS: Record<RepartoId, readonly Placement[]> = {
  A: [{ g: ADDED_G, x: EQUILIBRIUM_CM }],
  B: [
    { g: 4.58, x: TIP_CM },
    { g: 5.42, x: BUTT_CM },
  ],
}

function calc(masses: readonly Placement[]) {
  let mass = BASE_MASS
  let moment = BASE_MASS * BASE_BAL_CM
  let deltaSw = 0
  for (const m of masses) {
    mass += m.g
    moment += m.g * m.x
    deltaSw += (m.g / 1000) * (m.x - 10) ** 2
  }
  return { mass, balanceCm: moment / mass, sw: BASE_SW + deltaSw }
}

const current = computed(() => calc(REPARTOS[reparto.value]))

const isMetric = computed(() => settings.units === 'metric')

/**
 * Formato según el locale activo: en es-ES el decimal es coma (300,7),
 * en en-US es punto (300.7). Sin esto, `300.7` se lee mal en español.
 */
function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Peso: gramos u onzas según el sistema activo. */
const weightLabel = computed(() =>
  isMetric.value ? `${fmt(current.value.mass, 1)} g` : `${fmt(gToOz(current.value.mass), 2)} oz`,
)

/** Balance según el modo de Configuración (cm/in · pts HL/HH). */
const balanceLabel = computed(() =>
  formatBalance({
    lengthMm: 685.8,
    balanceMm: current.value.balanceCm * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)

const swLabel = computed(() => `${fmt(current.value.sw, 1)} kg·cm²`)
/** Solo la cifra: el texto de sensaciones ya lleva la unidad («… a 301,7 kg·cm²»). */
const swNumber = computed(() => fmt(current.value.sw, 1))

/**
 * Lo que la ficha NO cuenta (recuadro nuevo, autor 08/12/2026): con los
 * MISMOS peso y balance, los dos repartos salen con distinta polarización y
 * distinto retroceso — por eso la ficha idéntica no basta.
 */
const mgrLabel = computed(() =>
  fmt(mgrI(current.value.sw, current.value.mass, current.value.balanceCm), 2),
)
const mgrZone = computed(() =>
  polarizationOf(mgrI(current.value.sw, current.value.mass, current.value.balanceCm)),
)
const rwLabel = computed(() =>
  fmt(recoilWeight(current.value.sw, current.value.mass, current.value.balanceCm), 0),
)

/** Los DOS repartos, para la frase del pie (comparación A → B). */
function derivedOf(id: RepartoId) {
  const c = calc(REPARTOS[id])
  return {
    mgr: fmt(mgrI(c.sw, c.mass, c.balanceCm), 2),
    rw: fmt(recoilWeight(c.sw, c.mass, c.balanceCm), 0),
  }
}
const derivedA = derivedOf('A')
const derivedB = derivedOf('B')

/** Δ SW sobre la base de fábrica, para el texto de sensaciones. */
const deltaSwLabel = computed(() => fmt(current.value.sw - BASE_SW, 1))
const swBaseLabel = computed(() => fmt(BASE_SW, 1))
const feelKey = computed(() => (reparto.value === 'A' ? 'learn.feelA' : 'learn.feelB'))

/** Masa de una etiqueta del gráfico: gramos u onzas según el sistema. */
function fmtMass(grams: number): string {
  return isMetric.value ? `${fmt(grams, 1)} g` : `${fmt(gToOz(grams), 2)} oz`
}

/** Etiqueta del eje: mm o pulgadas según el sistema (nunca «cm» a secas). */
const equilibriumLabel = computed(() =>
  isMetric.value
    ? `≈ ${fmt(EQUILIBRIUM_CM * 10, 0)} mm`
    : `≈ ${fmt(cmToInches(EQUILIBRIUM_CM), 2)} in`,
)

/** Nota de la base de fábrica, contextualizada: va ARRIBA, junto a la
 *  respuesta del experimento, no al pie (petición del autor). */
const baseNote = computed(() =>
  isMetric.value
    ? `Base: ${fmt(BASE_MASS, 0)} g · ${fmt(BASE_BAL_CM * 10, 0)} mm · SW ${fmt(BASE_SW, 1)} kg·cm²`
    : `Base: ${fmt(gToOz(BASE_MASS), 2)} oz · ${fmt(cmToInches(BASE_BAL_CM), 2)} in · SW ${fmt(BASE_SW, 1)} kg·cm²`,
)

/** Coordenadas del SVG: x en cm → píxeles dentro del viewBox de 600. */
const VB_W = 600
const VB_H = 366
const AXIS_Y = 92
const PAD_L = 56
const SPAN = 490

function px(cm: number): number {
  return PAD_L + (cm / LENGTH_CM) * SPAN
}

/**
 * Raqueta real debajo de la línea, alineada con ella: la base cae en `PAD_L`
 * y la punta en `PAD_L + SPAN`, así los puntos de masa de arriba coinciden en
 * x con su sitio de abajo. Escala = SPAN / (punta − base) en unidades SVG.
 */
const RQ_SCALE = SPAN / (RACQUET.tipX - RACQUET.buttX)
const RQ_TX = PAD_L - RACQUET.buttX * RQ_SCALE
/** El eje largo de la raqueta (y = 150 en sus coordenadas) cae en RQ_AXIS_Y. */
const RQ_AXIS_Y = 246
const RQ_TY = RQ_AXIS_Y - RACQUET.axisY * RQ_SCALE
const RQ_TRANSFORM = `translate(${RQ_TX.toFixed(2)} ${RQ_TY.toFixed(2)}) scale(${RQ_SCALE.toFixed(4)})`

const ticks = computed(() => [
  { x: px(0), label: isMetric.value ? 'base' : 'base' },
  { x: px(EQUILIBRIUM_CM), label: equilibriumLabel.value },
])

/** Círculos de masa; el valor va FUERA, encima, para que nunca desborde. */
const blobs = computed(() =>
  REPARTOS[reparto.value].map((m) => {
    const cx = px(m.x)
    const r = 8 + m.g * 0.9
    return {
      key: `${m.g}-${m.x}`,
      cx,
      cy: AXIS_Y,
      r,
      labelY: AXIS_Y - r - 10,
      grams: fmtMass(m.g),
    }
  }),
)
</script>

<template>
  <div class="sl-lab">
    <!-- base de fábrica: junto a la respuesta, no al pie -->
    <p class="sl-lab__base sl-num">{{ baseNote }}</p>

    <SlTabs
      :model-value="reparto"
      :items="[
        { key: 'A', label: t('learn.repartoA') },
        { key: 'B', label: t('learn.repartoB') },
      ]"
      :label="t('learn.labLabel')"
      @update:model-value="setReparto"
    >
      <p class="sl-lab__desc">
        {{ reparto === 'A' ? t('learn.repartoADesc') : t('learn.repartoBDesc') }}
      </p>

      <div class="sl-exp__stage">
        <svg
          class="sl-lab__svg"
          :viewBox="`0 0 ${VB_W} ${VB_H}`"
          role="img"
          :aria-label="t('learn.labLabel')"
        >
          <text x="300" y="26" text-anchor="middle" class="sl-lab__caption">
            {{ fmtMass(ADDED_G) }}
          </text>

          <!-- eje de la raqueta -->
          <line :x1="PAD_L" :y1="AXIS_Y" :x2="PAD_L + SPAN" :y2="AXIS_Y" class="sl-lab__axis" />

          <!-- marcas del eje -->
          <g v-for="tick in ticks" :key="tick.label" class="sl-lab__tick">
            <line :x1="tick.x" :y1="AXIS_Y - 9" :x2="tick.x" :y2="AXIS_Y + 9" />
            <text :x="tick.x" :y="AXIS_Y + 34" text-anchor="middle">{{ tick.label }}</text>
          </g>

          <!-- masas: valor FUERA del círculo, encima -->
          <g v-for="blob in blobs" :key="blob.key" class="sl-lab__mass">
            <circle :cx="blob.cx" :cy="blob.cy" :r="blob.r" />
            <text :x="blob.cx" :y="blob.labelY" text-anchor="middle">{{ blob.grams }}</text>
          </g>

          <!-- la raqueta real, alineada bajo la línea: lo de arriba es lo de abajo -->
          <g class="sl-lab__racquet">
            <RacquetArt inline :transform="RQ_TRANSFORM" :strings="true" />
          </g>
        </svg>
      </div>

      <div class="sl-readouts">
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.metric.weight') }}</span>
          <span class="sl-stat__v sl-num">{{ weightLabel }}</span>
          <span class="sl-stat__d">{{ t('learn.same') }}</span>
        </div>
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.metric.balance') }}</span>
          <span class="sl-stat__v sl-num">{{ balanceLabel }}</span>
          <span class="sl-stat__d">{{ t('learn.same') }}</span>
        </div>
        <div class="sl-stat sl-stat--hl">
          <span class="sl-stat__k">{{ t('learn.metric.sw') }}</span>
          <span class="sl-stat__v sl-num">{{ swLabel }}</span>
          <span class="sl-stat__d">{{ t('learn.deltaLabel') }}</span>
        </div>
        <!-- lo que la ficha no cuenta: mismos peso y balance, distinta
             polarización y distinto retroceso (solo cambia el reparto) -->
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.metric.mgr') }}</span>
          <span class="sl-stat__v sl-num">{{ mgrLabel }}</span>
          <span class="sl-stat__d">{{ t(`analysis.polarization.${mgrZone}`) }}</span>
        </div>
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.metric.rw') }}</span>
          <span class="sl-stat__v sl-num">{{ rwLabel }}</span>
          <span class="sl-stat__d sl-num">{{ t('analysis.unit.kgcm2') }}</span>
        </div>
      </div>
    </SlTabs>

    <footer class="sl-exp__foot">
      <h3>{{ t('learn.whyTitle') }}</h3>
      <!-- misma estructura que el resto de experimentos: una observación y
           una sensación. La observación incluye lo que la ficha no cuenta
           (MGR/I y retroceso), sin párrafo suelto antes del pie. -->
      <p>
        {{
          t('learn.whyText', {
            mgrA: derivedA.mgr,
            mgrB: derivedB.mgr,
            rwA: derivedA.rw,
            rwB: derivedB.rw,
          })
        }}
      </p>
      <p>
        {{ t('learn.feelIntro') }}
        {{ t(feelKey, { delta: deltaSwLabel, base: swBaseLabel, actual: swNumber }) }}
      </p>
    </footer>
  </div>
</template>

<style scoped>
/* Raíz sin tarjeta propia: el Exp 1 ya vive dentro de la tarjeta .sl-exp, y
   aquí había una segunda tarjeta blanca con sombra encima (doble fondo, G-6). */
.sl-lab {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-lab__switch {
  display: flex;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  justify-self: center;
}

.sl-lab__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-4);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-lab__btn.is-active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}

.sl-lab__desc {
  margin: 0;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
}

/* Base de fábrica: nota mono arriba del todo, centrada, junto a la respuesta. */
.sl-lab__base {
  margin: 0;
  justify-self: center;
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-lab__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.sl-lab__axis {
  stroke: var(--sl-border-hard);
  stroke-width: 4;
  stroke-linecap: round;
}

.sl-lab__tick line {
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
}
.sl-lab__tick text {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}

.sl-lab__mass circle {
  fill: var(--sl-accent);
  fill-opacity: 0.85;
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
  transition:
    cx var(--sl-dur-slow) var(--sl-ease-out),
    r var(--sl-dur-slow) var(--sl-ease-out);
}
.sl-lab__mass text {
  fill: var(--sl-accent);
  font-family: var(--sl-font-mono);
  font-size: 15px;
  font-weight: var(--sl-weight-bold);
  /* Halo del color del fondo: el número se lee encima de lo que haya */
  paint-order: stroke fill;
  stroke: var(--sl-bg-elv);
  stroke-width: 4px;
  stroke-linejoin: round;
}

.sl-lab__caption {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
  letter-spacing: 0.04em;
}

/* la raqueta de abajo: mismo tono tenue que la línea, para no competir */
.sl-lab__racquet {
  color: var(--sl-art);
}

.sl-lab__readouts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sl-space-3);
}

.sl-lab__stat {
  display: grid;
  gap: 2px;
  justify-items: center;
  padding: var(--sl-space-3) var(--sl-space-2);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  text-align: center;
}

.sl-lab__stat--diff {
  background: var(--sl-accent-soft);
}

.sl-lab__k {
  font-size: var(--sl-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--sl-text-subtle);
}

.sl-lab__v {
  font-size: var(--sl-text-xl);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}

.sl-lab__stat--diff .sl-lab__v {
  color: var(--sl-accent);
}

.sl-lab__same {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-lab__delta {
  font-size: var(--sl-text-xs);
  color: var(--sl-accent);
}

.sl-lab__why {
  display: grid;
  gap: var(--sl-space-2);
  padding-top: var(--sl-space-3);
  border-top: 1px solid var(--sl-divider);
}
.sl-lab__why h3 {
  margin: 0;
  font-size: var(--sl-text-base);
}
.sl-lab__why p {
  margin: 0;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
}
.sl-lab__note {
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-xs) !important;
  color: var(--sl-text-subtle) !important;
}

@media (max-width: 560px) {
  .sl-lab__readouts {
    grid-template-columns: minmax(0, 1fr);
  }
  .sl-lab__switch {
    justify-self: stretch;
  }
  .sl-lab__btn {
    flex: 1;
  }
}
</style>
