import { expect, test, type Page } from '@playwright/test'

/**
 * E · Sección Análisis (doc 16): formulario → informe → PDF/QR.
 *
 * Cubre los tres perfiles de usuario en la misma interfaz (novato que solo
 * lo lleva, normal que añade datos, avanzado que mide), la validación, la
 * recuperación por QR y por localStorage, y la impresión con identidad.
 */

/** Pasa del formulario al informe con el estado por defecto (Ezone). */
async function generarInforme(page: Page) {
  await page.goto('/analisis', { waitUntil: 'networkidle' })
  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
  await expect(page.locator('article.sl-report')).toBeVisible()
}

test('A · el novato rellena lo mínimo y obtiene un informe completo', async ({ page }) => {
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  await expect(page.locator('main h1')).toHaveText('Análisis')
  await expect(page.locator('form.sl-form')).toBeVisible()

  // Perfil novato: solo lo obligatorio, sin «+ añadir dato» tocado.
  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()

  const report = page.locator('article.sl-report')
  await expect(report).toBeVisible()

  // Datos, masa, rangos, análisis y diagrama: todo presente.
  await expect(report.locator('.sl-table__row').first()).toBeVisible()
  await expect(report.locator('.sl-mass__bar')).toBeVisible()
  await expect.poll(() => report.locator('.sl-range').count()).toBeGreaterThanOrEqual(5)
  await expect(report.locator('.sl-mgr')).toBeVisible()
  await expect(report.locator('.sl-diagram')).toBeVisible()

  // El novato ve de dónde sale cada número.
  await expect(report).toContainText('Por defecto')
  await expect(report).toContainText('Estimado')

  // La polarización sale clasificada.
  await expect(report.locator('.sl-mgr__value')).toHaveText(/^\d+[.,]\d{2}$/)
})

test('A · la validación no deja pasar datos imposibles', async ({ page }) => {
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  const weight = page.locator('input[data-field="weightG"]')
  await weight.fill('50')
  await weight.press('Tab')

  // Mensaje en vivo con los límites reales (140-450 g).
  await expect(page.locator('.sl-field__error').first()).toContainText('Entre 140 y 450')

  // Y el informe no se genera hasta corregirlo.
  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
  await expect(page.locator('.sl-form__alert')).toContainText('Corrige los datos')
  await expect(page.locator('article.sl-report')).toHaveCount(0)

  await weight.fill('300')
  await weight.press('Tab')
  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
  await expect(page.locator('article.sl-report')).toBeVisible()
})

test('A · «+ añadir dato» sube de novato a avanzado con badges', async ({ page }) => {
  await page.goto('/analisis', { waitUntil: 'networkidle' })

  await page.getByRole('button', { name: 'añadir dato' }).click()
  const menu = page.locator('.sl-form__menu')
  await expect(menu).toBeVisible()
  await menu.getByRole('button', { name: 'swingweight' }).click()

  await expect(page.locator('input[data-field="sw"]')).toBeVisible()

  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
  const report = page.locator('article.sl-report')

  // Lo que escribió el usuario sale como «Introducido»…
  const swRow = report.locator('.sl-table__row', { hasText: 'Swingweight' })
  await expect(swRow).toContainText('Introducido')

  // …y lo que nunca tocó sigue en «Por defecto».
  const headRow = report.locator('.sl-table__row', { hasText: 'Superficie de la cabeza' })
  await expect(headRow).toContainText('Por defecto')
})

test('A · el QR recarga el mismo informe en otra visita', async ({ page }) => {
  await generarInforme(page)

  // La URL no se muestra en pantalla (petición del autor, 14/12/2026): va
  // en el atributo `data-url` del QR, que es donde la leen los tests.
  const url = await page.locator('.sl-qr__img').getAttribute('data-url')
  expect(url).toContain('/analisis?d=')
  await expect(page.locator('.sl-qr__img')).toHaveAttribute('src', /^data:image\/png/)

  await page.goto(url!, { waitUntil: 'networkidle' })

  await expect(page.locator('article.sl-report')).toBeVisible()
  await expect(page.locator('.sl-analysis__error')).toHaveCount(0)
  await expect(page.locator('.sl-qr__img')).toHaveAttribute('data-url', url!)
})

test('A · «empezar de nuevo» vuelve al formulario y limpia la URL', async ({ page }) => {
  // Se entra por el enlace del QR (?d=): el informe pinta solo.
  await generarInforme(page)
  const url = await page.locator('.sl-qr__img').getAttribute('data-url')
  await page.goto(url!, { waitUntil: 'networkidle' })
  await expect(page.locator('article.sl-report')).toBeVisible()

  await page.getByTestId('report-reset').click()

  // Vuelve al formulario con los datos por defecto…
  await expect(page.locator('form.sl-form')).toBeVisible()
  await expect(page.locator('article.sl-report')).toHaveCount(0)
  // …y la URL ya no arrastra el payload: una recarga no reviva el informe.
  expect(new URL(page.url()).search).toBe('')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('form.sl-form')).toBeVisible()
  await expect(page.locator('article.sl-report')).toHaveCount(0)
})

test('A · un QR corrupto avisa en vez de inventar un informe', async ({ page }) => {
  await page.goto('/analisis?d=%%%basura%%%', { waitUntil: 'networkidle' })

  await expect(page.locator('.sl-analysis__error')).toContainText('No se pudo leer')
  await expect(page.locator('form.sl-form')).toBeVisible()
  await expect(page.locator('article.sl-report')).toHaveCount(0)
})

test('A · el último informe se ofrece al volver (no se abre solo)', async ({ page }) => {
  await generarInforme(page)
  await page.reload({ waitUntil: 'networkidle' })

  // Se avisa y se dan las dos salidas: cargarlo o empezar uno nuevo.
  const offer = page.locator('.sl-analysis__offer')
  await expect(offer).toBeVisible()
  await expect(offer).toContainText('Tienes un análisis guardado')

  // «Nuevo análisis» deja el formulario limpio sin borrar lo guardado.
  await offer.getByRole('button', { name: 'nuevo análisis' }).click()
  await expect(page.locator('form.sl-form')).toBeVisible()
  await expect(page.locator('article.sl-report')).toHaveCount(0)

  // Al volver a entrar, el guardado sigue ahí y se puede cargar.
  await page.reload({ waitUntil: 'networkidle' })
  await page
    .locator('.sl-analysis__offer')
    .getByRole('button', { name: 'cargar el análisis guardado' })
    .click()
  await expect(page.locator('article.sl-report')).toBeVisible()
})

test('A · «Guardar como» guarda varios análisis en el dispositivo', async ({ page }) => {
  await generarInforme(page)

  await page.locator('#sl-save-name').fill('la de club')
  await page.locator('.sl-qr__save').getByRole('button', { name: 'guardar como' }).click()
  await expect(page.locator('.sl-qr__ok')).toContainText('Guardado en este dispositivo')

  // La lista aparece JUNTO AL INFORME, sin volver al formulario ni recargar
  // (igual que en experimentación — 12/12/2026).
  const itemInforme = page.locator('.sl-saved__item', { hasText: 'la de club' })
  await expect(itemInforme).toBeVisible()

  // Vuelve al formulario: la lista muestra el guardado.
  await page.locator('.sl-report__actions').getByRole('button', { name: 'editar datos' }).click()
  const item = page.locator('.sl-saved__item', { hasText: 'la de club' })
  await expect(item).toBeVisible()

  // Cargarlo vuelve al informe.
  await item.getByRole('button', { name: 'cargar' }).click()
  await expect(page.locator('article.sl-report')).toBeVisible()
})

test('A · el PDF lleva cabecera, pie y todas las gráficas', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'solo se comprueba en Chromium')
  await generarInforme(page)

  await page.emulateMedia({ media: 'print' })

  // Cabecera solo con el nombre (el logotipo viejo se eliminó: el autor
  // pidió que no llevara emblema) y pie con la nota legal, solo en papel.
  await expect(page.locator('.sl-report__printHead')).toBeVisible()
  await expect(page.locator('.sl-report__printFoot')).toBeVisible()
  await expect(page.locator('.sl-report__printHead')).toContainText('SwingLab Tennis')
  await expect(page.locator('.sl-report__printHead svg')).toHaveCount(0)

  // Los botones no van al papel, pero las gráficas sí.
  await expect(page.locator('.sl-report__actions')).toBeHidden()
  await expect(page.locator('.sl-qr__buttons')).toBeHidden()
  await expect(page.locator('.sl-mass__bar')).toBeVisible()
  await expect(page.locator('.sl-range').first()).toBeVisible()
  await expect(page.locator('.sl-qr__img')).toBeVisible()

  // Los colores de las barras se mantienen en el PDF.
  const adjust = await page.evaluate(
    () => getComputedStyle(document.querySelector('.sl-report')!).printColorAdjust,
  )
  expect(adjust).toBe('exact')

  // Nada de scroll horizontal en papel.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
