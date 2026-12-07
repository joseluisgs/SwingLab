<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UNIT_SYSTEMS, useSettingsStore, type ThemeMode } from '@/stores/settings'
import { SUPPORTED_LOCALES } from '@/i18n'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const THEMES: ThemeMode[] = ['light', 'dark']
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
  </section>
</template>

<style scoped>
.sl-settings {
  display: grid;
  gap: var(--sl-space-5);
  justify-items: start;
}

.sl-settings__intro {
  margin: 0;
  color: var(--sl-text-mute);
  max-width: 60ch;
}

.sl-field {
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-elv);
  padding: var(--sl-space-4) var(--sl-space-5) var(--sl-space-5);
  margin: 0;
  width: min(100%, 460px);
}

.sl-field legend {
  padding-inline: var(--sl-space-2);
  font-weight: var(--sl-weight-bold);
  font-size: var(--sl-text-sm);
}

.sl-segmented {
  display: flex;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
}

.sl-segmented__btn {
  flex: 1;
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-4);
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

.sl-segmented__btn.active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}
</style>
