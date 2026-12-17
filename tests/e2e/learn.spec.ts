import { expect, test } from '@playwright/test'

test('Aprendizaje: cuatro pestañas que cargan su pantalla', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aprendizaje')

  // las cuatro pestañas, en el orden pedido por el autor (17/12/2026)
  const tabs = page.locator('.sl-learn__nav .sl-tab')
  await expect(tabs).toHaveCount(4)
  await expect(tabs.nth(0)).toHaveText('Raquetas')
  await expect(tabs.nth(1)).toHaveText('Cordajes')
  await expect(tabs.nth(2)).toHaveText('Laboratorios')
  await expect(tabs.nth(3)).toHaveText('Observaciones')

  // Raquetas (por defecto):12 fichas, cada una enlaza a Física
  await expect(page.locator('.sl-ficha')).toHaveCount(12)
  await expect(page.locator('.sl-ficha__link')).toHaveCount(12)
  const hrefs = await page
    .locator('.sl-ficha__link')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  expect(hrefs).toEqual(Array(12).fill('/fisica'))

  // Cordajes:8 fichas (par, la rejilla es de2 columnas) y su entradilla
  await tabs.nth(1).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Cordajes')
  await expect(page.locator('.sl-ficha')).toHaveCount(8)
  await expect(page.getByText('Cómo se lee una ficha de cuerda')).toBeVisible()
  await expect(page.locator('.sl-ficha__link')).toHaveCount(8)

  // Observaciones:6 en numeración continua, las de cordajes van del4 al6
  await tabs.nth(3).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Observaciones clave')
  await expect(page.locator('.sl-learn__cross li')).toHaveCount(6)
  await expect(page.locator('.sl-learn__crossNum')).toHaveText(['1', '2', '3', '4', '5', '6'])
  await expect(page.getByText(/fricción de superficie y vuelta elástica/)).toBeVisible()
  await expect(page.getByText(/20 kg con 10 % son 18 kg/)).toBeVisible()
  await expect(page.getByText(/muere con el tiempo, no con rotura/)).toBeVisible()

  // Laboratorios:6 experimentos, cada uno con su pregunta y su gráfico
  await tabs.nth(2).click()
  await expect(page.locator('.sl-exp')).toHaveCount(6)
  await expect(page.locator('.sl-exp__q')).toHaveCount(6)
  await expect(page.locator('.sl-exp__a')).toHaveCount(6)
  // los ejes conservan su subtítulo
  await expect(page.locator('.sl-exp__sub')).toHaveCount(2)
  // el título cuenta los experimentos desde el array, nunca un número fijo
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Laboratorio · 6 experimentos')

  // la conmutación no se hace por scroll: el contenido cambia en el sitio
  const yAntes = await page.evaluate(() => window.scrollY)
  await tabs.nth(0).click()
  await expect(page.locator('.sl-ficha')).toHaveCount(12)
  const yDespues = await page.evaluate(() => window.scrollY)
  expect(Math.abs(yDespues - yAntes)).toBeLessThan(50)
})

/**
 * El experimento 1 es el montaje: la ficha de fábrica no es lo que se lleva
 * a la pista, y el antivibrador no puede ir sin cuerdas.
 */
test('Aprendizaje: BuildLab monta la raqueta y el antivibrador cae sin cuerdas', async ({
  page,
}) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })
  await page.locator('.sl-learn__nav .sl-tab').nth(2).click()

  const exp1 = page.locator('.sl-exp').first()
  const readout = (k: string) =>
    exp1.locator('.sl-stat', { hasText: k }).locator('.sl-stat__v').innerText()

  // arranca en fábrica, sin nada montado (con reintentos: si la página
  // carga bajo carga, la lectura puede llegar tarde)
  await expect.poll(() => readout('Peso'), { timeout: 3000 }).toContain('300')

  const boxes = exp1.locator('input[type=checkbox]')
  await expect(boxes).toHaveCount(3)
  // sin cuerdas, el antivibrador va bloqueado
  await expect(boxes.nth(2)).toBeDisabled()

  await boxes.nth(0).check() // cuerdas
  await expect(boxes.nth(2)).toBeEnabled()
  await boxes.nth(1).check() // overgrip
  await boxes.nth(2).check() // antivibrador
  await expect(boxes.nth(0)).toBeChecked()

  // montaje completo: 327 g (doc 09 §1)
  await expect.poll(() => readout('Peso'), { timeout: 3000 }).toContain('327')

  // desmarcar las cuerdas se lleva por delante al antivibrador,
  // pero el overgrip se queda: 306 g = 300 + 6 (sin las18 ni las3)
  await boxes.nth(0).uncheck()
  await expect(boxes.nth(2)).not.toBeChecked()
  await expect(boxes.nth(2)).toBeDisabled()
  await expect(boxes.nth(1)).toBeChecked()
  await expect.poll(() => readout('Peso'), { timeout: 3000 }).toContain('306')
})

/**
 * La demostración central: dos repartos con el MISMO peso y el MISMO balance
 * y un swingweight distinto (doc 14 §2.1 A).
 */
test('Aprendizaje: mismo peso y balance con SW distinto', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })
  await page.locator('.sl-learn__nav .sl-tab').nth(2).click()

  /** `Intl` formatea con coma en es-ES («301,7») y el valor lleva unidad
   *  («301,7 kg·cm²»): extraemos solo la cifra. */
  const num = (s?: string) => {
    const m = (s ?? '').match(/-?\d+(?:[.,]\d+)?/)
    return m ? Number(m[0].replace(',', '.')) : Number.NaN
  }

  /** Las lecturas viven en `.sl-readouts` desde G-3 (antes `.sl-lab__stat`) y
   *  están dentro del experimento, no en toda la página.
   *  El Exp 1 es ahora el BuildLab: la demostración del SW es la 2.ª. */
  const exp1 = page.locator('.sl-exp').nth(1)
  const readouts = async () =>
    exp1.locator('.sl-stat').evaluateAll((els) =>
      els.map((e) => ({
        k: e.querySelector('.sl-stat__k')?.textContent?.trim(),
        v: e.querySelector('.sl-stat__v')?.textContent?.trim(),
      })),
    )

  const a = await readouts()
  //5 lecturas en una sola fila: las3 de la ficha + las2 que la ficha no
  // cuenta (autor, 08/12/2026). La caja «Ficha» se quitó: era redundante.
  expect(a.map((s) => s.k)).toEqual([
    'Peso',
    'Balance',
    'Swingweight',
    'MGR/I',
    'Inercia de retroceso',
  ])
  const weightA = a[0]?.v
  const balanceA = a[1]?.v
  const swA = num(a[2]?.v)
  const mgrA = num(a[3]?.v)
  const rwA = num(a[4]?.v)

  // Los botones son tabs desde G-3d (SlTabs)
  await exp1.locator('[role=tab]').nth(1).click()
  await expect
    .poll(async () => num((await readouts())[2]?.v), { timeout: 3000 })
    .toBeGreaterThan(swA)

  // peso y balance idénticos… con reintentos: las lecturas pueden seguir
  // actualizándose justo después del cambio de pestaña
  await expect
    .poll(
      async () => {
        const tras = await readouts()
        return [tras[0]?.v, tras[1]?.v]
      },
      { timeout: 3000 },
    )
    .toEqual([weightA, balanceA])
  const b = await readouts()
  // …y el SW no
  expect(num(b[2]?.v) - swA, 'diferencia de SW').toBeGreaterThan(8)
  // …con lo que MGR/I y retroceso también se despegan, con la ficha igual
  expect(num(b[3]?.v), 'MGR/I distinto entre repartos').not.toBe(mgrA)
  expect(num(b[4]?.v) - rwA, 'retroceso distinto entre repartos').toBeGreaterThan(5)
})

test('Aprendizaje: sin scroll horizontal', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })
  const offenders = await page.evaluate(() => {
    const w = document.documentElement.clientWidth
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.right > w + 1 || r.left < -1
      })
      .slice(0, 8)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        cls: (el.getAttribute('class') ?? '').slice(0, 40),
        right: Math.round(el.getBoundingClientRect().right),
        width: Math.round(el.getBoundingClientRect().width),
      }))
  })
  expect(offenders, 'elementos que desbordan el ancho').toEqual([])
})
