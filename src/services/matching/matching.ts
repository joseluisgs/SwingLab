import { computeBalanceCm, type MassPlacement } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { deltaTw } from '@/services/physics/twistweight'
import { lateralRAt } from '@/services/experiment/compute'
import { MASS_RULE } from '@/services/experiment/schema'

/**
 * Matching de set — **la fórmula y el método** (los documentos de estudio del proyecto, privados).
 *
 * Problema: N raquetas (peso, balance, SW y, en modo pro, TW) · caja de
 * tolerancias alrededor de un objetivo común · **solo se añade masa** ·
 * techos configurables. Decidir: el objetivo, el reparto por raqueta y si
 * el lote es igualable — con cuello de botella si no lo es.
 *
 * El método (todo exacto, sin metaheurísticas, porque el problema es
 * pequeño y lineal):
 *
 *  1. **Linealización**: con el objetivo fijado, balance y SW son
 *     lineales en las masas — `Σ m·(x − B*) = W(B* − B)` y
 *     `Σ m·g(x) = ΔSW` con `g(x) = (x−10)²/1000` (= `deltaSw` por gramo).
 *  2. **Ventana por raqueta**: `Σm` vive en `[S_min, S_max]` — extremos en
 *     los **vértices** del politopo (enumeración de subconjuntos + sistema
 *     pequeño). De ahí sale la **ley de mínimos**: `W* = max(W_i + S_min)`.
 *  3. **Búsqueda del objetivo**: rejilla sobre la caja (gruesa + refino
 *     local) — como la caja es minúscula, evaluarla entera **es** el óptimo
 *     global de la caja, sin poda que hacer falta.
 *  4. **Reparto**: con `ΔW = W* − W_i` fijado, el sistema (ecuaciones +
 *     suma) se resuelve por **enumeración de vértices** → candidatos
 *     exactos; de ahí salen las **alternativas** (mínimo piezas · sin aro ·
 *     reparto más parejo) — planes **no dominados**, no estrategias
 *     inventadas.
 *  5. **Paso discreto**: redondeo al paso con **tres estrategias**
 *     (cercano, abajo, arriba), reparación que **conservaba el peso** y
 *     **transferencias entre zonas** (F1: dos palancas a la vez, para el
 *     borde de la caja), con **certificado cerrado** previo (la
 *     envolvente alcanzable ni toca la caja → no hay reparto, sin
 *     enumerar) y verificación con **el motor de la app**
 *     (`computeBalanceCm`, `deltaSw`, `deltaTw`) — el plan entregado está
 *     comprobado con las mismas fórmulas que la pantalla.
 *
 * Coste: N ≤ 10, k ≤ 4 zonas → todo por debajo de decenas de ms.
 *
 * Convención: SW **sin cuerdas** (como el resto de la app), balance en cm
 * desde la base del puño, masas en gramos. Solo se añade masa.
 */

/** Objetivo ya resuelto: los ejes que se buscan, vienen rellenos. */
type FullTarget = { balanceCm: number; sw: number; tw?: number }

/** Raqueta del lote: lo mínimo que pide el audio (peso, balance, SW). */
export interface LotRacquet {
  /** Identificador estable (para mensajes y cuello de botella). */
  id: string
  /** Peso actual, en gramos. */
  weightG: number
  /** Balance actual, en cm desde la base del puño. */
  balanceCm: number
  /** Swingweight actual, en kg·cm² (sin cuerdas). */
  sw: number
  /** Twistweight actual (modo pro); si falta, el pro no puede calcularse. */
  tw?: number
  /**
   * Zonas vetadas **solo para esta raqueta**: las que quedan ocupadas por
   * su masa fija. Se suman a las vetadas para todo el lote.
   */
  banned?: readonly MatchZone['id'][]
}

/** Masa fija por el técnico en una raqueta («condicionar el resultado»). */
export interface MatchingPin {
  /** Masa de la colocación, en gramos. */
  massG: number
  /** Posición desde la base del puño, en cm. */
  xCm: number
}

/** Zona a la que pertenece una posición (para la posición libre). */
export function zoneOfCm(xCm: number): MatchZone['id'] {
  if (xCm < 19) return 'handle'
  if (xCm < 33) return 'throat'
  if (xCm < 57.5) return 'wide'
  if (xCm < 64.5) return 'shoulder'
  return 'head'
}

/**
 * Lejanía media de unas piezas al cuello, en cm (T5): la media ponderada
 * por masa de la distancia al cuello (la posición de la zona `throat`).
 * Cuanto mayor, más polarizada la masa (punta y base del puño); menor,
 * más hacia el cuello (bloque, control).
 */
export function neckCmOf(adds: readonly MatchingAddition[]): number {
  const masa = adds.reduce((s, a) => s + a.massG, 0)
  if (masa <= 0) return 0
  const cuello = (MATCH_ZONES.find((z) => z.id === 'throat') as MatchZone).xCm
  return adds.reduce((s, a) => s + Math.abs(a.xCm - cuello) * a.massG, 0) / masa
}

/** La masa fija convertida en pieza del plan: para listarla y pintarla. */
export function pinAddition(pin: MatchingPin): MatchingAddition {
  return { zone: zoneOfCm(pin.xCm), xCm: pin.xCm, rCm: lateralRAt(pin.xCm), massG: pin.massG }
}

/**
 * Aplica la masa fija de una raqueta y devuelve su **nuevo estado base**:
 * lo que el técnico ya ha decidido cuenta como punto de partida (peso,
 * balance, SW y TW con lo puesto) y las zonas ocupadas quedan vetadas para
 * el resto del reparto — «a partir de ahora, mídeme el resto de parámetros
 * y dime dónde lo tengo que poner» (encordador, audio 3).
 */
export function applyPins(r: LotRacquet, pins: readonly MatchingPin[]): LotRacquet {
  if (pins.length === 0) return r
  let weightG = r.weightG
  let balanceCm = r.balanceCm
  let sw = r.sw
  let tw = r.tw
  const banned = new Set<MatchZone['id']>(r.banned ?? [])
  for (const p of pins) {
    const placements: MassPlacement[] = [{ massG: p.massG, positionCm: p.xCm }]
    const nuevo = weightG + p.massG
    balanceCm = computeBalanceCm(weightG, balanceCm, placements)
    weightG = nuevo
    sw += deltaSw(p.massG, p.xCm)
    if (tw !== undefined) tw += deltaTw(p.massG, lateralRAt(p.xCm))
    banned.add(zoneOfCm(p.xCm))
  }
  return {
    ...r,
    weightG,
    balanceCm,
    sw,
    ...(tw !== undefined ? { tw } : {}),
    banned: [...banned],
  }
}

/** Objetivo común del lote (cada eje es opcional: el que no venga, se busca). */
export interface MatchingTarget {
  balanceCm?: number
  sw?: number
  tw?: number
}

/** Caja de tolerancias alrededor del objetivo. */
export interface MatchingTolerance {
  /** Tolerancia de peso final entre raquetas (0 = igualdad estricta). */
  weightG: number
  balanceCm: number
  sw: number
  tw?: number
}

/** Techos configurables por el usuario, con aviso al superarlos. */
export interface MatchingLimits {
  weightG?: number
  balanceCm?: number
  sw?: number
  tw?: number
}

export interface MatchingOptions {
  /** Objetivo manual/referencia; sin eje → automático (mediana del lote). */
  target?: MatchingTarget
  tolerance: MatchingTolerance
  /** Techos configurables → avisos. */
  limits?: MatchingLimits
  /** Modo pro: el TW entra como cuarta restricción. */
  pro?: boolean
  /** Paso de masa en gramos (0 o ausente = continuo). Ej.: 0,1. */
  stepG?: number
  /**
   * Reparto: `none` = solo objetivo, `live` = con plan. El «paso de masa»
   * (`stepG`) es el único regulador del redondeo — antes había un tercer
   * modo `stepped` que hacía exactamente lo mismo que `live` (unificado
   * por mí, 16/12/2026).
   */
  reparto?: 'none' | 'live'
  /**
   * Zonas vetadas (encordador, 16/12/2026): ahí **no va masa** y el motor
   * reparte el resto fuera de ellas. Vacío = las cuatro valen.
   */
  bannedZones?: readonly MatchZone['id'][]
  /**
   * Cómo de estricta es la igualación (decidí el 16/12/2026):
   *
   *  · `exacta` (por defecto) — todas las raquetas terminan en el objetivo;
   *    para conseguirlo el peso común puede subir por encima de la más
   *    pesada. Si en alguna métrica no es posible, se cae a la tolerancia.
   *  · `tolerancia` — la caja que fija el usuario manda y el peso común
   *    queda en el mínimo posible (ley de mínimos).
   */
  igualacion?: 'exacta' | 'tolerancia'
}

/** Zonas de adhesión (decidí el 15/12/2026): las cinco. */
export interface MatchZone {
  id: 'handle' | 'throat' | 'wide' | 'shoulder' | 'head'
  /** Posición desde la base del puño, en cm (dentro de `POS_RULE`). */
  xCm: number
}

/**
 * Catálogo de posiciones: mango · garganta · 3/9 · 10/2 · 12. Los valores
 * salen de la geometría de la app (`zoneAt`: grip hasta 19 cm, garganta
 * 19-33, cabeza 33-66,2, punta desde ahí). El lateral de cada una lo da
 * `lateralRAt` — la MISMA regla que el arrastre de la Directa: donde el
 * aro da para las dos masas, dos masas; si no, sobre el eje.
 *
 * 10/2 (62 cm, decisión mía 17/12/2026): la posición que recomienda
 * TWU — SW casi como la 12 con la mitad de su pérdida de estabilidad.
 * 11/1 queda fuera: sube el balance casi como la 12 y su única ganancia
 * sobre mezclar 10/2 + 12 es ruido (informe T6).
 */
export const MATCH_ZONES: readonly MatchZone[] = [
  { id: 'handle', xCm: 5 },
  { id: 'throat', xCm: 25 },
  { id: 'wide', xCm: 53 },
  { id: 'shoulder', xCm: 62 },
  { id: 'head', xCm: 67 },
]

/** ¿La pieza toca el aro (3/9, 10/2 o 12)? Lo usa el recuento del plan. */
export function isHoopZone(zone: MatchZone['id']): boolean {
  return zone === 'wide' || zone === 'shoulder' || zone === 'head'
}

/** Pieza del plan: masa en una zona. */
export interface MatchingAddition {
  zone: MatchZone['id']
  xCm: number
  /** Desplazamiento lateral (0 = sobre el eje; >0 = pareja a ±r). */
  rCm: number
  massG: number
}

/** Estado final de una raqueta tras su plan (motor de la app). */
export interface AfterState {
  weightG: number
  balanceCm: number
  sw: number
  tw?: number
}

/** Plan de una raqueta dentro de un plan de lote. */
export interface RacquetPlan {
  racquetId: string
  additions: MatchingAddition[]
  after: AfterState
}

/** Un plan completo para el lote (una alternativa). */
export interface MatchingPlan {
  id: string
  /** Masa total añadida en el lote (igual en todas las alternativas). */
  totalAddedG: number
  /** Nº de piezas del plan (tras dividir a la masa máxima por pieza). */
  pieces: number
  /** Piezas que tocan el aro (3/9 y 12). */
  hoopPieces: number
  /**
   * Lejanía media de la masa al cuello, en cm (T5): la media ponderada por
   * masa de `|xCm − 25|`. Cuanto mayor, más polarizada (masa en punta y
   * base del puño); menor, más hacia el cuello (bloque, control).
   */
  neckCm: number
  perRacquet: RacquetPlan[]
}

/** Aviso del plan (techos configurables, datos que faltan…). */
export interface MatchingWarning {
  code: 'limit.weight' | 'limit.balance' | 'limit.sw' | 'limit.tw' | 'missing-tw' | 'massHigh'
  racquetId?: string
  value?: number
  limit?: number
}

/** Por qué no hay resultado. */
export type MatchingFailReason =
  | 'empty'
  | 'missing-tw'
  | 'no-target'
  | 'snap'
  /** Con las zonas vetadas no hay reparto admisible. */
  | 'banned'

/**
 * Explicación numérica de por qué no hay plan (F2, 21/12/2026): qué
 * raqueta no llega, en qué eje, qué rango puede alcanzar con ese peso y
 * qué pide la caja. La vista lo traduce al idioma activo — el motor no
 * inventa textos.
 */
export interface Motivo {
  /** Raqueta que no alcanza la caja. */
  racquetId: string
  /** Eje que se queda fuera. */
  eje: 'balance' | 'sw' | 'tw'
  /** Rango que la raqueta PUEDE alcanzar con ese peso. */
  alcanzable: [number, number]
  /** Rango que pide la caja de verificación. */
  pedido: [number, number]
}

/**
 * Remedio con números (F3, 21/12/2026): si la masa se dispara, qué
 * cambiar y cuánto bajaría — el «quita la garganta y te ahorras 3,5 g»
 * del encordador, calculado en vez de adivinado.
 */
export interface Sugerencia {
  /** `veto`: quitar `zonas`; `objetivo`: volver al objetivo automático. */
  tipo: 'veto' | 'objetivo'
  /** Para `veto`: la zona que habría que quitar. */
  zonas?: MatchZone['id'][]
  /** Raqueta que disparó el aviso de masa alta. */
  racquetId: string
  /** Cuánto sube ahora (con el veto / con el objetivo manual). */
  actualG: number
  /** Cuánto subiría con el remedio. */
  mejorG: number
}

/** Cuello de botella: qué raqueta y qué métrica impone el peso mínimo. */
export interface Bottleneck {
  racquetId: string
  metric: 'weight' | 'balance' | 'sw' | 'tw'
}

export interface MatchingResult {
  feasible: boolean
  reason?: MatchingFailReason
  /** Si no hay plan, la explicación con números (F2): la traduce la vista. */
  motivo?: Motivo
  /** Si la masa se dispara, el remedio con números (F3): la traduce la vista. */
  sugerencia?: Sugerencia
  /** Objetivo elegido dentro de la caja (el mejor de la rejilla). */
  target: MatchingTarget
  /** Peso al que hay que subir el lote (ley de mínimos). */
  weightTargetG: number
  /** Masa que necesita cada raqueta (M1: «solo objetivo»). */
  needs: { racquetId: string; addedG: number }[]
  bottleneck: Bottleneck | null
  warnings: MatchingWarning[]
  /** Hasta 3 planes no dominados (vacío si `reparto: 'none'`). */
  plans: MatchingPlan[]
}

/* ------------------------------ constantes ------------------------------ */

const EPS = 1e-9
/** Un pieza no puede superar la masa máxima por colocación de la app. */
const MAX_PIECE_G = MASS_RULE.max
/** Tolerancia numérica al sumar/restar masas. */
const SUM_EPS = 1e-6
/** Pasos de peso común que se sube como máximo en el intento discreto. */
const MAX_K = 50
/** Intentos (objetivo × peso) antes de rendirse: cota de latencia. */
const MAX_INTENTOS = 150
/**
 * Cuánto puede subir el peso común en la caminata del SW: la solución
 * tiene que ser razonable para un técnico (+20 g sobre la más pesada,
 * como máximo). Con más que eso el «plan» es matemática, no trabajo de
 * banco — y el veto sigue diciendo la verdad.
 */
const WALK_EXTRA_G = 20
/**
 * Aviso de masa alta (21/12/2026): más de 10 g en una raqueta no es un
 * montaje normal (el encordador, viendo +14,4 g, preguntó si eso era una
 * igualación ideal). Se avisa para relajar el veto o el objetivo antes de
 * aplicar tanto plomo — se avisa, no se prohíbe: el técnico decide.
 */
const MASS_HIGH_G = 10

/* ----------------------------- álgebra chica ---------------------------- */

/**
 * Solver en crudo para la enumeración: n·(n+1) en un scratch compartido
 * (el bucle lo llama ~10⁵ veces: sin asignaciones por sistema). Devuelve
 * `false` si la matriz es singular — el llamador prueba otro subconjunto.
 */
const MAX_N = 8
const solveBuf = new Float64Array(MAX_N * (MAX_N + 1))

function solveInto(
  all: readonly Row[],
  cols: readonly number[],
  n: number,
  out: Float64Array,
): boolean {
  const w = n + 1
  for (let r = 0; r < n; r += 1) {
    const row = all[cols[r] as number] as Row
    const base = r * w
    for (let c = 0; c < n; c += 1) solveBuf[base + c] = row.a[c] as number
    solveBuf[base + n] = row.b
  }
  for (let col = 0; col < n; col += 1) {
    let piv = col
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(solveBuf[r * w + col] as number) > Math.abs(solveBuf[piv * w + col] as number)) {
        piv = r
      }
    }
    const pBase = piv * w
    if (Math.abs(solveBuf[pBase + col] as number) < 1e-12) return false
    if (piv !== col) {
      const cBase = col * w
      for (let c = 0; c < w; c += 1) {
        const tmp = solveBuf[cBase + c] as number
        solveBuf[cBase + c] = solveBuf[pBase + c] as number
        solveBuf[pBase + c] = tmp
      }
    }
    const rBase = col * w
    const pivot = solveBuf[rBase + col] as number
    for (let c = col; c < w; c += 1) {
      solveBuf[rBase + c] = (solveBuf[rBase + c] as number) / pivot
    }
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue
      const oBase = r * w
      const factor = solveBuf[oBase + col] as number
      if (factor === 0) continue
      for (let c = col; c < w; c += 1) {
        solveBuf[oBase + c] =
          (solveBuf[oBase + c] as number) - factor * (solveBuf[rBase + c] as number)
      }
    }
  }
  for (let c = 0; c < n; c += 1) out[c] = solveBuf[c * w + n] as number
  return true
}

/** Subconjuntos de tamaño k de {0…m-1}, cacheados por (m, k). */
const subsetsCache = new Map<string, readonly number[][]>()

function cachedSubsets(m: number, k: number): readonly number[][] {
  const key = `${m}:${k}`
  const hit = subsetsCache.get(key)
  if (hit) return hit
  const idx: number[] = []
  for (let i = 0; i < m; i += 1) idx.push(i)
  const made = subsetsOfSize(idx, k)
  subsetsCache.set(key, made)
  return made
}

/** Todos los subconjuntos de `idx` de tamaño `k`. */
function subsetsOfSize(idx: readonly number[], k: number): number[][] {
  if (k === 0) return [[]]
  if (idx.length < k) return []
  const [first, ...rest] = idx
  if (first === undefined) return []
  const withFirst = subsetsOfSize(rest, k - 1).map((s) => [first, ...s])
  const withoutFirst = subsetsOfSize(rest, k)
  return [...withFirst, ...withoutFirst]
}

/**
 * Vértices de un politopo por **activación de restricciones**: se prueban
 * todos los subconjuntos de `n` restricciones activas, se resuelve el
 * sistema y se verifica el resto. Cubre también los vértices degenerados
 * (más restricciones activas de las necesarias) porque los tamaños
 * menores se prueban aparte.
 *
 * Se añaden solas las restricciones `m ≥ 0` (−eₖ·m ≤ 0).
 */
function activeVertices(rows: readonly Row[], n: number): number[][] {
  const all: Row[] = [...rows]
  for (let k = 0; k < n; k += 1) {
    const a = new Array<number>(n).fill(0)
    a[k] = -1
    all.push({ a, b: 0 })
  }
  const subsets = cachedSubsets(all.length, n)
  const seen = new Set<string>()
  const out: number[][] = []
  const x = new Float64Array(n)
  for (const cols of subsets) {
    if (!solveInto(all, cols, n, x)) continue
    let ok = true
    for (let i = 0; i < n; i += 1) {
      if (Math.abs(x[i] as number) < 1e-9) x[i] = 0
      if ((x[i] as number) < -1e-7) {
        ok = false
        break
      }
    }
    if (!ok) continue
    for (const r of all) {
      let d = 0
      for (let i = 0; i < n; i += 1) d += (r.a[i] as number) * (x[i] as number)
      if (d > r.b + 1e-7) {
        ok = false
        break
      }
    }
    if (!ok) continue
    let key = ''
    for (let i = 0; i < n; i += 1) key += `${i ? '|' : ''}${(x[i] as number).toFixed(6)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(Array.from(x))
  }
  return out
}

/* ------------------------- efectos por gramo ---------------------------- */

/** Efectos por gramo de cada zona (SW y TW son lineales en la masa). */
function zoneEffects(pro: boolean): { sw: number; tw: number }[] {
  return MATCH_ZONES.map((z) => {
    const r = lateralRAt(z.xCm)
    return { sw: deltaSw(1, z.xCm), tw: pro ? deltaTw(1, r) : 0 }
  })
}

/** Restricción lineal `a·m ≤ b`. */
interface Row {
  a: number[]
  b: number
}

/**
 * Restricciones de **caja** de una raqueta: el final tiene que caer dentro
 * de `objetivo ± tolerancia` en cada métrica (ese es el significado del
 * audio: «igualar dentro de una caja», no al punto exacto).
 *
 * Balance (linealizado con el borde que toca):
 *  · `final ≤ hi` ⇔ `Σ m·(x − hi) ≤ W·(hi − B)`
 *  · `final ≥ lo` ⇔ `Σ m·(lo − x) ≤ W·(B − lo)`
 * SW/TW: `Σ m·s ≤ alto − actual` y `Σ m·s ≥ bajo − actual` (esta última se
 * descarta si ya se cumple de serie, que es lo normal: solo se añade masa).
 */
function boxRows(
  rq: LotRacquet,
  target: FullTarget,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  banned: readonly MatchZone['id'][],
): Row[] {
  const hi = target.balanceCm + box.balanceCm
  const lo = target.balanceCm - box.balanceCm
  const rows: Row[] = [
    { a: MATCH_ZONES.map((z) => z.xCm - hi), b: rq.weightG * (hi - rq.balanceCm) },
    { a: MATCH_ZONES.map((z) => lo - z.xCm), b: rq.weightG * (rq.balanceCm - lo) },
    { a: eff.map((e) => e.sw), b: target.sw + box.sw - rq.sw },
  ]
  const swLo = target.sw - box.sw - rq.sw
  if (swLo > 0) rows.push({ a: eff.map((e) => -e.sw), b: -swLo })
  if (pro) {
    const twHi = (target.tw as number) + (box.tw ?? 0) - (rq.tw as number)
    rows.push({ a: eff.map((e) => e.tw), b: twHi })
    const twLo = (target.tw as number) - (box.tw ?? 0) - (rq.tw as number)
    if (twLo > 0) rows.push({ a: eff.map((e) => -e.tw), b: -twLo })
  }
  // Zonas vetadas: la variable de esa zona se fija a 0 (x ≤ 0 y −x ≤ 0),
  // así el reparto sale solo de las demás y las métricas se recalculan con
  // lo que queda (encordador: «no me gusta poner en el cuello»). Se suman
  // las vetadas para todo el lote y las propias de la raqueta (masa fija).
  const bans = rq.banned && rq.banned.length > 0 ? [...banned, ...rq.banned] : banned
  MATCH_ZONES.forEach((z, i) => {
    if (!bans.includes(z.id)) return
    const e = MATCH_ZONES.map((_, j) => (i === j ? 1 : 0))
    rows.push({ a: e, b: 0 })
    rows.push({ a: e.map((v) => -v), b: 0 })
  })
  return rows
}

/** Masa necesaria (cota inferior admisible) por métrica — para explicar. */
function dominantMetric(
  rq: LotRacquet,
  target: FullTarget,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
): Bottleneck['metric'] {
  const balSens = Math.max(...MATCH_ZONES.map((z) => z.xCm - target.balanceCm))
  const needB = balSens > 0 ? (rq.weightG * (target.balanceCm - rq.balanceCm)) / balSens : 0
  const swSens = Math.max(...eff.map((e) => e.sw))
  const needS = swSens > 0 ? (target.sw - rq.sw) / swSens : 0
  let needT = 0
  if (pro && rq.tw !== undefined) {
    const twSens = Math.max(...eff.map((e) => e.tw))
    needT = twSens > 0 ? ((target.tw as number) - rq.tw) / twSens : 0
  }
  const entries: [Bottleneck['metric'], number][] = [
    ['balance', needB],
    ['sw', needS],
    ['tw', needT],
  ]
  // manda la métrica que MÁS masa pide; si ninguna pide (todo el objetivo
  // está por debajo del actual), la que MÁS se queda corta — así un «no se
  // puede bajar el SW» señala al SW y no al peso.
  let bestMetric: Bottleneck['metric'] = 'weight'
  let best = 0
  let worstMetric: Bottleneck['metric'] = 'weight'
  let worst = 0
  for (const [metric, need] of entries) {
    if (need > best + EPS) {
      best = need
      bestMetric = metric
    }
    if (need < worst - EPS) {
      worst = need
      worstMetric = metric
    }
  }
  if (best > EPS) return bestMetric
  if (worst < -EPS) return worstMetric
  return 'weight'
}

/* --------------------- ventana y soluciones por raqueta ------------------ */

interface Window {
  sMin: number
  sMax: number
}

/**
 * Ventana de `Σm` de una raqueta para un objetivo **con tolerancia**:
 * `[S_min, S_max]` sobre el politopo de la caja (los extremos, en sus
 * vértices). `null` = la raqueta no puede caer dentro de la caja.
 *
 * O(1) cuando el SW actual ya pasa del techo de la caja: solo se añade
 * masa, así que nada lo baja — es el caso más común en la rejilla.
 */
function windowOf(
  rq: LotRacquet,
  target: FullTarget,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  banned: readonly MatchZone['id'][],
): Window | null {
  if (rq.sw > target.sw + box.sw + EPS) return null
  if (pro && (rq.tw as number) > (target.tw as number) + (box.tw ?? 0) + EPS) return null
  const vertices = activeVertices(boxRows(rq, target, box, pro, eff, banned), MATCH_ZONES.length)
  if (vertices.length === 0) return null
  const sums = vertices.map((m) => m.reduce((s, v) => s + v, 0))
  return { sMin: Math.min(...sums), sMax: Math.max(...sums) }
}

/**
 * Candidatos con la masa total dentro de su ventana (± tolerancia de
 * peso): vértices del politopo caja + suma. Todos cumplen la caja por
 * construcción; la verificación final la hace el motor de la app.
 */
function solutionsOf(
  rq: LotRacquet,
  target: FullTarget,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  dW: number,
  weightTol: number,
  banned: readonly MatchZone['id'][],
): number[][] {
  const rows = boxRows(rq, target, box, pro, eff, banned)
  const ones = MATCH_ZONES.map(() => 1)
  rows.push({ a: ones, b: dW + weightTol })
  if (dW - weightTol > 0) rows.push({ a: ones.map((v) => -v), b: -(dW - weightTol) })
  return activeVertices(rows, MATCH_ZONES.length)
}

/* --------------------------- motor de cálculo --------------------------- */

/**
 * Estado final con LAS MISMAS fórmulas que la app (verificación real).
 *
 * Exportado para el retoque a mano del plan (T8): la pantalla cambia piezas
 * y vuelve a calcular el «después» con esto, nunca con fórmulas paralelas.
 */
export function afterOf(rq: LotRacquet, additions: readonly MatchingAddition[]): AfterState {
  const placements: MassPlacement[] = additions.map((a) => ({
    massG: a.massG,
    positionCm: a.xCm,
  }))
  let sw = rq.sw
  let tw = rq.tw
  for (const a of additions) {
    sw += deltaSw(a.massG, a.xCm)
    if (tw !== undefined) tw += deltaTw(a.massG, a.rCm)
  }
  return {
    weightG: rq.weightG + additions.reduce((s, a) => s + a.massG, 0),
    balanceCm: computeBalanceCm(rq.weightG, rq.balanceCm, placements),
    sw,
    ...(tw !== undefined ? { tw } : {}),
  }
}

/** ¿El estado cabe en la caja (con la tolerancia de peso real dada)? */
function inBox(
  after: AfterState,
  target: FullTarget,
  wStar: number,
  tol: MatchingTolerance,
  weightTol: number,
  pro: boolean,
): boolean {
  if (Math.abs(after.balanceCm - target.balanceCm) > tol.balanceCm + EPS) return false
  if (Math.abs(after.sw - target.sw) > tol.sw + EPS) return false
  if (pro && after.tw !== undefined && target.tw !== undefined) {
    if (Math.abs(after.tw - target.tw) > (tol.tw ?? 0) + EPS) return false
  }
  if (Math.abs(after.weightG - wStar) > weightTol + EPS) return false
  return true
}

/** Puntuación de violación (0 = dentro de caja): para guiar la reparación. */
function violationScore(
  after: AfterState,
  target: FullTarget,
  wStar: number,
  tol: MatchingTolerance,
  weightTol: number,
  pro: boolean,
): number {
  const over = (dev: number, t: number) => Math.max(0, Math.abs(dev) - t) / Math.max(t, EPS)
  let score = over(after.balanceCm - target.balanceCm, tol.balanceCm)
  score += over(after.sw - target.sw, tol.sw)
  if (pro && after.tw !== undefined && target.tw !== undefined) {
    score += over(after.tw - target.tw, tol.tw ?? 0)
  }
  score += over(after.weightG - wStar, weightTol)
  return score
}

/**
 * Divide una masa en piezas de a lo sumo `MAX_PIECE_G` (la app no admite
 * más de 5 g por colocación) — misma posición, mismos efectos.
 */
function splitPieces(zone: MatchZone, xCm: number, rCm: number, massG: number): MatchingAddition[] {
  const out: MatchingAddition[] = []
  let rest = massG
  while (rest > EPS) {
    const chunk = Math.min(rest, MAX_PIECE_G)
    out.push({ zone: zone.id, xCm, rCm, massG: chunk })
    rest -= chunk
  }
  return out
}

/** Piezas de un vector de masas (las zonas vetadas, fuera). */
function piezasDe(vec: readonly number[], banned: readonly MatchZone['id'][]): MatchingAddition[] {
  return vec.flatMap((m, i) => {
    const z = MATCH_ZONES[i] as MatchZone
    if (banned.includes(z.id)) return []
    return m > EPS ? splitPieces(z, z.xCm, lateralRAt(z.xCm), m) : []
  })
}

/**
 * Cuadra el peso: el residuo (múltiplo del paso) se reparte con
 * movimientos de ±paso que menos perturban, evaluados con el motor.
 * Mutua `v` en el sitio.
 */
function cuadrarPeso(
  rq: LotRacquet,
  v: number[],
  target: FullTarget,
  wStar: number,
  pro: boolean,
  step: number,
  tol: MatchingTolerance,
  weightTol: number,
  banned: readonly MatchZone['id'][],
): void {
  if (step <= 0) return
  const dW = wStar - rq.weightG
  const wantSum = Math.round(dW / step) * step
  let residual = wantSum - v.reduce((s, x) => s + x, 0)
  let guard = 0
  while (Math.abs(residual) > SUM_EPS && guard < 64) {
    guard += 1
    const dir = residual > 0 ? 1 : -1
    let bestIdx = -1
    let bestScore = Infinity
    for (let i = 0; i < v.length; i += 1) {
      if (banned.includes((MATCH_ZONES[i] as MatchZone).id)) continue
      const current = v[i] as number
      const next = current + dir * step
      if (next < -EPS) continue
      if (next > MAX_PIECE_G + EPS && dir > 0) continue
      const trial = [...v]
      trial[i] = Math.max(0, next)
      const after = afterOf(rq, piezasDe(trial, banned))
      const score = violationScore(after, target, wStar, tol, weightTol, pro)
      if (score < bestScore - EPS) {
        bestScore = score
        bestIdx = i
      }
    }
    if (bestIdx < 0) break
    const trialV = [...v]
    trialV[bestIdx] = Math.max(0, (v[bestIdx] as number) + dir * step)
    v.splice(0, v.length, ...trialV)
    residual = wantSum - v.reduce((s, x) => s + x, 0)
  }
}

/**
 * Reparación por transferencias (F1, 21/12/2026): mueve `step` de una
 * zona a otra **sin tocar el peso** — quita donde sobra y pone donde
 * falta, con dos palancas a la vez. Es lo que hace falta cuando balance
 * y swingweight tiran en direcciones opuestas y un solo eje no cabe (en
 * el borde de la caja, el caso del encordador fallaba por 6 µm).
 * Devuelve `true` en cuanto el resultado cabe en la caja.
 */
function transferir(
  rq: LotRacquet,
  v: number[],
  target: FullTarget,
  wStar: number,
  pro: boolean,
  step: number,
  tol: MatchingTolerance,
  weightTol: number,
  banned: readonly MatchZone['id'][],
): boolean {
  if (step <= 0) return false
  let guard = 0
  while (guard < 32) {
    guard += 1
    const after = afterOf(rq, piezasDe(v, banned))
    if (inBox(after, target, wStar, tol, weightTol, pro)) return true
    let bi = -1
    let bj = -1
    let bs = violationScore(after, target, wStar, tol, weightTol, pro)
    for (let i = 0; i < v.length; i += 1) {
      if (banned.includes((MATCH_ZONES[i] as MatchZone).id)) continue
      if ((v[i] as number) < step - EPS) continue
      for (let j = 0; j < v.length; j += 1) {
        if (i === j) continue
        if (banned.includes((MATCH_ZONES[j] as MatchZone).id)) continue
        v[i] = (v[i] as number) - step
        v[j] = (v[j] as number) + step
        const s = violationScore(
          afterOf(rq, piezasDe(v, banned)),
          target,
          wStar,
          tol,
          weightTol,
          pro,
        )
        v[i] = (v[i] as number) + step
        v[j] = (v[j] as number) - step
        if (s < bs - EPS) {
          bs = s
          bi = i
          bj = j
        }
      }
    }
    if (bi < 0) return false
    v[bi] = (v[bi] as number) - step
    v[bj] = (v[bj] as number) + step
  }
  return false
}

/**
 * A3 · búsqueda local con reinicios (21/12/2026): si las tres
 * estrategias se atascan en un mínimo local — cualquier transferencia
 * única empeora —, se parte del mejor vector con una perturbación
 * determinista (`2·paso` entre un par de zonas, de la más masa a la
 * menos) y se reanuda la reparación greedy. Acotada a 8 pares: solo
 * corre cuando todo lo demás ha fallado.
 */
function reiniciar(
  rq: LotRacquet,
  base: readonly number[],
  target: FullTarget,
  wStar: number,
  pro: boolean,
  step: number,
  tol: MatchingTolerance,
  weightTol: number,
  banned: readonly MatchZone['id'][],
): number[] | null {
  const pares: [number, number][] = []
  for (let i = 0; i < base.length; i += 1) {
    for (let j = 0; j < base.length; j += 1) {
      if (i === j) continue
      if (banned.includes((MATCH_ZONES[i] as MatchZone).id)) continue
      if (banned.includes((MATCH_ZONES[j] as MatchZone).id)) continue
      if ((base[i] as number) < 2 * step - EPS) continue
      pares.push([i, j])
    }
  }
  // primero los pares con más masa: ahí hay más sitio para moverse
  pares.sort((a, b) => (base[b[0]] as number) - (base[a[0]] as number))
  for (const [i, j] of pares.slice(0, 8)) {
    const v = [...base]
    v[i] = (v[i] as number) - 2 * step
    v[j] = (v[j] as number) + 2 * step
    if (transferir(rq, v, target, wStar, pro, step, tol, weightTol, banned)) return v
  }
  return null
}

/**
 * Redondea un vector al paso con **tres estrategias** (al más cercano,
 * hacia abajo y hacia arriba) y repara hasta que cabe en la caja: primero
 * se cuadra el peso y luego se transfiere masa entre zonas. Si ninguna
 * estrategia acaba dentro, intenta escapar del mínimo local con
 * `reiniciar` (A3). Devuelve `null` si todo falla.
 */
function snapAndVerify(
  rq: LotRacquet,
  raw: readonly number[],
  target: FullTarget,
  wStar: number,
  pro: boolean,
  step: number,
  tol: MatchingTolerance,
  weightTol: number,
  banned: readonly MatchZone['id'][],
): number[] | null {
  const estrategias =
    step > 0
      ? [
          (m: number) => Math.round(m / step) * step,
          (m: number) => Math.floor(m / step) * step,
          (m: number) => Math.ceil(m / step) * step,
        ]
      : [(m: number) => m]

  let mejor: { vec: number[]; score: number } | null = null
  for (const redondea of estrategias) {
    const v = raw.map(redondea)
    if (step > 0) {
      cuadrarPeso(rq, v, target, wStar, pro, step, tol, weightTol, banned)
      if (!inBox(afterOf(rq, piezasDe(v, banned)), target, wStar, tol, weightTol, pro)) {
        transferir(rq, v, target, wStar, pro, step, tol, weightTol, banned)
      }
    }
    const after = afterOf(rq, piezasDe(v, banned))
    if (inBox(after, target, wStar, tol, weightTol, pro)) return v
    const score = violationScore(after, target, wStar, tol, weightTol, pro)
    if (!mejor || score < mejor.score) mejor = { vec: [...v], score }
  }

  if (step > 0 && mejor) {
    const salida = reiniciar(rq, mejor.vec, target, wStar, pro, step, tol, weightTol, banned)
    if (salida) return salida
  }
  return null
}

/* --------------------- certificado cerrado (F1) ------------------------ */

type Punto = { b: number; sw: number }

/** Envoltura convexa de unos puntos (monótona en cadena). */
function envolvente(pts: readonly Punto[]): Punto[] {
  if (pts.length <= 2) return [...pts]
  const p = [...pts].sort((a, b) => a.b - b.b || a.sw - b.sw)
  const cr = (o: Punto, a: Punto, b: Punto): number =>
    (a.b - o.b) * (b.sw - o.sw) - (a.sw - o.sw) * (b.b - o.b)
  const baja: Punto[] = []
  for (const q of p) {
    while (baja.length >= 2 && cr(baja[baja.length - 2]!, baja[baja.length - 1]!, q) <= 0) {
      baja.pop()
    }
    baja.push(q)
  }
  const alta: Punto[] = []
  for (let i = p.length - 1; i >= 0; i -= 1) {
    const q = p[i] as Punto
    while (alta.length >= 2 && cr(alta[alta.length - 2]!, alta[alta.length - 1]!, q) <= 0) {
      alta.pop()
    }
    alta.push(q)
  }
  baja.pop()
  alta.pop()
  return [...baja, ...alta]
}

/* --------------------- F3 · polígonos alcanzables ---------------------- */

/**
 * Expande una envolvente por la caja de tolerancia (±tb en balance, ±ts
 * en SW): Minkowski con las cuatro esquinas. El resultado es el conjunto
 * de centros tales que alguna masa de esa raqueta cae dentro de la caja.
 */
function expandir(h: readonly Punto[], tb: number, ts: number): Punto[] {
  const esquinas: Punto[] = [
    { b: -tb, sw: -ts },
    { b: tb, sw: -ts },
    { b: tb, sw: ts },
    { b: -tb, sw: ts },
  ]
  const todos: Punto[] = []
  for (const p of h) {
    for (const c of esquinas) todos.push({ b: p.b + c.b, sw: p.sw + c.sw })
  }
  const he = envolvente(todos)
  return he.length > 0 ? he : todos
}

/** Recorta un polígono convexo por el semiplano `n·p ≤ d`. */
function recortarPor(poly: readonly Punto[], nx: number, ny: number, d: number): Punto[] {
  const out: Punto[] = []
  const f = (p: Punto): number => nx * p.b + ny * p.sw - d
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i] as Punto
    const b = poly[(i + 1) % poly.length] as Punto
    const fa = f(a)
    const fb = f(b)
    if (fa <= 0) out.push(a)
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
      const t = fa / (fa - fb)
      out.push({ b: a.b + t * (b.b - a.b), sw: a.sw + t * (b.sw - a.sw) })
    }
  }
  return out
}

/**
 * Intersección de dos polígonos convexos (recorte mutuo por los bordes
 * del segundo; la orientación de cada normal la da el centroide). Los
 * dos polígonos vienen de `expandir`, así que siempre tienen ≥4 puntos.
 */
function intersectar(a: readonly Punto[], b: readonly Punto[]): Punto[] {
  if (a.length === 0 || b.length === 0 || b.length < 2) return a.length === 0 ? [] : [...a]
  let cx = 0
  let cy = 0
  for (const p of b) {
    cx += p.b
    cy += p.sw
  }
  cx /= b.length
  cy /= b.length
  let poly = [...a]
  for (let i = 0; i < b.length && poly.length > 0; i += 1) {
    const p1 = b[i] as Punto
    const p2 = b[(i + 1) % b.length] as Punto
    let nx = -(p2.sw - p1.sw)
    let ny = p2.b - p1.b
    // la normal hacia fuera apunta al lado contrario del centroide
    if (nx * (cx - p1.b) + ny * (cy - p1.sw) > 0) {
      nx = -nx
      ny = -ny
    }
    poly = recortarPor(poly, nx, ny, nx * p1.b + ny * p1.sw)
  }
  return poly
}

/**
 * F3 · un objetivo que TODAS alcanzan con ese peso común: la
 * intersección de las envolventes expandidas por la caja — el mismo
 * cálculo que el certificado, pero para todas las raquetas a la vez.
 *
 * Los ejes que el usuario fijó (objetivo manual o de referencia) se
 * respetan: la intersección se recorta a su banda (± la tolerancia
 * pedida) y al final se fijan a lo pedido — si ni siquiera la banda
 * cabe, no hay objetivo con ese peso. Los ejes automáticos son libres:
 * ahí está la ventaja de F3, que la rejilla no miraba más allá de su
 * recorrido.
 *
 * En modo pro el polígono sigue viviendo en balance-SW (2-D): el
 * twistweight se fija aparte (`fijos.tw`) y quien lo valida es
 * `evaluate`, con sus ventanas de la cuarta métrica.
 */
function objetivoEnPoligonos(
  racquets: readonly LotRacquet[],
  wStar: number,
  box: MatchingTolerance,
  banned: readonly MatchZone['id'][],
  fijos: { balanceCm?: number; sw?: number; tw?: number },
  pedidas: MatchingTolerance,
): FullTarget | null {
  const zonas = MATCH_ZONES.filter((z) => !banned.includes(z.id))
  if (zonas.length === 0) return null
  let inter: Punto[] | null = null
  for (const rq of racquets) {
    const mass = wStar - rq.weightG
    if (mass < -EPS) return null
    const pts = puntosAlcance(rq, mass, zonas)
    const h = envolvente(pts)
    const exp = expandir(h.length > 0 ? h : pts, box.balanceCm, box.sw)
    inter = inter === null ? exp : intersectar(inter, exp)
    if (inter.length === 0) return null
  }
  if (!inter || inter.length === 0) return null
  // banda de lo que el usuario pidió en ese eje (si lo pidió)
  let poly = inter
  const banda = (eje: 'b' | 'sw', fijo: number, tol: number): boolean => {
    const half = Math.max(tol, 1e-6)
    const nx = eje === 'b' ? 1 : 0
    const ny = eje === 'b' ? 0 : 1
    poly = recortarPor(poly, nx, ny, fijo + half)
    if (poly.length === 0) return false
    poly = recortarPor(poly, -nx, -ny, -(fijo - half))
    return poly.length > 0
  }
  if (fijos.balanceCm !== undefined && !banda('b', fijos.balanceCm, pedidas.balanceCm)) {
    return null
  }
  if (fijos.sw !== undefined && !banda('sw', fijos.sw, pedidas.sw)) return null
  // el centroide de una intersección convexa es un punto interior;
  // los ejes fijos se quedan exactamente donde los pidió el usuario
  let b = 0
  let s = 0
  for (const p of poly) {
    b += p.b
    s += p.sw
  }
  const r6 = (x: number): number => Math.round(x * 1e6) / 1e6
  return {
    balanceCm: fijos.balanceCm !== undefined ? fijos.balanceCm : r6(b / poly.length),
    sw: fijos.sw !== undefined ? fijos.sw : r6(s / poly.length),
    ...(fijos.tw !== undefined ? { tw: fijos.tw } : {}),
  }
}

/** ¿Toca la envolvente la caja? (ejes de separación: 2 + los bordes). */
function envolventeTocaCaja(
  h: readonly Punto[],
  lo: number,
  hi: number,
  slo: number,
  shi: number,
): boolean {
  if (h.length === 0) return false
  const ejes: Punto[] = [
    { b: 1, sw: 0 },
    { b: 0, sw: 1 },
  ]
  for (let i = 0; i < h.length; i += 1) {
    const a = h[i] as Punto
    const b = h[(i + 1) % h.length] as Punto
    const ex = b.b - a.b
    const ey = b.sw - a.sw
    const len = Math.hypot(ex, ey)
    if (len > EPS) ejes.push({ b: -ey / len, sw: ex / len })
  }
  const caja: Punto[] = [
    { b: lo, sw: slo },
    { b: hi, sw: slo },
    { b: hi, sw: shi },
    { b: lo, sw: shi },
  ]
  for (const e of ejes) {
    let a0 = Infinity
    let a1 = -Infinity
    for (const q of h) {
      const t = q.b * e.b + q.sw * e.sw
      if (t < a0) a0 = t
      if (t > a1) a1 = t
    }
    let b0 = Infinity
    let b1 = -Infinity
    for (const q of caja) {
      const t = q.b * e.b + q.sw * e.sw
      if (t < b0) b0 = t
      if (t > b1) b1 = t
    }
    if (a1 < b0 - 1e-9 || b1 < a0 - 1e-9) return false
  }
  return true
}

/**
 * Certificado cerrado (F1, 21/12/2026): con `Σm` fijos, el (balance, SW)
 * alcanzable es la envolvente convexa de los puntos «toda la masa en una
 * sola zona» — balance y SW son lineales en la masa, y el dominio es un
 * simplejo. Si ni la envolvente toca la caja de verificación, **no existe
 * ningún reparto** con ese peso: se descarta sin enumerar vértices. Es la
 * misma aritmética que un técnico hace a mano para decir «con esto no
 * llega», y el cimiento de los mensajes de «por qué» (F2).
 */
/** Puntos «toda la masa en una zona»: el (balance, SW) alcanzable. */
function puntosAlcance(rq: LotRacquet, mass: number, zonas: readonly MatchZone[]): Punto[] {
  const w = rq.weightG + mass
  return zonas.map((z) => ({
    b: (rq.weightG * rq.balanceCm + mass * z.xCm) / w,
    sw: rq.sw + deltaSw(mass, z.xCm),
  }))
}

function hayAlcance(
  rq: LotRacquet,
  target: FullTarget,
  verif: MatchingTolerance,
  dW: number,
  step: number,
  tolW: number,
  banned: readonly MatchZone['id'][],
): boolean {
  if (step <= 0) return true // continuo: sin certificado barato
  const zonas = MATCH_ZONES.filter((z) => !banned.includes(z.id))
  if (zonas.length === 0) return false
  const lo = target.balanceCm - verif.balanceCm
  const hi = target.balanceCm + verif.balanceCm
  const slo = target.sw - verif.sw
  const shi = target.sw + verif.sw
  // los múltiplos del paso que caben en la banda de peso admisible
  const kMin = Math.ceil((dW - tolW) / step - EPS)
  const kMax = Math.floor((dW + tolW) / step + EPS)
  if (kMax - kMin > 40) return true // banda ancha: no compensa certificar
  for (let k = Math.max(0, kMin); k <= kMax; k += 1) {
    const pts = puntosAlcance(rq, k * step, zonas)
    const h = envolvente(pts)
    if (envolventeTocaCaja(h.length > 0 ? h : pts, lo, hi, slo, shi)) return true
  }
  return false
}

/**
 * La explicación con números del fallo (F2): con el peso que se estaba
 * usando, qué rango puede alcanzar la raqueta en cada eje y qué pide la
 * caja. `null` = todos los ejes se solapan (entonces el problema no es el
 * alcance, es el reparto redondeado).
 */
function motivoDe(
  rq: LotRacquet,
  target: FullTarget,
  verif: MatchingTolerance,
  wStar: number,
  step: number,
  pro: boolean,
  banned: readonly MatchZone['id'][],
): Motivo | null {
  const zonas = MATCH_ZONES.filter((z) => !banned.includes(z.id))
  if (zonas.length === 0) return null
  const dW = wStar - rq.weightG
  const mass = step > 0 ? Math.round(dW / step) * step : Math.max(0, dW)
  if (mass < -EPS) return null
  // el recorrido completo: con hasta WALK_EXTRA_G de masa (el mismo techo
  // que la caminata) — así se ve de una vez todo lo que ese eje puede dar
  const masas = new Set<number>([
    0,
    WALK_EXTRA_G / 4,
    WALK_EXTRA_G / 2,
    (3 * WALK_EXTRA_G) / 4,
    WALK_EXTRA_G,
    Math.max(0, mass),
  ])
  const bal: [number, number] = [Infinity, -Infinity]
  const swR: [number, number] = [Infinity, -Infinity]
  const tw0 = pro && rq.tw !== undefined ? rq.tw : null
  const twR: [number, number] | null = tw0 !== null ? [Infinity, -Infinity] : null
  for (const m of masas) {
    const pts = puntosAlcance(rq, m, zonas)
    for (const p of pts) {
      if (p.b < bal[0]) bal[0] = p.b
      if (p.b > bal[1]) bal[1] = p.b
      if (p.sw < swR[0]) swR[0] = p.sw
      if (p.sw > swR[1]) swR[1] = p.sw
    }
    if (twR && tw0 !== null) {
      for (const z of zonas) {
        const v = tw0 + deltaTw(m, lateralRAt(z.xCm))
        if (v < twR[0]) twR[0] = v
        if (v > twR[1]) twR[1] = v
      }
    }
  }
  const solape = (a: [number, number], b: [number, number]): number =>
    Math.min(a[1], b[1]) - Math.max(a[0], b[0])
  const cajaBal: [number, number] = [
    target.balanceCm - verif.balanceCm,
    target.balanceCm + verif.balanceCm,
  ]
  const cajaSw: [number, number] = [target.sw - verif.sw, target.sw + verif.sw]
  const sb = solape(bal, cajaBal)
  const ss = solape(swR, cajaSw)
  let st = Infinity
  let cajaTw: [number, number] | null = null
  if (twR && target.tw !== undefined) {
    cajaTw = [target.tw - (verif.tw ?? 0), target.tw + (verif.tw ?? 0)]
    st = solape(twR, cajaTw)
  }
  // el eje que no llega; si son varios, el que menos se solapa
  const opciones: [Motivo['eje'], number, [number, number], [number, number]][] = [
    ['balance', sb, bal, cajaBal],
    ['sw', ss, swR, cajaSw],
  ]
  if (twR && cajaTw) opciones.push(['tw', st, twR, cajaTw])
  let mejor: [Motivo['eje'], number, [number, number], [number, number]] | null = null
  for (const op of opciones) {
    if (op[1] >= 0) continue
    if (!mejor || op[1] < mejor[1]) mejor = op
  }
  if (!mejor) return null
  return { racquetId: rq.id, eje: mejor[0], alcanzable: mejor[2], pedido: mejor[3] }
}

/* ------------------------ reparto: pools por raqueta ------------------- */

/** Colocación ya redondeada y verificada de una raqueta. */
interface Candidate {
  vec: number[]
  adds: MatchingAddition[]
}

/**
 * Pools de candidatos (uno por raqueta) para un objetivo y un peso común
 * concretos: vértices redondeados al paso y verificados con el motor de la
 * app. Si alguna raqueta no tiene reparto admisible, devuelve la
 * explicación con números (F2) en vez de un `null` mudo.
 */
function poolsOf(
  racquets: readonly LotRacquet[],
  target: FullTarget,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  banned: readonly MatchZone['id'][],
  wStar: number,
  tolW: number,
  step: number,
  verif: MatchingTolerance,
): { pools: Candidate[][] } | { motivo: Motivo | null } {
  const pools: Candidate[][] = []
  for (let i = 0; i < racquets.length; i += 1) {
    const rq = racquets[i] as LotRacquet
    const dW = wStar - rq.weightG
    if (dW < -EPS) return { motivo: null }
    // certificado cerrado: si ni la envolvente alcanzable toca la caja,
    // no hay reparto para esta raqueta y no hace falta enumerar vértices
    const bans = rq.banned && rq.banned.length > 0 ? [...banned, ...rq.banned] : banned
    if (!hayAlcance(rq, target, verif, dW, step, tolW, bans)) {
      return { motivo: motivoDe(rq, target, verif, wStar, step, pro, bans) }
    }
    const raws = solutionsOf(rq, target, box, pro, eff, dW, tolW, banned)
    const seen = new Set<string>()
    const pool: Candidate[] = []
    for (const raw of raws) {
      const vec = snapAndVerify(rq, raw, target, wStar, pro, step, verif, tolW, banned)
      if (!vec) continue
      const key = vec.map((x) => x.toFixed(4)).join('|')
      if (seen.has(key)) continue
      seen.add(key)
      const adds = vec.flatMap((m, zi) => {
        const z = MATCH_ZONES[zi] as MatchZone
        return m > EPS ? splitPieces(z, z.xCm, lateralRAt(z.xCm), m) : []
      })
      pool.push({ vec, adds })
    }
    if (pool.length === 0) {
      // o la envolvente no toca la caja estrecha del enum, o el borde no
      // admite el redondeo: en ambos casos, con números si se puede
      return { motivo: motivoDe(rq, target, verif, wStar, step, pro, bans) }
    }

    // variante «parejo»: media de los candidatos (convexidad: sigue válida)
    if (pool.length >= 2) {
      const avg = (pool[0] as Candidate).vec.map(
        (_, zi) => pool.reduce((s, c) => s + (c.vec[zi] as number), 0) / pool.length,
      )
      const vec = snapAndVerify(rq, avg, target, wStar, pro, step, verif, tolW, banned)
      if (vec) {
        const key = vec.map((x) => x.toFixed(4)).join('|')
        if (!seen.has(key)) {
          seen.add(key)
          const adds = vec.flatMap((m, zi) => {
            const z = MATCH_ZONES[zi] as MatchZone
            return m > EPS ? splitPieces(z, z.xCm, lateralRAt(z.xCm), m) : []
          })
          pool.push({ vec, adds })
        }
      }
    }
    pools.push(pool)
  }
  return { pools }
}

/* ------------------------ objetivo: rejilla + refino -------------------- */

interface Eval {
  feasible: boolean
  wStar: number
  /**
   * Capacidad: el peso máximo al que TODAS llegan (el menor de los techos
   * de sus ventanas). Con él se acota hasta dónde puede subir el peso
   * común en el intento discreto.
   */
  cap: number
  windows: (Window | null)[]
  blocker: { racquetId: string; metric: Bottleneck['metric'] } | null
}

function evaluate(
  racquets: readonly LotRacquet[],
  target: FullTarget,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  tolW: number,
  banned: readonly MatchZone['id'][],
): Eval {
  const windows: (Window | null)[] = []
  let wStar = -Infinity
  let sMaxMin = Infinity
  let capRacquet: LotRacquet | null = null

  for (const rq of racquets) {
    const win = windowOf(rq, target, box, pro, eff, banned)
    windows.push(win)
    if (!win) {
      return {
        feasible: false,
        wStar: Number.isFinite(wStar) ? wStar : rq.weightG,
        cap: Number.isFinite(sMaxMin) ? sMaxMin : Infinity,
        windows,
        blocker: { racquetId: rq.id, metric: dominantMetric(rq, target, pro, eff) },
      }
    }
    const top = rq.weightG + win.sMax
    if (top < sMaxMin) {
      sMaxMin = top
      capRacquet = rq
    }
    const bottom = rq.weightG + win.sMin
    if (bottom > wStar) wStar = bottom
  }

  // ley de mínimos + capacidad: ¿todas llegan al peso objetivo?
  if (capRacquet && wStar > sMaxMin + tolW + EPS) {
    return {
      feasible: false,
      wStar,
      cap: sMaxMin,
      windows,
      blocker: { racquetId: capRacquet.id, metric: dominantMetric(capRacquet, target, pro, eff) },
    }
  }
  return { feasible: true, wStar, cap: sMaxMin, windows, blocker: null }
}

/** La raqueta que impone `W*` (ley de mínimos) y la métrica que manda. */
function bindingBottleneck(
  racquets: readonly LotRacquet[],
  ev: Eval,
  target: FullTarget,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
): Bottleneck | null {
  let bind: LotRacquet | null = null
  let top = -Infinity
  for (let i = 0; i < racquets.length; i += 1) {
    const rq = racquets[i] as LotRacquet
    const win = ev.windows[i]
    if (!win) continue
    const bottom = rq.weightG + win.sMin
    if (bottom > top) {
      top = bottom
      bind = rq
    }
  }
  if (!bind) return null
  return { racquetId: bind.id, metric: dominantMetric(bind, target, pro, eff) }
}

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  if (s.length % 2 === 1) return s[mid] as number
  return ((s[mid - 1] as number) + (s[mid] as number)) / 2
}

function gridAxis(nominal: number, tol: number, steps: number): number[] {
  if (tol <= EPS) return [nominal]
  const out: number[] = []
  for (let i = 0; i <= steps; i += 1) out.push(nominal - tol + (2 * tol * i) / steps)
  return out
}

/** Mejor objetivo de la caja: rejilla gruesa + refino local (ε final ≈ tol/40). */
/**
 * Objetivo continuo admisible, con su puntuación: la lista sirve de
 * respaldo cuando el óptimo no admite plan redondeado al paso (se prueban
 * los vecinos en orden de masa).
 */
interface Candidato {
  target: FullTarget
  eval: Eval
  dist: number
}

/** Cuántos objetivos vecinos se guardan como respaldo (cota de latencia). */
const MAX_CAND = 40

function searchTarget(
  racquets: readonly LotRacquet[],
  nominal: MatchingTarget,
  tol: MatchingTolerance,
  box: MatchingTolerance,
  pro: boolean,
  eff: readonly { sw: number; tw: number }[],
  tolW: number,
  banned: readonly MatchZone['id'][],
  amplia = false,
): { target: FullTarget; eval: Eval; candidatos: Candidato[] } | null {
  const nB = nominal.balanceCm ?? median(racquets.map((r) => r.balanceCm))
  const nS = nominal.sw ?? median(racquets.map((r) => r.sw))
  const nT = nominal.tw ?? (pro ? median(racquets.map((r) => r.tw ?? 0)) : 0)

  // Recorrido de la rejilla: no puede ser solo la tolerancia. Con
  // tolerancia 0 solo se probaría la mediana y, como el SW no baja, si
  // alguna raqueta ya está por encima no habría objetivo (el caso de un
  // lote con el SW repartido y las tolerancias a cero). Se ensancha al
  // recorrido real del lote.
  const spread = (get: (r: LotRacquet) => number): number => {
    const values = racquets.map(get)
    return Math.max(...values) - Math.min(...values)
  }
  const halfB = Math.max(
    tol.balanceCm,
    spread((r) => r.balanceCm),
  )
  const halfS = Math.max(
    tol.sw,
    spread((r) => r.sw),
  )
  const halfT = Math.max(tol.tw ?? 0, pro ? spread((r) => r.tw ?? 0) : 0)

  // contenedor en vez de variable: las asignaciones ocurren dentro del
  // closure y TypeScript no las sigue en el flujo exterior
  const holder: {
    best: { target: FullTarget; eval: Eval; dist: number } | null
    candidatos: Candidato[]
  } = { best: null, candidatos: [] }
  const consider = (target: FullTarget): void => {
    const ev = evaluate(racquets, target, box, pro, eff, tolW, banned)
    const dist =
      Math.abs(target.balanceCm - nB) / Math.max(tol.balanceCm, EPS) +
      Math.abs(target.sw - nS) / Math.max(tol.sw, EPS) +
      (pro ? Math.abs((target.tw as number) - nT) / Math.max(tol.tw ?? 0, EPS) : 0)
    const prevBest = holder.best
    if (ev.feasible) {
      holder.candidatos.push({ target, eval: ev, dist })
      const score = ev.wStar + dist * 1e-6
      const prev =
        prevBest && prevBest.eval.feasible ? prevBest.eval.wStar + prevBest.dist * 1e-6 : Infinity
      if (score < prev - EPS) holder.best = { target, eval: ev, dist }
    } else if (!prevBest) {
      holder.best = { target, eval: ev, dist }
    }
  }

  // pasada gruesa (7×10 [×5]): con la salida O(1) de `windowOf`, los
  // puntos imposibles (SW por encima de la caja) se descartan sin politopo
  const ejeS = gridAxis(nS, halfS, 6)
  // El SW solo sube al añadir masa: la rejilla mira también POR ENCIMA del
  // recorrido del lote (3 puntos más) — sin esto, objetivos con SW común
  // alto, que es donde vive mucho reparto cómodo, quedan fuera de juego.
  if (halfS > EPS) {
    const paso = (2 * halfS) / 6
    ejeS.push(nS + halfS + paso, nS + halfS + 2 * paso, nS + halfS + 3 * paso)
  }
  for (const b of gridAxis(nB, halfB, 6)) {
    for (const s of ejeS) {
      if (pro) {
        for (const t of gridAxis(nT, halfT, 4)) {
          consider({ balanceCm: b, sw: s, tw: t })
        }
      } else {
        consider({ balanceCm: b, sw: s })
      }
    }
  }

  if (!holder.best) return null

  // segunda vuelta (solo si se pide): caminata por el eje del SW por ENCIMA
  // de la rejilla. Con zonas vetadas —o lotes exigentes— la única caja
  // alcanzable vive mucho más arriba (medido 21/12/2026: con la garganta
  // vetada, todas las soluciones del lote del encordador estaban en
  // SW 335-345, fuera de la rejilla normal que llega a 328).
  if (amplia) {
    const paso = halfS > EPS ? (2 * halfS) / 6 : 1
    for (let i = 1; i <= 30; i += 1) {
      const s = nS + halfS + paso * i
      for (const b of gridAxis(nB, halfB, 6)) {
        if (pro) {
          for (const t of gridAxis(nT, halfT, 4)) {
            consider({ balanceCm: b, sw: s, tw: t })
          }
        } else {
          consider({ balanceCm: b, sw: s })
        }
      }
    }
    if (!holder.best) return null
  }

  // refino local alrededor del mejor: paso = grueso / 6 (9×9 [×7])
  const center = holder.best.target
  const stepB = halfB > EPS ? (2 * halfB) / 6 / 6 : 0
  const stepS = halfS > EPS ? (2 * halfS) / 6 / 6 : 0
  const stepT = pro && halfT > EPS ? (2 * halfT) / 4 / 6 : 0
  const around = (c: number, step: number, n: number): number[] => {
    if (step <= EPS) return [c]
    const out: number[] = []
    for (let i = -n; i <= n; i += 1) out.push(c + step * i)
    return out
  }
  for (const b of around(center.balanceCm, stepB, 4)) {
    for (const s of around(center.sw, stepS, 4)) {
      if (pro) {
        for (const t of around(center.tw ?? nT, stepT, 3)) {
          consider({ balanceCm: b, sw: s, tw: t })
        }
      } else {
        consider({ balanceCm: b, sw: s })
      }
    }
  }

  if (!holder.best) return null

  // respaldo: los objetivos admisibles, del mejor al peor (por masa y
  // lejanía a la mediana) — los usa el intento discreto de `solveMatching`
  const puntuacion = (c: Candidato): number => c.eval.wStar + c.dist * 1e-6
  const candidatos = holder.candidatos
    .sort((a, b) => puntuacion(a) - puntuacion(b))
    .slice(0, MAX_CAND)
  return { target: holder.best.target, eval: holder.best.eval, candidatos }
}

/* ------------------------------- público -------------------------------- */

/** Resultado del estudio de dos parámetros (E1). */
export interface StudyResult {
  /** SW mínimo que tiene que alcanzar el lote; `null` = no se puede. */
  sw: number | null
  /**
   * TW mínimo (solo en modo pro y si todas las raquetas traen twistweight).
   * Si no, `null`: **no tira del estudio para atrás**, se responde con el SW.
   */
  tw: number | null
  /** Masa que le falta por poner a cada raqueta para llegar ahí. */
  perRacquet: { racquetId: string; addedG: number }[]
  /**
   * Peso más pesado del lote: por debajo de él el estudio no se puede
   * (habría que quitar masa), así que sirve de suelo para avisar.
   */
  minWeightG: number | null
}

/**
 * Estudio (E1, encordador audio 3): con **el peso y el balance fijados**,
 * ¿cuál es el **swingweight mínimo** al que llega el lote?
 *
 * Por raqueta: la masa ya está determinada por el peso (`Σm = W − W₀`) y el
 * balance da la segunda ecuación (`Σ m·(x − B) = W₀·(B − B₀)`). Como son
 * dos ecuaciones lineales, el mínimo de SW se alcanza en un vértice: basta
 * probar **cada zona sola** y **cada par de zonas** con las demás a cero.
 * Si una raqueta no llega (no puede quitar masa o no hay dónde cuadrar el
 * balance), todo el estudio sale como no viable.
 */
function minSwOf(
  rq: LotRacquet,
  weightG: number,
  balanceCm: number,
  banned: readonly MatchZone['id'][],
  pro: boolean,
): { sw: number; tw: number } | null {
  const dW = weightG - rq.weightG
  if (dW < -EPS) return null // no se puede quitar masa
  const rhs = rq.weightG * (balanceCm - rq.balanceCm)
  const zonas = MATCH_ZONES.filter((z) => !banned.includes(z.id))
  if (zonas.length === 0) return null

  // se queda con el mínimo de cada métrica por separado: son dos objetivos
  // lineales distintos y el mínimo de cada uno cae en un vértice, que es
  // justo lo que se enumera abajo (una zona sola y cada par)
  let mejorSw: number | null = null
  let mejorTw: number | null = null
  const prueba = (m: number[]): void => {
    const suma = m.reduce((s, v) => s + v, 0)
    if (Math.abs(suma - dW) > 1e-6) return
    if (m.some((v) => v < -1e-6)) return
    const bal = m.reduce((s, v, i) => s + v * ((zonas[i] as MatchZone).xCm - balanceCm), 0)
    if (Math.abs(bal - rhs) > 1e-6) return
    const sw = rq.sw + m.reduce((s, v, i) => s + deltaSw(v, (zonas[i] as MatchZone).xCm), 0)
    if (mejorSw === null || sw < mejorSw) mejorSw = sw
    if (pro && rq.tw !== undefined) {
      const tw =
        rq.tw + m.reduce((s, v, i) => s + deltaTw(v, lateralRAt((zonas[i] as MatchZone).xCm)), 0)
      if (mejorTw === null || tw < mejorTw) mejorTw = tw
    }
  }

  // una sola zona con toda la masa
  for (let i = 0; i < zonas.length; i += 1) {
    prueba(zonas.map((_, j) => (i === j ? dW : 0)))
  }
  // cada par de zonas (las demás a cero)
  for (let i = 0; i < zonas.length; i += 1) {
    for (let j = i + 1; j < zonas.length; j += 1) {
      const xi = (zonas[i] as MatchZone).xCm
      const xj = (zonas[j] as MatchZone).xCm
      const det = xi - xj
      if (Math.abs(det) < 1e-9) continue
      const mi = (rhs - dW * (xj - balanceCm)) / det
      const mj = dW - mi
      prueba(zonas.map((_, k) => (k === i ? mi : k === j ? mj : 0)))
    }
  }
  if (mejorSw === null) return null
  return { sw: mejorSw, tw: mejorTw ?? rq.tw ?? 0 }
}

/** Estudio de dos parámetros sobre todo el lote (ver `minSwOf`). */
export function studySw(
  lot: readonly LotRacquet[],
  weightG: number,
  balanceCm: number,
  banned: readonly MatchZone['id'][] = [],
  pro = false,
): StudyResult {
  const out: StudyResult = { sw: null, tw: null, perRacquet: [], minWeightG: null }
  if (lot.length === 0) return out
  out.minWeightG = Math.max(...lot.map((r) => r.weightG))
  let maxSw = -Infinity
  let maxTw = -Infinity
  let twCompleto = true
  for (const rq of lot) {
    const bans = rq.banned && rq.banned.length > 0 ? [...banned, ...rq.banned] : banned
    const r = minSwOf(rq, weightG, balanceCm, bans, pro)
    if (!r) return out
    if (r.sw > maxSw) maxSw = r.sw
    if (rq.tw === undefined) twCompleto = false
    else if (r.tw > maxTw) maxTw = r.tw
    out.perRacquet.push({ racquetId: rq.id, addedG: weightG - rq.weightG })
  }
  out.sw = Number.isFinite(maxSw) ? maxSw : null
  out.tw = pro && twCompleto && Number.isFinite(maxTw) ? maxTw : null
  return out
}

/**
 * Resuelve el matching del lote. Ver `24-MATCHING-ALGORITMICA.md` para el
 * detalle del método y por qué es el óptimo computable para este problema.
 */
export function solveMatching(
  racquets: readonly LotRacquet[],
  opts: MatchingOptions,
  /**
   * Profundidad de reentrada (F3): los sondeos de sensibilidad vuelven a
   * llamar a este motor, y a partir de 1 no se calculan mas avisos ni
   * remedios — solo se necesitan los pesos.
   */
  profundidad = 0,
): MatchingResult {
  const pro = opts.pro === true
  const step = opts.stepG && opts.stepG > 0 ? opts.stepG : 0
  const reparto = opts.reparto ?? 'live'
  const banned = opts.bannedZones ?? []
  const tol = opts.tolerance
  const tolW = Math.max(tol.weightG / 2, step > 0 ? step / 2 : 0)
  const empty = (reason: MatchingFailReason): MatchingResult => ({
    feasible: false,
    reason,
    target: {},
    weightTargetG: 0,
    needs: [],
    bottleneck: null,
    warnings: [],
    plans: [],
  })

  if (racquets.length === 0) return empty('empty')

  const warnings: MatchingWarning[] = []
  if (pro && racquets.some((r) => r.tw === undefined)) {
    const first = racquets.find((r) => r.tw === undefined)
    return { ...empty('missing-tw'), warnings: [{ code: 'missing-tw', racquetId: first?.id }] }
  }

  const eff = zoneEffects(pro)
  // Caja de igualación: en modo `exacta` se busca primero el objetivo con
  // el margen más fino que permite el paso (prácticamente al punto: eso
  // obliga a subir el peso común hasta que todas lleguen) y, solo si no es
  // posible, se cae a la tolerancia del usuario. En modo `tolerancia` la
  // caja del usuario manda desde el principio.
  const exacta: MatchingTolerance = { weightG: 0, balanceCm: 0.1, sw: 0.5, tw: 0.5 }
  const modo = opts.igualacion ?? 'exacta'
  // La tolerancia del usuario es «entre raquetas» (el campo se llama «Peso
  // entre raquetas»): para que dos no se pasen de ella, cada raqueta se
  // mide contra el objetivo con la MITAD. Sin esto, dos opuestas podían
  // diferir el doble de la tolerancia (16/12/2026).
  const userBox: MatchingTolerance = {
    weightG: tol.weightG,
    balanceCm: tol.balanceCm / 2,
    sw: tol.sw / 2,
    tw: (tol.tw ?? 0) / 2,
  }
  let box = modo === 'exacta' ? exacta : userBox
  let found = searchTarget(racquets, opts.target ?? {}, tol, box, pro, eff, tolW, banned)
  if (modo === 'exacta' && !found?.eval.feasible) {
    box = userBox
    found = searchTarget(racquets, opts.target ?? {}, tol, box, pro, eff, tolW, banned)
  }
  if (!found) return empty('no-target')

  // F3 · primera vuelta por polígonos: si la geometría encuentra un
  // objetivo alcanzable con poco peso, se prueba ANTES que la rejilla
  // (que sigue detrás como respaldo). En modo pro el polígono propone
  // en balance-SW y `evaluate` valida el twistweight con sus ventanas.
  {
    const maxW = Math.max(...racquets.map((r) => r.weightG))
    const pasoW = step > 0 ? step : 0.5
    const topeW = maxW + WALK_EXTRA_G + pasoW
    const fijos = {
      balanceCm: opts.target?.balanceCm,
      sw: opts.target?.sw,
      tw: pro ? (opts.target?.tw ?? median(racquets.map((r) => r.tw ?? 0))) : undefined,
    }
    for (let w = maxW; w <= topeW + EPS; w += pasoW) {
      const t = objetivoEnPoligonos(racquets, w, box, banned, fijos, tol)
      if (!t) continue
      const ev2 = evaluate(racquets, t, box, pro, eff, tolW, banned)
      if (ev2.feasible) {
        found.candidatos.unshift({ target: t, eval: ev2, dist: 0 })
        break
      }
    }
  }

  // Verificación del plan: se acepta lo que cumpla la caja MÁS ANCHA de
  // las dos (la de igualación y la del usuario). Si el usuario admite más
  // margen, su palabra manda; si la suya está a cero, manda la caja fina.
  const verif: MatchingTolerance = {
    weightG: Math.max(box.weightG, userBox.weightG),
    balanceCm: Math.max(box.balanceCm, userBox.balanceCm),
    sw: Math.max(box.sw, userBox.sw),
    tw: Math.max(box.tw ?? 0, userBox.tw ?? 0),
  }

  /**
   * Intento discreto (21/12/2026): el objetivo continuo óptimo se sienta
   * en el borde de la caja y, redondeado al paso, no cabe — el técnico,
   * a mano, sube el peso común hasta que el reparto cuadra. Se prueban los
   * objetivos admisibles (del mejor al peor) y, en cada uno, los pesos
   * comunes que caben en su ventana, de menor a mayor masa: el primer
   * plan que sale es el de mínima masa que SÍ es construible.
   */
  type Intento = { c: Candidato; w: number; dist: number }
  type Ronda = { it: Intento; pools: Candidate[][] }
  /**
   * Prueba los candidatos dados, del menor peso al mayor, hasta cuadrar.
   * Si nada cuadra, devuelve la mejor explicación con números que salió.
   */
  const probar = (
    candidatos: readonly Candidato[],
  ): { ronda: Ronda | null; motivo: Motivo | null } => {
    const intentos: Intento[] = []
    for (const c of candidatos) {
      // hasta la capacidad de la ventana: fuera de ella no llegan todas
      const kMax =
        step > 0
          ? Math.min(
              MAX_K,
              Math.max(0, Math.floor((c.eval.cap + tolW - c.eval.wStar) / step + EPS)),
            )
          : 0
      for (let k = 0; k <= kMax; k += 1) {
        intentos.push({ c, w: c.eval.wStar + k * step, dist: c.dist })
      }
    }
    intentos.sort((a, b) => a.w - b.w || a.dist - b.dist)
    let motivo: Motivo | null = null
    for (const it of intentos.slice(0, MAX_INTENTOS)) {
      const res = poolsOf(racquets, it.c.target, box, pro, eff, banned, it.w, tolW, step, verif)
      if ('pools' in res) return { ronda: { it, pools: res.pools }, motivo }
      if (!motivo && res.motivo) motivo = res.motivo
    }
    return { ronda: null, motivo }
  }

  let ronda: Ronda | null = null
  let motivo: Motivo | null = null
  if (found.eval.feasible) {
    const r1 = probar(found.candidatos)
    ronda = r1.ronda
    motivo = r1.motivo
  }
  if (!ronda) {
    // F2 · refino dirigido: si los objetivos admisibles fallan, se afina
    // alrededor de los tres mejores — la solución suele estar a un paso
    // de donde ya se miró, en el borde de la caja.
    if (found.candidatos.length > 0) {
      const pasoB = Math.max(box.balanceCm / 2, 0.01)
      const pasoS = Math.max(box.sw / 3, 0.05)
      const finos: Candidato[] = []
      for (const c of found.candidatos.slice(0, 3)) {
        for (const db of [-pasoB, 0, pasoB]) {
          for (const ds of [-pasoS, 0, pasoS]) {
            if (db === 0 && ds === 0) continue
            const tgt: FullTarget = {
              ...c.target,
              balanceCm: c.target.balanceCm + db,
              sw: c.target.sw + ds,
            }
            const ev2 = evaluate(racquets, tgt, box, pro, eff, tolW, banned)
            if (ev2.feasible) finos.push({ target: tgt, eval: ev2, dist: c.dist })
          }
        }
      }
      const r2 = probar(finos)
      if (r2.ronda) ronda = r2.ronda
      if (!motivo && r2.motivo) motivo = r2.motivo
    }
    // segunda vuelta: si la rejilla normal no dio plan —o ni siquiera era
    // viable—, se camina el eje del SW por encima de ella. Con zonas
    // vetadas la única caja alcanzable vive mucho más arriba (21/12/2026:
    // garganta vetada, todas las soluciones del lote en SW 335-345).
    if (!ronda) {
      const maxSW1 = found.candidatos.reduce((m, c) => Math.max(m, c.target.sw), -Infinity)
      const amplio = searchTarget(
        racquets,
        opts.target ?? {},
        tol,
        box,
        pro,
        eff,
        tolW,
        banned,
        true,
      )
      if (amplio) {
        // además de los de la rejilla normal, solo objetivos cuyo peso
        // común no se despegue de lo razonable (ver WALK_EXTRA_G)
        const techo = Math.max(...racquets.map((r) => r.weightG)) + WALK_EXTRA_G
        const r3 = probar(
          amplio.candidatos.filter(
            (c) => c.target.sw > maxSW1 + EPS && c.eval.wStar <= techo + EPS,
          ),
        )
        if (r3.ronda) ronda = r3.ronda
        if (!motivo && r3.motivo) motivo = r3.motivo
      }
    }
  }

  const elegido = ronda?.it ?? null
  const pools = ronda?.pools ?? null
  const target = elegido ? elegido.c.target : found.target
  const ev = elegido ? elegido.c.eval : found.eval
  const weightG = elegido
    ? elegido.w
    : Number.isFinite(ev.wStar)
      ? ev.wStar
      : Math.max(...racquets.map((r) => r.weightG))
  // F2: si nadie explicó el fallo con números, se calcula aquí con el
  // objetivo y el peso que se estaban usando
  if (!ronda && !motivo) {
    for (const rq of racquets) {
      const m = motivoDe(rq, target, verif, weightG, step, pro, banned)
      if (m) {
        motivo = m
        break
      }
    }
  }

  // Aviso de masa alta y su remedio (F3): más de MASS_HIGH_G en una
  // raqueta no es un montaje normal; si un cambio — quitar una zona
  // vetada o volver al objetivo automático — la desinfla de verdad, se
  // dice con números («quita la garganta y baja de 13,4 a 9,9 g»). Los
  // sondeos reentran con `profundidad + 1` y ahí no se calcula esto.
  let sugerencia: Sugerencia | undefined
  if (ev.feasible && profundidad === 0) {
    for (const rq of racquets) {
      const subida = weightG - rq.weightG
      if (subida > MASS_HIGH_G + EPS) {
        warnings.push({ code: 'massHigh', racquetId: rq.id, value: subida, limit: MASS_HIGH_G })
      }
    }
    let alto: MatchingWarning | undefined
    for (const w of warnings) {
      if (w.code !== 'massHigh' || w.value === undefined) continue
      if (!alto || w.value > (alto.value ?? 0)) alto = w
    }
    if (alto?.racquetId !== undefined && alto.value !== undefined) {
      const id = alto.racquetId
      const con = alto.value
      const prueba = (
        opciones: MatchingOptions,
        tipo: Sugerencia['tipo'],
        zonas?: MatchZone['id'][],
      ): Sugerencia | null => {
        const alt = solveMatching(racquets, { ...opciones, reparto: 'none' }, profundidad + 1)
        if (!alt.feasible) return null
        const sin = alt.needs.find((n) => n.racquetId === id)?.addedG
        if (sin === undefined || con - sin < 1 - EPS) return null
        return { tipo, racquetId: id, actualG: con, mejorG: sin, ...(zonas ? { zonas } : {}) }
      }
      const candidatas: (Sugerencia | null)[] = []
      for (const z of banned) {
        candidatas.push(
          prueba({ ...opts, bannedZones: banned.filter((x) => x !== z) }, 'veto', [z]),
        )
      }
      const tgt = opts.target
      if (tgt && (tgt.balanceCm !== undefined || tgt.sw !== undefined || tgt.tw !== undefined)) {
        candidatas.push(prueba({ ...opts, target: {} }, 'objetivo'))
      }
      let mejorAhorro = 1 - EPS // que ahorre 1 g como mínimo para merecer la frase
      for (const s of candidatas) {
        if (s && con - s.mejorG > mejorAhorro) {
          mejorAhorro = con - s.mejorG
          sugerencia = s
        }
      }
    }
  }

  const base: MatchingResult = {
    feasible: ev.feasible,
    target: { balanceCm: target.balanceCm, sw: target.sw, ...(pro ? { tw: target.tw } : {}) },
    weightTargetG: weightG,
    needs: racquets.map((r) => ({
      racquetId: r.id,
      addedG: Math.max(0, weightG - r.weightG),
    })),
    bottleneck: ev.feasible ? bindingBottleneck(racquets, ev, target, pro, eff) : ev.blocker,
    warnings,
    plans: [],
    ...(motivo && !ronda ? { motivo } : {}),
    ...(sugerencia ? { sugerencia } : {}),
  }

  if (!ev.feasible) {
    // ¿Lo ha causado el veto? Si sin zonas vetadas cabía, el motivo es el
    // veto y se dice así (si no, el usuario vería «no hay objetivo»).
    if (banned.length > 0) {
      const sinVeto = searchTarget(racquets, opts.target ?? {}, tol, box, pro, eff, tolW, [])
      if (sinVeto?.eval.feasible) return { ...base, reason: 'banned' }
    }
    return base
  }

  // peso objetivo con el techo del usuario: si lo supera, aviso (no corta)
  for (const rq of racquets) {
    const limit = opts.limits?.weightG
    const finalG = rq.weightG + Math.max(0, weightG - rq.weightG)
    if (limit !== undefined && finalG > limit + EPS) {
      warnings.push({ code: 'limit.weight', racquetId: rq.id, value: finalG, limit })
    }
  }
  // aviso de masa alta: ya calculado con su remedio antes de montar base
  if (opts.limits?.balanceCm !== undefined && target.balanceCm > opts.limits.balanceCm + EPS) {
    warnings.push({ code: 'limit.balance', value: target.balanceCm, limit: opts.limits.balanceCm })
  }
  if (opts.limits?.sw !== undefined && target.sw > opts.limits.sw + EPS) {
    warnings.push({ code: 'limit.sw', value: target.sw, limit: opts.limits.sw })
  }
  if (pro && opts.limits?.tw !== undefined && (target.tw as number) > opts.limits.tw + EPS) {
    warnings.push({ code: 'limit.tw', value: target.tw, limit: opts.limits.tw })
  }

  if (reparto === 'none') return base

  // sin reparto admisible en ningún objetivo vecino: se rinde como antes
  if (!pools) {
    return { ...base, feasible: false, reason: banned.length > 0 ? 'banned' : 'snap' }
  }
  const poolsOk = pools

  /* -------------------- alternativas: frente de Pareto ------------------ */

  const isHoop = (a: MatchingAddition): boolean => isHoopZone(a.zone)
  const stats = (
    adds: readonly MatchingAddition[],
  ): { pieces: number; hoop: number; max: number } => ({
    pieces: adds.length,
    hoop: adds.filter(isHoop).length,
    max: adds.reduce((m, a) => Math.max(m, a.massG), 0),
  })

  type Rank = (adds: readonly MatchingAddition[]) => [number, number, number]
  const byPieces: Rank = (adds) => {
    const s = stats(adds)
    return [s.pieces, s.hoop, s.max]
  }
  const byNoHoop: Rank = (adds) => {
    const s = stats(adds)
    return [s.hoop, s.pieces, s.max]
  }
  const byEven: Rank = (adds) => {
    const s = stats(adds)
    return [s.max, s.pieces, s.hoop]
  }

  const pickPool = (rank: Rank): MatchingPlan | null => {
    const perRacquet: RacquetPlan[] = []
    let total = 0
    for (let i = 0; i < racquets.length; i += 1) {
      const rq = racquets[i] as LotRacquet
      const pool = poolsOk[i] as Candidate[]
      let bestC = pool[0] as Candidate
      let bestKey = rank(bestC.adds)
      for (const c of pool.slice(1)) {
        const key = rank(c.adds)
        if (
          key[0] < bestKey[0] ||
          (key[0] === bestKey[0] &&
            (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))
        ) {
          bestC = c
          bestKey = key
        }
      }
      const after = afterOf(rq, bestC.adds)
      total += after.weightG - rq.weightG
      perRacquet.push({ racquetId: rq.id, additions: bestC.adds, after })
    }
    const all = perRacquet.flatMap((p) => p.additions)
    return {
      id: '',
      totalAddedG: total,
      pieces: all.length,
      hoopPieces: all.filter(isHoop).length,
      neckCm: neckCmOf(all),
      perRacquet,
    }
  }

  const rawPlans = [pickPool(byPieces), pickPool(byNoHoop), pickPool(byEven)].filter(
    (p): p is MatchingPlan => p !== null,
  )
  const seenSig = new Set<string>()
  const plans: MatchingPlan[] = []
  for (const p of rawPlans) {
    const sig = p.perRacquet
      .map((r) => r.additions.map((a) => `${a.zone}:${a.massG.toFixed(3)}`).join(','))
      .join('|')
    if (seenSig.has(sig)) continue
    seenSig.add(sig)
    plans.push({ ...p, id: `plan-${plans.length + 1}` })
    if (plans.length === 3) break
  }

  return { ...base, plans }
}
