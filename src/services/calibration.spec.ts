// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  activeFactors,
  calibrate,
  clearCalibration,
  parseCalibration,
  readCalibration,
  resetCalibrationCache,
  writeCalibration,
  type CalMeasure,
  type CalTest,
} from './calibration'
import { computeBalanceCm, computeBalanceCmRaw } from '@/services/physics/balance'
import { deltaSw, deltaSwRaw } from '@/services/physics/swingweight'
import { deltaTw, deltaTwRaw } from '@/services/physics/twistweight'

/** Raqueta de prueba: 300 g @ 32 cm, SW 300, TW 7 (con máquina que lo mide). */
const ANTES: CalMeasure = { weightG: 300, balanceCm: 32, sw: 300, tw: 7 }

/** Después de 10 g a las 12 (x = 67): EXACTAMENTE lo que predice la app. */
const DESPUES_PERFECTO: CalMeasure = (() => {
  const teoBal = (300 * 32 + 10 * 67) / (300 + 10) - 32 // Δ balance real = teórico
  return {
    weightG: 310,
    balanceCm: 32 + teoBal,
    sw: 300 + (10 / 1000) * (67 - 10) ** 2,
    tw: 7,
  }
})()

const PRUEBA_12: CalTest = {
  zone: 'head',
  massG: 10,
  xCm: 67,
  before: ANTES,
  after: DESPUES_PERFECTO,
}

describe('calibration · teórico vs real', () => {
  it('con medidas perfectas el factor es 1 y no hay avisos', () => {
    const { factors, rows, warnings } = calibrate([PRUEBA_12])
    expect(factors.balance).toBeCloseTo(1, 6)
    expect(factors.sw).toBeCloseTo(1, 6)
    expect(factors.weightG).toBeCloseTo(0, 6)
    expect(factors.tw).toBeNull() // sin prueba de 3/9 no se calibra
    expect(warnings).toEqual([])
    expect(rows.map((r) => r.key)).toEqual(['weight', 'balance', 'sw'])
  })

  it('si la máquina mueve el SW un 30 % de más, el factor se va de banda: se avisa y NO se aplica', () => {
    const swTeo = (10 / 1000) * (67 - 10) ** 2
    const after: CalMeasure = { ...DESPUES_PERFECTO, sw: 300 + swTeo * 1.3 }
    const { factors, rows, warnings } = calibrate([{ ...PRUEBA_12, after }])
    // la tabla enseña el crudo…
    expect(rows.find((r) => r.key === 'sw')?.factor).toBeCloseTo(1.3, 6)
    // …pero los cálculos siguen con el modelo teórico
    expect(factors.sw).toBe(1)
    expect(warnings).toContain('sw.range')
  })

  it('el offset de peso es la diferencia en gramos, no un factor', () => {
    const after: CalMeasure = { ...DESPUES_PERFECTO, weightG: 311.5 }
    const { factors, rows, warnings } = calibrate([{ ...PRUEBA_12, after }])
    expect(factors.weightG).toBeCloseTo(1.5, 6)
    expect(rows[0]?.factor).toBeNull()
    expect(warnings).not.toContain('weight.offset') // 1,5 g < 2 g
  })

  it('el TW solo sale de la prueba de 3/9 (a las 12 no hay señal)', () => {
    // 10 g a 3/9 (x = 53): la máquina da exactamente el teórico
    const twTeo = (10 / 1000) * 13.2 ** 2
    const prueba39: CalTest = {
      zone: 'wide',
      massG: 10,
      xCm: 53,
      before: ANTES,
      after: { weightG: 310, balanceCm: 32.2, sw: 318.5, tw: 7 + twTeo },
    }
    const { factors, rows } = calibrate([PRUEBA_12, prueba39])
    expect(factors.tw).toBeCloseTo(1, 6)
    expect(rows.some((r) => r.key === 'tw')).toBe(true)
  })

  it('si el control de 5 g no concuerda con el de 10 g, avisa', () => {
    const swTeo5 = (5 / 1000) * (67 - 10) ** 2
    const control: CalTest = {
      zone: 'head',
      massG: 5,
      xCm: 67,
      before: ANTES,
      // el control da un factor distinto al principal (1,1): 1,25·5 g
      after: {
        weightG: 305,
        balanceCm: DESPUES_PERFECTO.balanceCm,
        sw: 300 + swTeo5 * 1.25,
        tw: null,
      },
    }
    const { factors, warnings } = calibrate([PRUEBA_12, control])
    expect(factors.sw).toBeCloseTo(1, 6) // el principal manda, el control solo avisa
    expect(warnings).toContain('tests.mismatch')
  })

  it('sin ninguna prueba no hay nada que calibrar', () => {
    const { factors, warnings } = calibrate([])
    expect(warnings).toEqual(['tests.noSignal'])
    expect(factors.sw).toBe(1)
    expect(factors.tw).toBeNull()
  })
})

describe('calibration · guardado', () => {
  beforeEach(() => {
    localStorage.clear()
    resetCalibrationCache()
    clearCalibration()
    resetCalibrationCache()
  })

  it('guarda, lee y el caché devuelve los factores activos', () => {
    const { factors } = calibrate([PRUEBA_12])
    writeCalibration({
      enabled: true,
      data: {
        at: '2026-12-17T10:00:00.000Z',
        lengthCm: 68.5,
        tests: [PRUEBA_12],
        factors,
        warnings: [],
      },
    })
    resetCalibrationCache()
    expect(readCalibration()?.enabled).toBe(true)
    expect(readCalibration()?.data?.factors.sw).toBeCloseTo(1, 6)
    expect(activeFactors()?.sw).toBeCloseTo(1, 6)

    // apagada = modelo teórico puro (los factores no se aplican)
    writeCalibration({ enabled: false, data: readCalibration()!.data })
    resetCalibrationCache()
    expect(activeFactors()).toBeNull()
  })

  it('un JSON roto se descarta entero: nada de calibración', () => {
    expect(parseCalibration('{"enabled": "sí"}')).toBeNull()
    expect(parseCalibration('basura')).toBeNull()
    expect(parseCalibration('{"enabled":true,"data":{"tests":"no"}}')).toBeNull()
    expect(parseCalibration('{"enabled":true,"data":null}')).toEqual({
      enabled: true,
      data: null,
    })
  })

  it('una medida con TW ausente (null) es válida', () => {
    const sinTw: CalTest = {
      ...PRUEBA_12,
      before: { ...ANTES, tw: null },
      after: { ...DESPUES_PERFECTO, tw: null },
    }
    const ok = parseCalibration(
      JSON.stringify({
        enabled: true,
        data: {
          at: 'x',
          lengthCm: 68.5,
          tests: [sinTw],
          factors: { weightG: 0, balance: 1, sw: 1, tw: null },
          warnings: [],
        },
      }),
    )
    expect(ok?.data?.tests[0]?.before.tw).toBeNull()
  })
})

describe('calibration · la física aplica los factores', () => {
  const balTeo = computeBalanceCmRaw(300, 32, [{ massG: 10, positionCm: 67 }]) - 32
  const swTeo = deltaSwRaw(10, 67)

  /** Prueba cuyo «después» se desvía de la teoría por los factores dados. */
  function pruebaCon(swK: number, balK: number): CalTest {
    return {
      zone: 'head',
      massG: 10,
      xCm: 67,
      before: ANTES,
      after: {
        weightG: 310,
        balanceCm: 32 + balTeo * balK,
        sw: 300 + swTeo * swK,
        tw: null,
      },
    }
  }

  beforeEach(() => {
    localStorage.clear()
    resetCalibrationCache()
    clearCalibration()
    resetCalibrationCache()
  })

  it('sin calibración, la física es el teórico puro', () => {
    expect(deltaSw(10, 67)).toBeCloseTo(swTeo, 9)
    expect(computeBalanceCm(300, 32, [{ massG: 10, positionCm: 67 }])).toBeCloseTo(32 + balTeo, 9)
  })

  it('activada, deltaSw y el balance aplican su factor ×; el crudo no se toca', () => {
    const prueba = pruebaCon(1.1, 0.95)
    const { factors } = calibrate([prueba])
    expect(factors.sw).toBeCloseTo(1.1, 6)
    expect(factors.balance).toBeCloseTo(0.95, 6)

    writeCalibration({
      enabled: true,
      data: { at: 'x', lengthCm: 68.5, tests: [prueba], factors, warnings: [] },
    })

    expect(deltaSw(10, 67)).toBeCloseTo(swTeo * 1.1, 6)
    expect(deltaSwRaw(10, 67)).toBeCloseTo(swTeo, 6)
    expect(computeBalanceCm(300, 32, [{ massG: 10, positionCm: 67 }])).toBeCloseTo(
      32 + balTeo * 0.95,
      6,
    )
    expect(computeBalanceCmRaw(300, 32, [{ massG: 10, positionCm: 67 }])).toBeCloseTo(
      32 + balTeo,
      6,
    )
    // el balance que teclea el usuario no se corrige
    expect(computeBalanceCm(300, 32, [])).toBe(32)
  })

  it('desactivada, la física vuelve al teórico', () => {
    const prueba = pruebaCon(1.1, 1.05)
    const { factors } = calibrate([prueba])
    writeCalibration({
      enabled: false,
      data: { at: 'x', lengthCm: 68.5, tests: [prueba], factors, warnings: [] },
    })
    expect(deltaSw(10, 67)).toBeCloseTo(swTeo, 9)
    expect(deltaTw(4, 13)).toBeCloseTo(deltaTwRaw(4, 13), 9)
  })

  it('un factor fuera de banda se guarda pero NO se aplica', () => {
    const prueba = pruebaCon(3, 1) // loco: ×3
    const { factors, warnings } = calibrate([prueba])
    expect(warnings).toContain('sw.range')
    expect(factors.sw).toBe(1)
    writeCalibration({
      enabled: true,
      data: { at: 'x', lengthCm: 68.5, tests: [prueba], factors, warnings },
    })
    expect(deltaSw(10, 67)).toBeCloseTo(swTeo, 9)
  })
})
