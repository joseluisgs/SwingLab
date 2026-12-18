/**
 * Comprueba la confirmación de «Borrar todo» a tres anchos (R-20):
 * que los botones midan 44 px y que la caja quede en la MISMA columna
 * que el botón que la abre (no flotando en la otra caja).
 *
 *   node scripts/measure-wipe.mjs
 */
import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const ANCHOS = [
  { nombre: 'movil', w: 375 },
  { nombre: 'tablet', w: 768 },
  { nombre: 'escritorio', w: 1280 },
  { nombre: 'ancho', w: 1640 },
]

const browser = await chromium.launch()
let fallas = 0

for (const { nombre, w } of ANCHOS) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, locale: 'es-ES' })
  await page.addInitScript(() => localStorage.setItem('sl-notice-ack', '1'))
  await page.goto(BASE + '/configuracion', { waitUntil: 'networkidle' })
  await page.locator('.sl-tab', { hasText: 'Copia de seguridad' }).click()
  await page.locator('[data-testid="wipe-open"]').click()
  await page.waitForTimeout(300)

  const r = await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="wipe-open"]')
    const confirm = document.querySelector('[data-testid="wipe-confirm"]')
    const b = btn.getBoundingClientRect()
    const c = confirm?.getBoundingClientRect()
    const botones = confirm
      ? [...confirm.querySelectorAll('button')].map((x) =>
          Math.round(x.getBoundingClientRect().height),
        )
      : []
    // la caja debe empezar en la columna del botón (misma x o más a la
    // derecha DENTRO del mismo fieldset, nunca en otra caja del grid)
    const fieldset = btn.closest('fieldset').getBoundingClientRect()
    return {
      botones,
      dentroDelFieldset: c ? c.left >= fieldset.left - 1 && c.right <= fieldset.right + 1 : false,
      bajoElBoton: c ? c.top >= b.bottom - 1 : false,
    }
  })

  const ok =
    r.botones.length === 2 &&
    r.botones.every((h) => h === 44) &&
    r.dentroDelFieldset &&
    r.bajoElBoton
  if (!ok) fallas++
  console.log(
    `${ok ? '✓' : '✗'} ${nombre} @${w}px — botones [${r.botones.join(', ')}] · en su caja: ${r.dentroDelFieldset} · bajo su botón: ${r.bajoElBoton}`,
  )
  await page.screenshot({ path: `temp/visual-review/wipe--${nombre}.png` })
  await page.close()
}

await browser.close()
console.log(fallas ? `\n${fallas} anchos mal` : '\nCorrecto en los cuatro anchos')
process.exit(fallas ? 1 : 0)
