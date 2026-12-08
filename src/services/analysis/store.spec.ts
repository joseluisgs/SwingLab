import { beforeEach, describe, expect, it } from 'vitest'
import { ANALYSIS_INITIAL, ANALYSIS_PRESET, type AnalysisInput } from './schema'
import {
  LAST_KEY,
  SAVED_KEY,
  loadSaved,
  readLast,
  readSaved,
  removeSaved,
  saveNamed,
  writeLast,
} from './store'

/**
 * Guardados en `localStorage`: último informe + lista «salvar como».
 * Se usa un almacén falso para no depender del entorno del test.
 */
const mem = new Map<string, string>()

const fakeStorage = {
  getItem: (key: string) => mem.get(key) ?? null,
  setItem: (key: string, value: string) => void mem.set(key, value),
  removeItem: (key: string) => void mem.delete(key),
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size
  },
}

beforeEach(() => {
  mem.clear()
  Object.defineProperty(globalThis, 'localStorage', {
    value: fakeStorage,
    configurable: true,
    writable: true,
  })
})

const inicial: AnalysisInput = { ...ANALYSIS_INITIAL, given: ['weightG'] }

describe('último informe', () => {
  it('guarda y recupera sin perder nada', () => {
    writeLast(ANALYSIS_PRESET)
    expect(readLast()).toEqual(ANALYSIS_PRESET)
  })

  it('sin nada guardado devuelve null', () => {
    expect(readLast()).toBeNull()
    expect(mem.has(LAST_KEY)).toBe(false)
  })

  it('un contenido corrupto se ignora en vez de reventar', () => {
    mem.set(LAST_KEY, '%%%basura%%%')
    expect(readLast()).toBeNull()
  })

  it('un payload de otra versión se ignora', () => {
    mem.set(LAST_KEY, JSON.stringify({ ...ANALYSIS_PRESET, v: 99 }))
    expect(readLast()).toBeNull()
  })
})

describe('salvar como', () => {
  it('guarda con el nombre que se le dé', () => {
    const list = saveNamed('mi ezone', inicial)
    expect(list).toHaveLength(1)
    expect(list[0]!.name).toBe('mi ezone')
    expect(readSaved()).toEqual(list)
  })

  it('el guardado se puede recuperar entero', () => {
    saveNamed('la de club', ANALYSIS_PRESET)
    const item = readSaved()[0]!
    expect(loadSaved(item)).toEqual(ANALYSIS_PRESET)
  })

  it('sin nombre usa el alias o los datos como título', () => {
    expect(saveNamed('   ', inicial)[0]!.name).toBe('300 g · 320 mm')
    expect(saveNamed('', { ...inicial, alias: 'mi raqueta' })[0]!.name).toBe('mi raqueta')
  })

  it('un nombre repetido reemplaza, no duplica', () => {
    saveNamed('club', { ...inicial, weightG: 300 })
    const list = saveNamed('club', { ...inicial, weightG: 310 })
    expect(list).toHaveLength(1)
    expect(loadSaved(list[0]!)!.weightG).toBe(310)
  })

  it('varios guardados conviven y se borran por id', () => {
    saveNamed('una', inicial)
    saveNamed('dos', ANALYSIS_PRESET)
    expect(readSaved()).toHaveLength(2)

    const first = readSaved()[0]!
    const after = removeSaved(first.id)
    expect(after).toHaveLength(1)
    expect(readSaved()[0]!.name).not.toBe(first.name)
  })

  it('una lista rota se limpia, no revienta', () => {
    mem.set(SAVED_KEY, 'no es json')
    expect(readSaved()).toEqual([])

    mem.set(SAVED_KEY, JSON.stringify([{ id: 1 }, null, { id: 'x', name: 'y', payload: 'zzz' }]))
    expect(readSaved()).toEqual([])
  })
})
