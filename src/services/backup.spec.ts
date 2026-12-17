// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { BACKUP_APP, BACKUP_VERSION, createBackup, parseBackup, restoreBackup } from './backup'
import { ANALYSIS_INITIAL } from './analysis/schema'
import { encodeExperiment } from './experiment/codec'
import { parseInverse } from './experiment/inverseStore'
import { parseMatching } from './matching/matchingStore'
import { EXPERIMENT_VERSION } from './experiment/schema'

/** Copia mínima bien formada. */
function copia(): string {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: '2026-12-14T10:00:00.000Z',
    local: {
      'swinglab.theme': 'dark',
      'swinglab.analysis.saved': JSON.stringify([{ id: 'a1', name: 'Mi raqueta' }]),
    },
    idb: { 'cat.racqix': { racquets: [] } },
  })
}

describe('backup', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('exporta solo las claves de la app y las ignora las ajenas', async () => {
    localStorage.setItem('swinglab.theme', 'dark')
    localStorage.setItem('sl-notice-ack', '1')
    localStorage.setItem('cookie-consent', 'no me toques')

    const b = await createBackup()

    expect(b.app).toBe('swinglab')
    expect(Object.keys(b.local).sort()).toEqual(['sl-notice-ack', 'swinglab.theme'])
    expect(b.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('una copia recién exportada pasa la comprobación de integridad', async () => {
    localStorage.setItem('swinglab.units', 'imperial')
    const b = await createBackup()

    const parsed = parseBackup(JSON.stringify(b))

    expect(parsed).not.toBeNull()
    expect(parsed?.local['swinglab.units']).toBe('imperial')
  })

  it('rechaza el JSON roto, otra app y otra versión', () => {
    expect(parseBackup('{esto no es json')).toBeNull()
    expect(parseBackup(copia().replace(BACKUP_APP, 'otra-app'))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...JSON.parse(copia()), version: 99 }))).toBeNull()
    expect(parseBackup('')).toBeNull()
  })

  it('rechaza estructuras incorrectas', () => {
    const fechaMala = JSON.stringify({ ...JSON.parse(copia()), exportedAt: 'ayer' })
    expect(parseBackup(fechaMala)).toBeNull()

    const localConNumero = JSON.stringify({
      ...JSON.parse(copia()),
      local: { 'swinglab.theme': 5 },
    })
    expect(parseBackup(localConNumero)).toBeNull()

    const sinIdb = JSON.stringify({ ...JSON.parse(copia()), idb: null })
    expect(parseBackup(sinIdb)).toBeNull()
  })

  it('rechaza una lista de guardados que no es JSON', () => {
    const roto = JSON.stringify({
      ...JSON.parse(copia()),
      local: { 'swinglab.analysis.saved': 'esto no es una lista' },
    })
    expect(parseBackup(roto)).toBeNull()
  })

  it('al restaurar escribe lo de la copia y borra lo que no trae', async () => {
    localStorage.setItem('swinglab.theme', 'light')
    localStorage.setItem('swinglab.analysis.saved', '[]')
    localStorage.setItem('cookie-consent', 'no me toques')

    const b = parseBackup(copia())!
    const counts = await restoreBackup(b)

    expect(counts.local).toBe(2)
    expect(localStorage.getItem('swinglab.theme')).toBe('dark')
    expect(localStorage.getItem('swinglab.analysis.saved')).toContain('Mi raqueta')
    // lo que no viene en la copia se va (sobrescribir de verdad)…
    expect(localStorage.getItem('swinglab.analysis.comparisons')).toBeNull()
    // …pero las claves que no son de la app no se tocan
    expect(localStorage.getItem('cookie-consent')).toBe('no me toques')
  })

  it('los informes de Personalización entran en la copia y vuelven enteros', async () => {
    // la Directa (último + guardados con nombre) y la Inversa (última
    // búsqueda): las tres claves con las que se guardan sus informes
    const escena = encodeExperiment({ v: EXPERIMENT_VERSION, base: ANALYSIS_INITIAL, weights: [] })
    const informes = {
      'swinglab.experiment.last': escena,
      'swinglab.experiment.saved': JSON.stringify([
        { id: 'e1', name: 'Mi informe', payload: escena, at: '2026-12-15T10:00:00.000Z' },
      ]),
      'swinglab.inverse.last': JSON.stringify({
        at: '2026-12-15T10:00:00.000Z',
        input: escena,
        targets: { sw: 330 },
        solutions: [{ id: 'sol-1', weights: [], comparison: {}, complete: true }],
      }),
      'swinglab.matching.last': JSON.stringify({
        at: '2026-12-15T10:00:00.000Z',
        racquets: [
          {
            id: 'r1',
            name: 'Babolat Pure Drive 2021',
            weightG: 300,
            balanceCm: 32.5,
            sw: 318,
            tw: null,
            excluded: false,
          },
        ],
        config: {
          mode: 'none',
          targetMode: 'auto',
          referenceId: '',
          manualBalanceCm: null,
          manualSw: null,
          manualTw: null,
          preset: 'advanced',
          tolWeightG: 0,
          tolBalanceMm: 6,
          tolSw: 5,
          tolTw: 3,
          stepG: 0.1,
          pro: false,
          limitWeightG: null,
          limitBalanceCm: null,
          limitSw: null,
          limitTw: null,
        },
      }),
    }
    for (const [key, value] of Object.entries(informes)) localStorage.setItem(key, value)

    const b = await createBackup()
    expect(Object.keys(b.local)).toEqual(expect.arrayContaining(Object.keys(informes)))
    const parsed = parseBackup(JSON.stringify(b))
    expect(parsed).not.toBeNull()

    // se borra el navegador y se restaura: los informes vuelven
    localStorage.clear()
    await restoreBackup(parsed!)
    expect(localStorage.getItem('swinglab.experiment.last')).toBe(escena)
    expect(localStorage.getItem('swinglab.experiment.saved')).toContain('Mi informe')
    expect(parseInverse(localStorage.getItem('swinglab.inverse.last') ?? '')).not.toBeNull()
    expect(parseMatching(localStorage.getItem('swinglab.matching.last') ?? '')).not.toBeNull()
  })

  it('rechaza una copia cuyo lote del matching está roto', () => {
    const roto = JSON.stringify({
      ...JSON.parse(copia()),
      local: { 'swinglab.matching.last': 'esto no es un snapshot' },
    })
    expect(parseBackup(roto)).toBeNull()
  })

  it('rechaza una copia cuyo informe de la Inversa está roto', () => {
    const roto = JSON.stringify({
      ...JSON.parse(copia()),
      local: { 'swinglab.inverse.last': 'esto no es un snapshot' },
    })
    expect(parseBackup(roto)).toBeNull()
  })
})
