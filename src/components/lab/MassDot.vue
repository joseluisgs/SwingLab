<script setup lang="ts">
/**
 * Bola de masa compartida por el Experimento 2 y el Experimento 3 (G-4).
 *
 * Antes cada experimento la dibujaba a mano y salían distintas:
 *
 * | | Exp 2 | Exp 3 |
 * |---|---|---|
 * | radio | 14 | 15 |
 * | letra | Mono 13 px | Mono 14 px |
 * | animación | `cx` 0,52 s | `cx` 0,26 s |
 * | número | **sin animar** | **sin animar** |
 *
 * El número iba en un `<text>` con su propia `x`, así que aparecía de golpe en
 * el destino mientras la bola tardaba medio segundo en llegar: se despegaban.
 *
 * Aquí **bola y número viajan en el mismo `<g>`** con una sola transformación
 * por CSS (`translate`), que sí se anima en todos los navegadores — el atributo
 * `cx` no en todos. Es imposible que se despeguen.
 */
withDefaults(
  defineProps<{
    /** Posición X en unidades SVG (eje largo). */
    x: number
    /** Posición Y en unidades SVG (eje largo). */
    y: number
    /** Rótulo de masa, p. ej. «1 g». */
    label?: string
    /** Radio en unidades SVG. */
    r?: number
  }>(),
  { label: '1 g', r: 19 },
)
</script>

<template>
  <g class="sl-massdot" :style="{ transform: `translate(${x}px, ${y}px)` }">
    <circle :r="r" />
    <text y="5" text-anchor="middle">{{ label }}</text>
  </g>
</template>

<style scoped>
.sl-massdot {
  transition: transform var(--sl-dur-base) var(--sl-ease-out);
}
.sl-massdot circle {
  fill: var(--sl-accent);
  stroke: var(--sl-bg-elv);
  stroke-width: 3;
}
.sl-massdot text {
  fill: var(--sl-accent-contrast);
  /* La raqueta pone stroke="currentColor" en su raíz y aquí la bola viaja
     DENTRO de ella (Exp 2): sin esto, la letra blanca heredaba un borde gris
     de 1 px y se veía gris. En el Exp 3, fuera de la raqueta, no pasaba. */
  stroke: none;
  font-family: var(--sl-font-mono);
  font-size: 15px;
  font-weight: var(--sl-weight-bold);
}
</style>
