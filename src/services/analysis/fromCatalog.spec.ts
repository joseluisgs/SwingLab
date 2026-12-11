import { describe, expect, it } from 'vitest'
import { pickRacquet, racquetPatch } from './fromCatalog'
import { ANALYSIS_INITIAL } from './schema'
import { racquetImageCandidates, racquetImageUrl, type RacquetEntry } from '@/services/racqix'

const ENTRY: RacquetEntry = {
  slug: 'babolat-pure-drive-98-2025',
  brand: 'Babolat',
  model: 'Pure Drive 98',
  year: 2025,
  weightG: 300,
  swingweight: 318,
  ra: 65,
  balanceMm: 320,
  headSizeIn2: 98,
  stringPattern: '16x19',
}

describe('racquetPatch — relleno de la ficha desde el catálogo', () => {
  it('rellena todo lo que el catálogo trae y lo apunta como «De serie»', () => {
    const p = racquetPatch(ENTRY)
    expect(p.weightG).toBe(300)
    expect(p.balanceMm).toBe(320)
    expect(p.headIn2).toBe(98)
    expect(p.pattern).toBe('16×19') // normalizado
    expect(p.ra).toBe(65)
    expect(p.sw).toBe(318)
    expect(p.catalog).toEqual(['weightG', 'balanceMm', 'headIn2', 'pattern', 'ra', 'sw'])
  })

  it('no inventa lo que no trae: nulos fuera y sin tocar el resto', () => {
    const p = racquetPatch({ ...ENTRY, balanceMm: null, swingweight: null, ra: null })
    expect(p.balanceMm).toBeUndefined()
    expect(p.sw).toBeUndefined()
    expect(p.ra).toBeUndefined()
    expect(p.weightG).toBe(300)
    expect(p.headIn2).toBe(98)
    // lo ausente no se apunta: su badge seguirá siendo «Por defecto»/«Estimado»
    expect(p.catalog).toEqual(['weightG', 'headIn2', 'pattern'])
  })

  it('el parche se puede mezclar sin romper el resto del formulario', () => {
    const p = racquetPatch(ENTRY)
    const next = { ...ANALYSIS_INITIAL, montaje: { ...ANALYSIS_INITIAL.montaje }, ...p }
    expect(next.v).toBe(ANALYSIS_INITIAL.v)
    expect(next.montaje).toEqual(ANALYSIS_INITIAL.montaje)
    expect(next.given).toBeUndefined() // nadie ha tecleado nada
    expect(next.catalog).toContain('weightG')
  })

  it('con peso nulo no se rellena nada (el catálogo lo descarta igual)', () => {
    // toEntry() descarta las fichas sin peso, pero el parche debe ser robusto.
    const p = racquetPatch({ ...ENTRY, weightG: Number.NaN })
    expect(p.weightG).toBeNaN()
    expect(p.catalog).toContain('weightG')
  })

  it('la identidad de la raqueta viaja dentro del análisis: no se borra', () => {
    // Petición del autor (11/12/2026): la elegida debe seguir marcada al
    // generar el informe, al recargar y al compartir el QR.
    const p = racquetPatch(ENTRY)
    expect(p.racquet).toEqual({
      slug: 'babolat-pure-drive-98-2025',
      brand: 'Babolat',
      model: 'Pure Drive 98',
      year: 2025,
      name: 'Babolat Pure Drive 98',
    })

    const next = pickRacquet(
      { ...ANALYSIS_INITIAL, montaje: { ...ANALYSIS_INITIAL.montaje } },
      ENTRY,
    )
    expect(next.racquet).toEqual(p.racquet)

    // ida y vuelta por JSON (QR / guardado): sigue ahí
    const vuelta = JSON.parse(JSON.stringify(next)) as typeof next
    expect(vuelta.racquet).toEqual(p.racquet)
    // y no ensucia la lista de procedencia (no es un campo con badge)
    expect(next.catalog).not.toContain('racquet')
  })
})

describe('fotos de raqueta (opción A del §11)', () => {
  it('la primera candidata es el slug y la segunda marca-año-modelo', () => {
    expect(racquetImageUrl(ENTRY, 'slug')).toBe(
      'https://img.racqix.com/racquets/babolat/2025/babolat-pure-drive-98-2025.webp',
    )
    expect(racquetImageUrl(ENTRY, 'brand-year-model')).toBe(
      'https://img.racqix.com/racquets/babolat/2025/babolat-2025-pure-drive-98.webp',
    )
    expect(racquetImageCandidates(ENTRY)).toHaveLength(2)
  })

  it('marca y modelo con mayúsculas/acentos/espacios bajan normalizados', () => {
    const e: RacquetEntry = {
      ...ENTRY,
      brand: 'Tecnifibre',
      model: 'Dynergy 100 LS',
      slug: 'tecnifibre-dynergy-100-ls',
    }
    const [a, b] = racquetImageCandidates(e)
    expect(a).toBe('https://img.racqix.com/racquets/tecnifibre/2025/tecnifibre-dynergy-100-ls.webp')
    expect(b).toBe(
      'https://img.racqix.com/racquets/tecnifibre/2025/tecnifibre-2025-dynergy-100-ls.webp',
    )
    expect(b).not.toMatch(/[A-Z ]/) // sin mayúsculas ni espacios en la URL
  })
})
