import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIndex,
  fetchCatalog,
  normalize,
  sanitizeSw,
  searchRacquets,
  toEntry,
  type RacquetEntry,
} from '@/services/racqix'

const RAW = {
  dataset_version: '2026.1',
  last_updated: '2026-07-04',
  racquets: [
    {
      slug: 'yonex-ezone-100-2025',
      brand: 'Yonex',
      model: 'Ezone',
      year: '2025',
      weight: 300,
      swingweight: 320,
      ra: 68,
      balance_mm: 320,
      head_size: 100,
      string_pattern: '16x19',
      summaries_expert_en: 'texto largo que no debe guardarse',
      atp_players: ['x'],
    },
    {
      slug: 'wilson-blade-98-2023',
      brand: 'Wilson',
      model: 'Blade',
      year: '2023',
      weight: null, // sin peso: no es usable → se descarta
      swingweight: null,
      ra: 61,
      balance_mm: 310,
      head_size: 98,
      string_pattern: '16x19',
    },
    {
      slug: 'babolat-pure-drive-2024',
      brand: 'Babolat',
      model: 'Pure Drive',
      year: '2024',
      weight: 300,
      swingweight: null, // el 45 % viene sin SW
      ra: 69,
      balance_mm: null,
      head_size: 100,
      string_pattern: '16x19',
    },
  ],
}

function entry(partial: Partial<RacquetEntry>): RacquetEntry {
  return {
    slug: 'a',
    brand: 'Yonex',
    model: 'Ezone',
    year: 2025,
    weightG: 300,
    swingweight: 320,
    ra: 68,
    balanceMm: 320,
    headSizeIn2: 100,
    stringPattern: '16x19',
    ...partial,
  }
}

describe('toEntry', () => {
  it('mapea los 10 campos y convierte year a número', () => {
    const e = toEntry(RAW.racquets[0]!)
    expect(e).toEqual({
      slug: 'yonex-ezone-100-2025',
      brand: 'Yonex',
      model: 'Ezone',
      year: 2025,
      weightG: 300,
      // el 320 publicado viene encordado → −28,8 de cuerdas (sanitizeSw)
      swingweight: 291.2,
      ra: 68,
      balanceMm: 320,
      headSizeIn2: 100,
      stringPattern: '16x19',
    })
    // los campos de texto no se guardan
    expect(e).not.toHaveProperty('summaries_expert_en')
  })

  it('conserva los nulos como nulos (no inventa)', () => {
    const e = toEntry(RAW.racquets[2]!)
    expect(e?.swingweight).toBeNull()
    expect(e?.balanceMm).toBeNull()
  })

  it('descarta lo que no es usable (sin slug o sin peso)', () => {
    expect(toEntry(RAW.racquets[1]!)).toBeNull()
    expect(toEntry({ slug: 'x' })).toBeNull()
    expect(toEntry({})).toBeNull()
  })
})

describe('sanitizeSw', () => {
  it('el SW encordado con peso de fábrica se devuelve a sin encordar', () => {
    // Ezone 100: la BD publica 320 con 300 g → −28,8 de cuerdas = 291,2
    expect(sanitizeSw(300, 320)).toBe(291.2)
    expect(sanitizeSw(300, 318)).toBe(289.2)
  })

  it('el relleno y lo imposible se descartan (que lo estime el motor)', () => {
    // 320 con 255 g: el 81 % del catálogo repite 320 sea cual sea el peso
    expect(sanitizeSw(255, 320)).toBeNull()
    expect(sanitizeSw(240, 215)).toBeNull() // SW por debajo de lo posible
    expect(sanitizeSw(300, 400)).toBeNull()
  })

  it('los pares coherentes se quedan tal cual', () => {
    expect(sanitizeSw(315, 300)).toBe(300) // par sin encordar (−15)
    expect(sanitizeSw(317, 320)).toBe(320) // par encordado (+3)
    expect(sanitizeSw(301, 306)).toBe(306) // encordado ligero (+5)
  })

  it('sin SW no hay SW: no inventa', () => {
    expect(sanitizeSw(300, null)).toBeNull()
    expect(sanitizeSw(300, Number.NaN)).toBeNull()
  })
})

describe('normalize / buildIndex', () => {
  it('quita acentos y mayúsculas', () => {
    expect(normalize('Última Raquéta')).toEqual('ultima raqueta')
  })

  it('el índice precargado normaliza marca+modelo+slug+año', () => {
    const idx = buildIndex([entry({})])
    expect(idx[0]).toContain('yonex')
    expect(idx[0]).toContain('ezone')
  })
})

describe('searchRacquets', () => {
  const list = [
    entry({ slug: 'yonex-ezone-100-2025', brand: 'Yonex', model: 'Ezone', year: 2025 }),
    entry({ slug: 'yonex-velvet-100', brand: 'Yonex', model: 'Velvet', year: 2022 }),
    entry({ slug: 'babolat-pure-drive-2024', brand: 'Babolat', model: 'Pure Drive', year: 2024 }),
  ]
  const idx = buildIndex(list)

  it('busca por tokens con todos los términos y sin distinguir acentos ni mayúsculas', () => {
    expect(searchRacquets(list, 'EZONE', 20, idx).map((r) => r.slug)).toEqual([
      'yonex-ezone-100-2025',
    ])
    expect(searchRacquets(list, 'yonex ezone', 20, idx)).toHaveLength(1)
    expect(searchRacquets(list, 'babolat 2024', 20, idx).map((r) => r.slug)).toEqual([
      'babolat-pure-drive-2024',
    ])
  })

  it('consulta vacía → nada (no devuelve todo el catálogo)', () => {
    expect(searchRacquets(list, '   ', 20, idx)).toEqual([])
    expect(searchRacquets(list, '', 20, idx)).toEqual([])
  })

  it('respeta el límite', () => {
    expect(searchRacquets(list, 'yonex', 1, idx)).toHaveLength(1)
  })

  it('funciona sin índice (modo cómodo para tests)', () => {
    expect(searchRacquets(list, 'ezone')).toHaveLength(1)
  })
})

describe('fetchCatalog', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('descarga, recorta y valida', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => RAW })
    vi.stubGlobal('fetch', fetchMock)
    const cat = await fetchCatalog()
    expect(fetchMock).toHaveBeenCalledWith('/api/racqix/racquets?mode=minimal')
    expect(cat.version).toBe('2026.1')
    expect(cat.updatedAt).toBe('2026-07-04')
    expect(cat.racquets).toHaveLength(2) // la sin peso se descarta
    expect(cat.racquets[1]?.swingweight).toBeNull()
  })

  it('HTTP de error → lanza', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    await expect(fetchCatalog()).rejects.toThrow('HTTP 503')
  })

  it('respuesta vacía o corrupta → lanza (nunca un catálogo de cero)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ racquets: [] }) }),
    )
    await expect(fetchCatalog()).rejects.toThrow('vacío')
  })
})
