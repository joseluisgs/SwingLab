import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'

/**
 * Inicialización de Firebase (backend · fase 1 del plan privado).
 *
 * La configuración viaja en `VITE_FB_*` (`.env.local`, gitignored — ver
 * `.env.example`). **Sin configuración la app sigue funcionando igual que
 * siempre**: `getFirebase()` devuelve `null`, la zona privada enseña
 * «backend sin configurar» y todo lo demás vive en local como hasta hoy.
 *
 * No se usa Analytics (ni cookies ni medida de terceros: el `measurementId`
 * del proyecto se queda sin usar a propósito).
 */
let app: FirebaseApp | null = null

/** ¿Hay configuración de backend en este entorno? */
export function backendConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FB_API_KEY &&
    import.meta.env.VITE_FB_PROJECT_ID &&
    import.meta.env.VITE_FB_APP_ID,
  )
}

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
