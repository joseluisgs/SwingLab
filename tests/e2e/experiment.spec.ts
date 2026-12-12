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

  await aviso.locator('button').first().click() // «Cargar el experimento guardado»
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-exprep')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Pesos', selected: true })).toBeVisible()
  await expect(aviso).toHaveCount(0)
})

test('X · el informe lleva «Descargar PDF» junto al QR y el botón no va al papel', async ({
  page,
}) => {
  await preparar(page)
  await aPesos(page)
  await page.locator('button:has-text("Añadir peso")').click()

  // el PDF vive con «Descargar QR» y «Copiar enlace», en azul
  const boton = page.locator('.sl-qr__buttons .sl-btn--primary')
  await expect(boton).toHaveText('Descargar PDF')
  await expect(page.locator('.sl-qr__buttons .sl-btn')).toHaveCount(3)

  await page.emulateMedia({ media: 'print' })
  await expect(boton).toBeHidden()
  await expect(page.locator('.sl-exprep')).toBeVisible()
  await expect(page.locator('.sl-exp__tabs')).toBeHidden()

  await page.emulateMedia({ media: 'screen' })
  await expect(boton).toBeVisible()
})

test('X · «Aplicar receta» lleva los pesos del consejo a Pesos', async ({ page }) => {
  await preparar(page)
  await aPesos(page)
  await expect(pesos(page)).toHaveCount(0)

  await page.getByRole('tab', { name: 'Consejos' }).click()
  await page.locator('.sl-tips__head').first().click()
  await page.locator('button:has-text("Aplicar receta")').click()

  // salta a Pesos con la receta colocada (el primer consejo es 3 y 9: una
  // colocación) y el informe sale solo
  await expect(page.getByRole('tab', { name: 'Pesos', selected: true })).toBeVisible()
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-exprep')).toBeVisible()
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

test('X · las píldoras de posición mandan y «Posición libre» activa los deslizadores', async ({
  page,
}) => {
  await preparar(page)
  await aPesos(page)

  const nodos = page.locator('.sl-exp__node')
  await expect(nodos).toHaveCount(6) // cinco píldoras + «Posición libre»
  await expect(page.locator('.sl-exp__state')).toContainText('sin encordar')

  // los deslizadores NO desaparecen nunca (si se ocultan, el arrastre se
  // corta a mitad y el ratón se queda sin control): son DOS —posición y
  // lateral—, porque la masa ya es un campo con botones ± (autor, 11/12/2026)
  const rangos = page.locator('.sl-exp__group input[type="range"]')
  await expect(rangos).toHaveCount(2)
  await expect(rangos.first()).toBeEnabled()
  await expect(rangos.nth(1)).toBeEnabled()

  await nodos.filter({ hasText: '9/3' }).click()
  await expect(nodos.filter({ hasText: '9/3' })).toHaveAttribute('aria-pressed', 'true')
  // la píldora fija la posición y apaga los deslizadores (siguen en su sitio)
  await expect(page.locator('.sl-exp__posValue')).toHaveText('51,0 cm · Cabeza')
  await expect(rangos).toHaveCount(2)
  await expect(rangos.first()).toBeDisabled()

  await nodos.filter({ hasText: 'Posición libre' }).click()
  await expect(nodos.filter({ hasText: 'Posición libre' })).toHaveAttribute('aria-pressed', 'true')
  await expect(rangos).toHaveCount(2)
  await expect(rangos.first()).toBeEnabled()

  // la posición llega hasta el FINAL de la raqueta (68,5 cm); ahí el aro ya
  // no da para las dos bolas, así que la masa se queda sobre el eje
  await rangos.first().evaluate((el) => {
    const input = el as HTMLInputElement
    input.value = input.max
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(page.locator('.sl-exp__group').nth(1)).toContainText('68,5 cm')
  await expect(page.locator('.sl-exp__group').nth(2)).toContainText('Sobre el eje')
})

test('X · los experimentos guardados se listan y se cargan, como en Análisis', async ({ page }) => {
  await preparar(page)
  await aPesos(page)

  // la lista está SIEMPRE en la pestaña, con el mismo texto que en Análisis
  await expect(page.locator('.sl-saved__title')).toHaveText('Tus experimentos guardados')
  await expect(page.locator('.sl-saved__empty')).toHaveText(
    'Aún no has guardado ningún experimento',
  )

  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(1)

  // «Guardar como» del informe la rellena sin cambiar de pestaña
  await page.locator('input.sl-qr__input').fill('mi prueba')
  await page.locator('form:has(input.sl-qr__input) button[type="submit"]').click()
  await expect(page.locator('.sl-saved__item')).toHaveCount(1)
  await expect(page.locator('.sl-saved__name')).toHaveText('mi prueba')

  // borrar los pesos y volver a cargar el guardado
  await page.locator('button:has-text("Limpiar todo")').click()
  await expect(pesos(page)).toHaveCount(0)
  await page.locator('.sl-saved__actions button:has-text("Cargar")').click()
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-exp__item .sl-num')).toContainText('54,0 cm')
})
