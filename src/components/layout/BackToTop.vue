<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * «Volver arriba» — clon del back-to-top de joseluisgs.dev.
 *
 * Comportamiento medido en su web (VuePress Theme Hope · BackToTop):
 *  - aparece cuando `scrollY > 100` y se oculta al volver a 0;
 *  - transición `fade-in` (opacidad, 0.2 s);
 *  - anillo de progreso: `y / (altoCuerpo - altoVentana) * 100`;
 *  - clic → `window.scrollTo({ top: 0, behavior: 'smooth' })`.
 */
const { t } = useI18n({ useScope: 'global' })

const y = ref(0)
const bodyHeight = ref(0)
const winHeight = ref(0)

function update(): void {
  y.value = window.scrollY
  bodyHeight.value = document.body.offsetHeight
  winHeight.value = window.innerHeight
}

/** Se muestra solo a partir de 100 px de desplazamiento. */
const visible = computed(() => y.value > 100)

/** % de la página ya recorrida (0-100), tal cual lo calcula su web. */
const percent = computed(() => {
  const total = bodyHeight.value - winHeight.value
  return total > 0 ? (y.value / total) * 100 : 0
})

/** stroke-dasharray del círculo (r = 24 → vuelta completa = 48π). */
const dashArray = computed(() => {
  const p = percent.value
  return `${Math.PI * p * 0.48} ${Math.PI * (100 - p) * 0.48}`
})

function backToTop(): void {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  update()
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', update)
  window.removeEventListener('resize', update)
})
</script>

<template>
  <Transition name="fade-in">
    <button
      v-if="visible"
      type="button"
      class="vp-back-to-top-button"
      :aria-label="t('common.backToTop')"
      @click="backToTop"
    >
      <span class="vp-scroll-progress" role="progressbar" :aria-valuenow="percent">
        <svg xmlns="http://www.w3.org/2000/svg">
          <circle
            cx="26"
            cy="26"
            r="24"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
            :stroke-dasharray="dashArray"
          />
        </svg>
      </span>
      <div class="back-to-top-icon" aria-hidden="true"></div>
    </button>
  </Transition>
</template>
