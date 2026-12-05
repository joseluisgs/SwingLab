<script setup lang="ts">
import { useId } from 'vue'

/**
 * Tabs reales del laboratorio (ARIA `tablist` / `tab` / `tabpanel`).
 *
 * Existe como componente único —y no como CSS copiado en cada experimento—
 * precisamente para que los tres conmutadores (Exp 1, 4 y 5) sean idénticos
 * de narices: mismo markup, mismo estilo y la misma navegación por teclado
 * (flechas, Inicio/Fin). Ver `src/styles/lab.css`.
 *
 * El contenido que cambia con el tab va dentro del `<slot>`: así el
 * `tabpanel` lo envuelve y un lector de pantalla anuncia el cambio.
 */
interface Tab {
  readonly key: string
  readonly label: string
}

const props = defineProps<{
  /** Pestañas, en el orden en que se pintan. */
  items: readonly Tab[]
  /** Clave de la pestaña activa (v-model). */
  modelValue: string
  /** `aria-label` del tablist. */
  label: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '') || 'tabs'
const panelId = `${raw}-panel`
const tabId = (key: string) => `${raw}-tab-${key}`

function onKeydown(event: KeyboardEvent, index: number) {
  const n = props.items.length
  let next: number | null = null

  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % n
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + n) % n
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = n - 1

  if (next === null) return
  event.preventDefault()

  const item = props.items[next]
  if (!item) return
  emit('update:modelValue', item.key)

  // el foco viaja con la selección (roving tabindex)
  requestAnimationFrame(() => document.getElementById(tabId(item.key))?.focus())
}
</script>

<template>
  <div class="sl-tablist" role="tablist" :aria-label="label">
    <button
      v-for="item in items"
      :id="tabId(item.key)"
      :key="item.key"
      type="button"
      role="tab"
      class="sl-tab"
      :aria-selected="modelValue === item.key"
      :aria-controls="panelId"
      :tabindex="modelValue === item.key ? 0 : -1"
      @click="emit('update:modelValue', item.key)"
      @keydown="
        onKeydown(
          $event,
          items.findIndex((i) => i.key === item.key),
        )
      "
    >
      {{ item.label }}
    </button>
  </div>

  <div
    :id="panelId"
    role="tabpanel"
    :aria-labelledby="tabId(modelValue)"
    tabindex="0"
    class="sl-tabpanel"
  >
    <slot />
  </div>
</template>
