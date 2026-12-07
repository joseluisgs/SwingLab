import { computeBalanceCm, totalMassG, type MassPlacement } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { sweetSpotBand, type SweetSpotBand } from '@/services/physics/polarization'

/**
 * Experimento 1 — «De fábrica a la pista».
 *
 * La ficha de fábrica describe **solo el marco**: 300 g · 320 mm · SW 286,2
 * **sin encordar** (doc 09 §1). Lo que se lleva a la pista es un montaje, y
 * cada componente tiene masa y posición propias:
 *
 * | componente     | masa   | posición | fuente             |
 * |----------------|--------|----------|--------------------|
 * | cuerdas        | 18,0 g | 50,0 cm  | `318 − 300` (ficha TW) |
 * | overgrip       |  6,0 g | 12,7 cm  | Yonex Super Grap (doc 01 §10) |
 * | antivibrador   |  3,0 g | 40,0 cm  | fondo del cordaje (doc 01 §10) |
 *
 * Todo sale del motor (`computeBalanceCm`, `deltaSw`, `sweetSpotBand`), no de
 * tablas escritas a mano: los tres estados del doc 09 §1 (318/330,2/315,0 ·
 * 324/326,4/315,0 · 327/327,1/317,7) se reproducen exactos en `build.spec.ts`.
 *
 * **TW**: solo las cuerdas tienen masa lateral —el overgrip va sobre el eje del
 * mango y el antivibrador sobre la línea central del cordaje, `r = 0`—, así que
 * `ΔTW = 0` para los otros dos. El `0,8` de las cuerdas es el valor **estimado**
 * del doc 09 §2.1 («masa cruzada en el aro») y así se declara en la interfaz.
 */
export const BUILD_BASE = { massG: 300, balanceCm: 32.0, sw: 286.2 } as const

export type BuildPartId = 'strings' | 'overgrip' | 'damper'

export interface BuildPart {
  readonly id: BuildPartId
  /** Masa del componente, en gramos. */
  readonly massG: number
  /** Distancia desde la base del puño hasta el centro de la masa, en cm. */
  readonly positionCm: number
  /** ΔTW aportado, en kg·cm² (0 si la masa va sobre el eje largo). */
  readonly twDelta: number
  /** Clave i18n del nombre. */
  readonly labelKey: string
}

/** Componentes del montaje, en el orden en que se piden (doc 09 §1). */
export const BUILD_PARTS: readonly BuildPart[] = [
  {
    id: 'strings',
    massG: 18,
    positionCm: 50,
    // doc 09 §2.1: «+0,8 (est.) — masa cruzada en el aro».
    twDelta: 0.8,
    labelKey: 'learn.build.strings',
  },
  { id: 'overgrip', massG: 6, positionCm: 12.7, twDelta: 0, labelKey: 'learn.build.overgrip' },
  { id: 'damper', massG: 3, positionCm: 40, twDelta: 0, labelKey: 'learn.build.damper' },
]

export interface BuildState {
  /** Masa total, en gramos. */
  mass: number
  /** Balance en cm desde la base del puño. */
  balanceCm: number
  /** Swingweight en kg·cm². */
  sw: number
  /** ΔTW acumulado en kg·cm² (solo lo aportan las cuerdas). */
  twDelta: number
  /** Banda CoP → nodo del punto dulce. */
  band: SweetSpotBand
}

/**
 * Estado del montaje con los componentes `selected` sobre la base de fábrica.
 *
 * `[]` devuelve **exactamente** la ficha de fábrica (300 g · 32,0 cm · 286,2),
 * igual que `sweetSpotState(0, …)` en el Exp 4: sin eso la lectura de partida
 * miente.
 */
export function buildState(selected: readonly BuildPartId[]): BuildState {
  const parts = BUILD_PARTS.filter((p) => selected.includes(p.id))
  const additions: readonly MassPlacement[] = parts.map((p) => ({
    massG: p.massG,
    positionCm: p.positionCm,
  }))

  const mass = totalMassG(BUILD_BASE.massG, additions)
  const balanceCm = computeBalanceCm(BUILD_BASE.massG, BUILD_BASE.balanceCm, additions)
  const sw = BUILD_BASE.sw + parts.reduce((sum, p) => sum + deltaSw(p.massG, p.positionCm), 0)
  const twDelta = parts.reduce((sum, p) => sum + p.twDelta, 0)

  return { mass, balanceCm, sw, twDelta, band: sweetSpotBand(sw, mass, balanceCm) }
}
