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
      <clipPath :id="dovId"><ellipse cx="496" cy="150" rx="159" ry="116" /></clipPath>
      <clipPath :id="gpcId"><rect x="44" y="124" width="150" height="52" rx="10" /></clipPath>
      <clipPath :id="ballId"><circle cx="483" cy="150" r="32" /></clipPath>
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

      <!-- LA RAQUETA REAL: paths idénticos a RacquetArt (680 × 300) -->
      <g fill="none" stroke="currentColor" stroke-linejoin="round">
        <path
          d="M30 115H44V124H184A10 10 0 0 1 194 134V166A10 10 0 0 1 184 176H44V185H28A14 14 0 0 1 14 171V129A14 14 0 0 1 28 115Z"
          stroke-width="9"
        />
        <g :clip-path="`url(#${gpcId})`" stroke-width="2.4" stroke-opacity=".5">
          <path d="M72 124L51 176M96 124L75 176M121 124L100 176M145 124L124 176M170 124L149 176" />
        </g>
        <path d="M194 134C260 133 316.1 108.1 359 76.5" stroke-width="11" stroke-linecap="round" />
        <path d="M194 166C260 167 316.1 191.9 359 223.5" stroke-width="11" stroke-linecap="round" />
        <ellipse cx="496" cy="150" rx="169" ry="126" stroke-width="11" />
        <g :clip-path="`url(#${dovId})`" stroke-width="2.4" stroke-opacity=".45">
          <path
            d="M330 50H662M330 63.3H662M330 76.7H662M330 90H662M330 103.3H662M330 116.7H662M330 130H662M330 143.3H662M330 156.7H662M330 170H662M330 183.3H662M330 196.7H662M330 210H662M330 223.3H662M330 236.7H662M330 250H662"
          />
          <path
            d="M352 24V276M368 24V276M384 24V276M400 24V276M416 24V276M432 24V276M448 24V276M464 24V276M480 24V276M496 24V276M512 24V276M528 24V276M544 24V276M560 24V276M576 24V276M592 24V276M608 24V276M624 24V276M640 24V276"
          />
        </g>
      </g>

      <!-- punto dulce = pelota de tenis, en el centro de la banda CoP → nodo -->
      <g>
        <circle cx="483" cy="150" r="32" fill="#e6f03b" />
        <g
          :clip-path="`url(#${ballId})`"
          fill="none"
          stroke="#ffffff"
          stroke-width="6"
          stroke-linecap="round"
        >
          <path d="M461.7 126.2A32 32 0 0 1 461.7 173.8" />
          <path d="M504.3 126.2A32 32 0 0 0 504.3 173.8" />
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
