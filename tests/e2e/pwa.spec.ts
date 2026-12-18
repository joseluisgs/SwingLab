import { expect, test } from '@playwright/test'

/**
 * P · PWA instalable (decisión del autor 18/12/2026: «sí, la quiero en
 * su móvil»): manifest enlazado con iconos que existen de verdad, service
 * worker registrado en producción y arranque SIN RED desde su caché.
 *
 * El registro vive en `main.ts` con `import.meta.env.PROD`, así que
 * estos tests corren contra el build de `dist/` (lo que sirve el e2e).
 *
 * ⚠️ El SW está BLOQUEADO por defecto en la config (para que el resto de
 * specs pueda usar `page.route`); solo aquí se activa.
 */
test.use({ serviceWorkers: 'allow' })

test('P1 · el manifest está enlazado y trae los iconos necesarios', async ({ page, request }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest',
  )

  const res = await request.get('/manifest.webmanifest')
  expect(res.ok()).toBe(true)
  const manifest = (await res.json()) as {
    name?: string
    short_name?: string
    display?: string
    background_color?: string
    icons?: { src: string; sizes: string; purpose?: string }[]
  }

  expect(manifest.name).toBe('SwingLab Tennis')
  expect(manifest.short_name).toBe('SwingLab')
  expect(manifest.display).toBe('standalone')
  expect(manifest.background_color).toBeTruthy()

  const iconos = manifest.icons ?? []
  // Chrome exige 192 y 512 (y el maskable para Android)
  expect(iconos.some((i) => i.sizes === '192x192' && i.purpose === 'any')).toBe(true)
  expect(iconos.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true)
  expect(iconos.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true)
  // y cada icono tiene que responder (si no, la instalación se cae)
  for (const icono of iconos) {
    const r = await request.get(icono.src)
    expect(r.ok(), `${icono.src} → ${r.status()}`).toBe(true)
  }
})

test('P2 · el service worker se registra y queda activado', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration()
          return reg?.active?.state ?? 'sin registrar'
        }),
      { timeout: 15_000 },
    )
    .toBe('activated')
})

test('P3 · sin red la app arranca desde la caché del service worker', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => navigator.serviceWorker.ready)
  // segunda visita: la página queda controlada y sus estáticos entran
  // en la caché (en la primera aún no estaban bajo el SW)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await context.setOffline(true)
  expect(await page.evaluate(() => navigator.onLine)).toBe(false)
  await page.reload({ waitUntil: 'domcontentloaded' })
  // la navegación la responde la caché y la app pinta de verdad
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('header')).toBeVisible()
  await expect(page.locator('footer')).toBeVisible()
  await context.setOffline(false)
})
