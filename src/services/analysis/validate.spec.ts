import { describe, expect, it } from 'vitest'
import { ANALYSIS_PRESET, type AnalysisInput } from './schema'
import { isValidPattern, normalizePattern, validateInput, warnInput } from './validate'

/** Base válida: el preset Ezone. */
const base = (): AnalysisInput => ({ ...ANALYSIS_PRESET })

const withField = (patch: Partial<AnalysisInput>): AnalysisInput => ({ ...base(), ...patch })

describe('warnInput — SW que no cuadra con el montaje (aviso, no bloquea)', () => {
  it('sin encordar y SW por encima del rango avisa, pero no bloquea', () => {
    const aviso = warnInput(withField({ sw: 320 }))
    expect(aviso).toHaveLength(1)
    expect(aviso[0]?.key).toBe('analysis.warn.swUnstrung')
    // sigue siendo válido para generar informe y para cargar enlaces antiguos
    expect(validateInput(withField({ sw: 320 }))).toEqual([])
  })

  it('con cuerdas ese mismo SW no avisa; y uno bajo encordado sí', () => {
    const encordada = { ...base().montaje, strung: true }
    expect(warnInput(withField({ sw: 320, montaje: encordada }))).toEqual([])
    const bajo = warnInput(withField({ sw: 240, montaje: encordada }))
    expect(bajo).toHaveLength(1)
    expect(bajo[0]?.key).toBe('analysis.warn.swStrung')
  })

  it('sin SW no hay nada que avisar', () => {
    expect(warnInput(base())).toEqual([])
  })
})

describe('validateInput — rangos realistas', () => {
  it('el preset Ezone es válido', () => {
    expect(validateInput(base())).toEqual([])
  })

  it('peso obligatorio: sin valor o no numérico → error', () => {
    expect(validateInput(withField({ weightG: Number.NaN }))[0]?.key).toBe(
      'analysis.error.required',
    )
  })

  it('peso fuera de rango (junior antiguo o absurdo) → error con los límites', () => {
    const bajo = validateInput(withField({ weightG: 80 }))[0]
    expect(bajo?.key).toBe('analysis.error.range')
    expect(bajo?.params).toMatchObject({ min: 140, max: 450 })

    expect(validateInput(withField({ weightG: 900 }))[0]?.key).toBe('analysis.error.range')
    // ni cero ni negativo
    expect(validateInput(withField({ weightG: -300 })).length).toBeGreaterThan(0)
    expect(validateInput(withField({ weightG: 0 })).length).toBeGreaterThan(0)
  })

  it('balance: rango 250-370 mm', () => {
    expect(validateInput(withField({ balanceMm: 200 }))[0]?.key).toBe('analysis.error.range')
    expect(validateInput(withField({ balanceMm: 400 }))[0]?.key).toBe('analysis.error.range')
    expect(validateInput(withField({ balanceMm: 0 })).length).toBeGreaterThan(0)
  })

  it('longitud: junior de 26 in (66 cm) pasa, 80 cm no', () => {
    expect(validateInput(withField({ lengthCm: 66 }))).toEqual([])
    expect(validateInput(withField({ lengthCm: 80 }))[0]?.key).toBe('analysis.error.range')
  })

  it('superficie: cabeza de madera (65 in²) pasa, 200 no', () => {
    expect(validateInput(withField({ headIn2: 65 }))).toEqual([])
    expect(validateInput(withField({ headIn2: 200 }))[0]?.key).toBe('analysis.error.range')
  })

  it('SW y TW: los acepta en su rango y rechaza el absurdo', () => {
    expect(validateInput(withField({ sw: 315, tw: 7 }))).toEqual([])
    expect(validateInput(withField({ sw: 10 }))[0]?.field).toBe('sw')
    expect(validateInput(withField({ tw: 0 }))[0]?.field).toBe('tw')
    expect(validateInput(withField({ tw: 60 }))[0]?.field).toBe('tw')
  })

  it('pesos de componentes: solo en su rango', () => {
    expect(
      validateInput(
        withField({
          montaje: { strung: true, overgrip: false, damper: false },
          stringWeightG: 17.2,
        }),
      ),
    ).toEqual([])
    const malo = withField({
      montaje: { strung: true, overgrip: false, damper: false },
      stringWeightG: 5,
    })
    expect(validateInput(malo)[0]?.field).toBe('stringWeightG')
  })
})

describe('validateInput — coherencias', () => {
  it('sin cuerdas no hay antivibrador', () => {
    const i = withField({ montaje: { strung: false, overgrip: false, damper: true } })
    expect(validateInput(i)[0]?.key).toBe('analysis.error.damperNeedsStrings')
  })

  it('el marco que queda tras los componentes no puede ser absurdo', () => {
    // 140 g (el mínimo) con 18+6+3 de componentes → 113 g de marco: imposible.
    const i = withField({
      weightG: 140,
      montaje: { strung: true, overgrip: true, damper: true },
    })
    expect(validateInput(i).some((x) => x.key === 'analysis.error.frameMass')).toBe(true)
  })

  it('el balance no puede quedarse en la punta', () => {
    const i = withField({ lengthCm: 66, balanceMm: 365 })
    expect(validateInput(i).some((x) => x.key === 'analysis.error.balanceLength')).toBe(true)
  })

  it('el alias es texto corto', () => {
    expect(validateInput(withField({ alias: 'mi ezone' }))).toEqual([])
    expect(validateInput(withField({ alias: 'x'.repeat(60) }))[0]?.key).toBe('analysis.error.alias')
  })

  it('la versión del esquema tiene que cuadrar (QR de otra app)', () => {
    const i = { ...base(), v: 99 as unknown as 1 }
    expect(validateInput(i)[0]?.key).toBe('analysis.error.version')
  })
})

describe('patrones de encordado', () => {
  it('acepta 16×19, 16x19 y 18 * 20', () => {
    expect(isValidPattern('16×19')).toBe(true)
    expect(isValidPattern('16x19')).toBe(true)
    expect(isValidPattern('18 * 20')).toBe(true)
    expect(isValidPattern('16×15')).toBe(true)
  })

  it('rechaza patrones imposibles', () => {
    expect(isValidPattern('12×12')).toBe(false)
    expect(isValidPattern('22×19')).toBe(false)
    expect(isValidPattern('dieciséis')).toBe(false)
  })

  it('normaliza a «16×19»', () => {
    expect(normalizePattern(' 16x19 ')).toBe('16×19')
    expect(normalizePattern('18*20')).toBe('18×20')
  })
})
