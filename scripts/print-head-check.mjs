/**
 * Comprobación visual de la cabecera IMPRESA del informe de análisis:
 * después de borrar `BrandMark.vue` (el logotipo viejo), la cabecera de
 * papel solo tiene que llevar texto — sin emblema circular.
 *
 *   node scripts/print-head-check.mjs [base]
 */
import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 820, height: 950 }, locale: 'es-ES' })
await page.addInitScript(() => localStorage.setItem('sl-notice-ack', '1'))

await page.goto(`${BASE}/analisis`, { waitUntil: 'networkidle' })
await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
await page.locator('article.sl-report').waitFor({ state: 'visible', timeout: 5000 })

// medios de impresión: se ven las cabeceras `no-screen` y se ocultan las
// `no-print`, igual que el diálogo de imprimir del navegador
await page.emulateMedia({ media: 'print' })
await page.waitForTimeout(300)

const estado = await page.evaluate(() => {
  const cabecera = document.querySelector('.sl-report__printHead')
  return {
    hay: !!cabecera,
    grafismo: cabecera ? cabecera.querySelectorAll('svg, img, canvas').length : -1,
    texto: cabecera?.innerText.replace(/\s+/g, ' ').trim() ?? '',
  }
})
console.log(
  `${estado.grafismo === 0 ? '✓' : '✗'} cabecera impresa sin grafismo (${estado.grafismo} elementos)`,
)
console.log(`  texto: «${estado.texto}»`)

await page.screenshot({ path: 'temp/print-head-fixed.png' })
await browser.close()
process.exit(estado.grafismo === 0 ? 0 : 1)
