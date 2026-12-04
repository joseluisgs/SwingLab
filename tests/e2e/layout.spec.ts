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

  await page.goto('/', { waitUntil: 'networkidle' })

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
