import { expect, test } from '@playwright/test'

/**
 * Calibración de la máquina (tarea 5): se calibra en Configuración, el
 * cuadrito aparece en las vistas con su interruptor único y los
 * cálculos cambian al activarlo o desactivarlo.
 */

/** Rellena el formulario manual y pulsa «Añadir raqueta». */
async function add(
  page: import('@playwright/test').Page,
  name: string,
  weight: string,
  balance: string,
  sw: string,
): Promise<void> {
  const form = page.locator('form.sl-mch__form')
  await form.getByLabel('Marca y modelo').fill(name)
  await form.getByLabel('Peso (g)').fill(weight)
  await form.getByLabel('Balance (cm)').fill(balance)
  await form.getByLabel('Swingweight (kg·cm²)').fill(sw)
  await page.getByRole('button', { name: 'Añadir raqueta' }).click()
}

test('C1 · sin calibrar se usa el modelo teórico; calibrado cambia los cálculos', async ({
  page,
}) => {
  // 1 · sin calibrar: el aviso dice qué se usa y dónde calibrar
  await page.goto('/igualacion', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('cal-notice')).toContainText(
    'Sin calibrar: se usa el modelo teórico',
  )
  await page.getByTestId('cal-notice-go').click()
  await expect(page).toHaveURL(/\/configuracion/)
  await page.getByRole('tab', { name: 'Calibración' }).click()

  // 2 · la raqueta y la prueba de 10 g a las 12 (posición vacía = L − 1,5)
  await page.getByTestId('cal-w0').fill('300')
  await page.getByTestId('cal-b0').fill('32')
  await page.getByTestId('cal-sw0').fill('300')
  await page.getByTestId('cal-w1').fill('310')
  await page.getByTestId('cal-b1').fill('33.16')
  await page.getByTestId('cal-sw1').fill('330')
  await page.getByTestId('cal-save').click()

  // 3 · la tabla: teórico, real y el factor de esta máquina (×0,92 en SW)
  const tabla = page.getByTestId('cal-table')
  await expect(tabla).toBeVisible()
  await expect(tabla).toContainText('32,49')
  await expect(tabla).toContainText('×0,92')

  // 4 · el interruptor único: activado en Configuración…
  await page.getByTestId('cal-apply').locator('input').check()

  // 5 · …se ve activado en Igualación
  await page.goto('/igualacion', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('cal-notice')).toContainText('activada')

  // 6 · y los cálculos cambian al desactivarlo desde otra vista
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')
  await page.getByRole('button', { name: 'Con plan' }).click()
  await expect(page.getByRole('heading', { name: 'Plan A' })).toBeVisible()

  const plan = page.locator('.sl-mch__plan').first()
  const texto = async () => (await plan.innerText()).replace(/\s+/g, ' ')
  const conCalibracion = await texto()

  await page.getByTestId('cal-notice-toggle').uncheck()
  await expect(page.getByTestId('cal-notice')).toContainText('desactivada')
  await expect.poll(texto).not.toBe(conCalibracion)

  // volver a activar devuelve los números calibrados
  await page.getByTestId('cal-notice-toggle').check()
  await expect.poll(texto).toBe(conCalibracion)
})
