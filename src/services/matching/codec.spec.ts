import { describe, expect, it } from 'vitest'
import { packJson } from '@/services/codec'
import { decodeMatching, encodeMatching, matchingPayloadFromSearch, matchingUrl } from './codec'
import { defaultConfig } from './matchingStore'
import type { MatchingSaved, SavedConfig, SavedRacquet } from './matchingStore'

/**
 * El informe de `/igualacion` en su URL (T9): el QR y «Copiar enlace»
 * abren la pantalla con el lote y la configuración tal y como se
 * compartieron. Además del envoltorio común, el payload adelgaza: config
 * por omisión y números redondeados.
 */

const RAQUETA: SavedRacquet = {
  id: 'r1',
  name: 'Babolat Pure Drive',
  weightG: 300,
  balanceCm: 32.5,
  sw: 286.2,
  tw: 6.5,
  excluded: false,
  pins: [{ massG: 3, xCm: 67 }],
}

function snapshot(config: Partial<SavedConfig> = {}): MatchingSaved {
  return {
    at: '2026-12-17T10:00:00.000Z',
    racquets: [RAQUETA, { ...RAQUETA, id: 'r2', name: 'Wilson Blade' }],
    config: { ...defaultConfig(), ...config },
  }
}

describe('matching/codec — ida y vuelta', () => {
  it('el snapshot entero sobrevive: lote, masa fija y configuración', () => {
    const snap = snapshot({ mode: 'live', pro: true, bannedZones: ['handle'] })
    expect(decodeMatching(encodeMatching(snap))).toEqual(snap)
  })

  it('los defaults del config no viajan y al llegar se rellenan', () => {
    const snap = snapshot() // todo por defecto
    const payload = encodeMatching(snap)
    const vuelta = decodeMatching(payload)
    expect(vuelta).not.toBeNull()
    expect(vuelta?.config).toEqual(defaultConfig())
    // y el payload con todo por defecto es más corto que el de un config
    // con cambios (que sí tiene que llevarlos)
    const conCambios = encodeMatching(snapshot({ pro: true, mode: 'live', stepG: 0.5 }))
    expect(payload.length).toBeLessThan(conCambios.length)
  })

  it('los números se redondean: no viajan restos de coma flotante', () => {
    const snap = snapshot()
    // se sustituye, no se muta: `RAQUETA` es compartida por todo el fichero
    snap.racquets[0] = {
      ...RAQUETA,
      balanceCm: 31.999999999999996,
      weightG: 300.00000000000006,
    }
    const vuelta = decodeMatching(encodeMatching(snap))
    expect(vuelta?.racquets[0]?.balanceCm).toBe(32)
    expect(vuelta?.racquets[0]?.weightG).toBe(300)
  })

  it('el payload es más corto que el JSON crudo del snapshot', () => {
    const snap = snapshot({ mode: 'live', pro: true, limitSw: 300 })
    expect(encodeMatching(snap).length).toBeLessThan(JSON.stringify(snap).length)
  })
})

describe('matching/codec — nada de lotes inventados', () => {
  it('basura o vacío devuelven null', () => {
    expect(decodeMatching('')).toBeNull()
    expect(decodeMatching('%%%basura%%%')).toBeNull()
    expect(decodeMatching('z.%%%basura%%%')).toBeNull()
  })

  it('JSON válido pero con forma ajena se rechaza', () => {
    expect(decodeMatching(packJson({ hola: 'mundo' }))).toBeNull()
    expect(decodeMatching(packJson({ at: 'no-es-fecha', racquets: [], config: {} }))).toBeNull()
  })

  it('payload gigante se ignora (no se gasta CPU en basura)', () => {
    expect(decodeMatching('z.' + 'a'.repeat(9000))).toBeNull()
  })
})

describe('matching/codec — URL', () => {
  it('la URL lleva el payload en el parámetro m', () => {
    const snap = snapshot()
    const url = matchingUrl(snap, 'https://swinglabtennis.netlify.app')
    expect(url.startsWith('https://swinglabtennis.netlify.app/igualacion?m=z.')).toBe(true)
    const payload = matchingPayloadFromSearch(new URL(url).search)
    expect(payload).not.toBeNull()
    expect(decodeMatching(payload!)).toEqual(snap)
  })

  it('una URL sin m no da payload', () => {
    expect(matchingPayloadFromSearch('')).toBeNull()
    expect(matchingPayloadFromSearch('?otra=1')).toBeNull()
  })
})
