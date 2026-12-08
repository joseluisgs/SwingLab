import { expect, test } from '@playwright/test'

/** Textos que SOLO existen en español y no deben sobrevivir tras cambiar a EN. */
const RESIDUOS_ES = [
  'Configuración',
  'Advertencias',
  'Acerca de',
  'Aprendizaje',
  'Personalización',
  'Componentes',
  'Igualación',
  'Análisis',
]

/**
 * E7 · i18n en vivo: es → en sin recargar, y cero textos en español residuales
 * (doc 08 §4.3, D1).
 */
test('E7 · cambia a inglés en vivo sin recargar', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  await expect(page.locator('html')).toHaveAttribute('lang', 'es-ES')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('física de tu raqueta')

  // El botón alterna ES ↔ EN; empieza en ES, así que el primer clic va a EN.
  await page.getByRole('button', { name: /idioma|language/i }).click()

  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('physics of your racquet')

  // En móvil la navegación vive dentro del cajón (cerrado), así que comprobamos
  // una vista donde los textos sí están renderizados: Configuración.
  await page.goto('/configuracion', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')

  const body = await page.locator('body').innerText()
  for (const texto of RESIDUOS_ES) {
    expect(body, `residuo en español: «${texto}»`).not.toContain(texto)
  }
  expect(body).toContain('Theme')
  expect(body).toContain('Units')
})

test('E7 · la preferencia de idioma persiste tras recargar', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })

  await page.getByRole('button', { name: /idioma|language/i }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('physics of your racquet')
})
