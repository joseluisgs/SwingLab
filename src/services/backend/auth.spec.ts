import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  authErrorKey,
  authReady,
  authUser,
  changePassword,
  signInEmail,
  signUpEmail,
  startAuthWatching,
} from './auth'

/**
 * Sesión (fase 7 · validación): el SDK de Firebase está mockeado para
 * probar el comportamiento del módulo SIN proyecto real:
 *
 *  · los errores del SDK se propagan tal cual y `authErrorKey` los
 *    traduce a una clave i18n — nunca se enseña un código crudo;
 *  · sin backend configurado nada intenta conectar (la app vive en
 *    local) y se lanza `backend/not-configured` traducible;
 *  · `startAuthWatching` escucha una sola vez, pinta `authUser` /
 *    `authReady` y arranca (o para) el motor de sincronización.
 */
const sdk = vi.hoisted(() => ({
  error: null as { code: string } | null,
  emails: [] as string[],
  listeners: [] as Array<(user: unknown) => void>,
  escuchas: 0,
}))

const motor = vi.hoisted(() => ({ arranques: 0, paradas: 0 }))

const conf = vi.hoisted(() => ({ backend: true }))

vi.mock('./firebase', () => ({
  getFirebase: () => (conf.backend ? ({} as unknown) : null),
  backendConfigured: () => conf.backend,
}))

vi.mock('firebase/auth', () => {
  class GoogleAuthProvider {}
  const siFalla = async (): Promise<void> => {
    if (sdk.error) throw sdk.error
  }
  return {
    getAuth: () => ({}),
    GoogleAuthProvider,
    onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
      sdk.listeners.push(cb)
      sdk.escuchas++
      return () => {}
    },
    createUserWithEmailAndPassword: async (_a: unknown, email: string) => {
      sdk.emails.push(email)
      await siFalla()
    },
    signInWithEmailAndPassword: async (_a: unknown, email: string) => {
      sdk.emails.push(email)
      await siFalla()
    },
    signInWithPopup: siFalla,
    signOut: siFalla,
    sendPasswordResetEmail: siFalla,
    updatePassword: siFalla,
  }
})

// el motor se importa en perezoso al entrar sesión: aquí solo importa
// que se arranca y que se para
vi.mock('./syncEngine', () => ({
  arrancarSync: () => {
    motor.arranques++
    return () => void motor.paradas++
  },
}))

beforeEach(() => {
  sdk.error = null
  sdk.emails.length = 0
  sdk.listeners.length = 0
  sdk.escuchas = 0
  motor.arranques = 0
  motor.paradas = 0
  conf.backend = true
  authUser.value = null
  authReady.value = false
})

describe('authErrorKey: error de Firebase → clave i18n', () => {
  it('traduce los códigos conocidos', () => {
    const casos: Record<string, string> = {
      'auth/invalid-email': 'backend.err.invalidEmail',
      'auth/email-already-in-use': 'backend.err.emailInUse',
      'auth/weak-password': 'backend.err.weakPassword',
      'auth/invalid-credential': 'backend.err.badCredentials',
      'auth/wrong-password': 'backend.err.badCredentials',
      'auth/user-not-found': 'backend.err.badCredentials',
      'auth/popup-closed-by-user': 'backend.err.popupClosed',
      'auth/popup-blocked': 'backend.err.popupBlocked',
      'auth/network-request-failed': 'backend.err.network',
      'auth/too-many-requests': 'backend.err.tooMany',
      'auth/requires-recent-login': 'backend.err.recentLogin',
      'backend/not-configured': 'backend.notConfigured',
      'auth/no-user': 'backend.err.noUser',
    }
    for (const [codigo, clave] of Object.entries(casos)) {
      expect(authErrorKey({ code: codigo })).toBe(clave)
    }
  })

  it('lo no reconocido (y lo sin código) cae en la genérica', () => {
    expect(authErrorKey({ code: 'auth/algo-raro' })).toBe('backend.err.generic')
    expect(authErrorKey(new Error('boom'))).toBe('backend.err.generic')
    expect(authErrorKey('texto')).toBe('backend.err.generic')
    expect(authErrorKey(null)).toBe('backend.err.generic')
  })
})

describe('errores simulados del SDK', () => {
  it('las credenciales malas se propagan y se traducen', async () => {
    sdk.error = { code: 'auth/invalid-credential' }
    const error = await signInEmail('a@b.com', 'pass1234').catch((e: unknown) => e)
    expect(authErrorKey(error)).toBe('backend.err.badCredentials')
  })

  it('la contraseña débil al crear cuenta se traduce', async () => {
    sdk.error = { code: 'auth/weak-password' }
    const error = await signUpEmail('a@b.com', '123').catch((e: unknown) => e)
    expect(authErrorKey(error)).toBe('backend.err.weakPassword')
  })

  it('el email se limpia de espacios antes de mandarlo', async () => {
    await signInEmail('  a@b.com  ', 'pass1234')
    expect(sdk.emails).toEqual(['a@b.com'])
  })

  it('sin backend configurado no se intenta conectar', async () => {
    conf.backend = false
    const error = await signInEmail('a@b.com', 'pass1234').catch((e: unknown) => e)
    expect(authErrorKey(error)).toBe('backend.notConfigured')
    expect(sdk.emails).toEqual([])
  })

  it('cambiar contraseña sin sesión no toca el SDK', async () => {
    const error = await changePassword('nueva123').catch((e: unknown) => e)
    expect(authErrorKey(error)).toBe('backend.err.noUser')
    expect(sdk.escuchas).toBe(0)
  })
})

describe('startAuthWatching', () => {
  it('sin backend no escucha nada (la app vive en local)', () => {
    conf.backend = false
    startAuthWatching()
    expect(sdk.escuchas).toBe(0)
    expect(authReady.value).toBe(false)
  })

  it('con sesión pinta la escucha y arranca el motor; al salir lo para', async () => {
    startAuthWatching()
    expect(sdk.escuchas).toBe(1)
    expect(authReady.value).toBe(false)

    // Firebase confirma un usuario dentro
    sdk.listeners[0]?.({ uid: 'u1', email: 'a@b.com' })
    expect(authUser.value).toEqual({ uid: 'u1', email: 'a@b.com' })
    expect(authReady.value).toBe(true)
    await vi.waitFor(() => expect(motor.arranques).toBe(1))

    // y al salir cierra sus escuchas
    sdk.listeners[0]?.(null)
    expect(authUser.value).toBeNull()
    expect(motor.paradas).toBe(1)

    // una sola escucha por app (guarda `escuchando`)
    startAuthWatching()
    expect(sdk.escuchas).toBe(1)
  })
})
