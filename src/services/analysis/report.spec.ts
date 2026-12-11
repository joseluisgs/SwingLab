import { describe, expect, it } from 'vitest'
import {
  ANALYSIS_INITIAL,
  ANALYSIS_PRESET,
  FIELDS,
  type AnalysisInput,
  type FieldId,
} from './schema'
import { buildReport, isFullyIntroduced, metricsByProvenance, pendingFields } from './report'

/** Perfil novato: solo lo obligatorio, con el montaje ya encordado. */
const novato: AnalysisInput = {
  ...ANALYSIS_INITIAL,
  montaje: { strung: true, overgrip: false, damper: false },
}

/** Marca campos como escritos a mano (lo que hace el formulario). */
function typed(input: AnalysisInput, ...ids: FieldId[]): AnalysisInput {
  return { ...input, given: [...(input.given ?? []), ...ids] }
}

describe('buildReport — métricas', () => {
  it('el novato obtiene un informe completo aunque solo pese y equilibre', () => {
    const r = buildReport(novato)
    // Entradas: 4 datos básicos (peso, balance, longitud, cabeza) + los
    // campos del catálogo que el montaje permite ver.
    const visibles = FIELDS.filter((f) => !f.requires || novato.montaje[f.requires]).length
    expect(r.metrics).toHaveLength(4 + visibles)
    expect(r.sw.value).toBeGreaterThan(0)
    expect(r.tw.value).toBeGreaterThan(0)
    expect(r.mgrI).toBeGreaterThan(15)
    expect(r.mgrI).toBeLessThan(30)
    expect(r.band.copCm).toBeGreaterThan(30)
    expect(r.band.nodeCm).toBeGreaterThan(r.band.copCm)
  })

  it('los componentes solo salen en la tabla si el montaje los lleva', () => {
    // Petición del autor (11/12/2026): sin marcar «Encordada», no puede
    // aparecer «Peso de las cuerdas 18 g» — daría a entender que esos
    // gramos ya están en el peso.
    const ids = (montaje: AnalysisInput['montaje']) =>
      buildReport({ ...novato, montaje }).metrics.map((m) => m.id)

    const sinNada = ids({ strung: false, overgrip: false, damper: false })
    expect(sinNada).not.toContain('stringWeightG')
    expect(sinNada).not.toContain('overgripWeightG')
    expect(sinNada).not.toContain('damperWeightG')
    expect(sinNada).not.toContain('damperPositionCm')

    const conCuerdas = ids({ strung: true, overgrip: false, damper: false })
    expect(conCuerdas).toContain('stringWeightG')
    expect(conCuerdas).not.toContain('overgripWeightG')

    const todoMontado = ids({ strung: true, overgrip: true, damper: true })
    expect(todoMontado).toContain('overgripWeightG')
    expect(todoMontado).toContain('damperWeightG')
    expect(todoMontado).toContain('damperPositionCm')
  })

  it('los datos del catálogo ausentes salen con el valor por defecto Ezone', () => {
    const r = buildReport(novato)
    const head = r.metrics.find((m) => m.id === 'headIn2')
    expect(head?.value).toBe(100)
    expect(head?.provenance).toBe('default')
    const pattern = r.metrics.find((m) => m.id === 'pattern')
    expect(pattern?.value).toBe('16×19')
  })

  it('el balance también sale en puntos', () => {
    const r = buildReport(ANALYSIS_PRESET)
    // 320 mm sobre 68,58 cm → ~7,9 puntos.
    expect(r.balancePoints).toBeGreaterThan(6)
    expect(r.balancePoints).toBeLessThan(10)
  })

  it('la clasificación de polarización es una de las tres', () => {
    const r = buildReport(novato)
    expect(['polarized', 'neutral', 'depolarized']).toContain(r.polarization)
  })

  it('el modelo reparte la masa del marco entre aro y mango (0-100 %)', () => {
    const r = buildReport(novato)
    expect(r.hoopPct).toBeGreaterThan(0)
    expect(r.hoopPct).toBeLessThan(100)
  })

  it('sin componentes montados no hay deltas de componente', () => {
    expect(buildReport({ ...ANALYSIS_PRESET }).componentDeltas).toEqual([])
  })

  it('con montaje completo cada componente declara su ΔSW y su Δbalance', () => {
    const full: AnalysisInput = {
      ...ANALYSIS_PRESET,
      weightG: 327,
      balanceMm: 327.1,
      montaje: { strung: true, overgrip: true, damper: true },
    }
    const deltas = buildReport(full).componentDeltas
    expect(deltas.map((d) => d.id)).toEqual(['strings', 'overgrip', 'damper'])
    const strings = deltas.find((d) => d.id === 'strings')!
    const damper = deltas.find((d) => d.id === 'damper')!
    // las cuerdas (18 g a 50 cm) son lo que más mueve: ΔSW ≈ +28,8
    expect(strings.dSw).toBeGreaterThan(20)
    expect(strings.dSw).toBeLessThan(35)
    // el antivibrador (3 g a 40 cm) ≈ +2,7 (doc 01 §10)
    expect(damper.dSw).toBeGreaterThan(2)
    expect(damper.dSw).toBeLessThan(3.5)
    for (const d of deltas) expect(Number.isFinite(d.dBalanceMm)).toBe(true)
  })

  it('el alias vacío se normaliza a cadena vacía', () => {
    expect(buildReport({ ...novato, alias: '   ' }).alias).toBe('')
    expect(buildReport({ ...novato, alias: ' mi raqueta ' }).alias).toBe('mi raqueta')
  })
})

describe('procedencia — badges introducido / por defecto / estimado', () => {
  it('el novato: peso y balance por defecto, SW y TW estimados', () => {
    const p = metricsByProvenance(buildReport(novato))
    expect(p.introduced).toEqual([])
    expect(p.estimated).toEqual(['sw', 'tw'])
    expect(p.default).toContain('weightG')
    expect(p.default).toContain('lengthCm')
    expect(isFullyIntroduced(buildReport(novato))).toBe(false)
  })

  it('lo que escribe el usuario pasa a «introducido»', () => {
    const r = buildReport(typed(novato, 'weightG', 'balanceMm'))
    const p = metricsByProvenance(r)
    expect(p.introduced).toContain('weightG')
    expect(p.introduced).toContain('balanceMm')
    expect(p.default).not.toContain('weightG')
  })

  it('el avanzado que mide SW y TW no tiene nada estimado', () => {
    const avanzado = typed(
      { ...novato, sw: 315, tw: 7.4 },
      'weightG',
      'balanceMm',
      'lengthCm',
      'headIn2',
      'pattern',
      'sw',
      'tw',
    )
    const r = buildReport(avanzado)
    expect(r.sw.provenance).toBe('introduced')
    expect(r.tw.provenance).toBe('introduced')
    expect(metricsByProvenance(r).estimated).toEqual([])
  })

  it('las magnitudes derivadas heredan la menos fiable de sus fuentes', () => {
    // SW estimado → todo lo que depende de él es estimado aunque el peso esté
    // introducido: el badge no puede prometer más de lo que sabemos.
    const r = buildReport(typed(novato, 'weightG', 'balanceMm'))
    expect(r.sw.provenance).toBe('estimated')
    expect(r.derived).toBe('estimated')
    expect(r.mgrI).toBeGreaterThan(0)
    const p = metricsByProvenance(r)
    expect(p.introduced).toContain('weightG')
    expect(p.estimated).toContain('sw')
  })

  it('si el usuario mide SW y peso, lo derivado sale como introducido', () => {
    const r = buildReport(typed({ ...novato, sw: 315 }, 'weightG', 'balanceMm', 'lengthCm', 'sw'))
    expect(r.derived).toBe('introduced')
  })

  it('lo rellenado al elegir una raqueta del catálogo sale como «De serie»', () => {
    // Así lo rellena el buscador Racqix: dato real, pero no tecleado.
    const r = buildReport({
      ...novato,
      weightG: 300,
      balanceMm: 320,
      headIn2: 98,
      sw: 318,
      catalog: ['weightG', 'balanceMm', 'headIn2', 'sw'],
    })
    const p = metricsByProvenance(r)
    expect(p.catalog).toEqual(expect.arrayContaining(['weightG', 'balanceMm', 'headIn2', 'sw']))
    expect(p.introduced).toEqual([])
    expect(r.sw.provenance).toBe('catalog')
    // lo derivado (MGR/I…) hereda la peor de sus fuentes: aquí, «catálogo»
    expect(r.derived).toBe('catalog')
    expect(isFullyIntroduced(r)).toBe(false)
  })

  it('si el usuario cambia a mano un dato del catálogo, pasa a «Introducido»', () => {
    const r = buildReport(
      typed({ ...novato, weightG: 305, catalog: ['weightG', 'balanceMm'] }, 'weightG'),
    )
    const p = metricsByProvenance(r)
    expect(p.introduced).toContain('weightG')
    expect(p.catalog).toContain('balanceMm')
    expect(p.catalog).not.toContain('weightG')
  })

  it('un dato del catálogo que el usuario quita vuelve a «Por defecto»', () => {
    const r = buildReport({ ...novato, headIn2: 100, catalog: ['headIn2'] })
    expect(metricsByProvenance(r).catalog).toContain('headIn2')
    const sinCatalogo = buildReport({ ...novato, headIn2: 100 })
    expect(metricsByProvenance(sinCatalogo).default).toContain('headIn2')
  })
})

describe('pendingFields — el menú de «+ añadir dato»', () => {
  it('con lo obligatorio solo quedan los 9 campos del catálogo', () => {
    expect(pendingFields(ANALYSIS_INITIAL)).toHaveLength(FIELDS.length)
  })

  it('con el preset completo solo faltan las mediciones de tienda', () => {
    expect(pendingFields(ANALYSIS_PRESET)).toEqual([
      'stringWeightG',
      'overgripWeightG',
      'damperWeightG',
      'damperPositionCm',
      'sw',
      'tw',
      'ra',
    ])
  })

  it('al añadir un dato desaparece del menú', () => {
    const conLongitud = { ...ANALYSIS_INITIAL, lengthCm: 69 }
    expect(pendingFields(conLongitud)).not.toContain('lengthCm')
  })
})
