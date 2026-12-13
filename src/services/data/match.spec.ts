import { describe, expect, it } from 'vitest'
import { buildTwuIndex, findTwuMatch } from './match'
import { mergeWithTwu } from './merge'
import type { TwuRacquet } from './twu'
import type { RacquetEntry } from '@/services/racqix'

function ficha(override: Partial<TwuRacquet>): TwuRacquet {
  return {
    slug: 'twu-x',
    pcode: 'X',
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
    mainSkip: null,
    tension: null,
    composition: null,
    powerLevel: null,
    tipShaft: null,
    ...override,
  }
}

const entrada = (o: Partial<RacquetEntry>): RacquetEntry => ({
  slug: 'yonex-ezone-100-2025',
  brand: 'Yonex',
  model: 'Ezone',
  year: 2025,
  weightG: 300,
  swingweight: 320,
  ra: 68,
  balanceMm: 320,
  headSizeIn2: 100,
  stringPattern: '16x19',
  ...o,
})

/**
 * Reglas añadidas el 13/12/2026 tras el fallo que señaló el autor («Head
 * Graphene Touch Radical Pro» salía con los datos de un «Radical MP»):
 * peso, año, números y letras del slug, y la cuarta vía de candidatas.
 */
describe('matcher TWU ↔ Racqix — reglas de solidez', () => {
  const idx = (...fichas: TwuRacquet[]) => buildTwuIndex(fichas)

  it('4.ª vía: el modelo de Racqix aparece DENTRO del nombre de TWU', () => {
    // Racqix solo dice «Radical»; TWU lo llama «Head Graphene Touch Radical Pro»
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-gtrp',
          brand: 'Head',
          model: 'Radical Pro',
          name: 'Head Graphene Touch Radical Pro - 2018',
          year: 2018,
          weightG: 326,
          headSizeIn2: 98,
        }),
        ficha({
          slug: 'twu-hrrmp',
          brand: 'Head',
          model: 'Radical MP',
          name: 'Head Radical MP - 2021',
          year: 2021,
          weightG: 318,
          headSizeIn2: 98,
        }),
      ),
      entrada({
        slug: 'head-graphene-touch-radical-pro-2018',
        brand: 'Head',
        model: 'Radical',
        year: 2018,
        weightG: 310,
        headSizeIn2: 98,
      }),
    )
    expect(t?.slug).toBe('twu-gtrp')
  })

  it('más de 20 g de diferencia de peso = otra raqueta (sin pareja)', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-100',
          brand: 'Babolat',
          model: 'Pure Strike 100',
          name: 'Babolat Pure Strike 100 - 2019',
          year: 2019,
          weightG: 315,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'babolat-pure-strike-lite-2020',
        brand: 'Babolat',
        model: 'Pure Strike',
        year: 2020,
        weightG: 265,
        headSizeIn2: 100,
      }),
    )
    // 315 − 18 = 297 g contra 265 g → Δ32: no es la misma raqueta
    expect(t).toBeNull()
  })

  it('el peso desempata: MP con MP y no con MP Lite', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-mp',
          brand: 'Head',
          model: 'Speed MP',
          name: 'Head Speed MP - 2020',
          year: 2020,
          weightG: 318,
          headSizeIn2: 100,
        }),
        ficha({
          slug: 'twu-mpl',
          brand: 'Head',
          model: 'Speed MP Lite',
          name: 'Head Speed MP Lite - 2020',
          year: 2020,
          weightG: 310,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'head-speed-mp-2020',
        brand: 'Head',
        model: 'Speed',
        year: 2020,
        weightG: 300,
        headSizeIn2: 100,
      }),
    )
    expect(t?.slug).toBe('twu-mp')
  })

  it('un junior (jnr en el slug) no empareja con el adulto', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-fx500',
          brand: 'Dunlop',
          model: 'FX 500',
          name: 'Dunlop FX 500 - 2023',
          year: 2023,
          weightG: 320,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'dunlop-fx-500-jnr-25-2023',
        brand: 'Dunlop',
        model: 'FX 500',
        year: 2023,
        weightG: 240,
        headSizeIn2: 100,
      }),
    )
    expect(t).toBeNull()
  })

  it('el número del slug («25») tiene que estar en el nombre de TWU', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-feel',
          brand: 'Yonex',
          model: 'VCORE Feel',
          name: 'Yonex VCORE Feel - 2020',
          year: 2020,
          weightG: 258,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'yonex-vcore-25-2023',
        brand: 'Yonex',
        model: 'VCORE',
        year: 2023,
        weightG: 240,
        headSizeIn2: 100,
      }),
    )
    // el peso cuadra (258 − 18 = 240), pero «25» no aparece en el nombre
    expect(t).toBeNull()
  })

  it('la letra suelta de variante («l») tiene que estar en el nombre', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-shift300',
          brand: 'Wilson',
          model: 'Shift 99 300g',
          name: 'Wilson Labs Project Shift 99 300g - 2023',
          year: 2023,
          weightG: 318,
          headSizeIn2: 99,
        }),
      ),
      entrada({
        slug: 'wilson-shift-99-l-2023',
        brand: 'Wilson',
        model: 'Shift 99',
        year: 2023,
        weightG: 285,
        headSizeIn2: 99,
      }),
    )
    expect(t).toBeNull()
  })

  it('años separados más de 4 = otra generación (sin pareja)', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-pa',
          brand: 'Babolat',
          model: 'Pure Aero',
          name: 'Babolat Pure Aero - 2019',
          year: 2019,
          weightG: 318,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'babolat-aero-2010',
        brand: 'Babolat',
        model: 'Aero',
        year: 2010,
        weightG: 300,
        headSizeIn2: 100,
      }),
    )
    expect(t).toBeNull()
  })

  it('un model basura («Mantis None 2009») se limpia y encuentra su pareja', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-m285',
          brand: 'Mantis',
          model: '285',
          name: 'Mantis 285',
          year: 0,
          weightG: 300,
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'mantis-285-2009',
        brand: 'Mantis',
        model: 'Mantis None 2009',
        year: 2009,
        weightG: 285,
        headSizeIn2: 100,
      }),
    )
    expect(t?.slug).toBe('twu-m285')
  })
})

describe('matcher TWU ↔ Racqix', () => {
  const idx = (...fichas: TwuRacquet[]) => buildTwuIndex(fichas)

  it('empareja por prefijo cuando el modelo de Racqix va más corto', () => {
    const t = findTwuMatch(idx(ficha({})), entrada({}))
    expect(t?.slug).toBe('twu-x')
  })

  it('el tamaño de cabeza es filtro duro: 98 no empareja con 100', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-pa98',
          brand: 'Babolat',
          model: 'Pure Aero',
          name: 'Babolat Pure Aero 98 - 2023',
          headSizeIn2: 98,
        }),
      ),
      entrada({ brand: 'Babolat', model: 'Pure Aero', headSizeIn2: 100 }),
    )
    // solo hay «Pure Aero 98» en TWU → sin pareja con cabeza 100
    expect(t).toBeNull()
  })

  it('el año desempata por cercanía: gana el mismo año y, si no, el más próximo', () => {
    const index = idx(
      ficha({}),
      ficha({ slug: 'twu-2019', year: 2019, name: 'Yonex EZONE 100 - 2019' }),
      ficha({ slug: 'twu-old', year: 0, name: 'Yonex EZONE 100' }),
    )
    const mismo = findTwuMatch(index, entrada({ model: 'EZONE 100', year: 2025 }))
    expect(mismo?.slug).toBe('twu-x')
    const proximo = findTwuMatch(index, entrada({ model: 'EZONE 100', year: 2019 }))
    expect(proximo?.slug).toBe('twu-2019')
    // el actual (sin año en TWU = el más alto del volcado) pierde con 2019
    const lejano = findTwuMatch(index, entrada({ model: 'EZONE 100', year: 2024 }))
    expect(['twu-x', 'twu-old']).toContain(slugDe(lejano))
  })

  it('modelo con token numérico final: se busca también sin él', () => {
    const t = findTwuMatch(
      idx(
        ficha({
          slug: 'twu-pa100',
          brand: 'Babolat',
          model: 'Pure Aero',
          name: 'Babolat Pure Aero - 2023',
          headSizeIn2: 100,
        }),
      ),
      entrada({
        slug: 'babolat-pure-aero-100-2023',
        brand: 'Babolat',
        model: 'Pure Aero 100',
        year: 2023,
      }),
    )
    expect(t?.slug).toBe('twu-pa100')
  })

  it('sin pareja devuelve null (juniors, Diadem…)', () => {
    expect(findTwuMatch(idx(ficha({})), entrada({ brand: 'Diadem', model: 'Axis' }))).toBeNull()
  })
})

describe('fusión de las dos fuentes', () => {
  it('mantén la identidad de Racqix y las magnitudes de TWU', () => {
    const fusión = mergeWithTwu([entrada({})], [ficha({})])
    expect(fusión).toHaveLength(1)
    expect(fusión[0]?.slug).toBe('yonex-ezone-100-2025')
    expect(fusión[0]?.origen).toBe('twu')
    expect(fusión[0]?.swingweight).toBe(286.2)
    expect(fusión[0]?.twu?.beamMm).toBe(26.5)
  })

  it('TWU sin pareja entra al final; Racqix sin pareja se queda tal cual', () => {
    const racqix = [entrada({ slug: 'diadem-axis', brand: 'Diadem', model: 'Axis' })]
    const fusión = mergeWithTwu(racqix, [
      ficha({ slug: 'twu-old', model: 'Old', name: 'Yonex Old' }),
    ])
    expect(fusión).toHaveLength(2)
    expect(fusión[0]?.slug).toBe('diadem-axis')
    expect(fusión[0]?.origen).toBeUndefined()
    expect(fusión[1]?.slug).toBe('twu-old')
  })

  it('sin volcado TWU el catálogo no cambia', () => {
    const racqix = [entrada({})]
    expect(mergeWithTwu(racqix, [])).toEqual(racqix)
  })
})

/** Slug de la ficha emparejada (o null). */
function slugDe(t: TwuRacquet | null): string | null {
  return t?.slug ?? null
}
