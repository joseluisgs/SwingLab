<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { readCalibration, writeCalibration } from '@/services/calibration'

const { t } = useI18n({ useScope: 'global' })

/**
 * Aviso de calibración bajo la entradilla de cada vista (tarea 5): si
 * está calibrada, el interruptor único (el mismo de Configuración); si
 * no, se dice que se usa el modelo teórico y dónde calibrar.
 */
const guardado = readCalibration()
const datos = guardado?.data ?? null
const aplicar = ref(guardado?.enabled === true && datos !== null)

function alternar(): void {
  writeCalibration({ enabled: aplicar.value, data: datos })
}
</script>

<template>
  <div class="sl-calNote" data-testid="cal-notice">
    <label v-if="datos" class="sl-calNote__row">
      <input v-model="aplicar" type="checkbox" data-testid="cal-notice-toggle" @change="alternar" />
      <span>{{ aplicar ? t('calibration.notice.on') : t('calibration.notice.disabled') }}</span>
    </label>

    <p v-else class="sl-calNote__row">
      <span>{{ t('calibration.notice.none') }}</span>
      <RouterLink to="/configuracion" data-testid="cal-notice-go">
        {{ t('calibration.notice.go') }}
      </RouterLink>
    </p>
  </div>
</template>

<style scoped>
.sl-calNote {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
  font-size: var(--sl-text-sm);
}

.sl-calNote__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
}

.sl-calNote__row input {
  flex: 0 0 auto;
}
</style>
