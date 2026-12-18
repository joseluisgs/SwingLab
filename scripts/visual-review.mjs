/**
 * Revisión visual a tres anchos (R-20): 375 / 768 / 1280 px.
 *
 * Abre cada pantalla de la tanda en un Chromium real con ese ancho, espera a
 * las fuentes y guarda una captura en `temp/visual-review/`. Sirve para
 * mirar TODAS las resoluciones antes de declarar una pantalla terminada:
 *
 *   node scripts/visual-review.mjs [baseURL]
 *
 * Por defecto usa el dev server de Vite (5173).
 */
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const OUT = path.resolve('temp/visual-review')

const ANCHOS = [
  { nombre: 'movil', w: 375, h: 812 },
  { nombre: 'tablet', w: 768, h: 1024 },
  { nombre: 'escritorio', w: 1280, h: 900 },
]

/** Pantalla + cómo llegar a la vista que hay que revisar. */
const PANTALLAS = [
  { id: 'config-copia', ruta: '/configuracion', click: 'Copia de seguridad' },
  { id: 'analisis', ruta: '/analisis', click: null },
  { id: 'analisis-comparativa', ruta: '/analisis', click: 'Comparativa A/B' },
  { id: 'experimentacion', ruta: '/experimentacion', click: null },
  { id: 'experimentacion-comparativa', ruta: '/experimentacion', click: 'Comparativa A/B' },
  { id: 'personalizacion', ruta: '/personalizacion', click: null },
  { id: 'igualacion', ruta: '/igualacion', click: null },
]

await mkdir(OUT, { recursive: true })
const browser = await chromium.launch()
let fallas = 0

for (const ancho of ANCHOS) {
  const ctx = await browser.newContext({
    viewport: { width: ancho.w, height: ancho.h },
    locale: 'es-ES',
    storageState: 'tests/e2e/storage-state.json',
  })
  // aviso de primera visita reconocido ANTES de pintar: si no, su diálogo
  // modal intercepta los clics de las pestañas (mismo criterio que E11)
  await ctx.addInitScript(() => localStorage.setItem('sl-notice-ack', '1'))
  const page = await ctx.newPage()

  for (const p of PANTALLAS) {
    await page.goto(BASE + p.ruta, { waitUntil: 'networkidle' })
    if (p.click) {
      const tab = page.locator('.sl-tab', { hasText: p.click }).first()
      if (await tab.count()) await tab.click()
    }
    await page.waitForTimeout(400)
    await page.evaluate(() => document.fonts.ready)

    // Desborde horizontal del documento (mismo criterio que E9)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    const mal = overflow > 1
    if (mal) fallas++

    const marca = mal ? `--DESBORDE-${overflow}px` : ''
    const nombre = `${p.id}--${ancho.nombre}${marca}.png`
    await page.screenshot({ path: path.join(OUT, nombre) })
    console.log(`${mal ? '✗' : '✓'} ${p.id} @${ancho.w}px${mal ? ` — desborde ${overflow}px` : ''}`)
  }

  await ctx.close()
}

await browser.close()
console.log(fallas ? `\n${fallas} pantallas con desborde` : '\nSin desborde en ningún ancho')
process.exit(fallas ? 1 : 0)
