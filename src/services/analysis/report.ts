import {
  centerOfPercussionCm,
  mgrI,
  polarizationOf,
  recoilWeight,
  sweetSpotBand,
  vibrationNodeCm,
  type Polarization,
  type SweetSpotBand,
} from '@/services/physics/polarization'
import { balanceMmToPoints, roundTo } from '@/services/physics/units'
import { deltaSw } from '@/services/physics/swingweight'
import {
  estimateSw,
  estimateTw,
  frameSplit,
  massBreakdown,
  racquetGeometry,
  type MassBreakdown,
} from './estimate'
import {
  ANALYSIS_PRESET,
  COMPONENT_DEFAULT,
  COMPONENT_POSITION,
  FIELDS,
  type AnalysisInput,
  type FieldId,
  type OptionalFieldId,
} from './schema'
import { normalizePattern } from './validate'

/**
 * Informe — convierte una entrada validada en el conjunto de métricas que se
 * pinta (y se exporta a PDF). TS puro: la vista solo recorre `metrics`.
 *
 * Cada métrica lleva su **procedencia**, que es lo que permite que un novato
 * vea de dónde sale cada número sin entender nada de física:
 *
 * - `introduced` — lo escribió el usuario;
 * - `catalog` — lo rellenó al elegir una raqueta del catálogo Racqix;
 * - `default` — valor por defecto del preset Ezone 100 (2025);
 * - `estimated` — lo dedujo el motor (SW/TW de un novato).
 *
 * Las magnitudes derivadas (MGR/I, RW, CoP…) heredan la **menos fiable** de
 * sus fuentes: si una parte es estimada, el resultado es estimado.
 */

/** Procedencia de un valor del informe. */
export type Provenance = 'introduced' | 'catalog' | 'default' | 'estimated'

/** Menor fidelidad gana: introduced < catalog < default < estimated. */
const RANK: Record<Provenance, number> = {
  introduced: 0,
  catalog: 1,
  default: 2,
  estimated: 3,
}

function worst(a: Provenance, b: Provenance): Provenance {
  return RANK[a] >= RANK[b] ? a : b
}

/** Un valor del informe con su unidad i18n y su procedencia. */
export interface ReportMetric {
  id: FieldId | 'frameG' | 'balancePoints' | 'sw' | 'tw' | 'mgrI' | 'recoil' | 'cop' | 'node'
  /** Valor numérico ya redondeado (o el texto, en el caso del patrón). */
  value: number | string
  /** Clave i18n de la unidad (vacía para textos como el patrón). */
  unitKey: string
  provenance: Provenance
}

/** Informe completo: entradas + derivadas + desglose de masa. */
export interface AnalysisReport {
  alias: string
  input: AnalysisInput
  /** Tabla de datos (entradas + SW/TW), en orden de catálogo. */
  metrics: ReportMetric[]
  mass: MassBreakdown
  sw: ReportMetric
  tw: ReportMetric
  /** MGR/I y su clasificación (doc 01 §6.1). */
  mgrI: number
  polarization: Polarization
  /** Inercia de retroceso (doc 01 §6.2). */
  recoil: number
  /** Centro de percusión y nodo, en cm desde la base del puño. */
  copCm: number
  nodeCm: number
  band: SweetSpotBand
  /** Balance en puntos (1 pt = 1/8 in) para quien piensa en puntos. */
  balancePoints: number
  /** Procedencia de todo lo derivado: la menos fiable de sus fuentes. */
  derived: Provenance
  /** Rigidez de flexión (dato de ficha, nunca se recalcula) y su clase. */
  ra: number
  raClass: RaClass
  /** % de la masa del marco que vive en el aro (estimado por el modelo). */
  hoopPct: number
  /**
   * Las tres partes de la raqueta en cm, derivadas de longitud + superficie
   * + puño (autor, 08/12/2026): puño, garganta (hasta donde empieza la
   * cabeza) y cabeza. `headStartCm` = desde la base del puño.
   */
  geometry: { gripCm: number; throatCm: number; headCm: number; headStartCm: number }
  /**
   * Δ de cada componente del montaje (lista 2 · A): qué le aporta a SW y a
   * balance **ese** componente sobre el resto ya montado.
   */
  componentDeltas: readonly ComponentDelta[]
}

/** Aporte de un componente: ΔSW y Δbalance de añadirlo al montaje actual. */
export interface ComponentDelta {
  id: 'strings' | 'overgrip' | 'damper'
  labelKey: string
  massG: number
  positionCm: number
  dSw: number
  dBalanceMm: number
}

/** Clasificación de RA según los rangos del doc 07 §1.1. */
export type RaClass = 'soft' | 'medium' | 'stiff' | 'veryStiff'

export function classifyRa(ra: number): RaClass {
  if (ra < 60) return 'soft'
  if (ra < 66) return 'medium'
  if (ra < 70) return 'stiff'
  return 'veryStiff'
}

/** Procedencia de un campo de entrada. */
function provenanceOf(input: AnalysisInput, id: FieldId): Provenance {
  // Un campo ausente nunca puede presumir de «introducido»: su valor sale
  // del catálogo aunque en su día figurara en `given`.
  if (id !== 'weightG' && id !== 'balanceMm' && input[id as keyof AnalysisInput] === undefined) {
    return id === 'sw' || id === 'tw' ? 'estimated' : 'default'
  }
  if (input.given?.includes(id)) return 'introduced'
  // Relleno al elegir una raqueta del catálogo Racqix (badge «De serie»).
  if (input.catalog?.includes(id)) return 'catalog'
  if (id === 'sw' || id === 'tw') return 'estimated'
  return 'default'
}

/** Valor efectivo de un campo opcional: el dado o el del catálogo (Ezone). */
function effectiveValue(input: AnalysisInput, id: FieldId): number | string | undefined {
  const own = input[id as keyof AnalysisInput]
  if (own !== undefined) return own as number | string
  const rule = FIELDS.find((f) => f.id === id)
  return rule?.default
}

/** Redondeo por tipo de dato: según el paso del campo. La longitud se
 *  queda con sus dos decimales —68,58 cm no es 69 cm—. */
function present(id: string, value: number): number {
  if (id === 'lengthCm') return roundTo(value, 2)
  const step = FIELDS.find((f) => f.id === id)?.step ?? 1
  const decimals = step >= 1 ? 0 : 1
  return roundTo(value, decimals)
}

/**
 * Construye el informe a partir de una entrada **ya validada**.
 * No valida aquí: si hay errores, la vista no lo pinta.
 */
export function buildReport(input: AnalysisInput): AnalysisReport {
  const mass = massBreakdown(input)
  const swEstimate = estimateSw(input)
  const twEstimate = estimateTw(input)

  const lengthCm = (input.lengthCm ?? ANALYSIS_PRESET.lengthCm!) as number
  const balanceMm = input.balanceMm
  const sw = swEstimate.value
  const tw = twEstimate.value
  const balanceCm = balanceMm / 10

  const ratio = mgrI(sw, input.weightG, balanceCm)
  const band = sweetSpotBand(sw, input.weightG, balanceCm)

  // SW/TW: si el usuario lo midió, «Introducido»; si salió del catálogo al
  // elegir la raqueta, «De serie»; si lo dedujo el motor, «Estimado».
  const swProvenance: Provenance =
    swEstimate.source === 'measured'
      ? input.given?.includes('sw')
        ? 'introduced'
        : input.catalog?.includes('sw')
          ? 'catalog'
          : 'introduced'
      : 'estimated'
  const twProvenance: Provenance =
    twEstimate.source === 'measured'
      ? input.given?.includes('tw')
        ? 'introduced'
        : input.catalog?.includes('tw')
          ? 'catalog'
          : 'introduced'
      : 'estimated'
  // Magnitud derivada: la menos fiable de sus fuentes (peso, balance, SW).
  const derived: Provenance = [
    provenanceOf(input, 'weightG'),
    provenanceOf(input, 'balanceMm'),
    swProvenance,
  ].reduce(worst)

  // Tabla de datos en el orden del catálogo, con los obligatorios delante.
  const metrics: ReportMetric[] = [
    {
      id: 'weightG',
      value: present('weightG', input.weightG),
      unitKey: 'analysis.unit.g',
      provenance: provenanceOf(input, 'weightG'),
    },
    {
      id: 'balanceMm',
      value: present('balanceMm', balanceMm),
      unitKey: 'analysis.unit.mm',
      provenance: provenanceOf(input, 'balanceMm'),
    },
    {
      // Datos básicos del informe (autor): peso, balance, longitud y cabeza.
      id: 'lengthCm',
      value: present('lengthCm', lengthCm),
      unitKey: 'analysis.unit.cm',
      provenance: provenanceOf(input, 'lengthCm'),
    },
    {
      id: 'headIn2',
      value: present('headIn2', Number(effectiveValue(input, 'headIn2') ?? 100)),
      unitKey: 'analysis.unit.in2',
      provenance: provenanceOf(input, 'headIn2'),
    },
    // Los componentes solo aparecen si el montaje los lleva: si no, poner
    // «Peso de las cuerdas 18 g» en el informe daría a entender que esos
    // gramos ya están incluidos en el peso (petición del autor, 11/12/2026).
    ...FIELDS.filter((rule) => !rule.requires || input.montaje?.[rule.requires]).map((rule) => {
      // SW y TW sin dato: en la tabla manda la ESTIMACIÓN del motor, no el
      // valor por defecto del catálogo — si el badge dice «estimado», el
      // número tiene que ser el estimado (coherencia con MGR/I y rangos).
      const raw =
        rule.id === 'sw' && input.sw === undefined
          ? swEstimate.value
          : rule.id === 'tw' && input.tw === undefined
            ? twEstimate.value
            : effectiveValue(input, rule.id)
      const value =
        rule.kind === 'pattern'
          ? normalizePattern(String(raw ?? rule.default))
          : present(rule.id, Number(raw ?? rule.default))
      // SW y TW: su procedencia la decide la estimación, no el simple hecho
      // de tener número en el campo.
      const provenance =
        rule.id === 'sw'
          ? swProvenance
          : rule.id === 'tw'
            ? twProvenance
            : provenanceOf(input, rule.id)
      return {
        id: rule.id,
        value,
        unitKey: rule.unitKey,
        provenance,
      } satisfies ReportMetric
    }),
  ]

  return {
    alias: input.alias?.trim() || '',
    input,
    metrics,
    mass,
    sw: { id: 'sw', value: sw, unitKey: 'analysis.unit.kgcm2', provenance: swProvenance },
    tw: { id: 'tw', value: tw, unitKey: 'analysis.unit.kgcm2', provenance: twProvenance },
    mgrI: roundTo(ratio, 2),
    polarization: polarizationOf(ratio),
    recoil: roundTo(recoilWeight(sw, input.weightG, balanceCm), 0),
    copCm: roundTo(centerOfPercussionCm(ratio), 1),
    nodeCm: roundTo(vibrationNodeCm(ratio), 1),
    band,
    balancePoints: roundTo(balanceMmToPoints(lengthCm * 10, balanceMm), 1),
    derived,
    ra: Number(effectiveValue(input, 'ra') ?? 68),
    raClass: classifyRa(Number(effectiveValue(input, 'ra') ?? 68)),
    hoopPct: frameSplit(input),
    componentDeltas: componentDeltasOf(input),
    geometry: (() => {
      const geo = racquetGeometry(
        lengthCm,
        Number(effectiveValue(input, 'headIn2') ?? 100),
        input.gripLenCm,
      )
      return {
        gripCm: roundTo(geo.gripLenCm, 1),
        throatCm: roundTo(geo.throatCm, 1),
        headCm: roundTo(geo.headLenCm, 1),
        headStartCm: roundTo(geo.x1Cm, 1),
      }
    })(),
  }
}

/** Métricas de procedencia (para tests y para filtrar en la vista). */
/**
 * Δ de cada componente (lista 2 · A): cuánto aporta **ese** componente al
 * montaje actual. El ΔSW sale del motor (`deltaSw`); el Δbalance se calcula
 * quitándole su masa y su momento al montaje y viendo dónde queda el eje.
 */
function componentDeltasOf(input: AnalysisInput): ComponentDelta[] {
  const labels: Record<ComponentDelta['id'], string> = {
    strings: 'analysis.field.stringWeight',
    overgrip: 'analysis.field.overgripWeight',
    damper: 'analysis.field.damperWeight',
  }
  const parts: { id: ComponentDelta['id']; massG: number; positionCm: number }[] = []
  if (input.montaje.strung) {
    parts.push({
      id: 'strings',
      massG: input.stringWeightG ?? COMPONENT_DEFAULT.stringWeightG,
      positionCm: COMPONENT_POSITION.stringWeightG,
    })
  }
  if (input.montaje.overgrip) {
    parts.push({
      id: 'overgrip',
      massG: input.overgripWeightG ?? COMPONENT_DEFAULT.overgripWeightG,
      positionCm: COMPONENT_POSITION.overgripWeightG,
    })
  }
  if (input.montaje.damper) {
    parts.push({
      id: 'damper',
      massG: input.damperWeightG ?? COMPONENT_DEFAULT.damperWeightG,
      positionCm: input.damperPositionCm ?? COMPONENT_POSITION.damperWeightG,
    })
  }

  const totalG = input.weightG
  const totalMoment = totalG * (input.balanceMm / 10)
  return parts.map((p) => {
    const restG = totalG - p.massG
    const restMoment = totalMoment - p.massG * p.positionCm
    const withoutCm = restG > 0 ? restMoment / restG : input.balanceMm / 10
    return {
      id: p.id,
      labelKey: labels[p.id],
      massG: p.massG,
      positionCm: p.positionCm,
      dSw: roundTo(deltaSw(p.massG, p.positionCm), 1),
      dBalanceMm: roundTo((input.balanceMm / 10 - withoutCm) * 10, 1),
    }
  })
}

export function metricsByProvenance(report: AnalysisReport): Record<Provenance, string[]> {
  const out: Record<Provenance, string[]> = {
    introduced: [],
    catalog: [],
    default: [],
    estimated: [],
  }
  for (const m of report.metrics) out[m.provenance].push(String(m.id))
  return out
}

/** ¿Todo lo del informe lo introdujo el usuario (perfil avanzado)? */
export function isFullyIntroduced(report: AnalysisReport): boolean {
  const p = metricsByProvenance(report)
  return p.default.length === 0 && p.estimated.length === 0 && p.catalog.length === 0
}

/** Campos del catálogo que el usuario aún no ha añadido. */
export function pendingFields(input: AnalysisInput): OptionalFieldId[] {
  const pending: OptionalFieldId[] = []
  for (const rule of FIELDS) {
    if (input[rule.id as keyof AnalysisInput] === undefined) pending.push(rule.id)
  }
  return pending
}
