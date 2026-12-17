<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import RacquetArt from '@/components/lab/RacquetArt.vue'
import MassDot from '@/components/lab/MassDot.vue'
import { RACQUET, VIEW, bedOf } from '@/components/lab/racquet'
import { massTextMax } from '@/services/experiment/mass'
import type { MassBall } from '@/services/experiment/compute'
import { cmToInches } from '@/services/physics/units'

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
    /** ¿Lleva overgrip? Anillas de overgrip en el mango (sin él, solo el contorno). */
    overgrip?: boolean
    /**
     * Estado ANTERIOR (Exp 5): balance, CoP y nodo **sin** las masas
     * añadidas. Si se pasa, se dibujan en gris junto a los actuales, para
     * ver el antes y el después superpuestos en el mismo dibujo.
     */
    before?:
      | {
          balanceMm: number
          copCm: number
          nodeCm: number
        }
      | undefined
    /**
     * Rótulos de la leyenda (Comparativa A/B): «A · …» y «B · …». Sin
     * ellos se usa la leyenda de antes/después de la experimentación.
     */
    legend?: { before: string; after: string } | undefined
    /**
     * Qué lado pinta el valor principal cuando NO hay `before`: si solo se
     * ha relleno el lado B, su dibujo va en naranja y no en azul.
     */
    side?: 'a' | 'b'
    /**
     * Masas colocadas del estado «antes» / lado A: bolas en AZUL. Si no se
     * pinta ninguna (el informe de análisis no lleva masas).
     */
    ballsBefore?: readonly MassBall[] | undefined
    /**
     * Masas colocadas del estado «después» / lado B: bolas en NARANJA. En
     * el informe de experimentación son las que el usuario ha colocado:
     * si no ha tocado nada, la lista viene vacía y no se pinta nada.
     */
    ballsAfter?: readonly MassBall[] | undefined
  }>(),
  {
    strung: true,
    overgrip: true,
    before: undefined,
    legend: undefined,
    side: 'a',
    ballsBefore: undefined,
    ballsAfter: undefined,
  },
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

/**
 * Y de una bola según su lado (0 = sobre el eje largo), a la MISMA escala
 * que `cmToX`: así las masas caen donde caen en la escena de pesos
 * (`lateralToY` usa `SVG_PER_CM`, que es exactamente esta escala).
 */
function ballY(rCm: number, side: 0 | 1 | -1): number {
  if (side === 0) return RACQUET.axisY
  const length = props.lengthCm > 0 ? props.lengthCm : RACQUET.lengthCm
  const perCm = (RACQUET.tipX - RACQUET.buttX) / length
  return RACQUET.axisY + side * rCm * perCm
}

/** Rótulo de una bola: la masa de ESTA bola, con hasta dos decimales. */
function ballLabel(ball: MassBall): string {
  return `${massTextMax(ball.massG, 2, settings.locale)} g`
}

/* ------------------------------- posiciones ------------------------------- */

const balanceCm = computed(() => props.balanceMm / 10)
const balanceX = computed(() => cmToX(balanceCm.value))
const copX = computed(() => cmToX(props.copCm))
const nodeX = computed(() => cmToX(props.nodeCm))
const bandWidthCm = computed(() => Math.max(props.nodeCm - props.copCm, 0))

/* --------------------------- antes / después ---------------------------
   El estado SIN las masas añadidas, en gris, superpuesto al actual. Solo
   existen si el padre pasa `before`: en el informe de análisis no aparece. */

const beforeBalanceX = computed(() => cmToX((props.before?.balanceMm ?? 0) / 10))
const beforeCopX = computed(() => cmToX(props.before?.copCm ?? 0))
const beforeNodeX = computed(() => cmToX(props.before?.nodeCm ?? 0))
/** Ancho de la banda del «antes» en unidades del SVG (como el después);
 *  `beforeBandW` está en cm y es solo para el halo. */
const beforeBandWX = computed(() => Math.max(beforeNodeX.value - beforeCopX.value, 2))
const beforeBandW = computed(() =>
  Math.max((props.before?.nodeCm ?? 0) - (props.before?.copCm ?? 0), 2),
)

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

/** Centro y tamaño del aura DEL ANTES: su propia banda, no la actual. */
const beforeBandCx = computed(() => (beforeCopX.value + beforeNodeX.value) / 2)
const beforeHaloRx = computed(
  () =>
    ((beforeBandW.value / 2 + 2) * (RACQUET.tipX - RACQUET.buttX)) /
    (props.lengthCm || RACQUET.lengthCm),
)

/** Diseño del grip según el montaje: con overgrip (anillas) o solo contorno. */
const design = computed(() => (props.overgrip ? 'overgrip' : 'linea'))

/** Lecho de cuerdas: hay que recortar el halo con la MISMA elipse que RacquetArt. */
const bed = computed(() => bedOf(design.value))

/* -------------------------------- regla --------------------------------- */

const RULE_H = 140

/**
 * Marcas: **la misma escala que el dibujo**. 5 cm en métrico y 2 pulgadas en
 * imperial, para que las etiquetas sean redondas en los dos sistemas.
 *
 * El recorrido va hasta la LONGITUD DECLARADA, no hasta un 68 fijo: una
 * raqueta de 70 cm lleva su marca del 70 (antes la regla se quedaba en 65 y
 * la última unidad no se pintaba). Si la punta queda lejos de la última
 * marca redonda, se añade una última marca en la punta exacta.
 */
const ruleTicks = computed(() => {
  const pasoCm = isMetric.value ? 5 : 5.08 // 5 cm ≈ 2 in
  const largo = props.lengthCm > 0 ? props.lengthCm : RACQUET.lengthCm
  const out: { cm: number; x: number; label: string }[] = []
  const label = (cm: number) => (isMetric.value ? fmt(cm, 0) : fmt(cmToInches(cm), 0))
  for (let cm = 0; cm <= largo + 1e-9; cm += pasoCm) {
    out.push({ cm, x: cmToX(cm), label: label(cm) })
  }
  const last = out[out.length - 1]
  if (last && largo - last.cm > pasoCm * 0.4) {
    out.push({ cm: largo, x: cmToX(largo), label: label(largo) })
  }
  return out
})

const ruleUnit = computed(() =>
  t(isMetric.value ? 'analysis.diagram.unit.metric' : 'analysis.diagram.unit.imperial'),
)

/* ------------------------------- lecturas ------------------------------- */

/** Unidad suelta para el rótulo de la regla (siempre la distancia). */
const balanceDistance = computed(() =>
  settings.units === 'metric'
    ? `${fmt(props.balanceMm / 10, 1)} ${t('analysis.unit.cm')}`
    : `${fmt(props.balanceMm / 25.4, 2)} in`,
)

/** La misma lectura del estado «antes» (lado A de la comparativa). */
const beforeDistance = computed(() =>
  settings.units === 'metric'
    ? `${fmt((props.before?.balanceMm ?? 0) / 10, 1)} ${t('analysis.unit.cm')}`
    : `${fmt((props.before?.balanceMm ?? 0) / 25.4, 2)} in`,
)
</script>

<template>
  <div class="sl-diagram" :class="{ 'is-compare': before, 'is-b': !before && side === 'b' }">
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
            <stop offset="0" style="stop-color: var(--sl-glow); stop-opacity: 0.3" />
            <stop offset="0.6" style="stop-color: var(--sl-glow); stop-opacity: 0.13" />
            <stop offset="1" style="stop-color: var(--sl-glow); stop-opacity: 0" />
          </radialGradient>
          <clipPath :id="bedId">
            <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" :rx="bed.rx" :ry="bed.ry" />
          </clipPath>
        </defs>

        <RacquetArt inline :strings="strung" :design="design" />

        <!-- ============ aura del punto dulce, en los dos colores ============
             El ANTES lleva SOLO el contorno de su aura, en azul discontinuo:
             dos resplandores translúcidos encima se mezclan y sale un color
             sucio. El DESPUÉS lleva su resplandor (el glow) y TAMBIÉN su
             contorno, en naranja: así el área tiene su línea en los dos
             estados y se ve dónde acaba cada uno. -->
        <ellipse
          v-if="before"
          :cx="beforeBandCx"
          :cy="RACQUET.axisY"
          :rx="beforeHaloRx"
          :ry="haloRy"
          class="sl-diagram__haloBefore"
        />

        <!-- ============ ANTES (azul): sin las masas añadidas ============
             Pinta PRIMERO, debajo del «después» (petición del autor,
             12/12/2026: «primero el azul y luego el naranja encima»). Son
             casi coincidentes (2 g mueven el balance 1 o 2 mm), así que el
             naranja tapa lo suyo y el azul asoma por los bordes. Todo lo del
             antes va hueco o discontinuo. -->
        <g v-if="before" class="sl-diagram__before">
          <rect
            :x="beforeCopX"
            :y="RACQUET.axisY - 9"
            :width="beforeBandWX"
            height="18"
            rx="4"
            class="sl-diagram__bandBefore"
          />
          <!-- Mismo RADIO que el estado actual (9): si el «antes» fuese más
               grande, el círculo azul envolvería al naranja y parecería que
               uno queda dentro del otro. Lo único que cambia es la posición
               (y el relleno: lo suyo va hueco o discontinuo). -->
          <circle :cx="beforeCopX" :cy="RACQUET.axisY" r="9" class="sl-diagram__markRingBefore" />
          <circle :cx="beforeNodeX" :cy="RACQUET.axisY" r="9" class="sl-diagram__markRingBefore" />
          <line
            :x1="beforeBalanceX"
            y1="34"
            :x2="beforeBalanceX"
            :y2="GROUND_Y - FULCRUM_H"
            class="sl-diagram__balanceLineBefore"
          />
          <path
            :d="`M${beforeBalanceX} ${GROUND_Y - FULCRUM_H} L${beforeBalanceX + 26} ${GROUND_Y} L${beforeBalanceX - 26} ${GROUND_Y} Z`"
            class="sl-diagram__fulcrumBefore"
          />
        </g>

        <ellipse
          :cx="bandCx"
          :cy="RACQUET.axisY"
          :rx="haloRx"
          :ry="haloRy"
          :fill="`url(#${haloId})`"
          :clip-path="`url(#${bedId})`"
        />
        <ellipse
          v-if="before"
          :cx="bandCx"
          :cy="RACQUET.axisY"
          :rx="haloRx"
          :ry="haloRy"
          class="sl-diagram__haloAfter"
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

        <!-- ================= balance: línea + suelo + fulcro ================= -->
        <line
          :x1="balanceX"
          y1="34"
          :x2="balanceX"
          :y2="GROUND_Y - FULCRUM_H"
          class="sl-diagram__balanceLine"
        />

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

        <!-- ============ masas colocadas ============
             Azul para el «antes»/lado A y naranja para el «después»/lado
             B, pintadas DESPUÉS de la banda y ANTES de los rótulos (que van
             siempre los últimos). Sin masas —análisis, o un experimento que
             no se ha tocado— las listas vienen vacías y no aparece nada. -->
        <g v-for="(ball, i) in ballsBefore ?? []" :key="`ball-a-${i}`">
          <MassDot :x="cmToX(ball.xCm)" :y="ballY(ball.rCm, ball.side)" :label="ballLabel(ball)" />
        </g>
        <g v-for="(ball, i) in ballsAfter ?? []" :key="`ball-b-${i}`">
          <MassDot
            :x="cmToX(ball.xCm)"
            :y="ballY(ball.rCm, ball.side)"
            :label="ballLabel(ball)"
            tone="b"
          />
        </g>

        <!-- ============ rótulos: SIEMPRE los últimos ============
             Sin halo de fondo (se leía como sombreado y ensuciaba). El CoP va
             a la DERECHA de su ○: anclado a la izquierda cruzaba la línea
             vertical del balance y la letra se leía como si etiquetara el
             balance. -->
        <text :x="copX + 12" :y="copTagY" text-anchor="start" class="sl-diagram__tag">
          {{ t('analysis.derived.cop') }}
        </text>
        <text :x="nodeX + 12" :y="nodeTagY" text-anchor="start" class="sl-diagram__tag">
          {{ t('analysis.derived.node') }}
        </text>
        <text :x="balanceX" y="24" text-anchor="middle" class="sl-diagram__tag">
          {{ t('analysis.field.balance') }}
        </text>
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
        <!-- banda del ANTES: azul discontinuo y sin relleno, al estilo de la
             marca de balance del antes. Pinta PRIMERO, debajo del naranja
             («primero el azul y luego el naranja encima», 12/12/2026). -->
        <rect
          v-if="before"
          :x="beforeCopX"
          y="14"
          :width="beforeBandWX"
          height="40"
          class="sl-diagram__ruleBandBefore"
        />

        <!-- banda CoP → nodo («después»), a la MISMA escala que la raqueta -->
        <rect
          :x="copX"
          y="14"
          :width="Math.max(nodeX - copX, 2)"
          height="40"
          class="sl-diagram__ruleBand"
        />
        <circle :cx="copX" cy="54" r="5.5" class="sl-diagram__markRing" />
        <circle :cx="nodeX" cy="54" r="5.5" class="sl-diagram__markDot" />

        <!-- marcador de balance: antes (azul discontinuo) y después (naranja) -->
        <line
          v-if="before"
          :x1="beforeBalanceX"
          y1="6"
          :x2="beforeBalanceX"
          y2="54"
          class="sl-diagram__ruleBalanceBefore"
        />
        <line :x1="balanceX" y1="6" :x2="balanceX" y2="54" class="sl-diagram__ruleBalance" />
        <!-- Al comparar se leen los DOS balances: el de A en azul y el de B
             en naranja, uno junto al otro (la línea vertical de la regla los
             separa). -->
        <text :x="balanceX" y="104" text-anchor="middle" class="sl-diagram__tag">
          {{ t('analysis.field.balance') }}
          <template v-if="before">
            <tspan class="sl-diagram__tagA">{{ beforeDistance }}</tspan>
            <tspan class="sl-diagram__tagB">· {{ balanceDistance }}</tspan>
          </template>
          <template v-else>{{ balanceDistance }}</template>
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

    <!-- leyenda antes/después (Exp 5) o A/B (comparativa) -->
    <p v-if="before" class="sl-diagram__legend">
      <span class="sl-diagram__legendItem">
        <span class="sl-diagram__swatch sl-diagram__swatch--before" aria-hidden="true" />
        {{ legend ? legend.before : t('experiment.report.before') }}
      </span>
      <span class="sl-diagram__legendItem">
        <span class="sl-diagram__swatch sl-diagram__swatch--after" aria-hidden="true" />
        {{ legend ? legend.after : t('experiment.report.after') }}
      </span>
    </p>
  </div>
</template>

<style scoped>
.sl-diagram {
  display: grid;
  gap: var(--sl-space-3);

  /* Tamaño ajustado (petición del autor: «en un monitor normal los gráficos
     salen inmensos»). A contenedor completo (1180 px) la escena medía 652 px
     de alto y los rótulos del SVG salían a 20-25 px; con este tope baja a
     ~405 px y los rótulos se quedan en su tamaño nominal (12-15 px). Por
     debajo de 736 px no se toca nada, así el móvil sigue igual. */
  width: min(100%, 46rem);
  margin-inline: auto;

  /* Color del estado ACTUAL. Por defecto el azul de la app: así el informe de
     análisis (que no compara nada) no cambia ni un pixel. Al pasar a comparar
     —solo en la experimentación— el «después» se pinta de naranja y el
     «antes» se queda en el azul de siempre («como estábamos»). */
  --sl-mark: var(--sl-accent);
  --sl-mark-soft: var(--sl-accent-soft);
  --sl-glow: var(--sl-accent);
}
.sl-diagram.is-compare {
  --sl-mark: var(--sl-after);
  --sl-mark-soft: var(--sl-after-soft);
  --sl-glow: var(--sl-after);
}
/* Comparativa A/B sin el otro lado: el valor principal va en naranja. */
.sl-diagram.is-b {
  --sl-mark: var(--sl-after);
  --sl-mark-soft: var(--sl-after-soft);
  --sl-glow: var(--sl-after);
}

.sl-diagram__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

/* --------------------------- elementos --------------------------- */
.sl-diagram__band {
  fill: var(--sl-mark-soft);
  stroke: var(--sl-mark);
  stroke-width: 1;
}

/* Los mismos símbolos que en Aprendizaje: ○ hueco · ● macizo. */
.sl-diagram__markRing {
  fill: none;
  stroke: var(--sl-mark);
  stroke-width: 3;
}
.sl-diagram__markDot {
  fill: var(--sl-mark);
}

.sl-diagram__tag {
  fill: var(--sl-mark);
  font-family: var(--sl-font-mono);
  font-size: 12px;
  font-weight: var(--sl-weight-bold);
  /* SIN halo: el borde de 4 px alrededor de la letra (paint-order) se leía
     como una mancha de sombreado y ensuciaba los rótulos (petición del
     autor). Ninguna línea cruza hoy los rótulos: la de balance empieza
     debajo del rótulo superior y termina sobre la regla. */
}

/* Los dos balances en el rótulo de la regla: A en azul, B en naranja. */
.sl-diagram__tagA {
  fill: var(--sl-accent);
}
.sl-diagram__tagB {
  fill: var(--sl-after);
}

.sl-diagram__balanceLine {
  stroke: var(--sl-mark);
  stroke-width: 3;
  stroke-dasharray: 7 7;
}
/* Al comparar la línea del «después» va sólida: si las dos fuesen
   discontinuas y casi coincidentes (2 g mueven milímetros) los guiones se
   mezclaban y la línea salía moteada de azul y naranja. */
.sl-diagram.is-compare .sl-diagram__balanceLine {
  stroke-dasharray: none;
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
/* Al comparar, el fulcro es marca del estado actual: hereda su color. */
.sl-diagram.is-compare .sl-diagram__fulcrum {
  stroke: var(--sl-mark);
}

/* --------------------------- antes (azul) ------------------------------
   El «antes» es el azul de siempre («como estábamos»): se queda con el
   vocabulario gráfico de siempre, en hueco o discontinuo. El «después» —lo
   nuevo— es el naranja, así que ambos se distinguen de un vistazo y el
   naranja no queda como fondo grande en el tema oscuro. */
.sl-diagram__haloBefore {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 2.5;
  stroke-dasharray: 7 6;
  opacity: 0.9;
}
/* Contorno del aura ACTUAL: solo aparece al comparar, para que el informe de
   análisis siga exactamente igual. Macizo, a diferencia del discontinuo del
   «antes»: los dos se distinguen aunque casi se solapen. */
.sl-diagram__haloAfter {
  fill: none;
  stroke: var(--sl-mark);
  stroke-width: 2.5;
}
.sl-diagram__bandBefore {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 2;
  stroke-dasharray: 5 4;
}

.sl-diagram__markRingBefore {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 3;
  /* Discontinuo y del MISMO radio que el actual: si fuese macizo taparía la
     marca naranja por completo (casi coinciden) y no se vería el
     desplazamiento. Entre guiones asoma lo actual; encima, lo anterior. */
  stroke-dasharray: 5 4;
}

.sl-diagram__balanceLineBefore {
  stroke: var(--sl-accent);
  stroke-width: 3;
  stroke-dasharray: 5 6;
}

.sl-diagram__fulcrumBefore {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 3;
  stroke-linejoin: round;
}

.sl-diagram__ruleBalanceBefore {
  stroke: var(--sl-accent);
  stroke-width: 3;
  stroke-dasharray: 4 5;
}

/* ----------------------------- leyenda ----------------------------- */
.sl-diagram__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sl-space-4);
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-diagram__legendItem {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-diagram__swatch {
  width: 20px;
  height: 5px;
  border-radius: var(--sl-radius-xs);
}

.sl-diagram__swatch--before {
  background: repeating-linear-gradient(90deg, var(--sl-accent) 0 5px, transparent 5px 9px);
}

.sl-diagram__swatch--after {
  background: var(--sl-mark);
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

/* La banda del «después» se queda rellena (como siempre); el «antes» se
   añade encima en azul discontinuo y sin relleno. */
.sl-diagram__ruleBand {
  fill: var(--sl-mark);
  fill-opacity: 0.55;
}

/* Banda del «antes» en la regla: solo trazo discontinuo, sin relleno —
   al estilo de la marca de balance del antes (petición del autor,
   12/12/2026). */
.sl-diagram__ruleBandBefore {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 3;
  stroke-dasharray: 4 5;
}

.sl-diagram__ruleBalance {
  stroke: var(--sl-mark);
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
  .sl-diagram {
    /* el dibujo de la raqueta, entero: nunca a caballo de dos páginas */
    break-inside: avoid;
  }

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
