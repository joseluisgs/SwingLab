// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  MATCHING_KEY,
  MATCHING_SAVED_KEY,
  loadSavedMatching,
  parseMatching,
  readMatching,
  readSavedMatching,
  removeSavedMatching,
  saveNamedMatching,
  writeMatching,
} from './matchingStore'
import type { MatchingSaved, SavedRacquet } from './matchingStore'

/**
 * Persistencia de `/igualacion`: el lote tiene que volver entero al
 * recargar, y un payload ajeno o roto se rechaza entero (FR-1.5).
 */

/** Ficha mínima: peso y balance, que es lo que la pantalla exige. */
const RAQUETA: SavedRacquet = {
  id: 'r1',
  name: 'Babolat Pure Drive',
  weightG: 300,
  balanceCm: 32.5,
  excluded: false,
}

/** Snapshot con la forma exacta que escribe la pantalla. */
function snapshot(racquets: SavedRacquet[]): MatchingSaved {
  return {
    at: '2026-12-16T10:00:00.000Z',
    racquets,
    config: {
      mode: 'none',
      targetMode: 'auto',
      referenceId: '',
      manualBalanceCm: null,
      manualSw: null,
      manualTw: null,
      preset: 'advanced',
      igualacion: 'exacta',
      tolWeightG: 0,
      tolBalanceMm: 6,
      tolSw: 5,
      tolTw: 3,
      stepG: 0.1,
      pro: false,
      bannedZones: [],
      limitWeightG: null,
      limitBalanceCm: null,
      limitSw: null,
      limitTw: null,
      planOrder: 'polar',
    },
  }
}

describe('matchingStore', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it('lee un lote con raquetas sin swingweight ni twistweight', () => {
    // `JSON.stringify` borra las claves con `undefined` y otras copias las
    // traen en `null`: antes no las aceptaba el parser y el lote entero se
    // perdía al recargar.
    const sinTw = { ...RAQUETA, tw: null } as unknown as SavedRacquet
    const raw = JSON.stringify(snapshot([sinTw, { ...RAQUETA, id: 'r2', sw: 318 }]))
    const leido = parseMatching(raw)
    expect(leido).not.toBeNull()
    const lot = leido?.racquets ?? []
    expect(lot).toHaveLength(2)
    expect(lot.map((r) => [r.sw, r.tw])).toEqual([
      [undefined, undefined],
      [318, undefined],
    ])
  })

  it('ida y vuelta: lo que se guarda se vuelve a leer igual', () => {
    const guardado = snapshot([{ ...RAQUETA, sw: 318, tw: 214 }])
    writeMatching(guardado)
    expect(localStorage.getItem(MATCHING_KEY)).toContain('Pure Drive')
    expect(readMatching()?.racquets).toEqual(guardado.racquets)
  })

  it('rechaza un lote con un dato que no es número', () => {
    const roto = snapshot([{ ...RAQUETA, weightG: '300' as unknown as number }])
    expect(parseMatching(JSON.stringify(roto))).toBeNull()
    expect(parseMatching('{"at":"no es fecha"}')).toBeNull()
    expect(parseMatching('')).toBeNull()
  })

  it('rechaza una configuración con valores fuera de catálogo', () => {
    const mala = snapshot([RAQUETA])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(mala.config as any).mode = 'a lo loco'
    expect(parseMatching(JSON.stringify(mala))).toBeNull()
  })

  it('migra el modo antiguo «stepped» a «live» sin perder el lote', () => {
    const viejo = snapshot([RAQUETA])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(viejo.config as any).mode = 'stepped'
    const leido = parseMatching(JSON.stringify(viejo))
    expect(leido).not.toBeNull()
    expect(leido?.config.mode).toBe('live')
    expect(leido?.racquets).toHaveLength(1)
  })

  it('las zonas vetadas van y vuelven en el snapshot', () => {
    const con = snapshot([RAQUETA])
    con.config.bannedZones = ['throat', 'head']
    expect(parseMatching(JSON.stringify(con))?.config.bannedZones).toEqual(['throat', 'head'])
  })

  it('rechaza una zona que el motor no conoce', () => {
    const mala = snapshot([RAQUETA])
    mala.config.bannedZones = ['cuello'] as unknown as []
    expect(parseMatching(JSON.stringify(mala))).toBeNull()
  })

  it('un snapshot antiguo, sin zonas vetadas, se lee con la lista vacía', () => {
    const viejo = JSON.parse(JSON.stringify(snapshot([RAQUETA]))) as {
      config: Record<string, unknown>
    }
    delete viejo.config.bannedZones
    expect(parseMatching(JSON.stringify(viejo))?.config.bannedZones).toEqual([])
  })

  it('la masa fija va y vuelve en el snapshot', () => {
    const con = snapshot([{ ...RAQUETA, pins: [{ massG: 5, xCm: 67 }] }])
    const leido = parseMatching(JSON.stringify(con))
    expect(leido?.racquets[0]?.pins).toEqual([{ massG: 5, xCm: 67 }])
  })

  it('rechaza una masa fija sin masa o sin posición', () => {
    const mala = snapshot([{ ...RAQUETA, pins: [{ massG: '5' as unknown as number, xCm: 67 }] }])
    expect(parseMatching(JSON.stringify(mala))).toBeNull()
    const sinPos = snapshot([{ ...RAQUETA, pins: [{ massG: 5 }] as unknown as [] }])
    expect(parseMatching(JSON.stringify(sinPos))).toBeNull()
  })
})

describe('matchingStore — guardados con nombre (T9)', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it('guarda, lista y vuelve a cargar el informe entero', () => {
    const snap = snapshot([{ ...RAQUETA, sw: 318, pins: [{ massG: 3, xCm: 67 }] }])
    const lista = saveNamedMatching('Set del sábado', snap)
    expect(lista).toHaveLength(1)
    expect(lista[0]?.name).toBe('Set del sábado')
    expect(readSavedMatching()).toHaveLength(1)
    expect(loadSavedMatching(lista[0]!)).toEqual(snap)
  })

  it('el mismo nombre reemplaza el anterior, no duplica', () => {
    saveNamedMatching('Set del sábado', snapshot([RAQUETA]))
    saveNamedMatching('Set del sábado', snapshot([{ ...RAQUETA, id: 'r9' }]))
    const lista = readSavedMatching()
    expect(lista).toHaveLength(1)
    expect(lista[0]?.payload).toContain('"r9"')
  })

  it('un nombre vacío no guarda nada', () => {
    expect(saveNamedMatching('   ', snapshot([RAQUETA]))).toEqual([])
    expect(readSavedMatching()).toEqual([])
  })

  it('una entrada corrupta se descarta al leer, la buena se queda', () => {
    const bueno = {
      id: 'b',
      name: 'Bueno',
      payload: JSON.stringify(snapshot([RAQUETA])),
      at: '2026-12-17T10:00:00.000Z',
    }
    const roto = {
      id: 'r',
      name: 'Roto',
      payload: 'esto no es un snapshot',
      at: '2026-12-17T10:00:00.000Z',
    }
    localStorage.setItem(MATCHING_SAVED_KEY, JSON.stringify([roto, bueno]))
    expect(readSavedMatching().map((i) => i.name)).toEqual(['Bueno'])
  })

  it('borrar por id no toca a los demás ni al último', () => {
    const a = saveNamedMatching('A', snapshot([RAQUETA]))
    saveNamedMatching('B', snapshot([RAQUETA]))
    const trasBorrar = removeSavedMatching(a[0]!.id)
    expect(trasBorrar.map((i) => i.name)).toEqual(['B'])
    expect(readMatching()).toBeNull() // el «último» no se toca
  })
})
