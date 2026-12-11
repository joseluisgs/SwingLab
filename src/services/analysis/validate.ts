import {
  ANALYSIS_VERSION,
  BALANCE_RULE,
  COMPONENT_DEFAULT,
  FIELDS,
  HEAD_RULE,
  LENGTH_RULE,
  MIN_FRAME_G,
  TYPICAL,
  WEIGHT_RULE,
  type AnalysisInput,
  type OptionalFieldId,
} from './schema'
import { roundTo } from '@/services/physics/units'
import { racquetGeometry } from './estimate'

/**
 * Validación del análisis — rangos realistas de raqueta (junior, madera
 * antigua y custom caben; cero, negativo o absurdo no) más las coherencias
 * entre campos. TS puro: la interfaz solo pinta los mensajes.
 */

/** Problema de validación apuntando a su clave i18n. */
export interface FieldIssue {
  /** Id del campo (`weightG`, `balanceMm`, `lengthCm`…) o `montaje`. */
  field: string
  /** Clave i18n del mensaje. */
  key: string
  /** Parámetros del mensaje (rangos, valores…). */
  params: Record<string, string | number>
}

/** Patrón aceptado: dos enteros entre 14 y 20 unidos por una equis o asterisco. */
const PATTERN_RE = /^(1[4-9]|20)\s*[x×*]\s*(1[4-9]|20)$/

/** Normaliza «16x19» / «16 x 19» → «16×19». */
export function normalizePattern(raw: string): string {
  const m = PATTERN_RE.exec(raw.trim())
  if (!m) return raw.trim()
  return `${m[1]}×${m[2]}`
}

/** ¿El patrón es válido tras normalizarlo? */
export function isValidPattern(raw: string): boolean {
  return PATTERN_RE.test(raw.trim())
}

/** Longitud máxima del alias. */
export const ALIAS_MAX = 40

/**
 * Fracción máxima de la longitud que puede ocupar el balance: 0,55 · L.
 * Una adulta corriente ronda el 0,47 (320 mm sobre 68,58 cm).
 */
export const HEAD_HEAVY_RATIO = 0.55

function rangeIssue(field: string, value: number, min: number, max: number): FieldIssue {
  return { field, key: 'analysis.error.range', params: { min, max, value } }
}

/** Valida un campo numérico opcional solo si está presente. */
function checkOptionalNumber(
  id: OptionalFieldId,
  value: number | undefined,
  min: number,
  max: number,
): FieldIssue[] {
  if (value === undefined) return []
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return [{ field: id, key: 'analysis.error.number', params: {} }]
  }
  if (value < min || value > max) return [rangeIssue(id, value, min, max)]
  return []
}

/**
 * Valida una entrada completa y devuelve todos los problemas en orden de
 * catálogo. Una lista vacía significa «listo para generar el informe».
 */
export function validateInput(input: AnalysisInput): FieldIssue[] {
  const issues: FieldIssue[] = []

  if (input.v !== ANALYSIS_VERSION) {
    issues.push({ field: 'v', key: 'analysis.error.version', params: { v: String(input.v) } })
  }

  // Obligatorios: peso y balance.
  if (typeof input.weightG !== 'number' || !Number.isFinite(input.weightG)) {
    issues.push({ field: 'weightG', key: 'analysis.error.required', params: {} })
  } else if (input.weightG < WEIGHT_RULE.min || input.weightG > WEIGHT_RULE.max) {
    issues.push(rangeIssue('weightG', input.weightG, WEIGHT_RULE.min, WEIGHT_RULE.max))
  }

  if (typeof input.balanceMm !== 'number' || !Number.isFinite(input.balanceMm)) {
    issues.push({ field: 'balanceMm', key: 'analysis.error.required', params: {} })
  } else if (input.balanceMm < BALANCE_RULE.min || input.balanceMm > BALANCE_RULE.max) {
    issues.push(rangeIssue('balanceMm', input.balanceMm, BALANCE_RULE.min, BALANCE_RULE.max))
  }

  // Datos básicos: peso, balance, longitud y tamaño de cabeza.
  if (typeof input.lengthCm !== 'number' || !Number.isFinite(input.lengthCm)) {
    issues.push({ field: 'lengthCm', key: 'analysis.error.required', params: {} })
  } else if (input.lengthCm < LENGTH_RULE.min || input.lengthCm > LENGTH_RULE.max) {
    issues.push(rangeIssue('lengthCm', input.lengthCm, LENGTH_RULE.min, LENGTH_RULE.max))
  }

  if (typeof input.headIn2 !== 'number' || !Number.isFinite(input.headIn2)) {
    issues.push({ field: 'headIn2', key: 'analysis.error.required', params: {} })
  } else if (input.headIn2 < HEAD_RULE.min || input.headIn2 > HEAD_RULE.max) {
    issues.push(rangeIssue('headIn2', input.headIn2, HEAD_RULE.min, HEAD_RULE.max))
  }

  // El puño no puede llegar hasta donde empieza la cabeza: con longitud y
  // superficie se sabe exactamente dónde arranca la cabeza (x1).
  if (
    typeof input.gripLenCm === 'number' &&
    Number.isFinite(input.gripLenCm) &&
    typeof input.lengthCm === 'number' &&
    Number.isFinite(input.lengthCm)
  ) {
    const headIn2 = input.headIn2 ?? 100
    const geo = racquetGeometry(input.lengthCm, headIn2, input.gripLenCm)
    if (input.gripLenCm >= geo.x1Cm) {
      issues.push({
        field: 'gripLenCm',
        key: 'analysis.error.gripLength',
        params: { max: roundTo(geo.x1Cm - 1, 1), value: input.gripLenCm },
      })
    }
  }

  // Alias opcional: texto libre corto.
  if (input.alias !== undefined) {
    if (typeof input.alias !== 'string' || input.alias.length > ALIAS_MAX) {
      issues.push({ field: 'alias', key: 'analysis.error.alias', params: { max: ALIAS_MAX } })
    }
  }

  // Montaje: obligatorio (si no, el motor no sabe qué descontar) y coherente:
  // el antivibrador se monta sobre el cordaje.
  if (!input.montaje || typeof input.montaje !== 'object') {
    issues.push({ field: 'montaje', key: 'analysis.error.required', params: {} })
  } else if (input.montaje.damper && !input.montaje.strung) {
    issues.push({ field: 'montaje', key: 'analysis.error.damperNeedsStrings', params: {} })
  }

  // Campos del catálogo.
  for (const rule of FIELDS) {
    const value = input[rule.id as keyof AnalysisInput]
    if (value === undefined) continue
    if (rule.kind === 'number') {
      issues.push(...checkOptionalNumber(rule.id, value as number | undefined, rule.min, rule.max))
    } else if (typeof value !== 'string' || !isValidPattern(value)) {
      issues.push({
        field: rule.id,
        key: 'analysis.error.pattern',
        params: { min: rule.min, max: rule.max },
      })
    }
  }

  // Coherencia: el marco que queda tras descontar los componentes no puede
  // ser una cosa absurda (ni negativa ni una placa de plomo).
  if (
    typeof input.weightG === 'number' &&
    Number.isFinite(input.weightG) &&
    input.montaje &&
    !issues.some((i) => i.field === 'weightG')
  ) {
    const restar = (cond: boolean, g: number | undefined, defecto: number): number =>
      cond ? (g ?? defecto) : 0
    const componentes =
      restar(input.montaje.strung, input.stringWeightG, COMPONENT_DEFAULT.stringWeightG) +
      restar(input.montaje.overgrip, input.overgripWeightG, COMPONENT_DEFAULT.overgripWeightG) +
      restar(input.montaje.damper, input.damperWeightG, COMPONENT_DEFAULT.damperWeightG)
    const frameG = input.weightG - componentes
    if (frameG < MIN_FRAME_G) {
      issues.push({
        field: 'weightG',
        key: 'analysis.error.frameMass',
        params: { min: MIN_FRAME_G, value: Math.round(frameG) },
      })
    }
  }

  // Coherencia: el centro de gravedad no puede quedarse en el aro. Sobre el
  // 55 % de la longitud sería una raqueta desquiciadamente cabezona (una
  // adulta corriente ronda el 47 %).
  const lengthCm = input.lengthCm
  if (
    typeof input.balanceMm === 'number' &&
    Number.isFinite(input.balanceMm) &&
    typeof lengthCm === 'number' &&
    Number.isFinite(lengthCm)
  ) {
    const maxBalance = Math.round(lengthCm * 10 * HEAD_HEAVY_RATIO)
    if (input.balanceMm > maxBalance) {
      issues.push({
        field: 'balanceMm',
        key: 'analysis.error.balanceLength',
        params: { max: maxBalance },
      })
    }
  }

  // Coherencia: el antivibrador vive sobre el cordaje, nunca más allá de la
  // punta de la raqueta.
  if (
    typeof input.damperPositionCm === 'number' &&
    Number.isFinite(input.damperPositionCm) &&
    input.lengthCm !== undefined &&
    Number.isFinite(input.lengthCm) &&
    input.damperPositionCm >= input.lengthCm
  ) {
    issues.push({
      field: 'damperPositionCm',
      key: 'analysis.error.damperPosition',
      params: { max: roundTo(input.lengthCm - 3, 0) },
    })
  }

  return issues
}

/**
 * Avisos **suaves**: no bloquean nada (ni el informe ni la carga de un
 * enlace antiguo — por eso van aparte de `validateInput`), solo avisan de
 * un SW que no cuadra con el estado de montaje. *tarea (iv) del SW, 11/12/2026*:
 *
 * - **sin encordar** y SW > 305 → ese SW parece medido **con cuerdas**;
 * - **encordado** y SW < 260 → ese SW parece **demasiado bajo** para un
 *   montaje con cuerdas.
 *
 * Los rangos salen de `TYPICAL`, los mismos que usa el gráfico de rangos.
 */
export function warnInput(input: AnalysisInput): FieldIssue[] {
  const sw = input.sw
  if (typeof sw !== 'number' || !Number.isFinite(sw)) return []
  const [minStrung] = TYPICAL.sw.strung
  const [, maxUnstrung] = TYPICAL.sw.unstrung
  const strung = input.montaje?.strung === true

  if (!strung && sw > maxUnstrung) {
    return [
      { field: 'sw', key: 'analysis.warn.swUnstrung', params: { value: sw, max: maxUnstrung } },
    ]
  }
  if (strung && sw < minStrung) {
    return [{ field: 'sw', key: 'analysis.warn.swStrung', params: { value: sw, min: minStrung } }]
  }
  return []
}

/** ¿La entrada está lista para generar informe? */
export function isValidInput(input: AnalysisInput): boolean {
  return validateInput(input).length === 0
}
