<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import RacquetArt from '@/components/lab/RacquetArt.vue'
import { RACQUET, VIEW, bedOf } from '@/components/lab/racquet'
import { formatBalance, cmToInches } from '@/services/physics/units'

/**
 * Diagrama del informe — la MISMA raqueta del laboratorio (`RacquetArt`) y el
 * MISMO lenguaje gráfico que `SweetSpotLab`, en estático:
 *
 *  · escena sobre `.sl-exp__stage` con el halo de acento detrás de la banda;
 *  · `○` hueco = centro de percusión, `●` macizo = nodo (E4-3);
 *  · **balance**: línea de acento hasta el suelo y el fulcro que la sostiene
 *    — la lectura visual de «aquí equilibra», la misma idea que el Exp 2;
 *  · **regla ampliada** debajo, a la MISMA escala que el dibujo, con la banda
 *    CoP → nodo y el marcador de balance (E4-5);
 *  · lecturas en `.sl-readouts`, idénticas a las de Aprendizaje.
 *
 * Los cm se escalan según la longitud declarada: una junior de 66 cm no
 * recibe marcadores a la fuerza de una adulta de 68,58. El marco es el
 * esquema del laboratorio, no una foto a escala de esa raqueta.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = withDefaults(
  defineProps<{
    /** Balance medido, en mm desde la base del puño. */
    balanceMm: number
    /** Centro de percusión, en cm. */
    copCm: number
    /** Nodo de vibración, en cm. */
    nodeCm: number
    /** Longitud total de la raqueta, en cm. */
    lengthCm: number
    /** ¿Lleva cuerdas dibujadas? */
    strung?: boolean
  }>(),
  { strung: true },
)

const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '') || '0'
const haloId = `halo-${raw}`
const bedId = `bed-${raw}`

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** cm desde la base del puño → X del SVG, a la escala de la longitud dada. */
function cmToX(cm: number): number {
  const length = props.lengthCm > 0 ? props.lengthCm : RACQUET.lengthCm
  return RACQUET.buttX + (cm / length) * (RACQUET.tipX - RACQUET.buttX)
}

/* ------------------------------- posiciones ------------------------------- */

const balanceCm = computed(() => props.balanceMm / 10)
const balanceX = computed(() => cmToX(balanceCm.value))
const copX = computed(() => cmToX(props.copCm))
const nodeX = computed(() => cmToX(props.nodeCm))
const bandWidthCm = computed(() => Math.max(props.nodeCm - props.copCm, 0))

/* -------------------------------- escena -------------------------------- */

const headBottomY = RACQUET.axisY + RACQUET.headRy

/** Suelo donde apoya el fulcro del balance. */
const GROUND_Y = 350
/** Altura del triángulo (mismo dibujo que el Exp 2). */
const FULCRUM_H = 42

/** Rótulos CoP y nodo: FUERA del marco y escalonados (E4-4). */
const copTagY = headBottomY + 17
const nodeTagY = headBottomY + 39

/** El escenario lleva aire arriba para el rótulo de balance y abajo el suelo. */
const stageViewBox = `0 -14 ${VIEW.w} ${GROUND_Y + 26}`

/** Halo: la banda + 2 cm de margen en largo y 6 cm en ancho (igual que E4). */
const haloRx = computed(
  () =>
    ((bandWidthCm.value / 2 + 2) * (RACQUET.tipX - RACQUET.buttX)) /
    (props.lengthCm || RACQUET.lengthCm),
)
const haloRy = computed(
  () => 6 * ((RACQUET.tipX - RACQUET.buttX) / (props.lengthCm || RACQUET.lengthCm)),
)

/** Centro de la banda CoP → nodo. */
const bandCx = computed(() => (copX.value + nodeX.value) / 2)

/** Lecho de cuerdas: hay que recortar el halo con la MISMA elipse que RacquetArt. */
const bed = bedOf('overgrip')

/* -------------------------------- regla --------------------------------- */

const RULE_H = 140

/**
 * Marcas: **la misma escala que el dibujo**. 5 cm en métrico y 2 pulgadas en
 * imperial, para que las etiquetas sean redondas en los dos sistemas.
 */
const ruleTicks = computed(() => {
  const pasoCm = isMetric.value ? 5 : 5.08 // 5 cm ≈ 2 in
  const out: { x: number; label: string }[] = []
  for (let cm = 0; cm <= 68; cm += pasoCm) {
    out.push({
      x: cmToX(cm),
      label: isMetric.value ? fmt(cm, 0) : fmt(cmToInches(cm), 0),
    })
  }
  return out
})

const ruleUnit = computed(() =>
  t(isMetric.value ? 'analysis.diagram.unit.metric' : 'analysis.diagram.unit.imperial'),
)

/* ------------------------------- lecturas ------------------------------- */

/** Balance completo según el modo de Configuración (cm/in · pts HL/HH). */
const balanceLabel = computed(() =>
  formatBalance({
    lengthMm: props.lengthCm * 10,
    balanceMm: props.balanceMm,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)
/** Unidad suelta para el rótulo de la regla (siempre la distancia). */
const balanceDistance = computed(() =>
  settings.units === 'metric'
    ? `${fmt(props.balanceMm / 10, 1)} ${t('analysis.unit.cm')}`
    : `${fmt(props.balanceMm / 25.4, 2)} in`,
)
</script>

<template>
  <div class="sl-diagram">
    <!-- ============================ escena ============================ -->
    <div class="sl-exp__stage">
      <svg
        class="sl-diagram__svg"
        :viewBox="stageViewBox"
        fill="none"
        role="img"
        :aria-label="t('analysis.diagram.alt')"
      >
        <defs>
          <radialGradient :id="haloId" cx="50%" cy="50%" r="50%">
            <stop offset="0" style="stop-color: var(--sl-accent); stop-opacity: 0.3" />
            <stop offset="0.6" style="stop-color: var(--sl-accent); stop-opacity: 0.13" />
            <stop offset="1" style="stop-color: var(--sl-accent); stop-opacity: 0" />
          </radialGradient>
          <clipPath :id="bedId">
            <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" :rx="bed.rx" :ry="bed.ry" />
          </clipPath>
        </defs>

        <RacquetArt inline :strings="strung" />

        <!-- halo de la banda del punto dulce: por detrás, sin tocar líneas -->
        <ellipse
          :cx="bandCx"
          :cy="RACQUET.axisY"
          :rx="haloRx"
          :ry="haloRy"
          :fill="`url(#${haloId})`"
          :clip-path="`url(#${bedId})`"
        />

        <!-- banda CoP → nodo sobre el eje largo -->
        <rect
          :x="copX"
          :y="RACQUET.axisY - 9"
          :width="Math.max(nodeX - copX, 2)"
          height="18"
          rx="4"
          class="sl-diagram__band"
        />

        <!-- ○ hueco = centro de percusión · ● macizo = nodo (E4-3) -->
        <circle :cx="copX" :cy="RACQUET.axisY" r="9" class="sl-diagram__markRing" />
        <circle :cx="nodeX" :cy="RACQUET.axisY" r="9" class="sl-diagram__markDot" />

        <!-- rótulos FUERA del marco y escalonados (E4-4) -->
        <text :x="copX - 12" :y="copTagY" text-anchor="end" class="sl-diagram__tag">
          {{ t('analysis.derived.cop') }}
        </text>
        <text :x="nodeX + 12" :y="nodeTagY" text-anchor="start" class="sl-diagram__tag">
          {{ t('analysis.derived.node') }}
        </text>

        <!-- ================= balance: línea + suelo + fulcro =================
             Los rótulos CoP/nodo llevan halo del color del escenario, así la
             línea de balance pasa por detrás sin empastar la letra. -->
        <line
          :x1="balanceX"
          y1="34"
          :x2="balanceX"
          :y2="GROUND_Y - FULCRUM_H"
          class="sl-diagram__balanceLine"
        />
        <text :x="balanceX" y="24" text-anchor="middle" class="sl-diagram__tag">
          {{ t('analysis.field.balance') }}
        </text>

        <line
          :x1="RACQUET.buttX"
          :y1="GROUND_Y"
          :x2="RACQUET.tipX"
          :y2="GROUND_Y"
          class="sl-diagram__ground"
        />
        <path
          :d="`M${balanceX} ${GROUND_Y - FULCRUM_H} L${balanceX + 26} ${GROUND_Y} L${balanceX - 26} ${GROUND_Y} Z`"
          class="sl-diagram__fulcrum"
        />
      </svg>
    </div>

    <!-- ======================= regla ampliada ======================= -->
    <div class="sl-diagram__rule">
      <svg
        class="sl-diagram__ruleSvg"
        :viewBox="`0 0 ${VIEW.w} ${RULE_H}`"
        fill="none"
        role="presentation"
      >
        <!-- banda CoP → nodo, a la MISMA escala que la raqueta de arriba -->
        <rect
          :x="copX"
          y="14"
          :width="Math.max(nodeX - copX, 2)"
          height="40"
          class="sl-diagram__ruleBand"
        />
        <circle :cx="copX" cy="54" r="5.5" class="sl-diagram__markRing" />
        <circle :cx="nodeX" cy="54" r="5.5" class="sl-diagram__markDot" />

        <!-- marcador de balance -->
        <line :x1="balanceX" y1="6" :x2="balanceX" y2="54" class="sl-diagram__ruleBalance" />
        <text :x="balanceX" y="104" text-anchor="middle" class="sl-diagram__tag">
          {{ t('analysis.field.balance') }} {{ balanceDistance }}
        </text>

        <!-- suelo + marcas -->
        <line x1="0" y1="54" :x2="VIEW.w" y2="54" class="sl-diagram__ruleLine" />
        <g v-for="tick in ruleTicks" :key="tick.x" class="sl-diagram__ruleTick">
          <line :x1="tick.x" y1="54" :x2="tick.x" y2="64" />
          <text :x="tick.x" y="84" text-anchor="middle">{{ tick.label }}</text>
        </g>

        <text :x="VIEW.w / 2" y="126" text-anchor="middle" class="sl-diagram__ruleUnit">
          {{ ruleUnit }}
        </text>
      </svg>
    </div>

    <!-- =========================== lecturas =========================== -->
    <div class="sl-readouts">
      <div class="sl-stat sl-stat--hl">
        <span class="sl-stat__k">{{ t('analysis.field.balance') }}</span>
        <span class="sl-stat__v sl-num">{{ balanceLabel }}</span>
        <span class="sl-stat__u">{{ t('analysis.derived.balanceNote') }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('analysis.derived.cop') }}</span>
        <span class="sl-stat__v sl-num">{{ fmt(copCm, 1) }}</span>
        <span class="sl-stat__u">{{ t('analysis.unit.cm') }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('analysis.derived.node') }}</span>
        <span class="sl-stat__v sl-num">{{ fmt(nodeCm, 1) }}</span>
        <span class="sl-stat__u">{{ t('analysis.unit.cm') }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('analysis.derived.band') }}</span>
        <span class="sl-stat__v sl-num">{{ fmt(bandWidthCm, 1) }}</span>
        <span class="sl-stat__u">{{ t('analysis.unit.cm') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sl-diagram {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-diagram__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

/* --------------------------- elementos --------------------------- */
.sl-diagram__band {
  fill: var(--sl-accent-soft);
  stroke: var(--sl-accent);
  stroke-width: 1;
}

/* Los mismos símbolos que en Aprendizaje: ○ hueco · ● macizo. */
.sl-diagram__markRing {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 3;
}
.sl-diagram__markDot {
  fill: var(--sl-accent);
}

.sl-diagram__tag {
  fill: var(--sl-accent);
  font-family: var(--sl-font-mono);
  font-size: 12px;
  font-weight: var(--sl-weight-bold);
  /* Halo del color del escenario: la línea de balance pasa por detrás del
     rótulo sin tacharlo (misma técnica que en Aprendizaje). */
  paint-order: stroke fill;
  stroke: var(--sl-control);
  stroke-width: 4px;
  stroke-linejoin: round;
}

.sl-diagram__balanceLine {
  stroke: var(--sl-accent);
  stroke-width: 3;
  stroke-dasharray: 7 7;
}

.sl-diagram__ground {
  stroke: var(--sl-border-hard);
  stroke-width: 4;
  stroke-linecap: round;
}

.sl-diagram__fulcrum {
  fill: var(--sl-bg-elv);
  stroke: var(--sl-border-hard);
  stroke-width: 4;
  stroke-linejoin: round;
}

/* ----------------------------- regla ----------------------------- */
.sl-diagram__rule {
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  /* Mismo padding que .sl-exp__stage: sin esto los dos SVG se renderizan
     con distinto ancho y la regla deja de estar alineada con la raqueta. */
  padding: var(--sl-space-3);
}

.sl-diagram__ruleSvg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.sl-diagram__ruleBand {
  fill: var(--sl-accent);
  fill-opacity: 0.55;
}

.sl-diagram__ruleBalance {
  stroke: var(--sl-accent);
  stroke-width: 3;
}

.sl-diagram__ruleLine {
  stroke: var(--sl-border-hard);
  stroke-width: 3;
  stroke-linecap: round;
}

.sl-diagram__ruleTick line {
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
}
.sl-diagram__ruleTick text {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}

.sl-diagram__ruleUnit {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}

/* --------------------------- imp ---------------------------- */
@media print {
  /* Sin `max-height`: la escena y la regla tienen que compartir ancho para
     que un cm de la regla caiga debajo de ese mismo cm de la raqueta. */
  .sl-diagram__rule {
    background: #f4f4f4;
  }

  .sl-diagram__tag,
  .sl-diagram__ruleUnit,
  .sl-diagram__ruleTick text {
    fill: #253c8d;
  }

  .sl-diagram__ruleTick line {
    stroke: #666;
  }
}
</style>
