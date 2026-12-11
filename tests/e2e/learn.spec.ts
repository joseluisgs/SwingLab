import { expect, test } from '@playwright/test'

test('Aprendizaje: 12 fichas, cada una enlaza a Física', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aprendizaje')
  await expect(page.locator('.sl-ficha')).toHaveCount(12)
  await expect(page.locator('.sl-ficha__link')).toHaveCount(12)

  const hrefs = await page
    .locator('.sl-ficha__link')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  expect(hrefs).toEqual(Array(12).fill('/fisica'))

  // Tres observaciones: la cuarta se quitó (el autor no la entendía)
  await expect(page.locator('.sl-learn__cross li')).toHaveCount(3)

  // Laboratorio: 6 experimentos, cada uno con su pregunta y su gráfico
  await expect(page.locator('.sl-exp')).toHaveCount(6)
  await expect(page.locator('.sl-exp__q')).toHaveCount(6)
  await expect(page.locator('.sl-exp__a')).toHaveCount(6)
  // los ejes conservan su subtítulo
  await expect(page.locator('.sl-exp__sub')).toHaveCount(2)

  // el título cuenta los experimentos desde el array, nunca un número fijo
  await expect(page.getByRole('heading', { level: 2 }).nth(1)).toHaveText(
    'Laboratorio · 6 experimentos',
  )

  // pestañas de sección: la misma píldora que los tabs del laboratorio
  const tabs = page.locator('.sl-learn__nav .sl-tab')
  await expect(tabs).toHaveCount(2)
  await expect(tabs.nth(0)).toHaveText('Conceptos')
  await expect(tabs.nth(1)).toHaveText('Laboratorios')
  await tabs.nth(1).click()
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 3000 })
    .toBeGreaterThan(200)
  await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'true')
  // la cabecera de la sección aterriza POR DEBAJO de las barras pegajosas
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const h = document.getElementById('laboratorios')!.querySelector('h2')!
          const nav = document.querySelector('.sl-learn__nav')!
          return h.getBoundingClientRect().top - nav.getBoundingClientRect().bottom
        }),
      { timeout: 3000 },
    )
    .toBeGreaterThanOrEqual(0)

  // VUELTA a «conceptos»: la pestaña tiene que seguir el scroll. Regresión:
  // con el IntersectionObserver no lo hacía en móvil, porque la sección de
  // conceptos es tan alta que no salía de la banda de observación.
  const yLabs = await page.evaluate(() => window.scrollY)
  await tabs.nth(0).click()
  await expect(tabs.nth(0)).toHaveAttribute('aria-current', 'true', { timeout: 3000 })
  await expect(tabs.nth(1)).not.toHaveAttribute('aria-current')
  // sube, y su cabecera queda visible por debajo de las barras pegajosas
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 3000 })
    .toBeLessThan(yLabs)
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const h = document.getElementById('conceptos')!.querySelector('h2')!
          const nav = document.querySelector('.sl-learn__nav')!
          return h.getBoundingClientRect().top - nav.getBoundingClientRect().bottom
        }),
      { timeout: 3000 },
    )
    .toBeGreaterThanOrEqual(0)
})

/**
 * El experimento 1 es el montaje: la ficha de fábrica no es lo que se lleva
 * a la pista, y el antivibrador no puede ir sin cuerdas.
 */
test('Aprendizaje: BuildLab monta la raqueta y el antivibrador cae sin cuerdas', async ({
  page,
}) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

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
  // pero el overgrip se queda: 306 g = 300 + 6 (sin las 18 ni las 3)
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
  // 5 lecturas en una sola fila: las 3 de la ficha + las 2 que la ficha no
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
