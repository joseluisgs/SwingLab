/**
 * Emparejamiento entre el catálogo Racqix y las fichas TWU.
 *
 * Port a TypeScript del `match-twu-racqix.cjs` del estudio (medido
 * 13/12/2026): **1073 de 1301 fichas de Racqix (82,5 %)** encuentran su
 * pareja en TWU y, una vez encontradas, el **100 %** tiene SW utilizable.
 *
 * Reglas aprendidas con las pruebas:
 *
 * 1. el nombre de TWU es una **sustcadena contigua** y puede venir más
 *    corto o más largo que el modelo de Racqix («Babolat Aero» vs
 *    «Pure Aero 100») → se buscan las tres vías: exacta, sin el token
 *    numérico final y por prefijo;
 * 2. el **tamaño de cabeza es el mejor desambiguador** (ambas fuentes lo
 *    publican y cuadra en 990/990) → filtro duro: si todas las candidatas
 *    la contradicen, no hay pareja;
 * 3. el **año desempata por cercanía** (el «sin año» de TWU vale el año más
 *    alto del volcado): nunca filtra — hay 184 fichas publicadas con años
 *    distintos entre fuentes —, pero evita que todas las variantes de un
 *    modelo acaben en la ficha actual.
 *
 * Coste: indexar TWU una vez (2731 fichas) y buscar 1301 veces → menos de
 * 100 ms en el navegador.
 */
import { normalize } from '@/services/racqix'
import type { TwuRacquet } from './twu'

export interface TwuIndex {
  /** clave normalizada (nombre sin año) → fichas con esa clave. */
  byKey: Map<string, TwuRacquet[]>
  /** claves ordenadas, para la búsqueda por prefijo (búsqueda binaria). */
  keys: string[]
  /** año más alto del volcado: el que tienen las fichas «sin año» (= actuales). */
  anioMax: number
}

/** «Babolat Pure Drive 98 - 2024» → «babolat pure drive 98». */
function nameKey(t: TwuRacquet): string {
  return normalize(t.name.replace(/\s+-\s*(?:19|20)\d{2}$/, '').replace(/\([^)]*\)/g, ' '))
}

export function buildTwuIndex(list: readonly TwuRacquet[]): TwuIndex {
  const byKey = new Map<string, TwuRacquet[]>()
  let anioMax = 0
  for (const t of list) {
    if (t.year > anioMax) anioMax = t.year
    const k = nameKey(t)
    const arr = byKey.get(k)
    if (arr) arr.push(t)
    else byKey.set(k, [t])
  }
  return { byKey, keys: [...byKey.keys()].sort(), anioMax }
}

/** Índice de la primera clave que empieza por `prefix` (búsqueda binaria). */
function inicioDe(keys: readonly string[], prefix: string): number {
  let lo = 0
  let hi = keys.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if ((keys[mid] ?? '') < prefix) lo = mid + 1
    else hi = mid
  }
  return lo
}

function headSize(t: TwuRacquet): number | null {
  return t.headSizeIn2
}

/**
 * Puntuación: vía (3 exacta · 2 sin token final · 1 prefijo) + cabeza +
 * **variante del slug** (2 por cada token que el nombre de TWU también
 * trae) + año por distancia (el «sin año» de TWU vale el año más alto del
 * volcado). Así las variantes de un modelo (MP, Pro, Lite, 265 g…) se
 * reparten cada una con su ficha y no se le todas a la actual — medido:
 * 935 parejas se colgaban de solo 370 fichas TWU antes de este criterio.
 */
function puntuar(
  t: TwuRacquet,
  via: number,
  e: Matchable,
  anioMax: number,
  disc: Set<string>,
): number {
  let pts = via
  if (headSize(t) !== null && e.headSizeIn2 !== null) pts += 2
  pts += aciertosVariante(disc, tokens(t.name), pegado(t.name)) * 2
  const anioT = t.year || anioMax
  if (e.year && anioT) {
    const dif = Math.abs(anioT - e.year)
    pts += dif === 0 ? 3 : dif === 1 ? 1 : -Math.min(dif, 6)
  } else if (t.year === 0) {
    pts += 1
  }
  return pts
}

export interface Matchable {
  /** El slug de Racqix trae la variante que el modelo no dice («…-speed-mp-2018»). */
  slug: string
  brand: string
  model: string
  year: number
  headSizeIn2: number | null
}

const JUNIOR = new Set([
  'jr',
  'junior',
  'juniors',
  'kid',
  'kids',
  'boy',
  'boys',
  'girl',
  'girls',
  'youth',
])

function tokens(texto: string): Set<string> {
  return new Set(
    normalize(texto)
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  )
}

/** «Dunlop SX 600» → «dunlupsx600»: para casar «sx600» con «sx 600». */
function pegado(texto: string): string {
  return normalize(texto).replace(/[^a-z0-9]+/g, '')
}

/**
 * Tokens del slug acertados en el nombre de TWU. Se acepta también por
 * presencia en el texto unido («sx600» está en «dunlupsx600»).
 */
function aciertosVariante(disc: ReadonlySet<string>, nombre: Set<string>, unido: string): number {
  let n = 0
  for (const d of disc) {
    if (nombre.has(d) || (d.length >= 3 && unido.includes(d))) n++
  }
  return n
}

/**
 * Tokens del slug que **discriminan**: sin la marca, sin el año y sin los
 * años de 4 dígitos. Es la única pista de la variante, porque el `model` de
 * Racqix viene truncado en el 91 % de las fichas («Head Speed» sin «MP») —
 * medido: sin esto, 17 variantes de la Speed se repartían una sola ficha
 * TWU.
 */
function discriminadores(e: Matchable): Set<string> {
  const marca = tokens(e.brand)
  const out = new Set<string>()
  for (const t of tokens(e.slug)) {
    if (marca.has(t)) continue
    if (t === String(e.year)) continue
    if (/^(?:19|20)\d{2}$/.test(t)) continue
    out.add(t)
  }
  return out
}

/**
 * Ficha de Racqix → su ficha TWU, o `null` si no está en TWU (228 de 1301:
 * juniors, Diadem…). El modelo que vuelve conserva la **identidad de
 * Racqix** (slug, foto, año) en la fusión; aquí solo se busca la pareja.
 */
export function findTwuMatch(index: TwuIndex, e: Matchable): TwuRacquet | null {
  const bRQ = normalize(`${e.brand} ${e.model}`)
  if (!bRQ) return null

  // 1) exacta · 2) sin el token numérico final · 3) prefijo: se recogen LAS
  //    TRES y se filtran después. Antes, si la exacta encontraba algo (p. ej.
  //    «Babolat Pure Drive» de 2012) no se miraba el prefijo, y la ficha de
  //    Racqix «Pure Drive 107» se quedaba sin pareja aunque TWU tuviera
  //    «Pure Drive 107 - 2021» — era uno de los 372 sin pareja (medido).
  const cands: { t: TwuRacquet; via: number }[] = []
  const vistos = new Set<TwuRacquet>()
  const anadir = (arr: readonly TwuRacquet[], via: number): void => {
    for (const t of arr) {
      if (vistos.has(t)) continue
      vistos.add(t)
      cands.push({ t, via })
    }
  }

  anadir(index.byKey.get(bRQ) ?? [], 3)

  const trozos = e.model.trim().split(/\s+/)
  const ultimo = trozos[trozos.length - 1] ?? ''
  if (/^\d{2,3}$/.test(ultimo)) {
    const sinFinal = normalize(`${e.brand} ${trozos.slice(0, -1).join(' ')}`)
    anadir(index.byKey.get(sinFinal) ?? [], 2)
  }

  for (let i = inicioDe(index.keys, bRQ + ' '); i < index.keys.length; i++) {
    const k = index.keys[i] ?? ''
    if (!k.startsWith(bRQ + ' ')) break
    anadir(index.byKey.get(k) ?? [], 1)
  }

  if (!cands.length) return null

  // la variante que el modelo no dice (solo está en el slug) y la regla de
  // juniors: un «Pure Drive Jr» de Racqix no puede emparejar con el adulto
  const disc = discriminadores(e)
  const juniorSlug = [...disc, ...tokens(e.model)].some((d) => JUNIOR.has(d))

  // filtro duro por cabeza: si todas las candidatas la contradicen, no hay
  // pareja (mejor quedarse con el dato de Racqix que coger un SW de otra
  // cabeza); las fichas de TWU sin cabeza publicada pasan sin filtrar
  const lista = cands.filter(({ t }) => {
    if (headSize(t) !== null && e.headSizeIn2 !== null && headSize(t) !== e.headSizeIn2) {
      return false
    }
    const juniorNombre = [...tokens(t.name)].some((n) => JUNIOR.has(n))
    if (juniorSlug !== juniorNombre) return false
    // sin ningún token de la variante la pareja es a ciegas: mejor no
    // inventar (medido: 13 de las 15 ciegas eran erróneas — «Mantis 265»
    // acababa con el SW de la «Mantis 285»)
    if (disc.size > 0 && aciertosVariante(disc, tokens(t.name), pegado(t.name)) === 0) return false
    return true
  })
  if (!lista.length) return null

  let mejor: TwuRacquet | null = null
  let mejorPts = -Infinity
  for (const { t, via } of lista) {
    const pts = puntuar(t, via, e, index.anioMax, disc)
    if (pts > mejorPts) {
      mejorPts = pts
      mejor = t
    }
  }
  return mejor
}
