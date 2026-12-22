import { ref } from 'vue'
import type { User } from 'firebase/auth'

/**
 * Estado de la sesión SIN el SDK de Firebase (backend · fase 1).
 *
 * `App.vue` entra en la **primera carga**, así que aquí solo va lo que
 * hace falta para pintar: las refs de sesión, la bandera de
 * configuración y el traductor de errores. El SDK (`firebase/app` y
 * `firebase/auth`, ~640 kB de fuentes) vive en `auth.ts` y entra con
 * import perezoso desde `App.vue`, y **solo si hay backend
 * configurado**: sin configuración —la realidad desplegada en Netlify—
 * no se descarga ni una línea y la app sigue viva en local.
 */
export const authUser = ref<User | null>(null)

/** true en cuanto Firebase confirma el estado (para no parpadear el login). */
export const authReady = ref(false)

/** ¿Hay configuración de backend en este entorno? */
export function backendConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FB_API_KEY &&
    import.meta.env.VITE_FB_PROJECT_ID &&
    import.meta.env.VITE_FB_APP_ID,
  )
}

/**
 * Error de Firebase → clave i18n `backend.err.*`. Lo que no se reconoce
 * cae en la genérica: nunca se enseña un código crudo en pantalla.
 *
 * Es una función pura (sin SDK), por eso vive aquí y no en `auth.ts`.
 */
export function authErrorKey(error: unknown): string {
  // `code` es el de Firebase; los errores propios se lanzan como
  // `new Error('backend/not-configured')` y solo llevan mensaje — sin
  // este respaldo caían siempre en la genérica y la UI no traducía nada
  let code = ''
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && error.code) code = String(error.code)
    else if ('message' in error && typeof error.message === 'string') code = error.message
  }
  switch (code) {
    case 'auth/invalid-email':
      return 'backend.err.invalidEmail'
    case 'auth/email-already-in-use':
      return 'backend.err.emailInUse'
    case 'auth/weak-password':
      return 'backend.err.weakPassword'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'backend.err.badCredentials'
    case 'auth/popup-closed-by-user':
      return 'backend.err.popupClosed'
    case 'auth/popup-blocked':
      return 'backend.err.popupBlocked'
    case 'auth/network-request-failed':
      return 'backend.err.network'
    case 'auth/too-many-requests':
      return 'backend.err.tooMany'
    case 'auth/requires-recent-login':
      return 'backend.err.recentLogin'
    case 'backend/not-configured':
      return 'backend.notConfigured'
    case 'auth/no-user':
      return 'backend.err.noUser'
    default:
      return 'backend.err.generic'
  }
}
