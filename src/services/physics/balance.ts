/** Componente de masa añadido, con su posición medida desde la base del puño. */
export interface MassPlacement {
  /** Masa en gramos (≥ 0). */
  massG: number
  /** Distancia desde la base del puño hasta el centro de la masa, en cm. */
  positionCm: number
}

/**
 * Centro de masas (balance) tras añadir componentes.
 *
 * ```
 * h_nuevo = (M_base · h_base + Σ mᵢ · xᵢ) / (M_base + Σ mᵢ)
 * ```
 *
 * Verificado (TWU Worksheet, Ezone): 6 g de overgrip a x = 12,7 cm sobre
 * 300 g @ 32,00 cm → **31,62 cm** (−3,8 mm).
 */
export function computeBalanceCm(
  baseMassG: number,
  baseBalanceCm: number,
  additions: readonly MassPlacement[] = [],
): number {
  if (baseMassG <= 0) {
    throw new RangeError('La masa base debe ser mayor que 0.')
  }

  let totalMass = baseMassG
  let moment = baseMassG * baseBalanceCm

  for (const item of additions) {
    if (item.massG < 0) {
      throw new RangeError('Las masas añadidas no pueden ser negativas.')
    }
    totalMass += item.massG
    moment += item.massG * item.positionCm
  }

  if (totalMass <= 0) {
    throw new RangeError('La masa total debe ser mayor que 0.')
  }

  return moment / totalMass
}

/** Cambio de balance en mm (positivo = sube hacia la punta). */
export function balanceDeltaMm(beforeCm: number, afterCm: number): number {
  return (afterCm - beforeCm) * 10
}

/** Masa total resultante en gramos. */
export function totalMassG(baseMassG: number, additions: readonly MassPlacement[] = []): number {
  return additions.reduce((sum, item) => sum + item.massG, baseMassG)
}
