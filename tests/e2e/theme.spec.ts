import { expect, test } from '@playwright/test'

/**
 * E8 · Tema claro/oscuro: conmutación + persistencia tras `reload`
 * (doc 08 §4.3, D13).
 */
test('E8 · el tema se conmuta y persiste tras recargar', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  const root = page.locator('html')
  const toggle = page.getByRole('button', { name: /tema claro y oscuro|switch between light/i })

  // La config fija colorScheme: 'light', así que arranca en claro.
  await expect(root).toHaveAttribute('data-theme', 'light')

  await toggle.click()
  await expect(root).toHaveAttribute('data-theme', 'dark')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(root).toHaveAttribute('data-theme', 'dark')

  await toggle.click()
  await expect(root).toHaveAttribute('data-theme', 'light')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(root).toHaveAttribute('data-theme', 'light')
})

test('E8 · el color de fondo refleja el token del tema activo', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(lightBg).toBe('rgb(255, 255, 255)')
  await page.getByRole('button', { name: /tema claro y oscuro|switch between light/i }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // body tiene transición de color (260 ms): esperamos a que termine.
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor), {
      timeout: 3000,
    })
    .toBe('rgb(1, 12, 24)') // --sl-bg oscuro = #010c18
})
