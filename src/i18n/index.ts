import { createI18n } from 'vue-i18n'
import es from '@/locales/es-ES.json'
import en from '@/locales/en.json'

/** Idiomas soportados por la app (es-ES es el predeterminado, D1). */
export const SUPPORTED_LOCALES = ['es-ES', 'en'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'es-ES'

export function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

const messages = {
  'es-ES': es,
  en,
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages,
})

/** Instancia tipada para usar fuera de un componente (stores, servicios). */
export function setLocale(locale: Locale): void {
  i18n.global.locale.value = locale
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}
