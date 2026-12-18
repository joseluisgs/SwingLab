import { subirConfig } from '@/services/backend/queue'
import { readSetting, writeSetting } from '@/services/storage/local'
import { computeBalanceCmRaw } from '@/services/physics/balance'
import { deltaSwRaw } from '@/services/physics/swingweight'
import { deltaTwPairRaw } from '@/services/physics/twistweight'
import { setCalFactors } from '@/services/physics/calFactors'
import { lateralRAt } from '@/services/experiment/compute'

/**
 * Calibración de la máquina del usuario (tarea 5, 17/12/2026).
 *
 * El técnico mide una raqueta con SU máquina, pone una masa conocida
 * (10 g a las 12; opcional 5 g de control y 10 g a 3/9 para el TW) y
 * vuelve a medir. Comparamos el **teórico** (nuestras fórmulas) con el
 * **real** (medido − medido) y guardamos la corrección:
 *
 *  · **peso** → offset en gramos (una báscula descuadra fijo);
 *  · **balance, SW y TW** → factor real/teórico (×): la desviación es
 *    proporcional, no una suma constante que cambiaría de signo mal).
 *
 * Un solo interruptor (`enabled`) compartido por Configuración y las
 * cuatro vistas: desactivado = modelo teórico puro (factores 1).
 */
export const CALIBRATION_KEY = 'swinglab.calibration'

/** Medidas de la raqueta con la máquina del usuario (`tw` null = no la mide). */
export interface CalMeasure {
  weightG: number
  balanceCm: number
  sw: number
  tw: number | null
}

/** Una prueba: masa conocida puesta en una posición, antes y después. */
export interface CalTest {
  /** `head` = 12 en punto (balance y SW); `wide` = 3 y 9 (TW). */
  zone: 'head' | 'wide'
  massG: number
  /** Posición desde la base del puño, en cm. */
  xCm: number
  /** La raqueta medida antes de poner la masa (compartida entre pruebas). */
  before: CalMeasure
  after: CalMeasure
}

/** Corrección por magnitud. */
export interface CalFactors {
  /** Offset en gramos: se SUMA a lo predicho. */
  weightG: number
  /** Factor (×) sobre el cambio de balance. */
  balance: number
  /** Factor (×) sobre el ΔSW. */
  sw: number
  /** Factor (×) sobre el ΔTW; null = sin calibrar. */
  tw: number | null
}

export type CalWarning =
  'balance.range' | 'sw.range' | 'tw.range' | 'weight.offset' | 'tests.mismatch' | 'tests.noSignal'

/** Fila de la tabla teórico/real/diferencia/factor. */
export interface CalRow {
  key: 'weight' | 'balance' | 'sw' | 'tw'
  /** Δ que predice la app (para el peso, la masa puesta). */
  theory: number
  /** Δ que ha medido la máquina (después − antes). */
  real: number
  /** real − teórico. */
  diff: number
  /** real / teórico; null cuando no hay señal (no se puede dividir). */
  factor: number | null
}

export interface CalibrationData {
  /** ISO de cuándo se calibró. */
  at: string
  lengthCm: number
  tests: CalTest[]
  factors: CalFactors
  warnings: CalWarning[]
}

/** Lo guardado: los datos y el interruptor único de toda la app. */
export interface CalibrationSaved {
  enabled: boolean
  data: CalibrationData | null
}

/** Fuera de estas bandas, el factor no se aplica sin avisar. */
const FACTOR_MIN = 0.8
const FACTOR_MAX = 1.25
/** Offset de peso en gramos por encima del cual la báscula no cuadra. */
const PESO_OFFSET_MAX = 2
/** Si dos pruebas dan factores que difieren más de esto, no concuerdan. */
const MISMATCH = 0.05

/**
 * Factor apto para aplicar: fuera de la banda se vuelve al modelo teórico
 * (factor 1 / sin TW) — en la tabla se enseña el valor crudo con su
 * aviso, pero los cálculos NO se corrigen con una locura.
 */
function aplicable(k: number | null): number | null {
  if (k === null) return null
  return k >= FACTOR_MIN && k <= FACTOR_MAX ? k : null
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function factor(real: number, theory: number): number | null {
  if (Math.abs(theory) < 1e-9) return null
  return real / theory
}

/**
 * Calibra: teórico (nuestras fórmulas) vs real (medido − medido) por
 * magnitud. La prueba principal es la de 10 g a las 12; la de 5 g solo
 * sirve de control de consistencia y la de 3/9 es la que da señal para
 * el TW.
 */
export function calibrate(tests: readonly CalTest[]): {
  factors: CalFactors
  rows: CalRow[]
  warnings: CalWarning[]
} {
  const principal =
    tests.find((t) => t.zone === 'head' && t.massG >= 10) ?? tests.find((t) => t.zone === 'head')
  const control = tests.find((t) => t.zone === 'head' && t !== principal)
  const tresNueve = tests.find((t) => t.zone === 'wide')
  const warnings: CalWarning[] = []
  const rows: CalRow[] = []

  if (!principal) {
    return {
      factors: { weightG: 0, balance: 1, sw: 1, tw: null },
      rows,
      warnings: ['tests.noSignal'],
    }
  }

  // peso: offset en gramos (la báscula descuadra fijo, no por porcentaje)
  const pesoReal = principal.after.weightG - principal.before.weightG
  const pesoTeo = principal.massG
  rows.push({
    key: 'weight',
    theory: pesoTeo,
    real: pesoReal,
    diff: pesoReal - pesoTeo,
    factor: null,
  })
  if (Math.abs(pesoReal - pesoTeo) > PESO_OFFSET_MAX) warnings.push('weight.offset')

  // balance: Δ teórico con NUESTRA fórmula en crudo (sin factor: la
  // calibración no se aplica a sí misma) sobre los datos «antes»
  const balTeo =
    computeBalanceCmRaw(principal.before.weightG, principal.before.balanceCm, [
      { massG: principal.massG, positionCm: principal.xCm },
    ]) - principal.before.balanceCm
  const balReal = principal.after.balanceCm - principal.before.balanceCm
  const kBal = factor(balReal, balTeo)
  rows.push({ key: 'balance', theory: balTeo, real: balReal, diff: balReal - balTeo, factor: kBal })
  if (kBal !== null && (kBal < FACTOR_MIN || kBal > FACTOR_MAX)) {
    warnings.push('balance.range')
  }

  // SW: Δ teórico = (m/1000)·(x − 10)²
  const swTeo = deltaSwRaw(principal.massG, principal.xCm)
  const swReal = principal.after.sw - principal.before.sw
  const kSw = factor(swReal, swTeo)
  rows.push({ key: 'sw', theory: swTeo, real: swReal, diff: swReal - swTeo, factor: kSw })
  if (kSw !== null && (kSw < FACTOR_MIN || kSw > FACTOR_MAX)) warnings.push('sw.range')

  // control de consistencia: la otra masa (5 g) debe dar el mismo factor
  if (control && kSw !== null) {
    const cTeo = deltaSwRaw(control.massG, control.xCm)
    const cReal = control.after.sw - control.before.sw
    const kCtrl = factor(cReal, cTeo)
    if (kCtrl !== null && Math.abs(kCtrl / kSw - 1) > MISMATCH) {
      warnings.push('tests.mismatch')
    }
  }

  // TW: solo la prueba de 3/9 tiene señal (a las 12 el teórico es ~0)
  let kTw: number | null = null
  if (tresNueve) {
    const twTeo = deltaTwPairRaw(tresNueve.massG, lateralRAt(tresNueve.xCm))
    const twReal =
      tresNueve.after.tw !== null && tresNueve.before.tw !== null
        ? tresNueve.after.tw - tresNueve.before.tw
        : NaN
    if (Number.isFinite(twReal)) {
      kTw = factor(twReal, twTeo)
      rows.push({
        key: 'tw',
        theory: twTeo,
        real: twReal,
        diff: twReal - twTeo,
        factor: kTw,
      })
      if (kTw !== null && (kTw < FACTOR_MIN || kTw > FACTOR_MAX)) warnings.push('tw.range')
    }
  }

  return {
    factors: {
      weightG: pesoReal - pesoTeo,
      balance: aplicable(kBal) ?? 1,
      sw: aplicable(kSw) ?? 1,
      tw: aplicable(kTw),
    },
    rows,
    warnings,
  }
}

/* ------------------------------ almacenamiento ------------------------- */

function isMeasure(v: unknown): v is CalMeasure {
  if (!v || typeof v !== 'object') return false
  const m = v as Record<string, unknown>
  return isNum(m.weightG) && isNum(m.balanceCm) && isNum(m.sw) && (m.tw === null || isNum(m.tw))
}

function isTest(v: unknown): v is CalTest {
  if (!v || typeof v !== 'object') return false
  const t = v as Record<string, unknown>
  return (
    (t.zone === 'head' || t.zone === 'wide') &&
    isNum(t.massG) &&
    t.massG > 0 &&
    // posición imposible = dato roto (el bug del campo vacío guardaba 0):
    // se descarta la calibración entera y se vuelve a medir
    isNum(t.xCm) &&
    t.xCm > 0 &&
    t.xCm <= 68.5 &&
    isMeasure(t.before) &&
    isMeasure(t.after)
  )
}

function isFactors(v: unknown): v is CalFactors {
  if (!v || typeof v !== 'object') return false
  const f = v as Record<string, unknown>
  return isNum(f.weightG) && isNum(f.balance) && isNum(f.sw) && (f.tw === null || isNum(f.tw))
}

const WARNINGS: readonly CalWarning[] = [
  'balance.range',
  'sw.range',
  'tw.range',
  'weight.offset',
  'tests.mismatch',
  'tests.noSignal',
]

/**
 * Valida lo guardado. Roto = nada de calibración (el aviso dice «se usa
 * el modelo teórico»), nunca un error en pantalla.
 */
export function parseCalibration(raw: string): CalibrationSaved | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const s = data as Record<string, unknown>
  if (typeof s.enabled !== 'boolean') return null
  if (s.data === null) return { enabled: s.enabled, data: null }
  if (!s.data || typeof s.data !== 'object') return null
  const d = s.data as Record<string, unknown>
  if (!isNum(d.lengthCm) || !Array.isArray(d.tests) || !d.tests.every(isTest)) return null
  if (!isFactors(d.factors)) return null
  if (
    !Array.isArray(d.warnings) ||
    !d.warnings.every((w) => (WARNINGS as readonly string[]).includes(w as string))
  ) {
    return null
  }
  if (typeof d.at !== 'string') return null
  return {
    enabled: s.enabled,
    data: {
      at: d.at,
      lengthCm: d.lengthCm,
      tests: d.tests as CalTest[],
      factors: d.factors,
      warnings: d.warnings as CalWarning[],
    },
  }
}

/**
 * Guarda (o borra) la calibración. El caché en memoria es lo que lee la
 * física en cada cálculo: un `localStorage` por `deltaSw` sería un
 * desastre de rendimiento.
 */
let cache: CalibrationSaved | null | undefined

export function readCalibration(): CalibrationSaved | null {
  if (cache === undefined) {
    const raw = readSetting(CALIBRATION_KEY)
    cache = raw ? parseCalibration(raw) : null
  }
  return cache
}

export function writeCalibration(saved: CalibrationSaved): void {
  writeSetting(CALIBRATION_KEY, JSON.stringify(saved))
  cache = saved
  publicar()
  subirConfig({ calibration: saved })
}

/** Borra la calibración y su interruptor. */
export function clearCalibration(): void {
  writeSetting(CALIBRATION_KEY, '')
  cache = null
  publicar()
  subirConfig({ calibration: null })
}

/** Para tests: olvida el caché y vuelve a leer. */
export function resetCalibrationCache(): void {
  cache = undefined
}

/** Los factores vigentes según el caché (con la banda ya aplicada). */
function factoresVigentes(): CalFactors | null {
  const s = cache
  if (!s?.enabled || !s.data) return null
  const f = s.data.factors
  return {
    weightG: f.weightG,
    balance: aplicable(f.balance) ?? 1,
    sw: aplicable(f.sw) ?? 1,
    tw: aplicable(f.tw),
  }
}

/**
 * Publica en la física lo que haya guardado: `deltaSw`, `deltaTw` y
 * `computeBalanceCm` leen `calFactors`, no `localStorage`.
 */
function publicar(): void {
  readCalibration() // asegura el caché cargado (sin recursión: no publica)
  setCalFactors(factoresVigentes())
}

/**
 * Factores activos para la física: null = modelo teórico puro (sin
 * calibrar o apagada).
 */
export function activeFactors(): CalFactors | null {
  readCalibration()
  return factoresVigentes()
}

// al arrancar la app, la física ya lee lo que haya guardado
publicar()
