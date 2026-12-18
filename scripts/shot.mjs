/**
 * Captura una ruta a tres anchos y comprueba que ningún texto se desborde.
 *
 *   node scripts/shot.mjs [ruta] [base]
 */
import { chromium } from 'playwright'

const RUTA = process.argv[2] ?? '/acerca'
const BASE = process.argv[3] ?? 'http://localhost:5173'
const ANCHOS = [
  { nombre: 'movil', w: 375 },
  { nombre: 'tablet', w: 768 },
  { nombre: 'escritorio', w: 1280 },
]

const browser = await chromium.launch()
let fallas = 0

for (const { nombre, w } of ANCHOS) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, locale: 'es-ES' })
  await page.addInitScript(() => localStorage.setItem('sl-notice-ack', '1'))
  await page.goto(BASE + RUTA, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)

  const r = await page.evaluate(() => {
    const doc = document.documentElement
    const cols = (sel) => {
      const el = document.querySelector(sel)
      return el ? getComputedStyle(el).color : null
    }
    return {
      desbordeX: doc.scrollWidth > doc.clientWidth,
      scrollW: doc.scrollWidth,
      clientW: doc.clientWidth,
      h2: cols('.sl-about__block h2'),
      p: cols('.sl-about__block p'),
      mutedP: cols('.sl-about__block--muted p'),
      subtitulo: cols('.sl-about__subtitle'),
    }
  })

  const ok = !r.desbordeX
  if (!ok) fallas++
  console.log(`${ok ? '✓' : '✗'} ${nombre} @${w}px — desborde: ${r.desbordeX}`)
  console.log(`   h2: ${r.h2} · p: ${r.p} · créditos: ${r.mutedP} · subtítulo: ${r.subtitulo}`)
  await page.screenshot({ path: `temp/visual-review/acerca--${nombre}.png`, fullPage: true })
  await page.close()
}

await browser.close()
console.log(fallas ? `\n${fallas} anchos con desborde` : '\nSin desborde en ningún ancho')
process.exit(fallas ? 1 : 0)
