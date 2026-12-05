<script setup lang="ts">
import { computed, useId } from 'vue'
import { RACQUET } from './racquet'

/**
 * Raqueta SwingLab — variante **D4 · Técnica** (la elegida para
 * representaciones con puntos y plomos: trazos finos que no compiten con los
 * marcadores).
 *
 * Va inline (no como `<img>`) para que:
 *  · se recoloree con `currentColor` y los tokens de la app,
 *  · se pueda girar desde el padre (`rotate` grados),
 *  · admita dos capas de encima:
 *      slot por defecto → gira CON la raqueta (la masa va pegada),
 *      slot `fixed`      → se queda quieta (fulcro, suelo, leyendas).
 *
 * `inline` cambia la raíz a `<g>` para incrustar la raqueta dentro de otro
 * SVG (la escena del balanceo); ahí el viewBox lo pone el padre.
 *
 * Los `id` de los `clipPath` se unifican por instancia: la vista monta varios
 * SVG a la vez y sin esto se pisarían entre ellos.
 */
const props = withDefaults(
  defineProps<{
    /** `full` = raqueta entera · `head` = solo la cabeza (eje E-O). */
    variant?: 'full' | 'head'
    /** Dibuja el cordaje. */
    strings?: boolean
    /** viewBox propio; si no, el de la variante. */
    viewBox?: string
    /** Inclinación en grados sobre el punto de apoyo (positivo = punta abajo). */
    rotate?: number
    /** Raíz `<g>` en vez de `<svg>` (para anidar en otro SVG). */
    inline?: boolean
  }>(),
  { variant: 'full', strings: true, viewBox: undefined, rotate: 0, inline: false },
)

const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '') || '0'
const stringsId = `str-${raw}`
const tapeId = `tape-${raw}`

const box = computed(
  () => props.viewBox ?? (props.variant === 'head' ? RACQUET.headViewBox : RACQUET.fullViewBox),
)
const showAll = computed(() => props.variant === 'full')

/**
 * Punto de apoyo: el balance de fábrica (32 cm), sobre el brazo inferior de
 * la garganta — ahí es donde la raqueta descansa en un fulcro.
 */
const PIVOT_X = RACQUET.buttX + 32 * ((RACQUET.tipX - RACQUET.buttX) / RACQUET.lengthCm)
const PIVOT_Y = 196

const transform = computed(() =>
  props.rotate ? `rotate(${props.rotate} ${PIVOT_X} ${PIVOT_Y})` : undefined,
)

const root = computed(() => (props.inline ? 'g' : 'svg'))
const rootAttrs = computed(() =>
  props.inline
    ? { fill: 'none', stroke: 'currentColor', transform: transform.value }
    : {
        class: 'sl-racquet',
        viewBox: box.value,
        fill: 'none',
        stroke: 'currentColor',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': 'true',
      },
)
</script>

<template>
  <component :is="root" v-bind="rootAttrs">
    <defs>
      <clipPath :id="stringsId">
        <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" rx="145" ry="117" />
      </clipPath>
      <clipPath :id="tapeId">
        <rect x="44" y="124" width="172" height="52" rx="10" />
      </clipPath>
      <slot name="defs" />
    </defs>

    <!-- ============ gira con la raqueta ============ -->
    <g :transform="inline ? undefined : transform">
      <!-- cabeza: marco doble -->
      <ellipse
        :cx="RACQUET.headCx"
        :cy="RACQUET.axisY"
        :rx="RACQUET.headRx"
        :ry="RACQUET.headRy"
        stroke-width="3"
      />
      <ellipse
        :cx="RACQUET.headCx"
        :cy="RACQUET.axisY"
        :rx="RACQUET.headRx - 13"
        :ry="RACQUET.headRy - 13"
        stroke-width="3"
      />

      <!-- cordaje -->
      <g v-if="strings" :clip-path="`url(#${stringsId})`" stroke-width="2.6">
        <path
          d="M351 46H659M351 64H659M351 82H659M351 100H659M351 118H659M351 136H659M351 154H659M351 172H659M351 190H659M351 208H659M351 226H659M351 244H659"
        />
        <path
          d="M363 23V277M385 23V277M407 23V277M429 23V277M451 23V277M473 23V277M495 23V277M517 23V277M539 23V277M561 23V277M583 23V277M605 23V277M627 23V277"
        />
      </g>

      <!-- solo la raqueta entera lleva garganta y mango -->
      <template v-if="showAll">
        <path
          d="M216 134C279.6 133 333.66 106.31 375 72.47"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          d="M216 166C279.6 167 333.66 193.69 375 227.53"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          d="M30 115H44V124H206A10 10 0 0 1 216 134V166A10 10 0 0 1 206 176H44V185H28A14 14 0 0 1 14 171V129A14 14 0 0 1 28 115Z"
          stroke-width="6"
          stroke-linejoin="round"
        />
        <g :clip-path="`url(#${tapeId})`" stroke-width="3" stroke-opacity=".6">
          <path d="M76 124L52 176M104 124L80 176M132 124L108 176M160 124L136 176M188 124L164 176" />
        </g>
      </template>

      <!-- capa pegada a la raqueta: la masa viaja con ella -->
      <slot />
    </g>

    <!-- capa fija: fulcro, suelo, leyendas -->
    <slot name="fixed" />
  </component>
</template>

<style scoped>
.sl-racquet {
  display: block;
  width: 100%;
  height: auto;
  color: inherit;
}
</style>
