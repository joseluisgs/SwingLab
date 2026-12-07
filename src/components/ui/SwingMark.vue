<script setup lang="ts">
import { useId } from 'vue'

/**
 * Marca SwingLab «diagonal» (la 4 de `public/iconos.html`), pensada para el
 * hero de la pantalla de presentación: la raqueta real de `d2-overgrip.svg`
 * en diagonal, los arcos de movimiento con degradado en otra tonalidad del
 * azul y el punto dulce como pelota de tenis. Sin regla ni halo.
 *
 * A diferencia de `BrandMark.vue`, lleva color fijo (no `currentColor`):
 * el degradado de los arcos no se puede heredar.
 */
const props = withDefaults(
  defineProps<{
    size?: number | string
    label?: string
  }>(),
  {
    size: 260,
    label: 'SwingLab Tennis',
  },
)

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '') || '0'
const dovId = `sl-dov-${uid}`
const gpcId = `sl-gpc-${uid}`
const ballId = `sl-ball-${uid}`
const gradId = `sl-g4-${uid}`

const boxSize = (typeof props.size === 'number' ? `${props.size}px` : props.size) as string
</script>

<template>
  <svg
    class="sl-swingmark"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    :width="boxSize"
    :height="boxSize"
    role="img"
    :aria-label="label"
  >
    <defs>
      <clipPath :id="dovId"><ellipse cx="505" cy="150" rx="142" ry="115" /></clipPath>
      <clipPath :id="gpcId"><rect x="44" y="124" width="172" height="52" rx="10" /></clipPath>
      <clipPath :id="ballId"><circle cx="514" cy="138" r="32" /></clipPath>
      <linearGradient
        :id="gradId"
        gradientUnits="userSpaceOnUse"
        x1="706"
        y1="212"
        x2="476"
        y2="344"
      >
        <stop offset="0" stop-color="#a3b4fc" stop-opacity=".95" />
        <stop offset="1" stop-color="#a3b4fc" stop-opacity="0" />
      </linearGradient>
    </defs>

    <g transform="translate(262 263.2) rotate(-40) scale(0.67) translate(-357 -193)">
      <!-- arcos de movimiento: degradado que se desvanece hacia el final del recorrido -->
      <g fill="none" :stroke="`url(#${gradId})`" stroke-linecap="round" stroke-width="20">
        <path d="M674 217 A186 159 0 0 1 489 308" stroke-opacity="1" />
        <path d="M701 230 A216 189 0 0 1 486 338" stroke-opacity=".6" />
      </g>

      <!-- LA RAQUETA REAL: paths idénticos a d2-overgrip.svg (680 × 300) -->
      <g fill="none" stroke="currentColor" stroke-linejoin="round">
        <path
          d="M30 115H44V124H206A10 10 0 0 1 216 134V166A10 10 0 0 1 206 176H44V185H28A14 14 0 0 1 14 171V129A14 14 0 0 1 28 115Z"
          stroke-width="9"
        />
        <g :clip-path="`url(#${gpcId})`" stroke-width="2.4" stroke-opacity=".5">
          <path d="M76 124L52 176M104 124L80 176M132 124L108 176M160 124L136 176M188 124L164 176" />
        </g>
        <path
          d="M216 134C279.6 133 333.66 106.31 375 72.47"
          stroke-width="11"
          stroke-linecap="round"
        />
        <path
          d="M216 166C279.6 167 333.66 193.69 375 227.53"
          stroke-width="11"
          stroke-linecap="round"
        />
        <ellipse cx="505" cy="150" rx="160" ry="133" stroke-width="11" />
        <g :clip-path="`url(#${dovId})`" stroke-width="2.4" stroke-opacity=".45">
          <path
            d="M351 46H659M351 64H659M351 82H659M351 100H659M351 118H659M351 136H659M351 154H659M351 172H659M351 190H659M351 208H659M351 226H659M351 244H659"
          />
          <path
            d="M363 23V277M385 23V277M407 23V277M429 23V277M451 23V277M473 23V277M495 23V277M517 23V277M539 23V277M561 23V277M583 23V277M605 23V277M627 23V277"
          />
        </g>
      </g>

      <!-- punto dulce = pelota de tenis (sin halo) -->
      <g>
        <circle cx="514" cy="138" r="32" fill="#e6f03b" />
        <g
          :clip-path="`url(#${ballId})`"
          fill="none"
          stroke="#ffffff"
          stroke-width="6"
          stroke-linecap="round"
        >
          <path d="M492.7 114.2A32 32 0 0 1 492.7 161.8" />
          <path d="M535.3 114.2A32 32 0 0 0 535.3 161.8" />
        </g>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.sl-swingmark {
  display: block;
}
</style>
