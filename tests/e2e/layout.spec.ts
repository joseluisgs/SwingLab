import { expect, test } from '@playwright/test'

/**
 * E9 · Sin scroll horizontal en CADA viewport (doc 08 §4.3).
 */
test('E9 · no hay scroll horizontal', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'los píxeles que desbordan el ancho').toBeLessThanOrEqual(1)
})

/**
 * E10 · Targets táctiles ≥ 44×44 px en móviles (doc 03 §5, doc 08 §4.3).
 * Exenta la excepción de WCAG 2.5.5 para enlaces en línea dentro de un párrafo.
 */
test('E10 · los objetivos táctiles miden al menos 44 px', async ({ page }, testInfo) => {
  test.skip(
    !/mobile|iphone|pixel|safari|se/i.test(testInfo.project.name),
    'E10 aplica solo a proyectos móviles',
  )

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'networkidle' })
  // las tipografías cambian el tamaño de los botones: se espera a que carguen
  await page.evaluate(() => document.fonts.ready)

  const tooSmall = await page.evaluate(() => {
    const MIN = 44
    const enViewport = (r: DOMRect) => r.bottom > 0 && r.top < window.innerHeight && r.width > 0
    return [...document.querySelectorAll<HTMLElement>('a, button')]
      .filter((el) => el.closest('p') === null) // enlaces en línea: exentos (WCAG 2.5.5)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => enViewport(r) && (r.width < MIN || r.height < MIN))
      .map(({ el, r }) => ({
        tag: el.tagName.toLowerCase(),
        text: (el.textContent ?? '').trim().slice(0, 24),
        w: Math.round(r.width),
        h: Math.round(r.height),
      }))
  })

  expect(tooSmall, 'elementos interactivos por debajo de 44×44').toEqual([])
})

/**
 * E11 · A 320 px (el móvil más estrecho que soportamos) **ninguna caja se
 * sale de la suya** ni el documento desborda.
 *
 * No basta con mirar `scrollWidth`: hay desbordes que no mueven el documento
 * (la tarjeta de `/personalizacion` se salía 9 px de su contenedor sin crear
 * scroll) y solo se ven comparando cada elemento con su padre. Cubre el bug
 * del `fieldset` de `/configuracion` y del `sl-placeholder` (11/12/2026).
 */
const RUTAS_320 = [
  '/',
  '/configuracion',
  '/personalizacion',
  '/igualacion',
  '/analisis',
  '/experimentacion',
  '/aprendizaje',
  '/fisica',
  '/advertencias',
  '/acerca',
]

test('E11 · a 320 px ninguna caja se sale de la suya', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  // sin animaciones de entrada: un transform en marcha falsea las medidas
  await page.emulateMedia({ reducedMotion: 'reduce' })

  await page.goto('/', { waitUntil: 'domcontentloaded' })
  // aviso de primera visita reconocido (no debe tapar nada)
  await page.evaluate(() => localStorage.setItem('sl-notice-ack', '1'))

  for (const ruta of RUTAS_320) {
    await page.goto(ruta, { waitUntil: 'networkidle' })
    await page.waitForTimeout(300)
    // las tipografías cambian el tamaño de las cajas: se espera a que carguen
    // (mismo criterio que E10; sin esto, la suite completa falsea E11)
    await page.evaluate(() => document.fonts.ready)

    const malos = await page.evaluate(() => {
      const fuera = []
      for (const el of document.querySelectorAll<HTMLElement>('*')) {
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden') continue
        if (cs.position === 'absolute' || cs.position === 'fixed') continue
        const r = el.getBoundingClientRect()
        if (r.width <= 1 || r.height <= 0) continue // katex-mathml va oculto a 1 px
        // un `svg` no es una caja de maquetación: su sangrado es dibujo
        if (el.tagName.toLowerCase() === 'svg') continue
        const padre = el.parentElement
        if (!padre) continue
        const pc = getComputedStyle(padre)
        // los padres en línea abarcan varias líneas: su rect no es fiable
        if (pc.display.startsWith('inline')) continue
        // lo que un contenedor recorta a propósito no es desborde
        if (pc.overflowX !== 'visible' || pc.overflowY !== 'visible') continue
        const pr = padre.getBoundingClientRect()
        // capa oculta (el MathML accesible de KaTeX mide 1 px)
        if (pr.width <= 1) continue
        const der = pr.right - parseFloat(pc.paddingRight)
        const izq = pr.left + parseFloat(pc.paddingLeft)
        const sobraD = Math.round(r.right - der)
        const sobraI = Math.round(izq - r.left)
        if (sobraD > 1 || sobraI > 1) {
          fuera.push({
            tag: el.tagName.toLowerCase(),
            cls: (el.className?.toString?.() ?? '').slice(0, 40),
            padre: padre.tagName.toLowerCase(),
            sobraD,
            sobraI,
          })
        }
      }
      return {
        doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        fuera,
      }
    })

    expect(malos.doc, `scroll horizontal en ${ruta}`).toBeLessThanOrEqual(1)
    expect(malos.fuera, `cajas fuera de su padre en ${ruta}`).toEqual([])
  }
})
