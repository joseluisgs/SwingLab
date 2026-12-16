import { expect, test } from '@playwright/test'

/**
 * Matching de set — la pantalla de `/igualacion` (fase B, doc 23 §7).
 *
 * Se monta un lote de dos raquetas a mano (el buscador depende del
 * catálogo en línea) y se comprueba lo esencial: la ley de mínimos, el
 * recálculo al excluir y los planes en el modo continuo.
 */

/** Rellena el formulario manual y pulsa «Añadir raqueta». */
async function add(
  page: import('@playwright/test').Page,
  name: string,
  weight: string,
  balance: string,
  sw: string,
): Promise<void> {
  // solo el formulario de la ficha: en la tarjeta 2 hay otro «Peso (g)»
  // y otro «Balance (cm)», los del estudio de dos parámetros (E1)
  const form = page.locator('form.sl-mch__form')
  await form.getByLabel('Marca y modelo').fill(name)
  await form.getByLabel('Peso (g)').fill(weight)
  await form.getByLabel('Balance (cm)').fill(balance)
  await form.getByLabel('Swingweight (kg·cm²)').fill(sw)
  await page.getByRole('button', { name: 'Añadir raqueta' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/igualacion', { waitUntil: 'networkidle' })
})

test('M1 · con dos raquetas sale la ley de mínimos y lo que le falta a cada una', async ({
  page,
}) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await expect(page.getByRole('heading', { name: '1 · El lote' })).toBeVisible()
  await expect(page.getByText('Raqueta A').first()).toBeVisible()
  await expect(page.getByText('Raqueta B').first()).toBeVisible()

  // la ley de mínimos: el peso al que hay que igualar el lote
  const wStar = page.getByText('Peso común (ley de mínimos)')
  await expect(wStar).toBeVisible()
  const bloque = page.locator('.sl-mch__stat', { has: wStar })
  const valor = await bloque.locator('.sl-mch__big').innerText()
  expect(Number(valor.replace(/[^\d,]/g, '').replace(',', '.'))).toBeGreaterThanOrEqual(300)

  // en modo «solo objetivo» cada raqueta recibe su masa
  await expect(page.getByText('Masa que le falta a cada raqueta')).toBeVisible()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)
})

test('M1 · excluir una raqueta recalcula al vuelo', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)

  await page.getByRole('checkbox').first().uncheck()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(1)

  // «restaurar todas» vuelve a meterla en el cálculo
  await page.getByRole('button', { name: 'Incluir todas' }).click()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)
})

test('M3 · el modo continuo muestra los planes con antes y después', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await page.getByRole('button', { name: 'Con plan' }).click()

  await expect(page.getByRole('heading', { name: 'Plan A' })).toBeVisible()
  await expect(page.getByText('Antes', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Después', { exact: true }).first()).toBeVisible()
  // cada pieza indica su zona y su masa
  await expect(page.locator('.sl-mch__adds li').first()).toBeVisible()
})

test('el lote y la configuración quedan guardados en la copia de seguridad', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')

  const guardado = await page.evaluate(() => localStorage.getItem('swinglab.matching.last'))
  expect(guardado).toContain('Raqueta A')

  // al recargar, el lote sigue ahí
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByText('Raqueta A').first()).toBeVisible()
})
