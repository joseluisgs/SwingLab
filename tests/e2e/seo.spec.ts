import { expect, test } from '@playwright/test'

/**
 * SEO por ruta (index.html + App.vue): el canonical sigue a la página actual
 * y las utilitarias (Configuración, 404) se sirven con `noindex` para no
 * competir en el buscador. El host del test es el del servidor de preview, así
 * que se compara contra el origin real de la página, no contra el de prod.
 */
test('SEO · el canonical sigue a la ruta y Configuración es noindex', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  const origin = new URL(page.url()).origin
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${origin}/`)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow')

  await page.goto('/fisica', { waitUntil: 'networkidle' })
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${origin}/fisica`)

  await page.goto('/configuracion', { waitUntil: 'networkidle' })
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
})
