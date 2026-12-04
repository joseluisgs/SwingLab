import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { DEFAULT_LOCALE, isSupportedLocale, setLocale as applyLocale, type Locale } from '@/i18n'
import { readEnum, readSetting, writeSetting } from '@/services/storage/local'

export const THEME_MODES = ['light', 'dark'] as const
export type ThemeMode = (typeof THEME_MODES)[number]

export const UNIT_SYSTEMS = ['metric', 'imperial'] as const
export type UnitSystem = (typeof UNIT_SYSTEMS)[number]

const THEME_KEY = 'swinglab.theme'
const LOCALE_KEY = 'swinglab.locale'
const UNITS_KEY = 'swinglab.units'

function initialTheme(): ThemeMode {
  const stored = readSetting(THEME_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  if (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

function initialLocale(): Locale {
  const stored = readSetting(LOCALE_KEY)
  if (stored !== null && isSupportedLocale(stored)) return stored
  if (typeof navigator !== 'undefined' && navigator.language.startsWith('en')) return 'en'
  return DEFAULT_LOCALE
}

/**
 * Preferencias del usuario: tema, idioma y sistema de unidades.
 * Se persisten en localStorage y se aplican al DOM/i18n en cuanto cambian.
 */
export const useSettingsStore = defineStore('settings', () => {
  const theme = ref<ThemeMode>(initialTheme())
  const locale = ref<Locale>(initialLocale())
  const units = ref<UnitSystem>(readEnum<UnitSystem>(UNITS_KEY, UNIT_SYSTEMS, 'metric'))

  function applyTheme(mode: ThemeMode): void {
    document.documentElement.dataset.theme = mode
  }

  watch(theme, (mode) => {
    applyTheme(mode)
    writeSetting(THEME_KEY, mode)
  })

  watch(
    locale,
    (value) => {
      applyLocale(value)
      writeSetting(LOCALE_KEY, value)
    },
    { immediate: true },
  )

  watch(units, (value) => writeSetting(UNITS_KEY, value))

  // Aplica el tema ya al crear el store (index.html también lo hace antes del
  // primer pintado, pero el store es la fuente de verdad en runtime).
  applyTheme(theme.value)

  function toggleTheme(): void {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  function setTheme(mode: ThemeMode): void {
    theme.value = mode
  }

  function setUnits(system: UnitSystem): void {
    units.value = system
  }

  /** Cambia el idioma: actualiza el ref → el watch aplica i18n + persiste. */
  function setLocale(value: Locale): void {
    locale.value = value
  }

  return { theme, locale, units, toggleTheme, setTheme, setLocale, setUnits }
})
