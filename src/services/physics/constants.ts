/**
 * Constantes físicas y de conversión de SwingLab.
 * Todas verificadas con datos reales (doc 01 — `docs/estudio-twu/01-FORMULAS.md`).
 */

/** 1 pulgada = 2,54 cm */
export const INCH_TO_CM = 2.54

/** 1 onza = 28,3495 g */
export const OZ_TO_G = 28.3495

/** 1 libra = 0,4536 kg (usada para tensión de encordado) */
export const LB_TO_KG = 0.4536

/** 1 punto de balance = 1/8 de pulgada = 3,175 mm */
export const BALANCE_POINT_MM = 3.175

/** 1 punto de swingweight = 10 g·cm² */
export const SW_POINT_G_CM2 = 10

/** El eje de swingweight está a 10 cm de la base del puño (donde está la mano). */
export const SW_AXIS_CM = 10

/** Gravedad en cm/s² (≈ 9,805 m/s²). Usada por MGR/I y el péndulo. */
export const GRAVITY_CM_S2 = 980.5

/** Constante del método del péndulo: ≈ 4π²/g con g en cm/s², normalizada. */
export const PENDULUM_CONSTANT = 40.28

/** Separación empírica entre centro de percusión y nodo de vibración (cm). */
export const NODE_OFFSET_FROM_COP_CM = 5.4

/** El centro del cordaje está a≈ 50 cm de la base del puño en una raqueta de 27". */
export const STRING_BED_X_CM = 50

/** Longitud estándar de una raqueta de tenis (27 in = 68,58 cm). */
export const STANDARD_LENGTH_IN = 27

/** Longitud legal máxima (Regla 4 ITF): 29 pulgadas. */
export const MAX_LEGAL_LENGTH_IN = 29
