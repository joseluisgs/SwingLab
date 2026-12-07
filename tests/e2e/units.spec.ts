import { expect, test } from '@playwright/test'

/**
 * Los textos con unidades deben seguir el sistema elegido en Configuración (D18):
 * a quién le sirve «3 pulgadas» si nunca usa el sistema imperial, y al revés.
 */
test('El texto cambia de sistema de unidades (métrico ↔ imperial)', async ({ page }) => {
  // --- por defecto: métrico ---
  await page.goto('/advertencias', { waitUntil: 'networkidle' })
  await expect(page.locator('main')).toContainText('7,6 cm')
  await expect(page.locator('main')).not.toContainText('3 pulgadas')

  // --- cambiamos a imperial ---
  await page.goto('/configuracion', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Imperial' }).click()

  await page.goto('/advertencias', { waitUntil: 'networkidle' })
  await expect(page.locator('main')).toContainText('3 pulgadas')
  await expect(page.locator('main')).not.toContainText('7,6 cm')

  // Física: el banner de unidades
  await page.goto('/fisica', { waitUntil: 'networkidle' })
  await expect(page.locator('.sl-physics__units')).toContainText('Unidades imperiales')
  await expect(page.locator('.sl-physics__units')).toContainText('onzas')

  // Nota: antes se comprobaba también aquí el texto de «Igualación», que era
  // el único de `sections.*` con unidades (±1 g ↔ ±0,04 oz). Se quitó con el
  // texto nuevo del autor, que no lleva unidades; la conmutación métrico ↔
  // imperial sigue cubierta arriba con /advertencias y /fisica.
})

test('Vuelta al métrico recupera los textos originales', async ({ page }) => {
  await page.goto('/configuracion', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Imperial' }).click()
  await page.getByRole('button', { name: 'Métrico' }).click()

  await page.goto('/fisica', { waitUntil: 'networkidle' })
  await expect(page.locator('.sl-physics__units')).toContainText('Unidades métricas')
  await expect(page.locator('.sl-physics__units')).toContainText('gramos')

  // Ídem que en el test anterior: /igualacion ya no tiene unidades que
  // recuperar, así que la vuelta se comprueba en /fisica.
})
