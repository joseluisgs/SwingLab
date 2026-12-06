<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowRight, faXmark } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from 'vue-i18n'
import BrandMark from '@/components/ui/BrandMark.vue'
import { NAV_ITEMS } from '@/constants/nav'

/**
 * Menú lateral (burger) para cuando la navegación en línea no cabe:
 * activo por debajo de 1024 px.
 *
 * Solo contiene NAVEGACIÓN — tema e idioma viven en la cabecera y las redes
 * en el pie; no se repiten aquí (coherencia de un único sitio por control).
 *
 * - Cierra con Escape, con clic fuera o al navegar.
 * - Bloquea el scroll de la página mientras está abierto.
 * - Mueve el foco al primer enlace para navegar solo con teclado.
 */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n({ useScope: 'global' })
const route = useRoute()

const panel = ref<HTMLElement | null>(null)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) emit('close')
}

watch(
  () => props.open,
  async (open) => {
    document.body.style.overflow = open ? 'hidden' : ''
    if (open) {
      await nextTick()
      // El foco va al primer enlace de NAVEGACIÓN (no a la marca) para poder
      // recorrer el menú con Tab sin pasar por el logo.
      panel.value?.querySelector<HTMLElement>('nav a')?.focus()
    }
  },
)

// Al cambiar de vista se cierra el menú.
watch(
  () => route.fullPath,
  () => emit('close'),
)

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})
document.addEventListener('keydown', onKeydown)
</script>

<template>
  <Teleport to="body">
    <Transition name="sl-drawer">
      <div
        v-if="open"
        id="sl-drawer"
        class="sl-drawer"
        role="dialog"
        aria-modal="true"
        :aria-label="t('nav.label')"
      >
        <button
          type="button"
          class="sl-drawer__backdrop"
          :aria-label="t('common.close')"
          @click="emit('close')"
        />

        <div ref="panel" class="sl-drawer__panel">
          <div class="sl-drawer__head">
            <RouterLink :to="{ name: 'home' }" class="sl-drawer__brand" @click="emit('close')">
              <BrandMark :size="28" detail="full" class="sl-drawer__mark" />
              <strong class="sl-drawer__name">{{ t('app.name') }}</strong>
            </RouterLink>
            <button
              type="button"
              class="sl-drawer__close"
              :aria-label="t('common.close')"
              @click="emit('close')"
            >
              <FontAwesomeIcon :icon="faXmark" size="lg" aria-hidden="true" />
            </button>
          </div>

          <nav class="sl-drawer__nav" :aria-label="t('nav.label')">
            <RouterLink
              v-for="(item, index) in NAV_ITEMS"
              :key="item.name"
              class="sl-drawer__link"
              :class="{ 'is-active': route.name === item.name }"
              :to="{ name: item.name }"
              :style="{ animationDelay: `${40 + index * 25}ms` }"
              @click="emit('close')"
            >
              {{ t(item.labelKey) }}
              <FontAwesomeIcon :icon="faArrowRight" aria-hidden="true" />
            </RouterLink>
          </nav>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sl-drawer {
  position: fixed;
  inset: 0;
  z-index: var(--sl-z-drawer);
  display: flex;
  justify-content: flex-end;
}

.sl-drawer__backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #00000066;
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  border: none;
  cursor: pointer;
}

.sl-drawer__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(88vw, 360px);
  height: 100%;
  background: var(--sl-bg-elv);
  border-left: 1px solid var(--sl-divider);
  box-shadow: var(--sl-elev-3);
  padding: var(--sl-space-4);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.sl-drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding-bottom: var(--sl-space-4);
  border-bottom: 1px solid var(--sl-divider);
}

/* Igual que la cabecera: en azul solo el icono, el texto en el color del tema */
.sl-drawer__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
  color: inherit;
  text-decoration: none;
  font-size: var(--sl-text-lg);
}

.sl-drawer__mark {
  color: var(--sl-accent);
}

.sl-drawer__name {
  color: var(--sl-text);
}

.sl-drawer__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  color: var(--sl-text);
  transition: background-color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-drawer__close:hover {
  background: var(--sl-control-hover);
}

.sl-drawer__nav {
  display: grid;
  gap: var(--sl-space-1);
  padding-block: var(--sl-space-4);
}

.sl-drawer__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding-inline: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text);
  text-decoration: none;
  font-weight: var(--sl-weight-medium);
  animation: sl-rise var(--sl-dur-base) var(--sl-ease-out) both;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-drawer__link svg {
  color: var(--sl-text-subtle);
  transition: transform var(--sl-dur-fast) var(--sl-ease-spring);
}
.sl-drawer__link:hover {
  background: var(--sl-control);
}
.sl-drawer__link:hover svg {
  transform: translateX(4px);
  color: var(--sl-accent);
}
.sl-drawer__link.is-active {
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
}

/* --- Transiciones --- */
.sl-drawer-enter-active,
.sl-drawer-leave-active {
  transition: opacity var(--sl-dur-base) var(--sl-ease-out);
}
.sl-drawer-enter-active .sl-drawer__panel,
.sl-drawer-leave-active .sl-drawer__panel {
  transition: transform var(--sl-dur-base) var(--sl-ease-out);
}
.sl-drawer-enter-from,
.sl-drawer-leave-to {
  opacity: 0;
}
.sl-drawer-enter-from .sl-drawer__panel,
.sl-drawer-leave-to .sl-drawer__panel {
  transform: translateX(100%);
}
</style>
