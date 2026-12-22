import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { backendConfigured } from './session'

/**
 * Inicialización de Firebase (backend · fase 1 del plan privado).
 *
 * La configuración viaja en `VITE_FB_*` (`.env.local`, gitignored — ver
 * `.env.example`). **Sin configuración la app sigue funcionando igual que
 * siempre**: `getFirebase()` devuelve `null`, la zona privada enseña
 * «backend sin configurar» y todo lo demás vive en local como hasta hoy.
 *
 * `backendConfigured` vive en `session.ts` (sin SDK) para que la primera
 * carga no arrastre `firebase/app`; aquí se reexporta para no romper a
 * quien ya la importaba de aquí.
 *
 * No se usa Analytics (ni cookies ni medida de terceros: el `measurementId`
 * del proyecto se queda sin usar a propósito).
 */
export { backendConfigured }

let app: FirebaseApp | null = null

/** App de Firebase inicializada (una sola vez) o `null` si no hay config. */
export function getFirebase(): FirebaseApp | null {
  if (!backendConfigured()) return null
  if (app) return app
  // si otra pieza ya la inicializó (HMR, doble montaje), se reutiliza
  const existente = getApps()[0]
  app =
    existente ??
    initializeApp({
      apiKey: import.meta.env.VITE_FB_API_KEY,
      authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FB_PROJECT_ID,
      appId: import.meta.env.VITE_FB_APP_ID,
    })
  return app
}
