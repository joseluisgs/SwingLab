import { lateralRAt } from '@/services/experiment/compute'
import { MASS_RULE } from '@/services/experiment/schema'
import { calFactor } from '@/services/physics/calFactors'
import { deltaSw } from '@/services/physics/swingweight'
import { deltaTw } from '@/services/physics/twistweight'
import {
  MATCH_ZONES,
  afterOf,
  isHoopZone,
  neckCmOf,
  type AfterState,
  type LotRacquet,
  type MatchZone,
  type MatchingAddition,
  type MatchingOptions,
  type MatchingPlan,
  type MatchingResult,
  type MatchingTarget,
  type RacquetPlan,
} from './matching'

/**
 * Búsqueda profunda (F4, 21/12/2026): el cálculo pesado, como botón
 * opcional que solo corre si el técnico lo pide.
 *
 * El motor de la app es rápido porque estima (rejilla, vértices,
 * caminata); esta función es lenta pero exhaustiva: recorre todos los
 * pesos comunes por debajo del que ofrece el motor —en la rejilla del
 * lote y en la del motor— y, para cada uno, enumera los repartos
 * posibles al paso de masa con hasta tres zonas por raqueta, mirando si
 * las raquetas caben juntas en la caja del modo activo: LA MISMA que
 * pintan los chips de la pantalla.
 *
 * De ahí salen dos respuestas, ambas con números:
 *
 *  · «existe algo mejor»: el peso común mínimo real (el prototipo del
 *    21/12/2026 bajó de 311,62 a 311,3 g sobre el lote del encordador);
 *  · «certificado»: no hay nada mejor — la promesa del motor dicha con
 *    cifras: cuántos pesos y cuántos repartos se comprobaron.
 *
 * Un plan solo se devuelve tras verificarlo con `afterOf` —las mismas
 * fórmulas que la pantalla— y la búsqueda lleva presupuesto de tiempo:
 * si se gasta, se devuelve lo comprobado con `completo: false`
 * («búsqueda parcial»), nunca un certificado a medias.
 */

const EPS = 1e-9
/** Caja fina de «Exacta»: la misma que usa el motor (`exacta`). */
const FINE = { balanceCm: 0.1, sw: 0.5, tw: 0.5 }
/** Nodos de la enumeración antes de rendirse (si se gasta → parcial). */
const NODOS_MAX = 2_000_000
/**
 * Milisegundos de presupuesto: es opcional, no puede colgar la app.
 * Se mide en tiempo de pared, así que una máquina cargada —el CI o un
 * portátil con treinta pestañas— gasta el presupuesto sin hacer más
 * trabajo: por eso da margen (6 s) y no 2,5. El botón muestra el
 * spinner mientras tanto y, si aun así se gasta, se dice «búsqueda
 * parcial» en vez de certificar a medias.
 */
const MS_MAX = 6_000

/** Resultado de la búsqueda profunda, con números para la pantalla. */
export interface DeepResult {
  /** true = se comprobó TODO el espacio prometido (certificado cerrado). */
  completo: boolean
  /** Peso común del mejor plan encontrado; `null` = no hay nada mejor. */
  weightTargetG: number | null
  /** Plan mínimo encontrado (solo con `weightTargetG`). */
  plan: MatchingPlan | null
  /** Objetivo del plan: el eje fijado donde lo haya, el punto medio si no. */
  target: MatchingTarget | null
  /** Pesos comunes comprobados. */
  pesos: number
  /** Repartos enumerados. */
  estados: number
  /** Milisegundos empleados. */
  ms: number
}

/** Zona permitida con sus efectos por gramo (los mismos que la app). */
interface Zona {
  id: MatchZone['id']
  x: number
  r: number
  /** ΔSW por gramo en esa posición. */
  g: number
  /** ΔTW por gramo con su desplazamiento lateral. */
  h: number
}

interface Raqueta {
  rq: LotRacquet
  zonas: Zona[]
  w0: number
  b0: number
  /** w0 · b0, el momento inicial. */
  momento: number
  sw0: number
  tw0: number
}

/** Un reparto posible: finales y masas por zona permitida. */
interface Estado {
  b: number
  sw: number
  tw: number
  m: number[]
}

/** Eje de la caja: fijado por el técnico o libre (manda el punto medio). */
interface Eje {
  fijo: number | null
  /** Mínimo y máximo de lo elegido hasta ahora (ejes libres). */
  min: number
  max: number
}

const SIN = Symbol('sin-búsqueda')

type Caja = { balanceCm: number; sw: number; tw: number }

/** Ventana necesaria de una raqueta en un peso (contra las demás). */
interface Vent {
  b: [number, number]
  sw: [number, number]
  tw: [number, number]
}

/**
 * Enumera los repartos de `n` pasos de masa entre las zonas permitidas:
 * una y dos zonas siempre; con `tres`, también los repartos de tres
 * zonas (el interior de la caja alcanzable — en dos dimensiones, con
 * tres zonas ya se cubre todo lo que el motor puede construir).
 *
 * `vent` es la ventana de valores que pueden servir para cruzar con
 * las demás raquetas (condición necesaria): lo que caiga fuera ni se
 * calcula ni se guarda — es lo que hace aceptable el coste de la
 * enumeración completa.
 */
function nube(
  ra: Raqueta,
  n: number,
  step: number,
  tres: boolean,
  kBal: number,
  vent: Vent | null,
): Estado[] {
  const z = ra.zonas
  const out: Estado[] = []
  if (z.length === 0) return out
  const total = n * step
  const w = ra.w0 + total
  /** Fin de un reparto: fuera de la ventana, no interesa. */
  const sirve = (mx: number, dsw: number, dtw: number): Estado | null => {
    const bruto = (ra.momento + mx) / w
    const b = ra.b0 + (bruto - ra.b0) * kBal
    const sw = ra.sw0 + dsw
    const tw = ra.tw0 + dtw
    if (vent) {
      if (b < vent.b[0] - EPS || b > vent.b[1] + EPS) return null
      if (sw < vent.sw[0] - EPS || sw > vent.sw[1] + EPS) return null
      if (tw < vent.tw[0] - EPS || tw > vent.tw[1] + EPS) return null
    }
    return { b, sw, tw, m: [] }
  }
  /** Igual, pero con las masas a mano (recién calculadas). */
  const con = (mx: number, dsw: number, dtw: number, pon: (m: number[]) => void): void => {
    const s = sirve(mx, dsw, dtw)
    if (!s) return
    const m = z.map(() => 0)
    pon(m)
    s.m = m
    out.push(s)
  }
  if (n === 0) {
    con(0, 0, 0, () => {})
    return out
  }
  const nz = z.length
  // una zona sola y cada par, con la masa partida al paso
  for (let i = 0; i < nz; i += 1) {
    for (let j = i; j < nz; j += 1) {
      const zi = z[i] as Zona
      if (i === j) {
        con(total * zi.x, total * zi.g, total * zi.h, (m) => {
          m[i] = total
        })
      } else {
        const zj = z[j] as Zona
        for (let u = 0; u <= n; u += 1) {
          const mi = u * step
          const mj = (n - u) * step
          con(mi * zi.x + mj * zj.x, mi * zi.g + mj * zj.g, mi * zi.h + mj * zj.h, (m) => {
            m[i] = mi
            m[j] = mj
          })
        }
      }
    }
  }
  // tres zonas (los que ya cubren una y dos, no se repiten)
  if (tres && n >= 3) {
    for (let i = 0; i < nz; i += 1) {
      for (let j = i + 1; j < nz; j += 1) {
        for (let l = j + 1; l < nz; l += 1) {
          const zi = z[i] as Zona
          const zj = z[j] as Zona
          const zl = z[l] as Zona
          for (let a = 1; a <= n - 2; a += 1) {
            for (let b2 = 1; b2 <= n - a - 1; b2 += 1) {
              const c = n - a - b2
              if (c < 1) continue
              const ma = a * step
              const mb = b2 * step
              const mc = c * step
              con(
                ma * zi.x + mb * zj.x + mc * zl.x,
                ma * zi.g + mb * zj.g + mc * zl.g,
                ma * zi.h + mb * zj.h + mc * zl.h,
                (m) => {
                  m[i] = ma
                  m[j] = mb
                  m[l] = mc
                },
              )
            }
          }
        }
      }
    }
  }
  return out
}

/**
 * Ventana de una raqueta para poder cruzar con las demás: el eje
 * fijado (si lo hay) recortado por el alcance de cada otra raqueta
 * ampliado con la caja. Si sale vacía, en ese peso no hay cruce
 * posible y ni se enumera.
 */
function ventanaDe(
  i: number,
  ints: readonly { b: [number, number]; sw: [number, number]; tw: [number, number] }[],
  caja: Caja,
  fijos: MatchingTarget,
  pro: boolean,
): Vent | null {
  const eje = (
    vals: readonly [number, number][],
    fijo: number | undefined,
    tope: number,
  ): [number, number] | null => {
    let lo = fijo !== undefined ? fijo - tope / 2 : -Infinity
    let hi = fijo !== undefined ? fijo + tope / 2 : Infinity
    for (let j = 0; j < vals.length; j += 1) {
      if (j === i) continue
      const v = vals[j] as [number, number]
      if (v[0] - tope > lo) lo = v[0] - tope
      if (v[1] + tope < hi) hi = v[1] + tope
    }
    return lo > hi + EPS ? null : [lo, hi]
  }
  const b = eje(
    ints.map((x) => x.b),
    fijos.balanceCm,
    caja.balanceCm,
  )
  if (!b) return null
  const sw = eje(
    ints.map((x) => x.sw),
    fijos.sw,
    caja.sw,
  )
  if (!sw) return null
  const tw: [number, number] = pro
    ? (eje(
        ints.map((x) => x.tw),
        fijos.tw,
        caja.tw,
      ) as [number, number])
    : [-Infinity, Infinity]
  if (pro && !tw) return null
  return { b, sw, tw }
}

/**
 * ¿Pueden las raquetas caber juntas? Cota barata antes de enumerar:
 * la caja de cada una (los vértices puros, que envuelven todo lo
 * alcanzable) tiene que poder vivir dentro de la caja del modo — por
 * pares en los ejes libres, contra el valor fijado en los demás.
 */
function bboxOk(
  ints: readonly { b: [number, number]; sw: [number, number]; tw: [number, number] }[],
  fijos: MatchingTarget,
  caja: Caja,
  pro: boolean,
): boolean {
  const eje = (
    vals: readonly [number, number][],
    fijo: number | undefined,
    tope: number,
  ): boolean => {
    if (fijo !== undefined) {
      return vals.every(([lo, hi]) => lo <= fijo + tope / 2 + EPS && hi >= fijo - tope / 2 - EPS)
    }
    let maxLo = -Infinity
    let minHi = Infinity
    for (const [lo, hi] of vals) {
      if (lo > maxLo) maxLo = lo
      if (hi < minHi) minHi = hi
    }
    return maxLo - minHi <= tope + EPS
  }
  if (
    !eje(
      ints.map((i) => i.b),
      fijos.balanceCm,
      caja.balanceCm,
    )
  )
    return false
  if (
    !eje(
      ints.map((i) => i.sw),
      fijos.sw,
      caja.sw,
    )
  )
    return false
  if (
    pro &&
    !eje(
      ints.map((i) => i.tw),
      fijos.tw,
      caja.tw,
    )
  )
    return false
  return true
}

/** Intervalos de los vértices puros de una raqueta con `n` pasos. */
function intervalos(
  ra: Raqueta,
  n: number,
  step: number,
  kBal: number,
): { b: [number, number]; sw: [number, number]; tw: [number, number] } | null {
  if (ra.zonas.length === 0) return null
  const total = n * step
  const w = ra.w0 + total
  let loB = Infinity
  let hiB = -Infinity
  let loS = Infinity
  let hiS = -Infinity
  let loT = Infinity
  let hiT = -Infinity
  for (const z of ra.zonas) {
    const bruto = (ra.momento + total * z.x) / w
    const b = ra.b0 + (bruto - ra.b0) * kBal
    const sw = ra.sw0 + total * z.g
    const tw = ra.tw0 + total * z.h
    if (b < loB) loB = b
    if (b > hiB) hiB = b
    if (sw < loS) loS = sw
    if (sw > hiS) hiS = sw
    if (tw < loT) loT = tw
    if (tw > hiT) hiT = tw
  }
  return { b: [loB, hiB], sw: [loS, hiS], tw: [loT, hiT] }
}

/**
 * Cruce por pares: una estado por raqueta, todos dentro de la caja
 * «entre raquetas» (o del eje fijado). Los ejes libres mantienen la
 * ventana de lo ya elegido — si al añadir la siguiente raqueta se
 * desborda, se retrocede; los nodos gastados cuentan para el
 * presupuesto (`SIN` al agotarse).
 */
function cruzar(
  clouds: readonly Estado[][],
  ejes0: readonly Eje[],
  caja: Caja,
  pro: boolean,
  contador: { n: number },
): { orden: number[]; eleg: Estado[] } | null | typeof SIN {
  // la más pequeña primero: corta antes
  const orden = clouds
    .map((_, i) => i)
    .sort((a, b) => (clouds[a] as Estado[]).length - (clouds[b] as Estado[]).length)
  const ejes: Eje[] = ejes0.map((e) => ({ ...e }))
  const eleg: Estado[] = []
  // min/max de sw y tw por bloques de cada nube: permite descartar un
  // rango entero de candidatos sin recorrerlo — es lo que hace viable
  // cruzar la nube de tres zonas contra la rejilla completa de pesos
  const BLQ = 64
  const idx = clouds.map((c) => {
    const nb = Math.ceil(c.length / BLQ) || 1
    const swMin = new Float64Array(nb)
    const swMax = new Float64Array(nb)
    const twMin = new Float64Array(nb)
    const twMax = new Float64Array(nb)
    for (let q = 0; q < nb; q += 1) {
      let loS = Infinity
      let hiS = -Infinity
      let loT = Infinity
      let hiT = -Infinity
      const fin = Math.min((q + 1) * BLQ, c.length)
      for (let i = q * BLQ; i < fin; i += 1) {
        const s = c[i] as Estado
        if (s.sw < loS) loS = s.sw
        if (s.sw > hiS) hiS = s.sw
        if (s.tw < loT) loT = s.tw
        if (s.tw > hiT) hiT = s.tw
      }
      swMin[q] = loS
      swMax[q] = hiS
      twMin[q] = loT
      twMax[q] = hiT
    }
    return { swMin, swMax, twMin, twMax, nb }
  })
  /** ¿Puede un rango de sw/tw (envelopado) cumplir su eje? */
  const ejeSirve = (lo: number, hi: number, e: Eje, tope: number): boolean => {
    if (e.fijo !== null) return lo <= e.fijo + tope / 2 + EPS && hi >= e.fijo - tope / 2 - EPS
    return lo <= e.min + tope + EPS && hi >= e.max - tope - EPS
  }
  /** ¿Hay algún candidato en `[a, z)` que cumpla sw y tw? (conservador) */
  const rangoSirve = (ci: number, a: number, z: number): boolean => {
    if (a >= z) return false
    const ix = idx[ci] as (typeof idx)[number]
    const q0 = (a / BLQ) | 0
    const q1 = ((z - 1) / BLQ) | 0
    let loS = Infinity
    let hiS = -Infinity
    let loT = Infinity
    let hiT = -Infinity
    for (let q = q0; q <= q1 && q < ix.nb; q += 1) {
      if ((ix.swMin[q] as number) < loS) loS = ix.swMin[q] as number
      if ((ix.swMax[q] as number) > hiS) hiS = ix.swMax[q] as number
      if ((ix.twMin[q] as number) < loT) loT = ix.twMin[q] as number
      if ((ix.twMax[q] as number) > hiT) hiT = ix.twMax[q] as number
    }
    if (!ejeSirve(loS, hiS, ejes[1] as Eje, caja.sw)) return false
    if (pro && !ejeSirve(loT, hiT, ejes[2] as Eje, caja.tw)) return false
    return true
  }
  const ok = (v: number, e: Eje, b: number): boolean =>
    e.fijo !== null
      ? Math.abs(v - e.fijo) <= b / 2 + EPS
      : // ventana de lo ya elegido: con nada elegido, [-∞, +∞]
        v >= e.max - b - EPS && v <= e.min + b + EPS
  const mete = (e: Eje, v: number): void => {
    if (e.fijo === null) {
      if (v < e.min) e.min = v
      if (v > e.max) e.max = v
    }
  }
  const rec = (d: number): { orden: number[]; eleg: Estado[] } | null | typeof SIN => {
    if (contador.n > NODOS_MAX) return SIN
    if (d === orden.length) return { orden, eleg: eleg.slice() }
    const cloud = clouds[orden[d] as number] as Estado[]
    const eb = ejes[0] as Eje
    const lo = eb.fijo !== null ? eb.fijo - caja.balanceCm / 2 : eb.max - caja.balanceCm
    const hi = eb.fijo !== null ? eb.fijo + caja.balanceCm / 2 : eb.min + caja.balanceCm
    // ventana en balance (la nube está ordenada por b)
    let a = 0
    let z = cloud.length
    while (a < z) {
      const mid = (a + z) >> 1
      if ((cloud[mid] as Estado).b < lo) a = mid + 1
      else z = mid
    }
    let b1 = a
    z = cloud.length
    while (b1 < z) {
      const mid = (b1 + z) >> 1
      if ((cloud[mid] as Estado).b <= hi + EPS) b1 = mid + 1
      else z = mid
    }
    // último nivel: si el rango no puede cumplir sw/tw, no se recorre
    if (a < b1 && d === orden.length - 1 && !rangoSirve(orden[d] as number, a, b1)) return null
    for (let i = a; i < b1; i += 1) {
      const s = cloud[i] as Estado
      if (!ok(s.sw, ejes[1] as Eje, caja.sw)) continue
      if (pro && !ok(s.tw, ejes[2] as Eje, caja.tw)) continue
      contador.n += 1
      const guardo: [number, number, number, number, number, number] = [
        (ejes[0] as Eje).min,
        (ejes[0] as Eje).max,
        (ejes[1] as Eje).min,
        (ejes[1] as Eje).max,
        (ejes[2] as Eje).min,
        (ejes[2] as Eje).max,
      ]
      mete(ejes[0] as Eje, s.b)
      mete(ejes[1] as Eje, s.sw)
      mete(ejes[2] as Eje, s.tw)
      eleg.push(s)
      const r = rec(d + 1)
      eleg.pop()
      ;(ejes[0] as Eje).min = guardo[0]
      ;(ejes[0] as Eje).max = guardo[1]
      ;(ejes[1] as Eje).min = guardo[2]
      ;(ejes[1] as Eje).max = guardo[3]
      ;(ejes[2] as Eje).min = guardo[4]
      ;(ejes[2] as Eje).max = guardo[5]
      if (r === SIN) return SIN
      if (r) return r
    }
    return null
  }
  return rec(0)
}

/** Piezas del plan para unas masas por zona (en trozos de a lo más 5 g). */
function piezas(ra: Raqueta, m: readonly number[], step: number): MatchingAddition[] {
  const out: MatchingAddition[] = []
  for (let i = 0; i < ra.zonas.length; i += 1) {
    const masa = Math.round((m[i] as number) / step) * step
    if (masa <= EPS) continue
    const z = ra.zonas[i] as Zona
    let resto = Math.round(masa * 1e6) / 1e6
    while (resto > EPS) {
      const trozo = Math.min(MASS_RULE.max, resto)
      out.push({
        zone: z.id,
        xCm: z.x,
        rCm: z.r,
        massG: Math.round(trozo * 1e6) / 1e6,
      })
      resto = Math.round((resto - trozo) * 1e6) / 1e6
    }
  }
  return out
}

/**
 * Monta y verifica el plan con `afterOf` (las fórmulas de la app):
 * peso común dentro de la tolerancia, ejes fijados contra su valor y
 * pares dentro de la caja del modo. Si algo no cuadra, no se devuelve
 * nada — nunca un plan sin comprobar.
 */
function armar(
  raqs: readonly Raqueta[],
  orden: readonly number[],
  eleg: readonly Estado[],
  w: number,
  step: number,
  tolW: number,
  caja: Caja,
  fijos: MatchingTarget,
  pro: boolean,
): { plan: MatchingPlan; target: MatchingTarget } | null {
  const perRacquet: RacquetPlan[] = []
  const afters: AfterState[] = []
  for (let d = 0; d < orden.length; d += 1) {
    const ra = raqs[orden[d] as number] as Raqueta
    const adds = piezas(ra, (eleg[d] as Estado).m, step)
    const after = afterOf(ra.rq, adds)
    perRacquet.push({ racquetId: ra.rq.id, additions: adds, after })
    afters.push(after)
  }
  for (const a of afters) {
    if (Math.abs(a.weightG - w) > tolW + 1e-6) return null
    if (
      fijos.balanceCm !== undefined &&
      Math.abs(a.balanceCm - fijos.balanceCm) > caja.balanceCm / 2 + 1e-6
    )
      return null
    if (fijos.sw !== undefined && Math.abs(a.sw - fijos.sw) > caja.sw / 2 + 1e-6) return null
    if (
      pro &&
      fijos.tw !== undefined &&
      a.tw !== undefined &&
      Math.abs(a.tw - fijos.tw) > caja.tw / 2 + 1e-6
    )
      return null
  }
  for (let i = 0; i < afters.length; i += 1) {
    for (let j = i + 1; j < afters.length; j += 1) {
      const x = afters[i] as AfterState
      const y = afters[j] as AfterState
      if (Math.abs(x.balanceCm - y.balanceCm) > caja.balanceCm + 1e-6) return null
      if (Math.abs(x.sw - y.sw) > caja.sw + 1e-6) return null
      if (pro && x.tw !== undefined && y.tw !== undefined && Math.abs(x.tw - y.tw) > caja.tw + 1e-6)
        return null
    }
  }
  // objetivo: el eje fijado donde lo haya; en los libres, el punto medio
  const medio = (vals: number[], fijo: number | undefined): number =>
    fijo !== undefined ? fijo : (Math.min(...vals) + Math.max(...vals)) / 2
  const target: MatchingTarget = {
    balanceCm: medio(
      afters.map((a) => a.balanceCm),
      fijos.balanceCm,
    ),
    sw: medio(
      afters.map((a) => a.sw),
      fijos.sw,
    ),
    ...(pro
      ? {
          tw: medio(
            afters.map((a) => a.tw ?? 0),
            fijos.tw,
          ),
        }
      : {}),
  }
  const all = perRacquet.flatMap((p) => p.additions)
  const plan: MatchingPlan = {
    id: 'plan-deep',
    totalAddedG: perRacquet.reduce(
      (s, p, i) => s + (p.after.weightG - (raqs[orden[i] as number] as Raqueta).w0),
      0,
    ),
    pieces: all.length,
    hoopPieces: all.filter((a) => isHoopZone(a.zone)).length,
    neckCm: neckCmOf(all),
    perRacquet,
  }
  return { plan, target }
}

/**
 * Busca un plan con MENOS peso común que el del motor, o certifica que
 * no existe. Ver comentario del fichero para el método.
 */
export function busquedaProfunda(
  racquets: readonly LotRacquet[],
  opts: MatchingOptions,
  motor: MatchingResult,
): DeepResult {
  const t0 = performance.now()
  const pro = opts.pro === true
  const step = opts.stepG && opts.stepG > 0 ? opts.stepG : 0.1
  const tol = opts.tolerance
  const modo = opts.igualacion ?? 'exacta'
  const userBox = { balanceCm: tol.balanceCm / 2, sw: tol.sw / 2, tw: (tol.tw ?? 0) / 2 }
  const boxMode = modo === 'exacta' ? FINE : userBox
  // la caja «entre raquetas» que pintan los chips: doble de la mitad
  // del modo activo, igual que en la vista (`deltasOf`)
  const caja: Caja = {
    balanceCm: 2 * Math.max(boxMode.balanceCm, userBox.balanceCm),
    sw: 2 * Math.max(boxMode.sw, userBox.sw),
    tw: 2 * Math.max(boxMode.tw, userBox.tw),
  }
  const tolW = Math.max(tol.weightG / 2, step / 2)
  const fijos = opts.target ?? {}
  const kBal = calFactor('balance')

  let completo = true
  let pesos = 0
  let estados = 0
  const contador = { n: 0 }

  const salida = (
    w: number | null,
    plan: MatchingPlan | null,
    target: MatchingTarget | null,
  ): DeepResult => ({
    completo,
    weightTargetG: w,
    plan,
    target,
    pesos,
    estados,
    ms: Math.round(performance.now() - t0),
  })

  if (racquets.length === 0 || !motor.feasible || !(motor.weightTargetG > 0)) {
    return salida(null, null, null)
  }

  const raqs: Raqueta[] = []
  for (const rq of racquets) {
    const bans = new Set<MatchZone['id']>([...(opts.bannedZones ?? []), ...(rq.banned ?? [])])
    const zonas: Zona[] = []
    for (const z of MATCH_ZONES) {
      if (bans.has(z.id)) continue
      const r = lateralRAt(z.xCm)
      zonas.push({ id: z.id, x: z.xCm, r, g: deltaSw(1, z.xCm), h: deltaTw(1, r) })
    }
    raqs.push({
      rq,
      zonas,
      w0: rq.weightG,
      b0: rq.balanceCm,
      momento: rq.weightG * rq.balanceCm,
      sw0: rq.sw,
      tw0: rq.tw ?? 0,
    })
  }
  if (raqs.some((r) => r.zonas.length === 0)) return salida(null, null, null)

  const w0max = Math.max(...raqs.map((r) => r.w0))
  const maxW = motor.weightTargetG

  // dos rejillas unidas: la del lote (w0max + k·paso) y la del motor
  // (motorW − j·paso) — el motor ya probó la suya con sus objetivos;
  // aquí se cubre con cualquier reparto
  const bruto: number[] = []
  for (let k = 0; ; k += 1) {
    const w = w0max + k * step
    if (w >= maxW - EPS) break
    bruto.push(w)
  }
  for (let j = 1; ; j += 1) {
    const w = maxW - j * step
    if (w < w0max - EPS) break
    bruto.push(w)
  }
  bruto.sort((a, b) => a - b)
  const rejilla: number[] = []
  for (const w of bruto) {
    if (rejilla.length === 0 || w - (rejilla[rejilla.length - 1] as number) > EPS) rejilla.push(w)
  }

  // ejes: fijados por el técnico (referencia/manual) o libres
  const ejes0: Eje[] = [
    { fijo: fijos.balanceCm ?? null, min: Infinity, max: -Infinity },
    { fijo: fijos.sw ?? null, min: Infinity, max: -Infinity },
    { fijo: pro ? (fijos.tw ?? null) : null, min: Infinity, max: -Infinity },
  ]

  let mejor: { w: number; orden: number[]; eleg: Estado[] } | null = null

  for (const w of rejilla) {
    if (performance.now() - t0 > MS_MAX) {
      completo = false
      break
    }
    pesos += 1
    // la masa que le toca a cada una, en la rejilla del paso
    const ns: number[] = []
    let cabe = true
    for (const ra of raqs) {
      const dW = w - ra.w0
      if (dW < -EPS) {
        cabe = false
        break
      }
      const n = Math.round(dW / step)
      if (Math.abs(n * step - dW) > tolW + EPS) {
        cabe = false
        break
      }
      ns.push(n)
    }
    if (!cabe) continue

    // poda barata: la caja alcanzable de cada una tiene que caber
    const ints: { b: [number, number]; sw: [number, number]; tw: [number, number] }[] = []
    let conCaja = true
    for (let i = 0; i < raqs.length; i += 1) {
      const it = intervalos(raqs[i] as Raqueta, ns[i] as number, step, kBal)
      if (!it) {
        conCaja = false
        break
      }
      ints.push(it)
    }
    if (!conCaja || !bboxOk(ints, fijos, caja, pro)) continue

    // ventana de cada raqueta: lo que no pueda cruzar con las demás,
    // no se enumera (condición necesaria, barata)
    const vents: (Vent | null)[] = []
    let hayVent = true
    for (let i = 0; i < raqs.length; i += 1) {
      const v = ventanaDe(i, ints, caja, fijos, pro)
      if (!v) {
        hayVent = false
        break
      }
      vents.push(v)
    }
    if (!hayVent) continue

    const nubeDe = (tres: boolean): Estado[][] | null => {
      const out: Estado[][] = []
      for (let i = 0; i < raqs.length; i += 1) {
        const c = nube(raqs[i] as Raqueta, ns[i] as number, step, tres, kBal, vents[i] as Vent)
        if (c.length === 0) return null
        c.sort((x, y) => x.b - y.b)
        estados += c.length
        out.push(c)
      }
      return out
    }

    let clouds = nubeDe(false)
    let yaTres = false
    if (!clouds) {
      // quizá solo existan repartos de tres zonas en la ventana
      clouds = nubeDe(true)
      yaTres = clouds !== null
      if (!clouds) continue
    }
    let r = cruzar(clouds, ejes0, caja, pro, contador)
    if (r === SIN) {
      completo = false
      break
    }
    if (!r && !yaTres) {
      // segunda vuelta: el interior de la caja, con tres zonas
      const clouds3 = nubeDe(true)
      if (!clouds3) continue
      r = cruzar(clouds3, ejes0, caja, pro, contador)
      if (r === SIN) {
        completo = false
        break
      }
    }
    if (r) {
      mejor = { w, orden: r.orden, eleg: r.eleg }
      break
    }
  }

  if (mejor) {
    const armado = armar(raqs, mejor.orden, mejor.eleg, mejor.w, step, tolW, caja, fijos, pro)
    if (armado) return salida(mejor.w, armado.plan, armado.target)
    // la verificación ha fallado: mejor no certificar nada
    completo = false
  }
  return salida(null, null, null)
}
