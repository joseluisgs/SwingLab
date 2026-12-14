import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchTwuCatalog, toTwuEntry, type TwuRacquet } from './twu'

const FICHA: TwuRacquet = {
  slug: 'twu-yez100',
  pcode: 'YEZ100',
  brand: 'Yonex',
  model: 'EZONE 100',
  year: 2025,
  name: 'Yonex EZONE 100 - 2025',
  weightG: 318,
  balancePts: 4,
  balanceMm: 330.2,
  swingweight: 315,
  ra: 68,
  headSizeIn2: 100,
  lengthIn: 27,
  beamMm: 26.5,
  stringPattern: '16x19',
  mainSkip: '8T,10T',
  tension: '50-60',
  composition: 'HM Graphite',
  powerLevel: 'Medium',
  tipShaft: '25.5mm / 27.5mm',
}

describe('servicio TWU', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('convierte la pareja encordada a sin encordar', () => {
    const e = toTwuEntry(FICHA)
    expect(e).not.toBeNull()
    expect(e?.weightG).toBe(300) // 318 − 18
    expect(e?.swingweight).toBe(286.2) // 315 − 28,8
    expect(e?.balanceMm).toBe(320) // (318·330,2 − 18·500) / 300
    expect(e?.origen).toBe('twu')
    expect(e?.twu?.balancePts).toBe(4)
    expect(e?.twu?.beamMm).toBe(26.5)
  })

  it('sin peso no hay ficha (5 de 2731 en el volcado)', () => {
    expect(toTwuEntry({ ...FICHA, weightG: null })).toBeNull()
  })

  it('combina Tip/Shaft + Beam Width en el perfil de tres puntos', () => {
    const e = toTwuEntry(FICHA)
    // [punta, ancho, garganta] = 25.5 · 26.5 · 27.5
    expect(e?.twu?.beamProfileMm).toEqual([25.5, 26.5, 27.5])
  })

  it('sin tipShaft o sin ancho no hay perfil (nunca inventa)', () => {
    expect(toTwuEntry({ ...FICHA, tipShaft: null })?.twu?.beamProfileMm).toBeNull()
    expect(toTwuEntry({ ...FICHA, beamMm: null })?.twu?.beamProfileMm).toBeNull()
    expect(toTwuEntry({ ...FICHA, tipShaft: '24.5mm' })?.twu?.beamProfileMm).toBeNull()
    expect(toTwuEntry({ ...FICHA, tipShaft: 'no es un perfil' })?.twu?.beamProfileMm).toBeNull()
  })

  it('sin SW publicado se queda sin SW (nunca inventa)', () => {
    const e = toTwuEntry({ ...FICHA, swingweight: null })
    expect(e?.swingweight).toBeNull()
    expect(e?.weightG).toBe(300)
  })

  it('el volcado se descarga de nuestro hosting y se valida', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ version: '2026-12-13', count: 1, racquets: [FICHA, { slug: 'x' }] }),
      }),
    )
    const cat = await fetchTwuCatalog()
    expect(cat.version).toBe('2026-12-13')
    // la ficha incompleta (sin name/brand/model) se descarta
    expect(cat.racquets).toHaveLength(1)
    expect(fetch).toHaveBeenCalledWith('/data/twu.json')
  })

  it('un volcado vacío o caído lanza error (lo captura el store)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    await expect(fetchTwuCatalog()).rejects.toThrow('503')

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ racquets: [] }) }),
    )
    await expect(fetchTwuCatalog()).rejects.toThrow('vacío')
  })
})
