<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCloudArrowUp, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import { conexion, pendientes } from '@/services/backend/sync'

/**
 * Chip de estado de la sincronización (fase 5 · offline), en la cabecera.
 *
 * Sale **solo cuando hay algo que contar**: sin red o con escrituras en
 * cola. En cuanto vuelve la red y el servidor confirma, desaparece — no es
 * un indicador permanente de «todo bien», es un aviso.
 */
const { t } = useI18n({ useScope: 'global' })

const texto = computed(() => {
  if (conexion.value === 'offline') {
    return pendientes.value > 0 ? t('sync.offlineN', { n: pendientes.value }) : t('sync.offline')
  }
  if (pendientes.value > 0) return t('sync.pendingN', { n: pendientes.value })
  return ''
})

const visible = computed(() => texto.value !== '')
</script>

<template>
  <p v-if="visible" class="sl-sync" :class="{ 'is-off': conexion === 'offline' }" role="status">
    <FontAwesomeIcon
      :icon="conexion === 'offline' ? faTriangleExclamation : faCloudArrowUp"
      aria-hidden="true"
    />
    <span>{{ texto }}</span>
  </p>
</template>

<style scoped>
.sl-sync {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0 var(--sl-space-3);
  min-height: 32px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  white-space: nowrap;
  flex: none;
}

.sl-sync.is-off {
  background: var(--sl-warning-bg, #f59e0b2e);
  color: var(--sl-warning, #b45309);
}
</style>
