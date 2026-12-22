<script setup lang="ts">
import { computed } from 'vue'

/**
 * Bola de masa compartida por el Exp 2, 3, 4 y 5 (G-4 / M-1).
 *
 * Antes cada experimento la dibujaba a mano y salían distintas (r 14 vs 15,
 * letra 13 px vs 14 px, animación 0,52 s vs 0,26 s y el número sin animar).
 * Aquí bola y número viajan en el **mismo `<g>`** con una sola transformación
 * por CSS: es imposible que se despeguen y se anima en todos los navegadores.
 *
 * **El texto tiene que caber** (lo pedí): «0,5 g» mide 44 unidades
 * a 15 px y la bola tiene 38, así que la letra se salía y los extremos se
 * quedaban blanco sobre gris — invisible. Por eso el cuerpo baja solo lo
 * necesario; **la bola (r) y la familia (Ubuntu Mono) no cambian nunca**.
 */
const props = withDefaults(
  defineProps<{
    /** Posición X en unidades SVG (eje largo). */
    x: number
    /** Posición Y en unidades SVG (eje largo). */
    y: number
    /** Rótulo de masa, p. ej. «1 g» u «0,5 g». */
    label?: string
    /** Radio en unidades SVG. */
    r?: number
    /**
     * Color de la bola: `a` = azul de la app (por defecto) · `b` = naranja
     * del «después». La comparativa A/B pinta las de A en azul y las de B
     * en naranja, la misma pareja de colores de siempre. `c` = verde, para
     * lo que ya está fijo por el técnico (matching).
     */
    tone?: 'a' | 'b' | 'c'
    /**
     * Momento de interacción (Exp 5): mientras la bola se arrastra, la
     * transición de `transform` se apaga. Con ella, la bola llegaría a su
     * sitio medio segundo DESPUÉS del dedo.
     */
    active?: boolean
  }>(),
  { label: '1 g', r: 19, active: false, tone: 'a' },
)

/** Ancho aproximado de un carácter de Ubuntu Mono a 15 px (medido: 8,8). */
const CHAR_W = 15 * 0.59

const fontSize = computed(() => {
  const anchoA15 = props.label.length * CHAR_W
  const util = props.r * 2 - 8 // Ø menos el aro de 3 px por lado
  return Math.min(15, Math.max(9, Math.round((util / anchoA15) * 15)))
})
</script>

<template>
  <g
    class="sl-massdot"
    :class="{ 'is-active': active, 'is-b': tone === 'b', 'is-c': tone === 'c' }"
    :style="{ transform: `translate(${x}px, ${y}px)` }"
  >
    <circle :r="r" />
    <text y="5" text-anchor="middle" :style="{ fontSize: `${fontSize}px` }">{{ label }}</text>
  </g>
</template>

<style scoped>
.sl-massdot {
  transition: transform var(--sl-dur-base) var(--sl-ease-out);
}
/* Arrastrando (Exp 5): sin transición o la bola va detrás del dedo. */
.sl-massdot.is-active {
  transition: none;
}
.sl-massdot circle {
  fill: var(--sl-accent);
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
}
/* Lado B de la comparativa (o el «después» de un experimento): bola
   naranja con la misma letra blanca que la azul. */
.sl-massdot.is-b circle {
  fill: var(--sl-after);
}
/* Masa ya fijada por el técnico (matching): bola verde, para distinguirla
   de la que acaba de calcular el motor. */
.sl-massdot.is-c circle {
  fill: var(--sl-success);
}
.sl-massdot text {
  fill: var(--sl-accent-contrast);
  /* La raqueta pone stroke="currentColor" en su raíz y aquí la bola viaja
     DENTRO de ella (Exp 2): sin esto, la letra blanca heredaba un borde gris
     de 1 px y se veía gris. En el Exp 3, fuera de la raqueta, no pasaba. */
  stroke: none;
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}
</style>
