import { ref } from 'vue'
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
  type User,
} from 'firebase/auth'
import { getFirebase } from './firebase'

/**
 * Sesión de Firebase (backend · fase 1): email+contraseña y Google.
 *
 * `authUser` es la única fuente de verdad de la sesión: null mientras no
 * haya backend configurado o nadie dentro. Todas las operaciones lanzan el
 * error de Firebase tal cual; para la UI está `authErrorKey` que lo
 * traduce a una clave i18n (`backend.err.*`).
 */
export const authUser = ref<User | null>(null)

/** true en cuanto Firebase confirma el estado (para no parpadear el login). */
export const authReady = ref(false)

let escuchando = false

/** Cierra los listeners de sincronización al cerrar sesión (fase 4). */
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

/**
 * Error de Firebase → clave i18n `backend.err.*`. Lo que no se reconoce
 * cae en la genérica: nunca se enseña un código crudo en pantalla.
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
