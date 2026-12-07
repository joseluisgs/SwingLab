import { expect, test } from '@playwright/test'

/**
 * E1 · Smoke (doc 08 §4.3) — en TODOS los dispositivos.
 * Carga sin errores de consola, sin `pageerror` y sin peticiones fallidas.
 */
test('E1 · carga la home sin errores de consola, pageerror ni 404', async ({ page }) => {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedRequests: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(String(err)))
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`)
  })

  await page.goto('/', { waitUntil: 'networkidle' })

  await expect(page).toHaveTitle(/SwingLab/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('header')).toBeVisible()
  await expect(page.locator('footer')).toBeVisible()

  expect(pageErrors, 'errores no capturados en la página').toEqual([])
  expect(consoleErrors, 'errores de consola').toEqual([])
  expect(failedRequests, 'peticiones con estado >= 400').toEqual([])
})

test('E1 · las secciones del menú navegan y devuelven 200', async ({ page }) => {
  const rutas = [
    '/personalizacion',
    '/inversa',
    '/igualacion',
    '/analisis',
    '/fisica',
    '/acerca',
    '/configuracion',
  ]
  for (const ruta of rutas) {
    const response = await page.goto(ruta)
    expect(response?.status(), `estado de ${ruta}`).toBe(200)
    await expect(page.locator('main h1')).toBeVisible()
  }
})

test('E1 · una ruta inexistente muestra el 404 y no rompe', async ({ page }) => {
  const response = await page.goto('/esto-no-existe')
  expect(response?.status()).toBe(200) // SPA: index.html con 200
  await expect(page.locator('main h1')).toContainText(/no existe|does not exist/i)
})
