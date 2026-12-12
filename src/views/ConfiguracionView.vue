<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { BALANCE_MODES, UNIT_SYSTEMS, useSettingsStore, type ThemeMode } from '@/stores/settings'
import { SUPPORTED_LOCALES } from '@/i18n'
import { formatBalance } from '@/services/physics/units'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const THEMES: ThemeMode[] = ['light', 'dark']

/** Ejemplo vivo del modo elegido: la misma raqueta de referencia (Ezone). */
const balancePreview = () =>
  formatBalance({
    lengthMm: 685.8,
    balanceMm: 320,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  })
</script>

<template>
  <section class="sl-settings sl-container sl-rise">
    <h1>{{ t('sections.configuracion.title') }}</h1>
    <p class="sl-settings__intro">{{ t('sections.configuracion.text') }}</p>

    <fieldset class="sl-field">
      <legend>{{ t('theme.label') }}</legend>
      <div class="sl-segmented">
        <button
          v-for="mode in THEMES"
          :key="mode"
          type="button"
          class="sl-segmented__btn"
          :class="{ active: settings.theme === mode }"
          :aria-pressed="settings.theme === mode"
          @click="settings.setTheme(mode)"
        >
          {{ t(`theme.${mode}`) }}
        </button>
      </div>
    </fieldset>

    <fieldset class="sl-field">
      <legend>{{ t('lang.label') }}</legend>
      <div class="sl-segmented">
        <button
          v-for="code in SUPPORTED_LOCALES"
          :key="code"
          type="button"
          class="sl-segmented__btn"
          :class="{ active: settings.locale === code }"
          :aria-pressed="settings.locale === code"
          @click="settings.setLocale(code)"
        >
          {{ t(`lang.${code}`) }}
        </button>
      </div>
    </fieldset>

    <fieldset class="sl-field">
      <legend>{{ t('units.label') }}</legend>
      <div class="sl-segmented">
        <button
          v-for="system in UNIT_SYSTEMS"
          :key="system"
          type="button"
          class="sl-segmented__btn"
          :class="{ active: settings.units === system }"
          :aria-pressed="settings.units === system"
          @click="settings.setUnits(system)"
        >
          {{ t(`units.${system}`) }}
        </button>
      </div>
    </fieldset>

    <fieldset class="sl-field">
      <legend>{{ t('balance.label') }}</legend>
      <div class="sl-segmented">
        <button
          v-for="mode in BALANCE_MODES"
          :key="mode"
          type="button"
          class="sl-segmented__btn"
          :class="{ active: settings.balance === mode }"
          :aria-pressed="settings.balance === mode"
          @click="settings.setBalance(mode)"
        >
          {{ t(`balance.${mode}`) }}
        </button>
      </div>
      <p class="sl-settings__preview sl-num" data-testid="balance-preview">
        {{ balancePreview() }}
      </p>
    </fieldset>
  </section>
</template>

<style scoped>
.sl-settings {
  display: grid;
  /* Pista con suelo a cero: sin esto la columna crece hasta el min-content
     de un fieldset (que el navegador declara con `min-width: min-content`)
     y las cajas se salen 3 px del contenedor a 320 px. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-5);
  justify-items: start;
}

/* Título y entradilla ocupan las dos columnas cuando las hay. */
.sl-settings > h1,
.sl-settings__intro {
  grid-column: 1 / -1;
}

/* Pantallas grandes: dos columnas de dos (tema · idioma / unidades · balance)
   para que la vista quepa sin scroll. En pantallas pequeñas se queda en una. */
@media (min-width: 900px) {
  .sl-settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    justify-items: stretch;
  }

  .sl-field {
    width: 100%;
  }
}

.sl-settings__intro {
  margin: 0;
  color: var(--sl-text-mute);
  max-width: 60ch;
}

.sl-settings__preview {
  margin: var(--sl-space-3) 0 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-accent);
  font-weight: var(--sl-weight-medium);
}

.sl-field {
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-elv);
  padding: var(--sl-space-4) var(--sl-space-5) var(--sl-space-5);
  margin: 0;
  width: min(100%, 460px);
  /* El fieldset del navegador no baja de su min-content: lo anulamos para
     que la caja se ajuste al contenedor en pantallas estrechas. */
  min-width: 0;
}

.sl-field legend {
  padding-inline: var(--sl-space-2);
  font-weight: var(--sl-weight-bold);
  font-size: var(--sl-text-sm);
}

/* Rejilla con columnas de mínimo 5,5 rem: a 320 px no caben tres
   opciones en una fila y **pasa a dos** en lugar de desbordar; desde
   375 px caben las tres, igual que antes. */
.sl-segmented {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr));
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
}

.sl-segmented__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  color: var(--sl-text-mute);
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}

.sl-segmented__btn:hover {
  color: var(--sl-text);
}

/* Mismo activo que las pestañas del resto de la app: acento sólido con
   sombreado (petición del autor: estilo consistente en toda la app). */
.sl-segmented__btn.active {
  background: var(--sl-accent);
  color: var(--sl-accent-contrast);
  box-shadow: var(--sl-elev-1);
}
</style>
