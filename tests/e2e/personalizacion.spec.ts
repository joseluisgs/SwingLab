import { expect, test, type Page } from '@playwright/test'

/**
 * P · Personalización · pestaña Directa (especificación del autor,
 * 14-15/12/2026): UNA sola pantalla de seis bloques apilados —identidad,
 * datos, pesos, qué cambia, recetas, guardar— sin pestañas internas, con
 * el estado compartido con la futura Inversa (`useCustomizationStore`).
 *
 * El catálogo se intercepta (fixture de 1 ficha), igual que en
 * `experiment.spec.ts`: el buscador no depende de la red de racqix.com.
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
  await page.goto('/personalizacion', { waitUntil: 'domcontentloaded' })
  await page.waitForLoadState('networkidle')
}

const pesos = (page: Page) => page.locator('.sl-exp__list .sl-exp__item:not(.sl-exp__item--clear)')

test('P · la Directa es una pantalla de seis bloques, sin pestañas internas', async ({ page }) => {
  await preparar(page)

  await expect(page.locator('main h1')).toHaveText('Personalización')
  await expect(page.getByRole('tab', { name: 'Directa', selected: true })).toBeVisible()

  // el recorrido numerado 1 → 5 (las recetas se han ido a Experimentación)
  await expect(page.locator('.sl-direct__num')).toHaveCount(5)
  for (const titulo of [
    'Tu raqueta',
    'Tus datos',
    'Lo que le pones',
    'Lo que cambia',
    'Guardar y compartir',
  ]) {
    await expect(page.getByRole('heading', { level: 2, name: titulo })).toBeVisible()
  }
  // sin bloque de recetas: eso vive en Experimentación (autor, 15/12/2026)
  await expect(page.getByRole('heading', { level: 2, name: 'Recetas' })).toHaveCount(0)

  // sin pesos todavía, el bloque «Lo que cambia» lo dice de frente
  await expect(page.getByText(/Todavía no has puesto nada/)).toBeVisible()
  await expect(page.locator('.sl-duo')).toHaveCount(0)
})

test('P · mover los plomos analiza el cambio: ficha antes → después y veredicto', async ({
  page,
}) => {
  await preparar(page)

  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(1)

  // lo que le pones: total añadido y número de colocaciones
  await expect(page.locator('.sl-direct__total')).toContainText('Has añadido 2,0 g en total')
  await expect(page.locator('.sl-direct__total')).toContainText('1 colocación')

  // lo que cambia: veredicto en palabras + ficha antes → después con Δ
  await expect(page.locator('.sl-direct__summaryItem')).not.toHaveCount(0)
  await expect(page.locator('.sl-duo__row--head')).toContainText('Antes')
  await expect(page.locator('.sl-duo__row--head')).toContainText('Después')
  // siete magnitudes (peso, balance, SW, TW, CoP, nodo, MGR/I)
  await expect(page.locator('.sl-duo__row:not(.sl-duo__row--head)')).toHaveCount(7)
  // el peso sube: Δ en naranja (manda lo que has añadido)
  await expect(page.locator('.sl-duo__delta.is-up').first()).toContainText('+2,0')

  // MGR/I de los dos lados y el diagrama con las bolas
  await expect(page.locator('.sl-mgr')).toBeVisible()
  await expect(page.locator('.sl-direct__bars .sl-range')).not.toHaveCount(0)
})

test('P · «Comparar A/B» abre la comparativa con esta configuración en el lado A', async ({
  page,
}) => {
  await preparar(page)
  await page.locator('button:has-text("Añadir peso")').click()

  await page.locator('button:has-text("Comparar A/B")').click()

  await expect(page).toHaveURL(/\/experimentacion\?c=/)
  await expect(page.locator('main h1')).toHaveText('Experimentación')
})

test('P · el QR de «Guardar y compartir» abre ESTA pantalla (?e=)', async ({ page }) => {
  await preparar(page)
  await page.locator('button:has-text("Añadir peso")').click()

  const qr = page.locator('.sl-qr__img')
  await expect(qr).toBeVisible()
  await expect(qr).toHaveAttribute('data-url', /\/personalizacion\?e=/)

  // y se puede guardar con nombre, como en Experimentación
  await expect(page.locator('input[type="text"]').last()).toBeVisible()
})

test('P · cambiar a Inversa y volver no pierde lo montado (estado compartido)', async ({
  page,
}) => {
  await preparar(page)
  await page.locator('button:has-text("Añadir peso")').click()
  await expect(pesos(page)).toHaveCount(1)

  // la Inversa es ya una pantalla real (3 bloques: tengo · quiero · soluciones)
  await page.getByRole('tab', { name: 'Inversa' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Personalización' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Lo que tengo' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Lo que quiero' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Soluciones' })).toBeVisible()
  await expect(page.locator('.sl-inv')).toBeVisible()
  await expect(page.locator('.sl-direct')).toBeHidden()

  // al volver, la escena sigue donde estaba (v-show, no v-if)
  await page.getByRole('tab', { name: 'Directa' }).click()
  await expect(pesos(page)).toHaveCount(1)
  await expect(page.locator('.sl-duo')).toBeVisible()
})

test('P · la Inversa convierte objetivo en receta y la aplica en la Directa', async ({ page }) => {
  await preparar(page)
  await page.getByRole('tab', { name: 'Inversa' }).click()

  // sin objetivo, el formulario no se inventa nada
  await page.getByRole('button', { name: 'Buscar soluciones' }).click()
  await expect(page.getByText('Marca al menos un objetivo')).toBeVisible()
  await expect(page.locator('.sl-inv__sol')).toHaveCount(0)

  // pide un swingweight 8 puntos por encima del actual (el «actual» sale
  // del placeholder de cada campo)
  const swInput = page.getByLabel('Swingweight final')
  const actual = Number((await swInput.getAttribute('placeholder'))!.replace(',', '.'))
  await swInput.fill(String(actual + 8))
  await page.getByRole('button', { name: 'Buscar soluciones' }).click()

  // solución con su checklist, su worksheet (la MISMA tabla que la Directa)
  // y su dibujo con las bolas
  const sol = page.locator('.sl-inv__sol').first()
  await expect(sol).toBeVisible()
  await expect(sol.locator('.sl-badge')).toContainText(/Cumple todo|Parcial/)
  await expect(sol.locator('.sl-inv__checkRow')).not.toHaveCount(0)
  await expect(sol.locator('.sl-duo')).toBeVisible()
  await expect(sol.locator('.sl-diagram__svg')).toBeVisible()
  await expect(sol.getByRole('button', { name: 'Aplicar esta receta' })).toBeVisible()

  // «Aplicar» escribe en la máquina compartida y salta a la Directa
  await sol.getByRole('button', { name: 'Aplicar esta receta' }).click()
  await expect(page).toHaveURL(/\/personalizacion$/)
  await expect(page.locator('.sl-direct')).toBeVisible()
  // la ficha de la Directa (la de la Inversa queda oculta con v-show)
  await expect(page.locator('.sl-direct .sl-duo')).toBeVisible()
  // la receta tiene al menos una colocación
  await expect(pesos(page)).not.toHaveCount(0)
})

test('P · la búsqueda de la Inversa se guarda y se recupera al recargar', async ({ page }) => {
  await preparar(page)
  await page.getByRole('tab', { name: 'Inversa' }).click()

  const swInput = page.getByLabel('Swingweight final')
  const actual = Number((await swInput.getAttribute('placeholder'))!.replace(',', '.'))
  await swInput.fill(String(actual + 8))
  await page.getByRole('button', { name: 'Buscar soluciones' }).click()

  const soluciones = page.locator('.sl-inv__sol')
  await expect(soluciones.first()).toBeVisible()
  const vistas = await soluciones.count()

  // la escena no cambia al recargar → la búsqueda vuelve sola, con su aviso
  await page.reload({ waitUntil: 'networkidle' })
  await expect(
    page.getByText('Búsqueda recuperada: tus objetivos y soluciones anteriores.'),
  ).toBeVisible()
  await expect(soluciones).toHaveCount(vistas)
  await expect(page.getByRole('button', { name: 'Recuperar tu última búsqueda' })).toHaveCount(0)

  // y la copia de seguridad la incluye (es una clave más de localStorage)
  const enCopia = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('swinglab.')),
  )
  expect(enCopia).toContain('swinglab.inverse.last')
})
