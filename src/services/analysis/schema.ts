import { BUILD_BASE, BUILD_PARTS } from '@/components/lab/build'
import { INCH_TO_CM, STANDARD_LENGTH_IN } from '@/services/physics/constants'
import type { RacquetRef } from '@/services/racqix'

/**
 * Esquema del análisis de raqueta — fuente única de verdad de los datos que
 * acepta el informe, sus rangos realistas y los valores por defecto.
 *
 * Tres perfiles de usuario conviven en el mismo esquema (decisión del autor):
 *
 * - **novato** — solo rellena peso, balance y el estado de montaje; todo lo
 *   demás se resuelve con valores por defecto o estimaciones, y así se
 *   declara en el informe (badges «por defecto» / «estimado»);
 * - **normal** — añade con «+ añadir dato» los campos que sí conoce;
 * - **avanzado** — conoce hasta el peso de sus cuerdas: rellena
 *   `stringWeightG` / `overgripWeightG` / `damperWeightG` y sus mediciones
 *   de tienda `sw` / `tw`; nada queda estimado.
 *
 * Los por defecto son la ficha de la Yonex Ezone 100 (2025) 300 g del doc 09 §1,
 * la referencia que el autor pidió. Rangos: junior, madera antigua y custom
 * caben; lo que no cabe es cero, negativo o absurdo.
 */

/** Versión del esquema: viaja en el QR y en el localStorage. */
export const ANALYSIS_VERSION = 1 as const

/** Estado de montaje: lo que la raqueta lleva puesto cuando se mide. */
export interface Montaje {
  /** La raqueta lleva cuerdas (el peso medido las incluye). */
  strung: boolean
  /** Lleva overgrip (el peso medido lo incluye). */
  overgrip: boolean
  /** Lleva antivibrador (requiere cuerdas: se monta sobre el cordaje). */
  damper: boolean
}

/** Cualquier campo rellenable del informe. */
export type FieldId = 'alias' | 'weightG' | 'balanceMm' | OptionalFieldId

/** Datos de entrada del análisis. Todo lo no presente se resuelve después. */
export interface AnalysisInput {
  readonly v: typeof ANALYSIS_VERSION
  /** Alias opcional del informe, p. ej. «mi ezone». */
  alias?: string
  /**
   * Campos que el usuario escribió a mano. Los que no están aquí se pintan en
   * el informe como «por defecto» (preset Ezone) o «estimado» (SW/TW): es la
   * base de los badges de procedencia y viaja en el QR para que el informe
   * compartido sea honesto en el móvil de quien lo escanea.
   */
  given?: readonly FieldId[]
  /**
   * Campos rellenados al elegir una raqueta del **catálogo Racqix** (badge
   * «Del catálogo»). Va aparte de `given`: el dato es real pero no lo tecleó
   * el usuario. Si después lo cambia a mano, sale de aquí y entra en `given`.
   * Viaja en el QR como el resto (decisión del autor: todo es editable).
   */
  catalog?: readonly FieldId[]
  /**
   * Raqueta elegida en el buscador del catálogo (marca · modelo · año). No
   * entra en ningún cálculo: sirve para **no perder la selección** (se pinta
   * en la ficha, en grande en la cabecera del informe y viaja en el QR) y
   * para derivar su foto (§11). Si el usuario borra la ficha, desaparece.
   */
  racquet?: RacquetRef
  /** Peso medido en el estado de montaje, en gramos. */
  weightG: number
  /** Balance en mm desde la base del puño. */
  balanceMm: number
  montaje: Montaje
  /** Longitud total, en cm. */
  lengthCm?: number
  /** Superficie de la cabeza, en in². */
  headIn2?: number
  /**
   * Longitud del PUÑO (empuñadura), en cm: desde la base del puño hasta
   * donde acaba el mango y empieza la garganta. De ella se deriva dónde
   * comienza la cabeza (x1 = longitud − largo de la cabeza).
   */
  gripLenCm?: number
  /** Patrón de encordado normalizado, p. ej. «16×19». */
  pattern?: string
  /** Avanzado: masa real de los componentes, en g. Sin ellos manda el defecto. */
  stringWeightG?: number
  overgripWeightG?: number
  damperWeightG?: number
  /** Distancia del antivibrador desde la base del puño, en cm. */
  damperPositionCm?: number
  /** Medición de tienda en kg·cm². Si falta, se estima. */
  sw?: number
  tw?: number
  /** Rigidez de flexión (RA), dato de ficha constante. */
  ra?: number
}

/** Tipo de dato de un campo opcional. */
export type FieldKind = 'number' | 'text' | 'pattern'

/** Catálogo de los campos que se añaden con «+ añadir dato». */
export interface FieldRule {
  readonly id: OptionalFieldId
  /** Clave i18n de la etiqueta. */
  readonly labelKey: string
  /** Clave i18n de la unidad (vacío para texto). */
  readonly unitKey: string
  readonly kind: FieldKind
  readonly min: number
  readonly max: number
  readonly step: number
  /** Valor por defecto del preset Ezone 100 (2025). */
  readonly default: number | string
  /** Solo se ofrece si el montaje tiene este componente activo. */
  readonly requires?: keyof Montaje
}

/** Campos opcionales del catálogo. */
export type OptionalFieldId =
  | 'lengthCm'
  | 'headIn2'
  | 'gripLenCm'
  | 'pattern'
  | 'stringWeightG'
  | 'overgripWeightG'
  | 'damperWeightG'
  | 'damperPositionCm'
  | 'sw'
  | 'tw'
  | 'ra'

/** Reglas de los campos obligatorios (no se pueden quitar). */
export const WEIGHT_RULE = { min: 140, max: 450, step: 1 } as const
export const BALANCE_RULE = { min: 250, max: 370, step: 1 } as const
export const LENGTH_RULE = { min: 50, max: 74, step: 0.1 } as const
/** Tamaño de la cabeza: dato básico (todo el mundo lo sabe o va a defecto). */
export const HEAD_RULE = { min: 45, max: 140, step: 1 } as const

/** Masa mínima que puede quedar para el marco tras descontar componentes. */
export const MIN_FRAME_G = 120

/**
 * Catálogo en el orden en que se pide en «+ añadir dato»: primero lo básico,
 * después los componentes (solo si el montaje los tiene) y por último las
 * mediciones de tienda.
 */
export const FIELDS: readonly FieldRule[] = [
  {
    id: 'gripLenCm',
    labelKey: 'analysis.field.gripLen',
    unitKey: 'analysis.unit.cm',
    kind: 'number',
    min: 14,
    max: 22,
    step: 0.1,
    // 7 in — el estándar adulto (GRIP_LEN_CM del modelo).
    default: 17.8,
  },
  {
    id: 'pattern',
    labelKey: 'analysis.field.pattern',
    unitKey: '',
    kind: 'pattern',
    min: 14,
    max: 20,
    step: 1,
    default: '16×19',
  },
  {
    id: 'stringWeightG',
    labelKey: 'analysis.field.stringWeight',
    unitKey: 'analysis.unit.g',
    kind: 'number',
    min: 10,
    max: 35,
    step: 0.5,
    default: 18,
    requires: 'strung',
  },
  {
    id: 'overgripWeightG',
    labelKey: 'analysis.field.overgripWeight',
    unitKey: 'analysis.unit.g',
    kind: 'number',
    min: 1,
    max: 25,
    step: 0.5,
    default: 6,
    requires: 'overgrip',
  },
  {
    id: 'damperWeightG',
    labelKey: 'analysis.field.damperWeight',
    unitKey: 'analysis.unit.g',
    kind: 'number',
    min: 1,
    max: 15,
    step: 0.5,
    default: 3,
    requires: 'damper',
  },
  {
    // Distancia del antivibrador desde la base del puño (fondo del cordaje
    // ≈ 40 cm en una adulta, doc 01 §10): mueve su ΔSW y su momento.
    id: 'damperPositionCm',
    labelKey: 'analysis.field.damperPosition',
    unitKey: 'analysis.unit.cm',
    kind: 'number',
    min: 30,
    max: 60,
    step: 1,
    default: 40,
    requires: 'damper',
  },
  {
    id: 'sw',
    labelKey: 'analysis.field.sw',
    unitKey: 'analysis.unit.kgcm2',
    kind: 'number',
    min: 100,
    max: 380,
    step: 0.1,
    default: 315,
  },
  {
    id: 'tw',
    labelKey: 'analysis.field.tw',
    unitKey: 'analysis.unit.kgcm2',
    kind: 'number',
    min: 1,
    max: 25,
    step: 0.1,
    default: 7,
  },
  {
    // Rigidez de flexión (RDC, 3 puntos). Dato de ficha CONSTANTE: ni el
    // encordado ni el plomo la cambian (doc 07 §1), solo se clasifica.
    id: 'ra',
    labelKey: 'analysis.field.ra',
    unitKey: '',
    kind: 'number',
    min: 40,
    max: 90,
    step: 1,
    default: 68,
  },
]

/** Regla de un campo del catálogo (o `undefined` si no existe). */
export function fieldRule(id: OptionalFieldId): FieldRule | undefined {
  return FIELDS.find((f) => f.id === id)
}

/**
 * Estado inicial del formulario: los **datos básicos** —peso, balance y
 * longitud— con el estado de montaje de la Ezone. Lo demás se añade con
 * «+ añadir dato» y, si el usuario nunca lo toca, el informe lo resuelve con
 * el valor por defecto del catálogo — con el badge «por defecto» a la vista.
 */
export const ANALYSIS_INITIAL: AnalysisInput = {
  v: ANALYSIS_VERSION,
  weightG: BUILD_BASE.massG,
  balanceMm: BUILD_BASE.balanceCm * 10,
  // Datos básicos del informe (autor, 08/12/2026): peso, balance, longitud y
  // tamaño de cabeza — los cuatro los sabe todo el mundo; si no, a defecto.
  lengthCm: STANDARD_LENGTH_IN * INCH_TO_CM,
  headIn2: 100,
  montaje: { strung: false, overgrip: false, damper: false },
}

/** Masa por defecto de cada componente del montaje (doc 09 §1 / doc 01 §10). */
export const COMPONENT_DEFAULT = {
  stringWeightG: BUILD_PARTS.find((p) => p.id === 'strings')?.massG ?? 18,
  overgripWeightG: BUILD_PARTS.find((p) => p.id === 'overgrip')?.massG ?? 6,
  damperWeightG: BUILD_PARTS.find((p) => p.id === 'damper')?.massG ?? 3,
} as const

/** Posición de cada componente desde la base del puño, en cm (doc 09 §1). */
export const COMPONENT_POSITION = {
  stringWeightG: BUILD_PARTS.find((p) => p.id === 'strings')?.positionCm ?? 50,
  overgripWeightG: BUILD_PARTS.find((p) => p.id === 'overgrip')?.positionCm ?? 12.7,
  damperWeightG: BUILD_PARTS.find((p) => p.id === 'damper')?.positionCm ?? 40,
} as const

/**
 * Preset por defecto: la Yonex Ezone 100 (2025) de fábrica — 300 g · 320 mm ·
 * sin encordar (doc 09 §1), con lo básico ya añadido. El usuario novato solo
 * toca peso y balance; el avanzado añade lo que le sobra.
 */
export const ANALYSIS_PRESET: AnalysisInput = {
  v: ANALYSIS_VERSION,
  weightG: BUILD_BASE.massG,
  balanceMm: BUILD_BASE.balanceCm * 10,
  montaje: { strung: false, overgrip: false, damper: false },
  lengthCm: STANDARD_LENGTH_IN * INCH_TO_CM,
  headIn2: 100,
  gripLenCm: 17.8,
  pattern: '16×19',
}

/**
 * Bandas típicas para las gráficas de rango: la real completa (reglas) y la
 * de una raqueta adulta corriente, para que el marcador se lea de un vistazo.
 * El peso y el SW dependen del estado de montaje: sin cuerdas pesan ~18 g y
 * SW ~29 menos (doc 09 §2.1).
 */
export const TYPICAL = {
  weightG: { strung: [270, 340], unstrung: [250, 315] },
  balanceMm: [305, 345],
  sw: { strung: [260, 330], unstrung: [240, 305] },
  tw: [6, 11],
  lengthCm: [66, 69],
  headIn2: [95, 110],
  // Rigidez: la mayoría de marcos modernos caen en 50-80 (doc 07 §1.1).
  ra: [50, 80],
} as const
