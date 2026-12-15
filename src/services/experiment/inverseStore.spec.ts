// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { ANALYSIS_INITIAL } from '../analysis/schema'
import { encodeExperiment } from './codec'
import { solveInverse } from './inverse'
import { EXPERIMENT_VERSION } from './schema'
import {
  INVERSE_KEY,
  parseInverse,
  readInverse,
  savedExperiment,
  stableJson,
  writeInverse,
} from './inverseStore'

/** Snapshot de verdad: una búsqueda real sobre la ficha de referencia. */
function snapshot() {
  const base = { ...ANALYSIS_INITIAL, montaje: { ...ANALYSIS_INITIAL.montaje } }
  return {
    at: '2026-12-15T10:00:00.000Z',
    input: encodeExperiment({ v: EXPERIMENT_VERSION, base, weights: [] }),
    targets: { sw: 330 },
    solutions: solveInverse(base, { sw: 330 }),
  }
}

describe('inverseStore', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('guarda y recupera la última búsqueda con sus soluciones', () => {
    const saved = snapshot()
    expect(saved.solutions.length).toBeGreaterThan(0)

    writeInverse(saved)
    const back = readInverse()

    expect(back).not.toBeNull()
    expect(back?.at).toBe(saved.at)
    expect(back?.targets).toEqual({ sw: 330 })
    expect(back?.solutions).toEqual(saved.solutions)
    // la escena vuelve validada por el codec de la app
    expect(savedExperiment(back!)).not.toBeNull()
  })

  it('devuelve null si no hay nada o si el snapshot está roto', () => {
    expect(readInverse()).toBeNull()

    localStorage.setItem(INVERSE_KEY, '')
    expect(readInverse()).toBeNull()

    // no es JSON
    expect(parseInverse('{esto no es json')).toBeNull()
    // le falta la escena
    expect(parseInverse(JSON.stringify({ at: '2026-12-15T10:00:00.000Z' }))).toBeNull()
    // la escena no es un experimento de la app
    expect(
      parseInverse(JSON.stringify({ at: '2026-12-15T10:00:00.000Z', input: 'payload-inventado' })),
    ).toBeNull()
    // soluciones sin forma de lista o con una solución incompleta
    const base = {
      at: '2026-12-15T10:00:00.000Z',
      input: encodeExperiment({ v: EXPERIMENT_VERSION, base: ANALYSIS_INITIAL, weights: [] }),
      targets: { sw: 330 },
    }
    expect(parseInverse(JSON.stringify({ ...base, solutions: 'nada' }))).toBeNull()
    expect(parseInverse(JSON.stringify({ ...base, solutions: [{ id: 1 }] }))).toBeNull()
  })

  it('un snapshot que pasa por el parser es siempre un snapshot que se puede leer', () => {
    writeInverse(snapshot())
    const raw = localStorage.getItem(INVERSE_KEY) ?? ''
    expect(parseInverse(raw)).not.toBeNull()
  })

  it('stableJson ignora el orden de las claves pero no el de las listas', () => {
    expect(stableJson({ a: 1, b: 2 })).toBe(stableJson({ b: 2, a: 1 }))
    expect(stableJson([1, 2])).not.toBe(stableJson([2, 1]))
    expect(stableJson({ a: [1, { c: 3, d: 4 }] })).toBe(stableJson({ a: [1, { d: 4, c: 3 }] }))
  })
})
