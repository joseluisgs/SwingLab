<script setup lang="ts">
import { computed, ref } from 'vue'
import RacquetArt from '@/components/lab/RacquetArt.vue'
import MassDot from '@/components/lab/MassDot.vue'
import { RACQUET, SVG_PER_CM, cmToX, lateralToY } from '@/components/lab/racquet'
import { canPair, expandWeight, lateralRAt } from '@/services/experiment/compute'
import { massText } from '@/services/experiment/mass'
import { LATERAL_RULE, POS_RULE, type PlacedWeight } from '@/services/experiment/schema'

/**
 * Lienzo de pesos (Exp 5) — la raqueta con las masas colocadas, **arrastrables**.
 *
 * Lo que pedí: «que pueda incluso moverlos, quitarlos, cambiarlos y
 * sobre la marcha ver todo». Aquí está lo de **moverlos**:
 *
 *  · arrastrar en horizontal cambia la posición (0 → 68,5 cm, paso 0,1);
 *  · arrastrar en vertical cambia el desplazamiento lateral (0 → 13 cm);
 *  · soltar en el eje largo deja la masa **sobre el eje** (12 u 6);
 *  · en mango y tope el lateral se fuerza a 0: ahí no hay aro;
 *  · flechas del teclado mueven la bola seleccionada 0,1 cm (con mayúsculas, 1).
 *
 * Una colocación emparejada (garganta/cabeza) se pinta como **dos bolas** y
 * las dos se mueven juntas: son la misma decisión del usuario.
 */

const props = withDefaults(
  defineProps<{
    /** Colocaciones del experimento. */
    weights: readonly PlacedWeight[]
    /** Colocación seleccionada (se le añade un aro de selección). */
    selectedId?: string | null
    /** Locale para formular las masas («1,5 g»). */
    locale: string
    /** Texto alternativo del dibujo. */
    alt: string
    /** Solo lectura (p. ej. los consejos): no se arrastra ni se selecciona. */
    readonly?: boolean
    /** ¿Va encordada? Dibuja o no las cuerdas (coherente con el montaje). */
    strung?: boolean
    /** ¿Lleva overgrip? Anillas de overgrip en el mango (coherente con el montaje). */
    overgrip?: boolean
  }>(),
  { selectedId: undefined, strung: true, overgrip: true },
)

const emit = defineEmits<{
  /** Se ha pulsado o arrastrado una bola: selecciona su colocación. */
  select: [id: string]
  /** La colocación `id` se ha movido a (`xCm`, `rCm`). */
  move: [id: string, xCm: number, rCm: number]
}>()

const svgRef = ref<SVGSVGElement | null>(null)
/** Id de la colocación que se está arrastrando (apaga la transición). */
const dragging = ref<string | null>(null)

/** Masa formateada al locale: «1,5 g» / «1.5 g». */
function fmtMass(grams: number): string {
  const n = new Intl.NumberFormat(props.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(grams)
  return `${n} g`
}

/**
 * Etiqueta de una bola: la emparejada va SIEMPRE con dos decimales
 * («0,75 g»), porque es media masa y a un decimal el texto contradecía la
 * suma («0,8» + «0,8» ≠ 1,5). La sola sigue con una.
 */
function ballLabel(ball: { massG: number; paired?: boolean }): string {
  return ball.paired ? `${massText(ball.massG, 2, props.locale)} g` : fmtMass(ball.massG)
}

/** Bolas de una colocación (una, o dos si va emparejada). */
const ballsOf = expandWeight

/** Coordenadas del puntero en el sistema del viewBox. */
function svgPoint(evt: PointerEvent): { x: number; y: number } | null {
  const svg = svgRef.value
  const ctm = svg?.getScreenCTM()
  if (!svg || !ctm) return null
  const p = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse())
  return { x: p.x, y: p.y }
}

/** Redondea al paso y recorta al rango. */
function snap(value: number, rule: { min: number; max: number; step: number }): number {
  const clamped = Math.min(rule.max, Math.max(rule.min, value))
  return Math.round(Math.round(clamped / rule.step) * rule.step * 10) / 10
}

function startDrag(evt: PointerEvent, id: string): void {
  if (props.readonly) return
  evt.preventDefault()
  const el = evt.currentTarget as Element | null
  el?.setPointerCapture?.(evt.pointerId)
  ;(el as HTMLElement | null)?.focus()
  dragging.value = id
  emit('select', id)
}

function onDrag(evt: PointerEvent, id: string): void {
  if (dragging.value !== id) return
  const p = svgPoint(evt)
  if (!p) return
  const xCm = snap((p.x - RACQUET.buttX) / SVG_PER_CM, POS_RULE)
  // Solo donde el aro da para las dos bolas; en la punta estrecha y en mango
  // y tope la masa se queda sobre el eje. Donde sí cabe, el plomo NUNCA va
  // sobre el eje (15/12/2026): el mínimo es el aro de esa posición,
  // así que soltar en el centro reparte las dos bolas a izquierda y derecha.
  const rCm = canPair(xCm)
    ? Math.max(lateralRAt(xCm), snap(Math.abs(p.y - RACQUET.axisY) / SVG_PER_CM, LATERAL_RULE))
    : 0
  emit('move', id, xCm, rCm)
}

function endDrag(evt: PointerEvent): void {
  if (dragging.value === null) return
  ;(evt.currentTarget as Element).releasePointerCapture?.(evt.pointerId)
  dragging.value = null
}

/** Teclado: mueve la bola seleccionada sin necesidad de ratón. */
function onKey(evt: KeyboardEvent, id: string): void {
  const w = props.weights.find((item) => item.id === id)
  if (!w) return
  const step = evt.shiftKey ? 1 : 0.1
  let { xCm, rCm: rCmRaw } = w
  switch (evt.key) {
    case 'ArrowLeft':
      xCm -= step
      break
    case 'ArrowRight':
      xCm += step
      break
    case 'ArrowUp':
      rCmRaw -= step
      break
    case 'ArrowDown':
      rCmRaw += step
      break
    case 'Delete':
    case 'Backspace':
      return
    default:
      return
  }
  evt.preventDefault()
  const nextX = snap(xCm, POS_RULE)
  // misma regla que al arrastrar: en zona de aro, el lateral no baja del aro
  const rCm = canPair(nextX) ? Math.max(lateralRAt(nextX), snap(rCmRaw, LATERAL_RULE)) : 0
  emit('move', id, nextX, rCm)
}

/** Y de una bola según su lado (0 = sobre el eje). */
function ballY(rCm: number, side: 0 | 1 | -1): number {
  return side === 0 ? RACQUET.axisY : lateralToY(rCm, side)
}

const selected = computed(() => props.selectedId ?? null)
</script>

<template>
  <div class="sl-stage">
    <svg
      ref="svgRef"
      class="sl-stage__svg"
      viewBox="0 -46 680 396"
      fill="none"
      role="img"
      :aria-label="alt"
    >
      <RacquetArt inline :strings="strung" :design="overgrip ? 'overgrip' : 'linea'" />

      <!-- eje largo: hace visible la simetría 3 / 9 -->
      <line
        class="sl-stage__axis"
        :x1="RACQUET.buttX"
        :y1="RACQUET.axisY"
        :x2="RACQUET.tipX"
        :y2="RACQUET.axisY"
      />

      <g
        v-for="w in weights"
        :key="w.id"
        class="sl-stage__weight"
        :class="{ 'is-dragging': dragging === w.id }"
        role="button"
        tabindex="0"
        :aria-label="`${fmtMass(w.massG)} · ${w.xCm.toFixed(1)} cm`"
        @pointerdown.prevent="startDrag($event, w.id)"
        @pointermove="onDrag($event, w.id)"
        @pointerup="endDrag($event)"
        @pointercancel="endDrag($event)"
        @keydown="onKey($event, w.id)"
      >
        <template v-for="(b, i) in ballsOf(w)" :key="i">
          <!-- aro en las DOS bolas de la colocación: antes solo lo llevaba
               una y la otra quedaba sin ninguna marca -->
          <circle
            class="sl-stage__ring"
            :class="{ 'is-on': selected === w.id }"
            :cx="cmToX(b.xCm)"
            :cy="ballY(b.rCm, b.side)"
            :r="27"
          />
          <MassDot
            :x="cmToX(b.xCm)"
            :y="ballY(b.rCm, b.side)"
            :label="ballLabel(b)"
            :active="dragging === w.id"
          />
        </template>
      </g>
    </svg>

    <p v-if="$slots.hint" class="sl-stage__hint">
      <slot name="hint" />
    </p>
  </div>
</template>

<style scoped>
.sl-stage {
  display: grid;
  gap: var(--sl-space-2);

  /* Mismo tope que el diagrama de RacquetDiagram (46 rem): la escena de los
     pesos salía a ~673 px de alto en un monitor normal. El tope va en el
     bloque completo para que el SVG y su rótulo queden centrados juntos. */
  width: min(100%, 46rem);
  margin-inline: auto;
}

.sl-stage__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  touch-action: none;
}

/* Eje largo: guía fina y discontinua, por debajo de la raqueta. */
.sl-stage__axis {
  stroke: var(--sl-text-faint, currentColor);
  stroke-width: 1;
  stroke-dasharray: 6 8;
  opacity: 0.45;
}

.sl-stage__weight {
  cursor: grab;
  outline: none;
}
.sl-stage__weight.is-dragging {
  cursor: grabbing;
}

/* Aro de la colocación: en LAS DOS bolas, y invisible hasta que el peso se
   señala — selección, arrastre o paso del ratón. Antes solo lo llevaba una
   bola y la otra se quedaba sin ninguna marca («feedback visual ninguno»). */
.sl-stage__ring {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 2.5;
  stroke-dasharray: 5 5;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--sl-dur-base) var(--sl-ease-out);
}

.sl-stage__ring.is-on,
.sl-stage__weight.is-dragging .sl-stage__ring {
  opacity: 1;
}

/* Arrastrando el aro se cierra: trazo continuo, se ve que va con la bola. */
.sl-stage__weight.is-dragging .sl-stage__ring {
  stroke-dasharray: none;
}

.sl-stage__weight:hover .sl-stage__ring {
  opacity: 0.6;
}

.sl-stage__weight:focus-visible .sl-stage__ring {
  opacity: 1;
  stroke-dasharray: 4 4;
}

.sl-stage__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}
</style>
