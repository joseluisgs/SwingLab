import { expect, test } from '@playwright/test'

/**
 * H · Ayuda (18/12/2026, encargo del autor): entrada en el menú antes de
 * «Acerca de», pestañas centradas —una por sección— y acordeón con lo que
 * hay y lo que se puede hacer, con la de «Mi cuenta» y todo lo que
 * ofrece. Solo español (sin traducciones, decisión del autor).
 *
 * Secciones de la ayuda (decisión del autor): Personalización, Igualación,
 * Análisis, Experimentación, Configuración y Mi cuenta — Aprendizaje,
 * Física, Advertencias y Acerca de se quedaron fuera por no aportar.
 */

/** En móvil y tablet la navegación va en el cajón; devuelve sus enlaces. */
async function enlacesDeMenu(page: import('@playwright/test').Page) {
  // esperar a que Vue monte la cabecera (recién cargado puede no existir
  // ni el menú ni el burger y el test entraba por el ramal equivocado)
  await page.waitForFunction(() => {
    const visible = (sel: string): boolean => {
      const el = document.querySelector(sel)
      return !!el && el.getClientRects().length > 0
    }
    return visible('.sl-nav__link') || visible('.sl-burger')
  })
  const lineales = page.locator('.sl-nav__link')
  const visibles = (await lineales.count()) > 0 && (await lineales.first().isVisible())
  if (visibles) return lineales
  await page.getByRole('button', { name: 'Navegación principal' }).click()
  return page.locator('.sl-drawer__link')
}

test('H · la Ayuda está en el menú, antes de «Acerca de»', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const enlaces = await enlacesDeMenu(page)
  const textos = (await enlaces.allTextContents()).map((s) => s.trim())
  const iAyuda = textos.findIndex((s) => s === 'Ayuda')
  const iAcerca = textos.findIndex((s) => s === 'Acerca de')
  expect(iAyuda).toBeGreaterThanOrEqual(0)
  expect(iAcerca).toBeGreaterThanOrEqual(0)
  expect(iAyuda).toBeLessThan(iAcerca)

  await enlaces.filter({ hasText: 'Ayuda' }).first().click()
  await expect(page).toHaveURL(/\/ayuda$/)
  await expect(page.locator('main h1')).toHaveText('Ayuda')
})

test('H · pestañas centradas con acordeón: una por sección, uno abierto a la vez', async ({
  page,
}) => {
  await page.goto('/ayuda', { waitUntil: 'domcontentloaded' })

  // las6 pestañas decididas por el autor
  const pestanas = page.locator('.sl-help__tabs .sl-tab')
  await expect(pestanas).toHaveCount(6)
  await expect(pestanas.filter({ hasText: 'Mi cuenta' })).toHaveCount(1)
  await expect(pestanas.filter({ hasText: 'Física' })).toHaveCount(0)
  await expect(pestanas.first()).toHaveAttribute('aria-selected', 'true')

  // la pestaña activa (Personalización) muestra su acordeón con la primera
  // entrada abierta y texto denso
  await expect(page.locator('[data-testid="help-body"]')).toHaveCount(1)
  const primera = page.locator('[data-testid="help-item-flujos"]')
  await expect(primera).toHaveAttribute('aria-expanded', 'true')
  await expect(primera).toContainText('Dos flujos')
  const texto = (await page.locator('[data-testid="help-body"]').textContent()) ?? ''
  expect(texto).toContain('En la pestaña Directa partes de tu raqueta')
  expect(texto.length).toBeGreaterThan(150)

  // abrir otra entrada cierra la anterior (uno abierto a la vez)
  await page.locator('[data-testid="help-item-inversa"]').click()
  await expect(page.locator('[data-testid="help-body"]')).toHaveCount(1)
  await expect(page.locator('[data-testid="help-body"]')).toContainText('receta')
  await expect(primera).toHaveAttribute('aria-expanded', 'false')

  // la pestaña de Mi cuenta, con todo lo que hay
  await page.locator('[data-testid="help-tab-cuenta"]').click()
  await expect(page.locator('[data-testid="help-tab-cuenta"]')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  const cuentas = ['entrar', 'secciones', 'acciones', 'orden', 'copia']
  for (const item of cuentas) {
    await expect(page.locator(`[data-testid="help-item-${item}"]`)).toHaveCount(1)
  }
  // al entrar en la pestaña queda abierta la primera entrada…
  await expect(page.locator('[data-testid="help-item-entrar"]')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  // …y «Acciones de cada fila» abre con lo que hace cada botón
  await page.locator('[data-testid="help-item-acciones"]').click()
  await expect(page.locator('[data-testid="help-body"]')).toHaveCount(1)
  await expect(page.locator('[data-testid="help-body"]')).toContainText('Descargar PDF')
})

test('H · cada pestaña enseña su acordeón con contenido', async ({ page }) => {
  await page.goto('/ayuda', { waitUntil: 'domcontentloaded' })
  const secciones = ['igualacion', 'analisis', 'experimentacion', 'configuracion']
  for (const id of secciones) {
    const tab = page.locator(`[data-testid="help-tab-${id}"]`)
    await expect(tab).toHaveCount(1)
    await tab.click()
    await expect(page.locator('.sl-help__item')).not.toHaveCount(0)
    await expect(page.locator('[data-testid="help-body"]')).toHaveCount(1)
    const cuerpo = (await page.locator('[data-testid="help-body"]').textContent()) ?? ''
    expect(cuerpo.trim().length).toBeGreaterThan(40)
  }
})

test('H · sin errores de consola al recorrer la ayuda', async ({ page }) => {
  const errores: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push(m.text())
  })
  page.on('pageerror', (e) => errores.push(String(e)))
  await page.goto('/ayuda', { waitUntil: 'networkidle' })
  await page.locator('[data-testid="help-tab-configuracion"]').click()
  await page.locator('[data-testid="help-item-copia"]').click()
  await expect(page.locator('[data-testid="help-body"]')).toContainText('Borrar todo')
  expect(errores).toEqual([])
})
