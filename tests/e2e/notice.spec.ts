import { expect, test } from '@playwright/test'

/**
 * Estos tests necesitan el aviso SIN aceptar: anulamos el `storageState`
 * global (que lo da por aceptado) para simular una primera visita real.
 */
test.use({ storageState: { cookies: [], origins: [] } })

/** Cierra el aviso de primera visita si está abierto. */
async function dismissNotice(page: import('@playwright/test').Page): Promise<void> {
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible().catch(() => false)) {
    await dialog.getByRole('button', { name: 'Entendido' }).click()
    await expect(dialog).toBeHidden()
  }
}

test('Aviso de primera visita: aparece una sola vez (D21)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  const dialog = page.getByRole('dialog')
  await expect(dialog, 'el aviso debe mostrarse en la primera visita').toBeVisible()
  await expect(dialog).toContainText('Antes de empezar')
  await expect(dialog).toContainText('orientativos')

  await dialog.getByRole('button', { name: 'Entendido' }).click()
  await expect(dialog).toBeHidden()

  // Persiste: no vuelve a aparecer tras recargar
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByRole('dialog')).toBeHidden()

  // …ni al navegar
  await page.goto('/fisica', { waitUntil: 'networkidle' })
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('Aviso: «Ver advertencias completas» lleva a la página', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  await page.getByRole('dialog').getByRole('link', { name: 'Ver advertencias completas' }).click()

  await expect(page).toHaveURL(/\/advertencias$/)
  await expect(page.locator('.sl-disclaimer__block')).toHaveCount(5)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Advertencias')
})

test('Advertencias: los 5 bloques del doc 10 con su contenido', async ({ page }) => {
  await page.goto('/advertencias', { waitUntil: 'networkidle' })
  await dismissNotice(page)

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Advertencias')
  await expect(page.locator('.sl-disclaimer__block')).toHaveCount(5)

  const body = await page.locator('main').innerText()
  for (const frag of [
    'Las medidas son orientativas',
    'No sustituyen a equipos profesionales',
    'Objetivo: experimentar y aprender',
    'Seguridad y responsabilidad',
    'Sin datos, sin garantías',
  ]) {
    expect(body, `falta el bloque «${frag}»`).toContain(frag)
  }
})
