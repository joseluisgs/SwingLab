import { expect, test } from '@playwright/test'

test('Aprendizaje: 9 fichas, cada una enlaza a Física', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aprendizaje')
  await expect(page.locator('.sl-ficha')).toHaveCount(9)
  await expect(page.locator('.sl-ficha__link')).toHaveCount(9)

  const hrefs = await page
    .locator('.sl-ficha__link')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  expect(hrefs).toEqual(Array(9).fill('/fisica'))

  await expect(page.locator('.sl-learn__cross li')).toHaveCount(4)

  // Laboratorio: 5 experimentos, cada uno con su pregunta y su gráfico
  await expect(page.locator('.sl-exp')).toHaveCount(5)
  await expect(page.locator('.sl-exp__q')).toHaveCount(5)
  await expect(page.locator('.sl-exp__a')).toHaveCount(5)
  // los ejes conservan su subtítulo y sus textos de apoyo
  await expect(page.locator('.sl-exp__sub')).toHaveCount(2)
  await expect(page.locator('.sl-exp__extra p')).toHaveCount(5)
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

  const readouts = async () =>
    page.locator('.sl-lab__stat').evaluateAll((els) =>
      els.map((e) => ({
        k: e.querySelector('.sl-lab__k')?.textContent?.trim(),
        v: e.querySelector('.sl-lab__v')?.textContent?.trim(),
      })),
    )

  const a = await readouts()
  expect(a.map((s) => s.k)).toEqual(['Peso', 'Balance', 'Swingweight'])
  const weightA = a[0]?.v
  const balanceA = a[1]?.v
  const swA = num(a[2]?.v)

  await page.locator('.sl-lab__btn').nth(1).click()
  await expect
    .poll(async () => num((await readouts())[2]?.v), { timeout: 3000 })
    .toBeGreaterThan(swA)

  const b = await readouts()
  // peso y balance idénticos…
  expect(b[0]?.v, 'peso idéntico entre repartos').toBe(weightA)
  expect(b[1]?.v, 'balance idéntico entre repartos').toBe(balanceA)
  // …y el SW no
  expect(num(b[2]?.v) - swA, 'diferencia de SW').toBeGreaterThan(8)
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
