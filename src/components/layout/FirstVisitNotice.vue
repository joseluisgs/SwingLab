<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCheck, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from 'vue-i18n'
import { readSetting, writeSetting } from '@/services/storage/local'

/**
 * Aviso de primera visita (D21 · doc 10 §2.2).
 * Se muestra **una sola vez** (`localStorage: sl-notice-ack`) y no invasivo:
 * no es un banner de cookies (no hay cookies de terceros).
 */
const ACK_KEY = 'sl-notice-ack'

const { t } = useI18n({ useScope: 'global' })
const open = ref(false)
const panel = ref<HTMLElement | null>(null)

function acknowledge(): void {
  writeSetting(ACK_KEY, '1')
  open.value = false
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) acknowledge()
}

watch(open, async (value) => {
  document.body.style.overflow = value ? 'hidden' : ''
  if (value) {
    await nextTick()
    panel.value?.querySelector<HTMLElement>('button')?.focus()
  }
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onKeydown)
})
document.addEventListener('keydown', onKeydown)

// Se muestra una sola vez por navegador.
if (readSetting(ACK_KEY) === null) {
  open.value = true
}
</script>

<template>
  <Teleport to="body">
    <Transition name="sl-notice">
      <div
        v-if="open"
        class="sl-notice"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="'sl-notice-title'"
      >
        <button
          type="button"
          class="sl-notice__backdrop"
          :aria-label="t('common.close')"
          @click="acknowledge"
        />

        <div ref="panel" class="sl-notice__panel">
          <span class="sl-notice__icon" aria-hidden="true">
            <FontAwesomeIcon :icon="faTriangleExclamation" size="lg" />
          </span>

          <h2 id="sl-notice-title" class="sl-notice__title">{{ t('notice.title') }}</h2>
          <p class="sl-notice__body">{{ t('notice.body') }}</p>

          <div class="sl-notice__actions">
            <RouterLink
              class="sl-btn sl-btn--ghost"
              :to="{ name: 'advertencias' }"
              @click="acknowledge"
            >
              {{ t('notice.more') }}
            </RouterLink>
            <button type="button" class="sl-btn sl-btn--primary" @click="acknowledge">
              <FontAwesomeIcon :icon="faCheck" aria-hidden="true" />
              {{ t('notice.accept') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sl-notice {
  position: fixed;
  inset: 0;
  z-index: var(--sl-z-modal);
  display: grid;
  place-items: center;
  padding: var(--sl-space-4);
}

.sl-notice__backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: #00000073;
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  cursor: pointer;
}

.sl-notice__panel {
  position: relative;
  display: grid;
  gap: var(--sl-space-3);
  width: min(100%, 520px);
  max-height: calc(100dvh - 2 * var(--sl-space-4));
  overflow-y: auto;
  padding: var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-3);
}

.sl-notice__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
}

.sl-notice__title {
  margin: 0;
  font-size: var(--sl-text-h2);
}

.sl-notice__body {
  margin: 0;
  color: var(--sl-text-mute);
}

.sl-notice__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--sl-space-2);
  margin-top: var(--sl-space-2);
}

.sl-notice-enter-active,
.sl-notice-leave-active {
  transition: opacity var(--sl-dur-base) var(--sl-ease-out);
}
.sl-notice-enter-active .sl-notice__panel,
.sl-notice-leave-active .sl-notice__panel {
  transition: transform var(--sl-dur-base) var(--sl-ease-spring);
}
.sl-notice-enter-from,
.sl-notice-leave-to {
  opacity: 0;
}
.sl-notice-enter-from .sl-notice__panel,
.sl-notice-leave-to .sl-notice__panel {
  transform: translateY(16px) scale(0.97);
}
</style>
