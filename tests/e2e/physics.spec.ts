import { expect, test } from '@playwright/test'

/**
 * E · Sección Física (D24 — presentación):
 *  - como máximo **2 columnas** de tarjetas;
 *  - **cero scroll horizontal** dentro de las cajas de fórmula.
 */
test('Física: máximo 2 columnas y ninguna fórmula con scroll', async ({ page }) => {
  await page.goto('/fisica', { waitUntil: 'networkidle' })

  const grid = page.locator('.sl-physics__grid')
  await expect(grid).toBeVisible()

  // 1) Rejilla: nunca más de 2 columnas
  const columns = await page.evaluate((selector) => {
    const el = document.querySelector(selector)
    if (!el) return -1
    return getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length
  }, '.sl-physics__grid')
  expect(columns, 'columnas de la rejilla de Física').toBeLessThanOrEqual(2)

  // 2) Ninguna caja de fórmula desborda horizontalmente
  const overflowing = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.sl-formula')].flatMap((el, i) => {
      const overflows = el.scrollWidth > el.clientWidth + 1
      if (!overflows) return []
      const title =
        el.closest('.sl-physics__card')?.querySelector('h2')?.textContent?.trim() ?? `#${i}`
      return [{ title, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }]
    }),
  )
  expect(overflowing, 'fórmulas con scroll horizontal').toEqual([])
})

test('Física: el resto de la página no tiene scroll horizontal', async ({ page }) => {
  await page.goto('/fisica', { waitUntil: 'networkidle' })
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test('Física: al imprimir nada queda cortado ni con scroll', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'solo se comprueba en Chromium')
  await page.goto('/fisica', { waitUntil: 'networkidle' })
  await page.emulateMedia({ media: 'print' })

  const clipped = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.sl-formula, .sl-physics__card')].flatMap((el) => {
      const overflow = getComputedStyle(el).overflow
      const overflows = el.scrollWidth > el.clientWidth + 1
      if (overflow.includes('visible') && !overflows) return []
      const title =
        el.closest('.sl-physics__card')?.querySelector('h2')?.textContent?.trim() ?? el.className
      return [{ title, overflow, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }]
    }),
  )
  expect(clipped, 'elementos recortados o con scroll en impresión').toEqual([])
})
