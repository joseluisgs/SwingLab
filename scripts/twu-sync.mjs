/**
 * Volcado del catálogo de racquetfinder.com (Tennis Warehouse / TWU) →
 * `public/data/twu.json`.
 *
 * La app nunca rastrea racquetfinder: este script es el único que habla con
 * el sitio (medido 13/12/2026, docs/estudio-twu/22-FUENTES-DATOS-RACQUETFINDER.md).
 *
 *  - Transporte curl: el WAF devuelve 403 a Node (huella TLS), curl pasa.
 *  - `current=N` incluye los modelos que ya no se venden (petición del autor).
 *  - Tope de 100 resultados por consulta → bisección por cabeza (80-140) y,
 *    si una pulgada llega al tope, por swingweight (250-450).
 *  - Cortesía: concurrencia 1 y 150 ms entre peticiones (el volcado completo
 *    son ~154 peticiones y ~4 minutos).
 *
 * Salida: números ya parseados, pero **tal cual los publica TWU** (todo
 * encordado). La conversión a sin encordar la hace `sanitizeSpec` en la app,
 * para no duplicar la regla.
 *
 * Uso: `npm run twu:sync`
 */
import { execFile } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://www.racquetfinder.com/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SwingLab/twu-sync'
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'twu.json')
const CURL = process.platform === 'win32' ? 'curl.exe' : 'curl'
const delay = (ms) => new Promise((r) => setTimeout(r, ms))

/** Límites de sanearo (rangos que publica la propia TWU). */
const LIM = { sw: [250, 450], ra: [45, 80], pts: 20, hs: [80, 140] }

let peticiones = 0

/** GET con curl; devuelve { status, data }. */
function get(url) {
  return new Promise((resolvePromise, reject) => {
    execFile(
      CURL,
      ['-s', '--max-time', '30', '-w', '\n%{http_code}', '-H', `User-Agent: ${UA}`, url],
      { maxBuffer: 64 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return reject(err)
        const i = stdout.lastIndexOf('\n')
        resolvePromise({ status: Number(stdout.slice(i + 1)), data: stdout.slice(0, i) })
      },
    )
  })
}

/** Productos de una página de resultados. */
function parse(html) {
  const out = []
  for (const b of html.split('<div class="product cf">').slice(1)) {
    const name = (b.match(/class="rac_name">([^<]+)</) || [])[1]
    if (!name) continue
    const pcode = (b.match(/path=([A-Za-z0-9]+)-thumb\.jpg/) || [])[1] || null
    const specs = {}
    const re = /<th>\s*([^<:]+):\s*<\/th><td>([^<]*)<\/td>/g
    let m
    while ((m = re.exec(b))) specs[m[1].trim()] = m[2].trim()
    out.push({ pcode, name: name.trim(), specs })
  }
  return out
}

async function contar(params) {
  const qs = new URLSearchParams({ current: 'N', ...params })
  await delay(150)
  const r = await get(`${BASE}?${qs}`)
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`)
  peticiones++
  return parse(r.data)
}

/** Trae todo lo de una marca respetando el tope de 100 resultados. */
async function traerMarca(brand, hsLo, hsHi, swLo, swHi, acum) {
  const items = await contar({
    manufacturer: brand,
    hsMin: String(hsLo),
    hsMax: String(hsHi),
    swMin: String(swLo),
    swMax: String(swHi),
  })
  if (items.length >= 100) {
    if (hsHi - hsLo > 1) {
      const mid = Math.floor((hsLo + hsHi) / 2)
      await traerMarca(brand, hsLo, mid, swLo, swHi, acum)
      await traerMarca(brand, mid + 1, hsHi, swLo, swHi, acum)
    } else if (swHi - swLo > 20) {
      const mid = Math.floor((swLo + swHi) / 2)
      await traerMarca(brand, hsLo, hsHi, swLo, mid, acum)
      await traerMarca(brand, hsLo, hsHi, mid + 1, swHi, acum)
    } else {
      acum.push(...items.map((t) => ({ ...t, brand })))
      console.log(`  ! tope 100 sin partir: ${brand} hs[${hsLo},${hsHi}] sw[${swLo},${swHi}]`)
    }
  } else {
    acum.push(...items.map((t) => ({ ...t, brand })))
  }
}

/* ---------- parseo de las specs de TWU (publicadas encordadas) ---------- */

const num = (s) => {
  const m = String(s).match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}
const rango = (v, [lo, hi]) => (v !== null && v >= lo && v <= hi ? v : null)

/** «Head Size»: 100 sq. in. / 645 sq. cm. → 100 */
const cabeza = (s) => rango(num((s['Head Size'] || '').split('/')[0]), LIM.hs)
/** «Length»: 27.00 inches / 68.58 cm → 27 */
const longitud = (s) => {
  const m = (s['Length'] || '').match(/([\d.]+)\s*inches/)
  return m ? Number(m[1]) : null
}
/** «Strung Weight»: 10.30 oz / 292 g → 292 (los gramos van detrás) */
const pesoEnc = (s) => {
  const m = (s['Strung Weight'] || '').match(/\/\s*([\d.]+)\s*g/)
  return m ? Number(m[1]) : null
}
/** «Balance»: «6pts HL» → puntos firmados (HL positivo, HH negativo). */
const puntos = (s) => {
  const m = (s['Balance'] || '').match(/^(-?\d+)\s*pts?\s*(HL|HH|EB)/i)
  if (!m) return null
  const n = Number(m[1])
  if (Math.abs(n) > LIM.pts) return null // basura puntual (p. ej. «108pts HL»)
  const lado = m[2].toUpperCase()
  return lado === 'HL' ? Math.abs(n) : lado === 'HH' ? -Math.abs(n) : 0
}
/** Balance en puntos → milímetros desde la empuñadura: L/2 − pts×3,175. */
const balanceMm = (pts, pulg) =>
  pts === null || pulg === null ? null : Math.round(((pulg * 25.4) / 2 - pts * 3.175) * 10) / 10
/** «String Pattern»: 16 Mains/20 Crosses → 16x20 */
const patron = (s) => {
  const m = (s['String Pattern'] || '').match(/(\d+)\s*Mains?\s*\/\s*(\d+)\s*Crosses?/i)
  return m ? `${m[1]}x${m[2]}` : null
}
/** «Beam Width»: 23.0mm → 23 (0.0mm es «no publicado») */
const beam = (s) => {
  const v = num((s['Beam Width'] || '').split('/')[0])
  return v !== null && v > 0 ? v : null
}

/** Nombre → marca + modelo + año. El año va como sufijo « - 2025» o
 *  prefijo «2012/». */
function identidad(nombre, marca) {
  let n = nombre.trim()
  let year = 0
  const suf = n.match(/\s+-\s*((?:19|20)\d{2})$/)
  if (suf) {
    year = Number(suf[1])
    n = n.slice(0, suf.index)
  }
  const pre = n.match(/^((?:19|20)\d{2})\//)
  if (pre) {
    year = Number(pre[1])
    n = n.slice(pre[0].length)
  }
  const m = n.replace(/\s*\([^)]*\)/g, ' ').trim()
  const model = m.toLowerCase().startsWith(marca.toLowerCase()) ? m.slice(marca.length).trim() : m
  return { model: model || m, year }
}

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function aFicha(item) {
  const marca = item.brand || ''
  const { model, year } = identidad(item.name, marca)
  const s = item.specs
  const pulg = longitud(s)
  const pts = puntos(s)
  return {
    slug: `twu-${slugify(item.pcode || `${marca} ${model}`)}`,
    pcode: item.pcode,
    brand: marca,
    model,
    year,
    name: item.name,
    weightG: pesoEnc(s),
    balancePts: pts,
    balanceMm: balanceMm(pts, pulg),
    swingweight: rango(num(s['Swing Weight']), LIM.sw),
    ra: rango(num(s['Stiffness']), LIM.ra),
    headSizeIn2: cabeza(s),
    lengthIn: pulg,
    beamMm: beam(s),
    stringPattern: patron(s),
    mainSkip: s['Main Skip'] || null,
    tension: s['String Tension'] || null,
    composition: s['Composition'] || null,
    powerLevel: s['Power Level'] || null,
    tipShaft: s['Tip/Shaft'] || null,
  }
}

async function main() {
  const t0 = Date.now()
  const home = await get(BASE)
  if (home.status !== 200) throw new Error(`home: HTTP ${home.status}`)
  const marcas = [...home.data.matchAll(/<option value="([^"]+)">/g)]
    .map((m) => m[1])
    .filter((v) => v && v.length > 1 && v !== 'Select')
  // TWU_MARCAS=n → prueba rápida con las primeras n marcas
  const limite = Number(process.env.TWU_MARCAS || 0)
  const lista = limite > 0 ? marcas.slice(0, limite) : marcas
  console.log(`marcas en el formulario: ${marcas.length} (volcando ${lista.length})`)

  const todos = []
  let i = 0
  for (const marca of lista) {
    i++
    const antes = todos.length
    try {
      await traerMarca(marca, LIM.hs[0], LIM.hs[1], LIM.sw[0], LIM.sw[1], todos)
    } catch (e) {
      console.log(`  ! ${marca}: ${e.message}`)
    }
    const n = todos.length - antes
    if (n > 0) console.log(`[${i}/${lista.length}] ${marca}: ${n}`)
  }

  // dedup por pcode (el sitio repite fichas entre consultas)
  const vistos = new Set()
  const unicos = todos.filter((t) => {
    const k = t.pcode || t.name
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })

  const fichas = unicos.map((t) => aFicha(t))
  const sinSW = fichas.filter((f) => f.swingweight === null).length
  const sinPeso = fichas.filter((f) => f.weightG === null).length
  const conAnio = fichas.filter((f) => f.year > 0).length

  const json = JSON.stringify({
    source: 'racquetfinder.com — Tennis Warehouse',
    version: new Date().toISOString().slice(0, 10),
    generatedAt: new Date().toISOString(),
    count: fichas.length,
    racquets: fichas,
  })
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, json)

  const gz = (await import('node:zlib')).gzipSync(Buffer.from(json)).length
  console.log('---')
  console.log(`productos: ${todos.length} · únicos: ${unicos.length} · fichas: ${fichas.length}`)
  console.log(`peticiones: ${peticiones} · tiempo: ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  console.log(`JSON: ${(json.length / 1024).toFixed(0)} KB · gzip: ${(gz / 1024).toFixed(0)} KB`)
  console.log(`calidad: sin SW ${sinSW} · sin peso ${sinPeso} · con año ${conAnio}`)
  console.log(`escrito: ${OUT}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
