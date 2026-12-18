/**
 * Prueba del botón «PDF» de la zona privada de punta a punta (R-16):
 * guardar un informe en Análisis → /cuenta → clic en PDF → la vista del
 * informe se pinta y se dispara window.print() (espiado), no la lista.
 *
 *   node scripts/test-cuenta-pdf.mjs [base]
 */
import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'es-ES' })
await page.addInitScript(() => {
  localStorage.setItem('sl-notice-ack', '1')
  // espiar window.print(): en headless no se abre diálogo, pero la llamada
  // tiene que llegar DESPUÉS de navegar al informe
  window.__prints = 0
  const original = window.print.bind(window)
  window.print = () => {
    window.__prints += 1
    original()
  }
})

let fallos = 0
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`)
  if (!cond) fallos++
}

// 1 · guardar un informe de análisis (el formulario arranca válido:
//     el e2e lo abre y pulsa «Ver informe» sin tocar nada)
await page.goto(BASE + '/analisis', { waitUntil: 'networkidle' })
await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
await page.locator('article.sl-report').waitFor({ state: 'visible', timeout: 5000 })
await page.locator('#sl-save-name').fill('Informe para PDF')
await page.locator('.sl-qr__save button[type="submit"]').click()
await page.waitForTimeout(1500)
ok(
  (await page.locator('.sl-saved__item', { hasText: 'Informe para PDF' }).count()) > 0,
  'informe guardado en la lista',
)

// 2 · ir a la zona privada, pasar a la pestaña Análisis y pulsar «PDF»
await page.goto(BASE + '/cuenta', { waitUntil: 'networkidle' })
await page.locator('.sl-tab', { hasText: 'Análisis' }).first().click()
await page.waitForTimeout(500)
const fila = page.locator('.sl-account__item', { hasText: 'Informe para PDF' })
ok((await fila.count()) === 1, 'la fila aparece en /cuenta')
await fila
  .locator('button[title="Descargar PDF"], button[aria-label="Descargar PDF"]')
  .first()
  .click()

// 3 · tras la navegación: informe en pantalla, print llamado y sin el
//     parámetro impreso en la URL
await page.waitForTimeout(3500)
const estado = await page.evaluate(() => ({
  url: location.pathname + location.search,
  prints: window.__prints,
  informe: !!document.querySelector('.sl-report'),
  titulo: document.querySelector('.sl-report__title')?.textContent?.trim() ?? null,
  esLista: !!document.querySelector('.sl-account__list'),
}))
ok(estado.informe, `el informe está en pantalla (${estado.titulo ?? 'sin título'})`)
ok(!estado.esLista, 'no se imprime la lista de la cuenta')
ok(estado.prints >= 1, `window.print() se disparó (${estado.prints})`)
ok(!estado.url.includes('imprimir'), `el parámetro se limpia de la URL (${estado.url})`)

await page.screenshot({ path: 'temp/visual-review/cuenta-pdf.png', fullPage: false })
await browser.close()
console.log(fallos ? `\n${fallos} fallos` : '\nPDF de la zona privada correcto')
process.exit(fallos ? 1 : 0)
