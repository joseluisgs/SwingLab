import { expect, test, type Page } from '@playwright/test'

/**
 * X · Sección Experimentación (doc 16): datos → pesos → informe → PDF,
 * reinicio, restauración tras recargar y consejos.
 *
 * El catálogo se intercepta (fixture de 1 ficha): el buscador no depende
 * de la red de racqix.com, igual que en `racqix.spec.ts`.
 */
const CATALOGO = {
  dataset_version: 'e2e',
  last_updated: '2026-12-11',
  racquets: [
    {
      slug: 'yonex-ezone-100-2025',
      brand: 'Yonex',
      model: 'Ezone 100',
      year: 2025,
      weight: 300,
      swingweight: 320,
      ra: 68,
      balance_mm: 320,
      head_size: 100,
      string_pattern: '16x19',
    },
  ],
}

async function preparar(page: Page): Promise<void> {
  await page.route('**/api/racqix/**', (route) => route.fulfill({ json: CATALOGO }))
  await page.goto('/experimentacion', { waitUntil: 'domcontentloaded' })
  await page.waitForLoadState('networkidle')
}

/** Pasa a la pestaña «Pesos» con el formulario por defecto. */
async function aPesos(page: Page): Promise<void> {
  await page.locator('form.sl-form button[type="submit"]').click()
  await expect(page.getByRole('tab', { name: 'Pesos', selected: true })).toBeVisible()
}

const pesos = (page: Page) => page.locator('.sl-exp__list .sl-exp__item:not(.sl-exp__item--clear)')

test('X · el flujo completo: datos → pesos → informe con antes y después', async ({ page }) => {
  await preparar(page)

  await expect(page.locator('main h1')).toHaveText('Experimentación')
  await expect(page.locator('form.sl-form')).toBeVisible()
  await expect(page.getByText(/Aún no has colocado/)).toHaveCount(0)

  await aPesos(page)
  await expect(page.getByText(/Aún no has colocado/)).toBeVisible()
  await expect(page.locator('.sl-exprep')).toHaveCount(0)

  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-stage')).toBeVisible()

  // el informe sale solo y trae sus secciones
  await expect(page.locator('.sl-exprep')).toBeVisible()
  await expect(page.locator('.sl-exprep__title')).toHaveText('Antes / después')
  await expect(page.locator('.sl-exprep')).toContainText('Qué te ha aportado')
  await expect(page.locator('.sl-exprep')).toContainText('Dónde va cada peso')
  await expect(page.locator('.sl-exprep')).toContainText('Cómo se comporta')
})

test('X · «Nuevo experimento» reinicia todo desde la pestaña de pesos', async ({ page }) => {
  await preparar(page)
  await aPesos(page)

  await page.locator('button:has-text("Añadir peso")').click()
  // al colocar un peso el panel pasa a «editar»: hay que salir para añadir otro
  await page.locator('button:has-text("Dejar de editar")').click()
  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(2)
  await expect(page.locator('.sl-exprep')).toBeVisible()

  await page.locator('button:has-text("Nuevo experimento")').click()

  await expect(pesos(page)).toHaveCount(0)
  await expect(page.locator('.sl-exprep')).toHaveCount(0)
  await expect(page.locator('.sl-stage')).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Datos', selected: true })).toBeVisible()
})

test('X · al recargar se ofrece cargar el último experimento', async ({ page }) => {
  await preparar(page)
  await aPesos(page)
  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(1)

  // se pierde lo de pantalla, pero el aviso permite recuperarlo
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForLoadState('networkidle')
  const aviso = page.locator('.sl-exp__offer')
  await expect(aviso).toBeVisible()
  await expect(aviso).toContainText('Tienes un experimento guardado')

  await aviso.locator('button').first().click() // «Cargar el último experimento»
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-exprep')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Pesos', selected: true })).toBeVisible()
  await expect(aviso).toHaveCount(0)
})

test('X · el informe lleva «Guardar en PDF» y el botón no va al papel', async ({ page }) => {
  await preparar(page)
  await aPesos(page)
  await page.locator('button:has-text("Añadir peso")').click()

  const boton = page.locator('.sl-exprep__actions .sl-btn')
  await expect(boton).toHaveText('Guardar en PDF')

  await page.emulateMedia({ media: 'print' })
  await expect(boton).toBeHidden()
  await expect(page.locator('.sl-exprep')).toBeVisible()
  await expect(page.locator('.sl-exp__tabs')).toBeHidden()

  await page.emulateMedia({ media: 'screen' })
  await expect(boton).toBeVisible()
})

test('X · consejos: acordeón con la mini raqueta y su gráfico', async ({ page }) => {
  await preparar(page)
  await page.getByRole('tab', { name: 'Consejos' }).click()

  await expect(page.getByText('Consejos para ajustar tu raqueta')).toBeVisible()
  const heads = page.locator('.sl-tips__head')
  await expect(heads).toHaveCount(10)

  // todos cerrados al entrar
  await expect(page.locator('.sl-tips__body')).toHaveCount(0)

  // al abrir: texto + mini raqueta + gráfico de tres barras
  await heads.first().click()
  await expect(page.locator('.sl-tips__body')).toHaveCount(1)
  await expect(page.locator('.sl-tips__text')).toContainText('twistweight')
  await expect(page.locator('.sl-tips__stage .sl-stage')).toBeVisible()
  await expect(page.locator('.sl-tips__bar')).toHaveCount(3)

  // solo uno abierto a la vez
  await heads.nth(2).click()
  await expect(page.locator('.sl-tips__body')).toHaveCount(1)
  await expect(heads.nth(2)).toHaveAttribute('aria-expanded', 'true')
  await expect(heads.first()).toHaveAttribute('aria-expanded', 'false')
})
