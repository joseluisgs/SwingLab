// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ANALYSIS_PRESET } from '@/services/analysis/schema'
import { encodeAnalysis } from '@/services/analysis/codec'
import { useSettingsStore } from '@/stores/settings'
import { readSetting, writeSetting } from '@/services/storage/local'
import { arrancarSync, bajarConfig, subirItem, subirPendientes, subirUltimo } from './syncEngine'

/**
 * Motor de sincronización (fase 7 · validación): todo el SDK de Firebase
 * está mockeado — Firestore es un mapa en memoria y la sesión la pone el
 * test — para probar LA LÓGICA DEL MOTOR sin red ni proyecto real:
 *
 *  · subida: un artículo local llega a su colección y la cola se
 *    descuenta; sin sesión no se toca nada; `unavailable` deja el
 *    pendiente contado (chip de «esperando red») y un error de permiso
 *    lo descuenta (nunca el contador clavado);
 *  · primer arranque: lo local sube con SU id, lo que ya está en la nube
 *    no se vuelve a subir y lo que esta versión no sabe abrir no sube;
 *  · migración de claves antiguas (regresión de la fase 6: la nube
 *    «actualizada» con las secciones vacías);
 *  · bajada por `updatedAt`: el servidor solo pisa lo que es MÁS nuevo;
 *  · ajustes y últimos: config y last se cruzan también por fecha.
 *
 * Las escuchas de `onSnapshot` quedan registradas en el mock y el test
 * las dispara a mano, como si llegara un snapshot del servidor.
 */
const fb = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  sets: [] as string[],
  setError: null as { code: string } | null,
  snapshots: [] as {
    path: string
    next: (snap: unknown) => void
    err: (error: { code: string }) => void
  }[],
  closed: 0,
}))

const sesion = vi.hoisted(() => ({ uid: null as string | null }))

const cont = vi.hoisted(() => ({
  pendientes: 0,
  online: 0,
  offline: 0,
  sincronizado: 0,
}))

vi.mock('./firebase', () => ({
  // en el test SIEMPRE hay backend y configuración
  getFirebase: () => ({}),
  backendConfigured: () => true,
}))

vi.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: sesion.uid ? { uid: sesion.uid } : null }),
}))

vi.mock('firebase/firestore', () => {
  const ruta = (...partes: string[]): string => partes.filter(Boolean).join('/')
  return {
    getFirestore: () => ({}),
    initializeFirestore: () => ({}),
    persistentLocalCache: () => ({}),
    persistentMultipleTabManager: () => ({}),
    collection: (_db: unknown, ...partes: string[]) => ({ path: ruta(...partes) }),
    doc: (_db: unknown, ...partes: string[]) => ({ path: ruta(...partes) }),
    orderBy: (campo: string) => ({ campo }),
    query: (ref: { path: string }) => ref,
    getDocs: async (ref: { path: string }) => ({
      docs: [...fb.docs]
        .filter(([p]) => p.startsWith(`${ref.path}/`))
        .map(([p, data]) => ({ id: p.slice(ref.path.length + 1), data: () => data })),
    }),
    getDoc: async (ref: { path: string }) => ({
      exists: () => fb.docs.has(ref.path),
      data: () => fb.docs.get(ref.path),
    }),
    setDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
      if (fb.setError) throw fb.setError
      fb.sets.push(ref.path)
      fb.docs.set(ref.path, data)
    },
    deleteDoc: async (ref: { path: string }) => {
      void fb.docs.delete(ref.path)
    },
    onSnapshot: (
      ref: { path: string },
      _opts: unknown,
      next: (snap: unknown) => void,
      err: (error: { code: string }) => void,
    ) => {
      fb.snapshots.push({ path: ref.path, next, err })
      return () => {
        fb.closed++
      }
    },
  }
})

// el motor solo usa el estado de la sincronización: se cuenta en lugar
// de leer los refs, para no mezclar módulos (el real vive en su propio
// namespace de módulos de Vitest)
vi.mock('./sync', async () => {
  const real = await vi.importActual<typeof import('./sync')>('./sync')
  return {
    ...real,
    marcarPendiente: () => void cont.pendientes++,
    marcarConfirmado: () => void cont.pendientes--,
    marcarConexion: (estado: 'online' | 'offline') =>
      void (estado === 'online' ? cont.online++ : cont.offline++),
    marcarSincronizado: () => void cont.sincronizado++,
  }
})

/** Un artículo de análisis que ESTA versión sabe abrir. */
function articulo(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    name: `Informe ${id}`,
    payload: encodeAnalysis(ANALYSIS_PRESET),
    at: '2026-12-18T10:00:00.000Z',
    tipo: 'analisis',
    ...extra,
  }
}

function listaLocal(clave: string): Record<string, unknown>[] {
  const raw = localStorage.getItem(clave)
  return raw ? (JSON.parse(raw) as Record<string, unknown>[]) : []
}

/** Snapshot del servidor tal y como lo espera el motor (id + campos). */
function snapshot(docs: Record<string, unknown>[], desdeServidor = true): Record<string, unknown> {
  return {
    metadata: { fromCache: !desdeServidor },
    empty: docs.length === 0,
    docs: docs.map((d) => ({ id: String(d.id), data: () => d })),
  }
}

function escuchaDe(path: string): {
  next: (s: unknown) => void
  err: (e: { code: string }) => void
} {
  const s = fb.snapshots.find((x) => x.path === path)
  if (!s) throw new Error(`sin escucha de ${path}`)
  return s
}

beforeEach(() => {
  localStorage.clear()
  fb.docs.clear()
  fb.sets.length = 0
  fb.setError = null
  fb.snapshots.length = 0
  fb.closed = 0
  sesion.uid = null
  cont.pendientes = 0
  cont.online = 0
  cont.offline = 0
  cont.sincronizado = 0
  setActivePinia(createPinia())
})

describe('subida de artículos', () => {
  it('sin sesión no sube nada (la app sigue100 % local)', async () => {
    await subirItem('analisis', articulo('a1') as never)
    expect(fb.sets).toEqual([])
    expect(cont.pendientes).toBe(0)
  })

  it('con sesión el artículo llega a SU colección y la cola se descuenta', async () => {
    sesion.uid = 'u1'
    await subirItem('analisis', articulo('a1') as never)
    expect(fb.docs.has('users/u1/analisis/a1')).toBe(true)
    expect(fb.sets).toContain('users/u1/analisis/a1')
    expect(cont.pendientes).toBe(0)
    expect(cont.online).toBe(1)
  })

  it('si el servidor no responde queda PENDIENTE y marca offline', async () => {
    sesion.uid = 'u1'
    fb.setError = { code: 'unavailable' }
    await subirItem('analisis', articulo('a1') as never)
    expect(cont.pendientes).toBe(1)
    expect(cont.offline).toBe(1)
    expect(fb.sets).toEqual([])
  })

  it('un error de permiso se descuenta (contador nunca clavado)', async () => {
    sesion.uid = 'u1'
    fb.setError = { code: 'permission-denied' }
    await subirItem('analisis', articulo('a1') as never)
    expect(cont.pendientes).toBe(0)
    expect(fb.sets).toEqual([])
  })
})

describe('primer arranque: subirPendientes', () => {
  beforeEach(() => {
    sesion.uid = 'u1'
  })

  it('lo local que no está en la nube se sube con SU id', async () => {
    localStorage.setItem('swinglab.analysis.saved', JSON.stringify([articulo('a1')]))
    await subirPendientes()
    expect(fb.docs.has('users/u1/analisis/a1')).toBe(true)
  })

  it('lo que ya está en la nube no se vuelve a subir', async () => {
    fb.docs.set('users/u1/analisis/a1', articulo('a1'))
    localStorage.setItem('swinglab.analysis.saved', JSON.stringify([articulo('a1')]))
    await subirPendientes()
    expect(fb.sets).not.toContain('users/u1/analisis/a1')
  })

  it('un artículo que esta versión no sabe abrir no sube', async () => {
    localStorage.setItem(
      'swinglab.analysis.saved',
      JSON.stringify([{ ...articulo('a1'), payload: 'roto' }]),
    )
    await subirPendientes()
    expect(fb.sets).toEqual([])
  })

  it('las claves antiguas se fusionan en las reales (regresión fase 6)', async () => {
    // la fase 4–5 escribía sin prefijo: eso dejaba la nube «actualizada»
    // y las secciones vacías, porque las vistas leen las claves reales
    localStorage.setItem('analisis', JSON.stringify([articulo('a1')]))
    await subirPendientes()
    expect(listaLocal('swinglab.analysis.saved').map((i) => i.id)).toEqual(['a1'])
    expect(localStorage.getItem('analisis')).toBeNull()
    expect(fb.docs.has('users/u1/analisis/a1')).toBe(true)
  })
})

describe('bajada de la nube (onSnapshot)', () => {
  beforeEach(() => {
    sesion.uid = 'u1'
  })

  it('un artículo del servidor entra en la lista local', () => {
    arrancarSync()
    escuchaDe('users/u1/analisis').next(snapshot([articulo('a1')]))
    expect(listaLocal('swinglab.analysis.saved').map((i) => i.id)).toEqual(['a1'])
    expect(cont.sincronizado).toBe(1)
  })

  it('lo local MÁS nuevo no lo pisa el servidor', () => {
    localStorage.setItem(
      'swinglab.analysis.saved',
      JSON.stringify([articulo('a1', { name: 'Mío', updatedAt: '2026-12-18T12:00:00.000Z' })]),
    )
    arrancarSync()
    escuchaDe('users/u1/analisis').next(
      snapshot([articulo('a1', { name: 'Nube', updatedAt: '2026-12-18T11:00:00.000Z' })]),
    )
    expect(listaLocal('swinglab.analysis.saved')[0]?.name).toBe('Mío')
  })

  it('si el SERVIDOR es más nuevo, se actualiza', () => {
    localStorage.setItem(
      'swinglab.analysis.saved',
      JSON.stringify([articulo('a1', { name: 'Mío', updatedAt: '2026-12-18T11:00:00.000Z' })]),
    )
    arrancarSync()
    escuchaDe('users/u1/analisis').next(
      snapshot([articulo('a1', { name: 'Nube', updatedAt: '2026-12-18T12:00:00.000Z' })]),
    )
    expect(listaLocal('swinglab.analysis.saved')[0]?.name).toBe('Nube')
  })

  it('un documento que no abre se ignora (sigue en la nube, no en la lista)', () => {
    arrancarSync()
    escuchaDe('users/u1/analisis').next(snapshot([articulo('a1', { name: '' })]))
    expect(listaLocal('swinglab.analysis.saved')).toEqual([])
  })

  it('el error `unavailable` del servidor marca offline', () => {
    arrancarSync()
    escuchaDe('users/u1/analisis').err({ code: 'unavailable' })
    expect(cont.offline).toBe(1)
  })

  it('sin sesión no se suscribe a nada', () => {
    sesion.uid = null
    arrancarSync()
    expect(fb.snapshots).toEqual([])
  })

  it('el cierre cancela TODAS las escuchas (4 colecciones + últimos)', () => {
    const cerrar = arrancarSync()
    expect(fb.snapshots).toHaveLength(5)
    cerrar()
    expect(fb.closed).toBe(5)
  })
})

describe('ajustes y últimos', () => {
  beforeEach(() => {
    sesion.uid = 'u1'
  })

  it('con la nube vacía sube LA NUESTRA (primer arranque)', async () => {
    await bajarConfig()
    const cfg = fb.docs.get('users/u1/config/main')
    expect(cfg).toBeDefined()
    expect(cfg?.units).toBe(useSettingsStore().units)
    expect(typeof cfg?.updatedAt).toBe('string')
  })

  it('la config MÁS NUEVA de la nube se aplica al store', async () => {
    fb.docs.set('users/u1/config/main', {
      units: 'imperial',
      updatedAt: '2026-12-18T10:00:00.000Z',
    })
    await bajarConfig()
    expect(useSettingsStore().units).toBe('imperial')
  })

  it('una config local MÁS NUEVA no la pisa la nube', async () => {
    writeSetting('swinglab.sync.configAt', '2026-12-19T10:00:00.000Z')
    fb.docs.set('users/u1/config/main', {
      units: 'imperial',
      updatedAt: '2026-12-18T10:00:00.000Z',
    })
    await bajarConfig()
    expect(useSettingsStore().units).toBe('metric')
  })

  it('subirUltimo escribe el último de la vista y apunta su momento', async () => {
    await subirUltimo('analysis', 'PAYLOAD')
    expect(fb.docs.get('users/u1/last/analysis')?.payload).toBe('PAYLOAD')
    expect(readSetting('swinglab.sync.lastAt.analysis')).toBeTruthy()
  })

  it('un último del servidor MÁS NUEVO baja al local', () => {
    arrancarSync()
    escuchaDe('users/u1/last').next(
      snapshot([
        { id: 'analysis', payload: 'DEL SERVIDOR', updatedAt: '2026-12-18T10:00:00.000Z' },
      ]),
    )
    expect(localStorage.getItem('swinglab.analysis.last')).toBe('DEL SERVIDOR')
  })

  it('un último del servidor más VIEJO no toca el nuestro', () => {
    localStorage.setItem('swinglab.analysis.last', 'MÍO')
    writeSetting('swinglab.sync.lastAt.analysis', '2026-12-19T10:00:00.000Z')
    arrancarSync()
    escuchaDe('users/u1/last').next(
      snapshot([{ id: 'analysis', payload: 'NUEVO', updatedAt: '2026-12-18T10:00:00.000Z' }]),
    )
    expect(localStorage.getItem('swinglab.analysis.last')).toBe('MÍO')
  })
})
