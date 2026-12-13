import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIndex,
  displayName,
  fetchCatalog,
  normalize,
  sanitizeSpec,
  searchRacquets,
  toEntry,
  variantOf,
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

  it('la pareja entera encordada entra normalizada (peso, balance y SW)', () => {
    // 315 g · 330 mm · SW 320 → 297 g · 319,7 mm · 291,2
    const e = toEntry({
      slug: 'babolat-pure-drive-2021',
      brand: 'Babolat',
      model: 'Pure Drive',
      year: '2021',
      weight: 315,
      swingweight: 320,
      balance_mm: 330,
      head_size: 100,
      string_pattern: '16x19',
    })
    expect(e).toMatchObject({
      weightG: 297,
      balanceMm: 319.7,
      swingweight: 291.2,
    })
  })

  it('descarta lo que no es usable (sin slug o sin peso)', () => {
    expect(toEntry(RAW.racquets[1]!)).toBeNull()
    expect(toEntry({ slug: 'x' })).toBeNull()
    expect(toEntry({})).toBeNull()
  })
})

describe('sanitizeSpec', () => {
  it('el SW encordado con peso de fábrica solo normaliza el SW', () => {
    // Ezone 100: la BD publica 300 g · 320 mm · SW 320 → −28,8 de cuerdas
    expect(sanitizeSpec(300, 320, 320)).toEqual({
      weightG: 300,
      balanceMm: 320,
      swingweight: 291.2,
    })
    expect(sanitizeSpec(300, 320, 318)).toEqual({
      weightG: 300,
      balanceMm: 320,
      swingweight: 289.2,
    })
  })

  it('la pareja entera encordada se le quitan las cuerdas a los tres', () => {
    // 317 g · 330 mm · SW 320 (todo encordado) → 299 g · 319,8 mm · 291,2
    expect(sanitizeSpec(317, 330, 320)).toEqual({
      weightG: 299,
      balanceMm: 319.8,
      swingweight: 291.2,
    })
    // sin balance no se inventa
    expect(sanitizeSpec(317, null, 320)).toEqual({
      weightG: 299,
      balanceMm: null,
      swingweight: 291.2,
    })
  })

  it('una junior no se normaliza hasta quedarse por debajo del mínimo', () => {
    // B-Fly 19" de 155 g (d = −5): quitarle las cuerdas la dejaría en 137 g
    // y balance 196,8 mm, ambos fuera de rango de la app → se queda tal cual.
    expect(sanitizeSpec(155, 232, 155 - 5)).toEqual({
      weightG: 155,
      balanceMm: 232,
      swingweight: 150,
    })
    // una de 240 g sí cabe: 222 g siguen siendo una raqueta válida
    expect(sanitizeSpec(240, 320, 235)).toEqual({
      weightG: 222,
      balanceMm: 305.4,
      swingweight: 206.2,
    })
  })

  it('el relleno y lo imposible se descartan (que lo estime el motor)', () => {
    // 320 con 255 g: el 81 % del catálogo repite 320 sea cual sea el peso
    expect(sanitizeSpec(255, 335, 320)).toEqual({
      weightG: 255,
      balanceMm: 335,
      swingweight: null,
    })
    expect(sanitizeSpec(240, 335, 215)).toEqual({
      weightG: 240,
      balanceMm: 335,
      swingweight: null,
    })
    expect(sanitizeSpec(300, 320, 400)).toEqual({
      weightG: 300,
      balanceMm: 320,
      swingweight: null,
    })
  })

  it('la pareja sin encordar se queda tal cual', () => {
    expect(sanitizeSpec(315, 330, 300)).toEqual({
      weightG: 315,
      balanceMm: 330,
      swingweight: 300,
    })
    expect(sanitizeSpec(295, 335, 287)).toEqual({
      weightG: 295,
      balanceMm: 335,
      swingweight: 287,
    })
  })

  it('sin SW no hay SW: no inventa', () => {
    expect(sanitizeSpec(300, 320, null)).toEqual({
      weightG: 300,
      balanceMm: 320,
      swingweight: null,
    })
    expect(sanitizeSpec(300, 320, Number.NaN)).toEqual({
      weightG: 300,
      balanceMm: 320,
      swingweight: null,
    })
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

  it('interpreta los números: cabeza (in²), gramos y año', () => {
    const lista = [
      entry({
        slug: 'babolat-pure-strike-100-pro-2020',
        brand: 'Babolat',
        model: 'Pure Strike',
        year: 2020,
        weightG: 305,
        headSizeIn2: 98,
      }),
      entry({
        slug: 'babolat-pure-strike-100-2020',
        brand: 'Babolat',
        model: 'Pure Strike',
        year: 2020,
        weightG: 305,
        headSizeIn2: 100,
      }),
      entry({
        slug: 'babolat-pure-strike-98-2019',
        brand: 'Babolat',
        model: 'Pure Strike',
        year: 2019,
        weightG: 285,
        headSizeIn2: 98,
      }),
    ]
    const i = buildIndex(lista)

    // cabeza: el de 100 in² el primero — el otro solo entra porque su slug
    // también trae «100», pero su cabeza es 98 y va detrás
    expect(searchRacquets(lista, 'pure strike 100', 10, i)[0]?.slug).toBe(
      'babolat-pure-strike-100-2020',
    )

    // gramos: el de 285 g, aunque ni su slug ni su modelo lo digan
    expect(searchRacquets(lista, 'pure strike 285', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-strike-98-2019',
    ])

    // el peso de al lado también cuenta (305 g con «300» en la consulta)
    expect(searchRacquets(lista, 'pure strike 300', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-strike-100-pro-2020',
      'babolat-pure-strike-100-2020',
    ])

    // año
    expect(searchRacquets(lista, 'pure strike 2019', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-strike-98-2019',
    ])
  })
})

describe('displayName / variantOf — la variante que solo está en el slug', () => {
  const base = {
    weightG: 300,
    swingweight: null,
    ra: 68,
    balanceMm: 320,
    headSizeIn2: 100,
    stringPattern: '16x19',
  }

  it('completa el nombre con la variante del slug', () => {
    expect(
      displayName({
        ...base,
        slug: 'babolat-pure-drive-vs-2019',
        brand: 'Babolat',
        model: 'Pure Drive',
        year: 2019,
        headSizeIn2: 98,
      }),
    ).toBe('Babolat Pure Drive VS')
    expect(
      displayName({
        ...base,
        slug: 'babolat-aero-pro-drive-gt-plus-2010',
        brand: 'Babolat',
        model: 'Aero',
        year: 2010,
      }),
    ).toBe('Babolat Aero Pro Drive GT Plus')
  })

  it('los números que ya se ven en la línea de specs no entran en el nombre', () => {
    expect(
      displayName({
        ...base,
        slug: 'babolat-pure-drive-98-2025',
        brand: 'Babolat',
        model: 'Pure Drive',
        year: 2025,
        headSizeIn2: 98,
      }),
    ).toBe('Babolat Pure Drive')
    expect(
      displayName({
        ...base,
        slug: 'yonex-ezone-100-2022',
        brand: 'Yonex',
        model: 'Ezone',
        year: 2022,
      }),
    ).toBe('Yonex Ezone')
  })

  it('si el modelo ya trae la variante no se repite', () => {
    expect(
      displayName({
        ...base,
        slug: 'head-speed-mp-2025',
        brand: 'Head',
        model: 'Speed MP',
        year: 2025,
      }),
    ).toBe('Head Speed MP')
  })

  it('si no queda nada, no se inventa nada', () => {
    expect(
      variantOf({
        ...base,
        slug: 'yonex-ezone-100-2022',
        brand: 'Yonex',
        model: 'Ezone',
        year: 2022,
      }),
    ).toBe('')
  })
})

describe('searchRacquets — orden por relevancia', () => {
  it('el modelo va antes que lo que solo está en el slug', () => {
    const lista = [
      entry({
        slug: 'otra-pure-drive-2020',
        brand: 'Otra',
        model: 'Thing',
        year: 2020,
      }),
      entry({
        slug: 'babolat-pure-drive-2019',
        brand: 'Babolat',
        model: 'Pure Drive',
        year: 2019,
      }),
    ]
    expect(searchRacquets(lista, 'pure drive').map((r) => r.slug)).toEqual([
      'babolat-pure-drive-2019',
      'otra-pure-drive-2020',
    ])
  })

  it('a igualdad de relevancia manda el año: el más reciente primero', () => {
    const lista = [
      entry({ slug: 'a-ezone-1', brand: 'X', model: 'Ezone', year: 2020 }),
      entry({ slug: 'b-ezone-2', brand: 'Y', model: 'Ezone', year: 2021 }),
    ]
    expect(searchRacquets(lista, 'ezone').map((r) => r.slug)).toEqual(['b-ezone-2', 'a-ezone-1'])
  })

  it('y a igualdad de año se conserva el orden del catálogo', () => {
    const lista = [
      entry({ slug: 'a-ezone-1', brand: 'X', model: 'Ezone', year: 2021 }),
      entry({ slug: 'b-ezone-2', brand: 'Y', model: 'Ezone', year: 2021 }),
    ]
    expect(searchRacquets(lista, 'ezone').map((r) => r.slug)).toEqual(['a-ezone-1', 'b-ezone-2'])
  })

  it('busca por patrón (16x19), por SW y por RA', () => {
    const lista = [
      entry({
        slug: 'babolat-pure-drive-98-2025',
        brand: 'Babolat',
        model: 'Pure Drive 98',
        year: 2025,
        stringPattern: '16x19',
        swingweight: 318,
        ra: 65,
        headSizeIn2: 98,
        weightG: 305,
      }),
      entry({
        slug: 'babolat-pure-drive-98-18x20-2025',
        brand: 'Babolat',
        model: 'Pure Drive 98',
        year: 2025,
        stringPattern: '18x20',
        swingweight: 330,
        ra: 67,
        headSizeIn2: 98,
        weightG: 310,
      }),
    ]
    const i = buildIndex(lista)

    expect(searchRacquets(lista, 'pure drive 16x19', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-drive-98-2025',
    ])
    // «sw 318» (±5) y «ra 67» (±2) van con su prefijo: con RA admitido de
    // 2 en 2 pasan los dos, y manda el que encaja exacto
    expect(searchRacquets(lista, 'sw 318', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-drive-98-2025',
    ])
    expect(searchRacquets(lista, 'ra 67', 10, i).map((r) => r.slug)).toEqual([
      'babolat-pure-drive-98-18x20-2025',
      'babolat-pure-drive-98-2025',
    ])
  })

  it('tolera una errata en los términos de 4 letras o más', () => {
    const lista = [
      entry({ slug: 'yonex-ezone-100-2025', brand: 'Yonex', model: 'Ezone', year: 2025 }),
      entry({ slug: 'head-speed-mp-2025', brand: 'Head', model: 'Speed MP', year: 2025 }),
    ]
    const i = buildIndex(lista)
    expect(searchRacquets(lista, 'ezon', 10, i).map((r) => r.slug)).toEqual([
      'yonex-ezone-100-2025',
    ])
    expect(searchRacquets(lista, 'sped mp', 10, i).map((r) => r.slug)).toEqual([
      'head-speed-mp-2025',
    ])
    // las erratas no se aplican a números: «2026» no encuentra nada
    expect(searchRacquets(lista, 'ezone 2026', 10, i)).toEqual([])
  })

  it('las fichas con foto (Racqix) van antes que las que solo vienen de TWU', () => {
    // la de TWU encaja mejor (su modelo es «EZONE 100» completo), pero no
    // tiene foto ni identidad: la de Racqix tiene que salir la primera
    const lista = [
      entry({ slug: 'twu-ezone100', brand: 'Yonex', model: 'EZONE 100', year: 0 }),
      entry({ slug: 'yonex-ezone-100-2025', brand: 'Yonex', model: 'Ezone', year: 2025 }),
    ]
    expect(searchRacquets(lista, 'ezone 100').map((r) => r.slug)).toEqual([
      'yonex-ezone-100-2025',
      'twu-ezone100',
    ])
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
