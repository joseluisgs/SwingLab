import { expect, test, type Page } from '@playwright/test'

/**
 * R · Buscador de raquetas reales (API Racqix) — §8 pasos 4-7 del
 * los documentos de estudio del proyecto (privados).
 *
 * El catálogo se sirve **con una ruta interceptada** (fixture de 3 fichas):
 * así el test no depende de la red de racqix.com ni del proxy y se comporta
 * igual en los 8 proyectos. Las fotos van al CDN y también se interceptan.
 *
 * Cubre: búsqueda → relleno de la ficha → badge «Del catálogo» en el
 * informe, la tarjeta de la raqueta elegida con su visor, teclado y ARIA,
 * el caso «sin foto» (sin hueco roto) y el **fallback de red**: sin copia
 * se avisa, con la copia de IndexedDB se sigue buscando.
 */

/* ------------------------------- fixture ------------------------------- */

const CATALOG = {
  dataset_version: 'e2e-1',
  last_updated: '2026-12-11',
  racquets: [
    {
      slug: 'babolat-pure-drive-98-2025',
      brand: 'Babolat',
      model: 'Pure Drive 98',
      year: 2025,
      weight: 300,
      swingweight: 318,
      ra: 65,
      balance_mm: 320,
      head_size: 98,
      string_pattern: '16x19',
    },
    {
      slug: 'yonex-ezone-100-2024',
      brand: 'Yonex',
      model: 'Ezone 100',
      year: 2024,
      weight: 300,
      // sin SW ni RA: el informe debe estimarlos, no inventarlos
      swingweight: null,
      ra: null,
      balance_mm: 322,
      head_size: 100,
      string_pattern: '16x19',
    },
    {
      slug: 'head-speed-mp-2025',
      brand: 'Head',
      model: 'Speed MP',
      year: 2025,
      weight: 305,
      swingweight: 322,
      ra: 66,
      balance_mm: 315,
      head_size: 100,
      string_pattern: '16x19',
    },
  ],
}

/** PNG de 1×1: basta para que `<img>` tenga `naturalWidth > 0`. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

/**
 * Volcado de TWU (`/data/twu.json`) con **una** ficha que no se cruza con
 * ninguna de la fixture: así se ejercita la fusión (el catálogo de la app
 * son DOS fuentes, 13/12/2026) sin cambiar el número de resultados de los
 * tests. Sin interceptarlo entraría el volcado real (2731 fichas) y los
 * recuentos se disparaban.
 */
const TWU = {
  version: 'e2e',
  generatedAt: '2026-12-13',
  count: 1,
  racquets: [
    {
      slug: 'twu-prostaff97',
      pcode: null,
      brand: 'Wilson',
      model: 'Pro Staff 97',
      year: 0,
      name: 'Wilson Pro Staff 97',
      weightG: 316,
      balancePts: 6,
      balanceMm: 323.8,
      swingweight: 320,
      ra: 66,
      headSizeIn2: 97,
      lengthIn: 27,
      beamMm: 21.5,
      stringPattern: '16x19',
      mainSkip: null,
      tension: null,
      composition: null,
      powerLevel: null,
      tipShaft: null,
    },
  ],
}

/** Intercepta el volcado de TWU con la fixture de arriba. */
async function stubTwu(page: Page): Promise<void> {
  await page.route('**/data/twu.json', (route) => route.fulfill({ json: TWU }))
}

/** Intercepta el catálogo (proxy `/api/racqix/*`) con la fixture. */
async function stubCatalog(page: Page): Promise<void> {
  await page.route('**/api/racqix/**', (route) => route.fulfill({ json: CATALOG }))
}

/** Intercepta el CDN de fotos con un PNG válido. */
async function stubPhotos(page: Page): Promise<void> {
  await page.route('https://img.racqix.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: PNG }),
  )
}

/** Corta la red del catálogo y de las fotos. */
async function cortarRed(page: Page): Promise<void> {
  await page.unroute('**/api/racqix/**')
  await page.unroute('https://img.racqix.com/**')
  await page.route('**/api/racqix/**', (route) => route.abort())
  await page.route('https://img.racqix.com/**', (route) => route.abort())
}

/** Escribe en el buscador y espera a que pinte la lista. */
async function buscar(page: Page, texto: string, resultados: number): Promise<void> {
  await page.locator('[data-testid="racqix-search"]').fill(texto)
  await expect(page.locator('[role="option"]')).toHaveCount(resultados)
}

/* -------------------------------- tests -------------------------------- */

test('R · el buscador rellena la ficha y el informe declara «De serie»', async ({ page }) => {
  await stubCatalog(page)
  await stubTwu(page)
  await stubPhotos(page)
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  await buscar(page, 'pure drive', 1)
  await expect(page.locator('[role="option"]').first()).toContainText('Babolat Pure Drive 98')
  await expect(page.locator('[role="option"]').first()).toContainText('300 g')

  await page.locator('[role="option"]').first().click()

  // la ficha queda rellenada con lo que trae el catálogo
  await expect(page.locator('input[data-field="weightG"]')).toHaveValue('300')
  await expect(page.locator('input[data-field="balanceMm"]')).toHaveValue('32')
  await expect(page.locator('input[data-field="headIn2"]')).toHaveValue('98')

  await page.locator('form.sl-form button[type="submit"]').click()
  const informe = page.locator('article.sl-report')
  await expect(informe).toBeVisible()

  // la raqueta elegida, en letras grandes en la cabecera
  await expect(page.locator('.sl-report__racquet')).toContainText('Babolat Pure Drive 98')
  await expect(page.locator('.sl-report__racquet')).toContainText('2025')

  // y los números que venían del catálogo, declarados como tales
  await expect(informe).toContainText('De serie')
  await expect(page.locator('.sl-report__counts')).toContainText('De serie')
})

test('R · la raqueta elegida se ve en la ficha y su foto se abre en grande', async ({ page }) => {
  await stubCatalog(page)
  await stubTwu(page)
  await stubPhotos(page)
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  await buscar(page, 'pure drive', 1)
  await page.locator('[role="option"]').first().click()

  // tarjeta «Raqueta elegida»: foto + marca + modelo + año
  const tarjeta = page.locator('.sl-photo')
  await expect(tarjeta).toBeVisible()
  await expect(tarjeta.locator('.sl-photo__name')).toHaveText('Babolat Pure Drive 98')
  await expect(tarjeta.locator('.sl-photo__year')).toHaveText('2025')

  const foto = tarjeta.locator('.sl-photo__thumb')
  await expect(foto).toBeVisible()
  await expect(foto).toHaveAttribute('alt', 'Babolat Pure Drive 98 (2025)')
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)

  // visor en grande: se abre con la foto y se cierra con Escape
  await tarjeta.locator('.sl-photo__btn').click()
  const visor = page.locator('.sl-photo__overlay')
  await expect(visor).toBeVisible()
  await expect(visor.locator('.sl-photo__big')).toHaveAttribute(
    'alt',
    'Babolat Pure Drive 98 (2025)',
  )
  await page.keyboard.press('Escape')
  await expect(visor).toHaveCount(0)
})

test('R · teclado y ARIA: flechas, Enter y Escape en el combobox', async ({ page }) => {
  await stubCatalog(page)
  await stubTwu(page)
  await stubPhotos(page)
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  const input = page.locator('[data-testid="racqix-search"]')
  await expect(input).toHaveAttribute('role', 'combobox')

  // «2025» da dos resultados: Pure Drive 98 y Speed MP
  await buscar(page, '2025', 2)
  await expect(input).toHaveAttribute('aria-expanded', 'true')
  await expect(input).toHaveAttribute('aria-activedescendant', 'sl-racqix-opt-0')

  await input.press('ArrowDown')
  await expect(input).toHaveAttribute('aria-activedescendant', 'sl-racqix-opt-1')

  await input.press('Enter')
  await expect(page.locator('.sl-photo__name')).toHaveText('Head Speed MP')
  await expect(page.locator('[role="option"]')).toHaveCount(0)

  // Escape cierra la lista sin elegir nada
  await input.fill('2025')
  await expect(page.locator('[role="option"]')).toHaveCount(2)
  await input.press('Escape')
  await expect(page.locator('[role="option"]')).toHaveCount(0)
})

test('R · si una raqueta no tiene foto no queda ningún hueco roto', async ({ page }) => {
  await stubCatalog(page)
  await stubTwu(page)
  await page.route('https://img.racqix.com/**', (route) =>
    route.fulfill({ status: 404, contentType: 'text/plain', body: 'sin foto' }),
  )
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  await buscar(page, 'pure drive', 1)
  await page.locator('[role="option"]').first().click()

  // en lugar de la imagen, la silueta neutra
  await expect(page.locator('.sl-photo__ph')).toBeVisible()
  await expect(page.locator('.sl-photo__thumb')).toHaveCount(0)

  // y ninguna `<img>` rota en toda la página
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete))
  const rotas = await page.evaluate(
    () => Array.from(document.images).filter((i) => i.naturalWidth === 0).length,
  )
  expect(rotas).toBe(0)
})

test('R · sin red se avisa, y con la copia guardada se sigue buscando', async ({ page }) => {
  // 1 · sin copia previa y sin red: aviso honesto, nunca un resultado inventado
  await page.route('**/api/racqix/**', (route) => route.abort())
  await page.goto('/analisis', { waitUntil: 'networkidle' })
  await page.locator('[data-testid="racqix-search"]').fill('pure drive')
  await expect(page.getByText('no se pudo cargar la lista')).toBeVisible()
  await expect(page.locator('[role="option"]')).toHaveCount(0)

  // 2 · primera visita CON red: el catálogo queda en IndexedDB
  await page.unroute('**/api/racqix/**')
  await stubCatalog(page)
  await stubTwu(page)
  await stubPhotos(page)
  await page.goto('/analisis', { waitUntil: 'networkidle' })
  await buscar(page, 'pure drive', 1)

  // 3 · se corta la red y se recarga: se busca con la copia local
  await cortarRed(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await buscar(page, 'pure drive', 1)
  await expect(page.getByText('no se pudo cargar la lista')).toHaveCount(0)
})

test('R · en Experimentación la raqueta elegida no se pierde al pasar a Pesos', async ({
  page,
}) => {
  await stubCatalog(page)
  await stubTwu(page)
  await stubPhotos(page)
  await page.goto('/experimentacion', { waitUntil: 'networkidle' })

  await buscar(page, 'ezone', 1)
  await page.locator('[role="option"]').first().click()
  await expect(page.locator('.sl-exp__search .sl-photo__name')).toHaveText('Yonex Ezone 100')

  await page.locator('form.sl-form button[type="submit"]').click()
  await expect(page.getByRole('tab', { name: 'Pesos', selected: true })).toBeVisible()

  // la tarjeta sigue ahí, en la pestaña de pesos
  const tarjeta = page.locator('.sl-exp__picked .sl-photo')
  await expect(tarjeta).toBeVisible()
  await expect(tarjeta.locator('.sl-photo__name')).toHaveText('Yonex Ezone 100')
  await expect(tarjeta.locator('.sl-photo__year')).toHaveText('2024')
})
