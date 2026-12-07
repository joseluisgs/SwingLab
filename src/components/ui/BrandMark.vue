<script setup lang="ts">
import { computed, useId } from 'vue'

/**
 * Marca SwingLab en SVG, heredada de `brand/` (v5).
 * Sin degradados ni fondos: usa `currentColor` para adaptarse al contexto.
 *
 * `detail="simple"` → versión favicon (3×2 cuerdas), legible desde 16 px.
 * `detail="full"`   → versión completa con regla graduada + fulcro.
 */
const props = withDefaults(
  defineProps<{
    size?: number | string
    detail?: 'simple' | 'full'
    accent?: string
    label?: string
  }>(),
  {
    size: 32,
    detail: 'simple',
    accent: 'var(--sl-success)',
    label: 'SwingLab Tennis',
  },
)

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '') || '0'
const clipId = `sl-bed-${uid}`

const boxSize = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size))
</script>

<template>
  <svg
    class="sl-brandmark"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    :width="boxSize"
    :height="boxSize"
    role="img"
    :aria-label="label"
  >
    <defs>
      <clipPath :id="clipId">
        <ellipse cx="222" cy="191" rx="97" ry="113" />
      </clipPath>
    </defs>

    <g fill="none" stroke="currentColor" stroke-linecap="round">
      <!-- Cuerdas, recortadas dentro de la cabeza (no se salen) -->
      <g :clip-path="`url(#${clipId})`" stroke-width="14" stroke-opacity="0.7">
        <template v-if="detail === 'full'">
          <path d="M126 78v240M158 78v240M190 78v240M222 78v240M254 78v240M286 78v240M318 78v240" />
          <path d="M103 101h238M103 146h238M103 191h238M103 236h238M103 281h238" />
        </template>
        <template v-else>
          <path d="M174 71v240M222 71v240M270 71v240" />
          <path d="M103 146h238M103 236h238" />
        </template>
      </g>

      <!-- Cabeza ovalada (~1,14:1, proporción real de una raqueta) -->
      <ellipse cx="222" cy="191" rx="110" ry="126" stroke-width="26" />

      <!-- Haz de swing: 3 arcos concéntricos indicando movimiento -->
      <g stroke-opacity="0.55">
        <path d="M326 83A150 150 0 0 1 326 299" stroke-width="15" />
        <path d="M374 110A176 176 0 0 1 374 272" stroke-width="11" stroke-opacity="0.7" />
        <path d="M416 148A200 200 0 0 1 416 234" stroke-width="8" stroke-opacity="0.45" />
      </g>

      <!-- Base: regla graduada (medición) + fulcro (equilibrio, Στ = 0) -->
      <template v-if="detail === 'full'">
        <path d="M132 437h180" stroke-width="20" />
        <path d="M162 437v20M198 437v12M234 437v20M270 437v12M294 437v20" stroke-width="9" />
        <path d="M222 337 162 437h120Z" stroke-width="26" stroke-linejoin="round" />
      </template>
      <template v-else>
        <path d="M132 437h180" stroke-width="22" />
        <path d="M174 437v18M222 437v18M270 437v18" stroke-width="11" />
        <path d="M222 337 162 437h120Z" stroke-width="28" stroke-linejoin="round" />
      </template>
    </g>

    <!-- Punto dulce (nodo de vibración, por encima del centro) -->
    <circle cx="222" cy="180" :r="detail === 'full' ? 25 : 28" :fill="accent" />
  </svg>
</template>

<style scoped>
.sl-brandmark {
  display: block;
  flex: none;
}
</style>
