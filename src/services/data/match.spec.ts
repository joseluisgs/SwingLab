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
