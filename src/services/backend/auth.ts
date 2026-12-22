import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
  type Auth,
} from 'firebase/auth'
import { getFirebase } from './firebase'
import { authReady, authUser } from './session'

// las refs de sesión, la bandera de configuración y el traductor de
// errores viven en `session.ts`, que no lleva SDK: aquí se reexportan
// para no romper a quien los importaba de este módulo
export { authErrorKey, backendConfigured } from './session'
export { authReady, authUser }

/**
 * Sesión de Firebase (backend · fase 1): email+contraseña y Google.
 *
 * Este módulo es el único que toca el SDK, y por eso **no entra en la
 * primera carga**: `App.vue` lo importa con import perezoso y solo si
 * hay backend configurado. `authUser` es la única fuente de verdad de
 * la sesión: null mientras no haya backend configurado o nadie dentro.
 * Todas las operaciones lanzan el error de Firebase tal cual; para la
 * UI está `authErrorKey` que lo traduce a una clave i18n
 * (`backend.err.*`).
 */

/** Cierra los listeners de sincronización al cerrar sesión (fase 4). */
let escuchando = false
let pararSync: (() => void) | null = null

/**
 * Empieza a escuchar el estado de la sesión (una sola vez). Sin backend
 * configurado no hace nada: la app vive en local como siempre.
 *
 * Al entrar en una cuenta arranca el motor de sincronización (import
 * **perezoso**: Firestore solo entra en el bundle cuando hay sesión) y al
 * salir se cierra.
 */
export function startAuthWatching(): void {
  const fb = getFirebase()
  if (!fb || escuchando) return
  escuchando = true
  onAuthStateChanged(getAuth(fb), (user) => {
    authUser.value = user
    authReady.value = true
    if (user) {
      void import('./syncEngine')
        .then((m) => {
          // puede haber cambiado de cuenta entre medias
          pararSync?.()
          pararSync = m.arrancarSync()
        })
        .catch(() => {
          /* sin backend: la app sigue en local */
        })
    } else {
      pararSync?.()
      pararSync = null
    }
  })
}

function authOrNull(): Auth | null {
  const fb = getFirebase()
  return fb ? getAuth(fb) : null
}

/** Cuenta nueva con email y contraseña. */
export async function signUpEmail(email: string, password: string): Promise<void> {
  const a = authOrNull()
  if (!a) throw new Error('backend/not-configured')
  await createUserWithEmailAndPassword(a, email.trim(), password)
}

/** Entrar con email y contraseña. */
export async function signInEmail(email: string, password: string): Promise<void> {
  const a = authOrNull()
  if (!a) throw new Error('backend/not-configured')
  await signInWithEmailAndPassword(a, email.trim(), password)
}

/** Entrar con Google (popup; si el navegador lo bloquea, el código lo dice). */
export async function signInGoogle(): Promise<void> {
  const a = authOrNull()
  if (!a) throw new Error('backend/not-configured')
  await signInWithPopup(a, new GoogleAuthProvider())
}

/** Cerrar sesión (lo local no se borra: la app sigue en modo local). */
export async function signOutSession(): Promise<void> {
  const a = authOrNull()
  if (!a) throw new Error('backend/not-configured')
  await firebaseSignOut(a)
}

/** Enviar el email de «he olvidado la contraseña». */
export async function sendResetEmail(email: string): Promise<void> {
  const a = authOrNull()
  if (!a) throw new Error('backend/not-configured')
  await sendPasswordResetEmail(a, email.trim())
}

/** Cambiar la contraseña del usuario de la sesión. */
export async function changePassword(newPassword: string): Promise<void> {
  const user = authUser.value
  if (!user) throw new Error('auth/no-user')
  await updatePassword(user, newPassword)
}
