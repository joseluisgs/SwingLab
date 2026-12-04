<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

/**
 * Renderiza una fórmula en LaTeX con KaTeX (la misma librería que usa
 * joseluisgs.dev para su documentación).
 *
 * KaTeX se importa de forma DINÁMICA: su chunk solo se descarga al visitar
 * esta vista, así no penaliza la carga inicial (presupuesto ≤180 kB gzip).
 */
const props = withDefaults(
  defineProps<{
    /** Código LaTeX. */
    tex: string
    /** `true` = fórmula en bloque (display), `false` = inline. */
    display?: boolean
    /** Texto alternativo accesible para lectores de pantalla. */
    alt?: string
  }>(),
  { display: true, alt: '' },
)

const html = ref('')
const error = ref('')

async function render(): Promise<void> {
  try {
    const [katex] = await Promise.all([import('katex'), import('katex/dist/katex.min.css')])
    html.value = katex.renderToString(props.tex, {
      displayMode: props.display,
      throwOnError: true,
      // Nada de HTML/URLs procedentes del LaTeX: el contenido es nuestro.
      trust: false,
      strict: false,
    })
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    html.value = ''
  }
}

onMounted(() => void render())
watch(
  () => [props.tex, props.display],
  () => void render(),
)
</script>

<template>
  <div class="sl-formula" :class="{ 'sl-formula--block': display, 'sl-formula--error': error }">
    <!-- v-html: salida generada por KaTeX con `trust: false` (sin scripts ni URLs) -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-if="html" role="math" :aria-label="alt" class="sl-formula__math" v-html="html" />
    <code v-else class="sl-formula__fallback">{{ tex }}</code>
    <p v-if="error" class="sl-formula__msg" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.sl-formula {
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.sl-formula--block {
  padding: var(--sl-space-3) var(--sl-space-4);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  text-align: center;
}

.sl-formula__math {
  color: var(--sl-text);
}

/* KaTeX hereda el color y la tipografía del contenedor */
.sl-formula__math :deep(.katex) {
  font-size: 1.08em;
  color: inherit;
}
.sl-formula__math :deep(.katex-display) {
  margin: 0;
}

.sl-formula__fallback {
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-formula--error {
  border: 1px solid var(--sl-danger);
}

.sl-formula__msg {
  margin: var(--sl-space-2) 0 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-danger);
}
</style>
