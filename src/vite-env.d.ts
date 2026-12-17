/// <reference types="vite/client" />

/**
 * Configuración del backend (Firebase · plan Spark). Los valores viven en
 * `.env.local` (gitignored) — copia `.env.example` y rellénalo. Sin
 * configuración la app funciona igual, solo sin zona privada.
 */
interface ImportMetaEnv {
  readonly VITE_FB_API_KEY?: string
  readonly VITE_FB_AUTH_DOMAIN?: string
  readonly VITE_FB_PROJECT_ID?: string
  readonly VITE_FB_APP_ID?: string
}
