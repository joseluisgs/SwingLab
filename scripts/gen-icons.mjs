/**
 * Iconos de la PWA desde `public/favicon.svg` (mismo criterio que
 * `brand/og-source.html`: HTML + Playwright, cero dependencias nuevas).
 *
 *   node scripts/gen-icons.mjs
 *
 * Salida en `public/icons/`:
 *  · icon-192.png / icon-512.png — el azulejo a tamaño (purpose «any»);
 *  · icon-maskable-512.png — el azulejo al70 % sobre el mismo azul, para
 *    que entre entero en la zona segura del80 % que recorta Android;
 *  · apple-touch-icon-180.png — a sangre para iOS (él aplica su máscara;
 *    los bordes van sobre el MISMO azul, así no se ve ningún corte).
 */
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const raiz = path.dirname(fileURLToPath(import.meta.url)).replace(/scripts$/, '')
const svg = await readFile(path.join(raiz, 'public', 'favicon.svg'), 'utf8')
const salida = path.join(raiz, 'public', 'icons')
await mkdir(salida, { recursive: true })

const AZUL = '#253c8d'

const browser = await chromium.launch()

/** Pinta el favicon a `escala` del lienzo (el sobrante es el mismo azul). */
async function render(tam, archivo, escala) {
  const page = await browser.newPage({
    viewport: { width: tam, height: tam },
    deviceScaleFactor: 1,
  })
  const lado = Math.round(tam * escala)
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:${AZUL};width:${tam}px;height:${tam}px;overflow:hidden;display:flex;align-items:center;justify-content:center">
      <div style="width:${lado}px;height:${lado}px">${svg}</div>
      <style>svg{display:block;width:100%;height:100%}</style>
    </body></html>`,
  )
  await page.screenshot({ path: path.join(salida, archivo) })
  await page.close()
  console.log(`✓ ${archivo} (${tam}×${tam})`)
}

await render(192, 'icon-192.png', 1)
await render(512, 'icon-512.png', 1)
await render(512, 'icon-maskable-512.png', 0.7)
await render(180, 'apple-touch-icon-180.png', 1)

await browser.close()
console.log(`→ ${salida}`)
