import { describe, expect, it } from 'vitest'
import { ANALYSIS_PRESET, ANALYSIS_VERSION, type AnalysisInput } from './schema'
import { analysisUrl, decodeAnalysis, encodeAnalysis, payloadFromSearch } from './codec'

const completo: AnalysisInput = {
  ...ANALYSIS_PRESET,
  alias: 'mi ezone',
  montaje: { strung: true, overgrip: true, damper: true },
  stringWeightG: 17.2,
  sw: 315,
  tw: 7.4,
}

describe('codec — ida y vuelta por URL', () => {
  it('el preset completo sobrevive sin perder nada', () => {
    const vuelta = decodeAnalysis(encodeAnalysis(completo))
    expect(vuelta).toEqual(completo)
  })

  it('el payload es corto y seguro para URL (va dentro del QR)', () => {
    const payload = encodeAnalysis(completo)
    expect(payload.length).toBeLessThan(600)
    expect(payload).not.toMatch(/[&#?/\\]/)
  })

  it('la URL lleva el payload en el parámetro d', () => {
    const url = analysisUrl(completo, 'https://swinglabtennis.netlify.app')
    expect(url.startsWith('https://swinglabtennis.netlify.app/analisis?d=')).toBe(true)
    const payload = payloadFromSearch(new URL(url).search)
    expect(payload).not.toBeNull()
    expect(decodeAnalysis(payload!)).toEqual(completo)
  })
})

describe('codec — nada de informes inventados', () => {
  it('un texto corrupto devuelve null, no una excepción', () => {
    expect(decodeAnalysis('%%%no-es-lz-string%%%')).toBeNull()
    expect(decodeAnalysis('')).toBeNull()
  })

  it('JSON válido pero manipulado (peso absurdo) se rechaza', () => {
    const malo = encodeAnalysis({ ...completo, weightG: -40 })
    expect(decodeAnalysis(malo)).toBeNull()
  })

  it('payload de otra versión del esquema se rechaza', () => {
    const otraVersion = encodeAnalysis({ ...completo, v: 99 as unknown as typeof ANALYSIS_VERSION })
    expect(decodeAnalysis(otraVersion)).toBeNull()
  })

  it('un objeto que no es análisis se rechaza', () => {
    const raro = encodeAnalysis({ ...completo, montaje: undefined as never })
    expect(decodeAnalysis(raro)).toBeNull()
  })

  it('payload gigante se ignora (no se gasta CPU en basura)', () => {
    expect(decodeAnalysis('a'.repeat(5000))).toBeNull()
  })
})
