import { expect, test } from '@playwright/test'

test('Aprendizaje: 7 fichas, cada una enlaza a Física', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aprendizaje')
  await expect(page.locator('.sl-ficha')).toHaveCount(7)
  await expect(page.locator('.sl-ficha__link')).toHaveCount(7)

  const hrefs = await page
    .locator('.sl-ficha__link')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  expect(hrefs).toEqual(Array(7).fill('/fisica'))

  await expect(page.locator('.sl-learn__cross li')).toHaveCount(4)
  await expect(page.locator('.sl-axis')).toHaveCount(2)
})

/**
 * La demostración central: dos repartos con el MISMO peso y el MISMO balance
 * y un swingweight distinto (doc 14 §2.1 A).
 */
test('Aprendizaje: mismo peso y balance con SW distinto', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })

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
  const swA = Number(a[2]?.v)

  await page.locator('.sl-lab__btn').nth(1).click()
  await expect
    .poll(async () => Number((await readouts())[2]?.v), { timeout: 3000 })
    .toBeGreaterThan(swA)

  const b = await readouts()
  // peso y balance idénticos…
  expect(b[0]?.v, 'peso idéntico entre repartos').toBe(weightA)
  expect(b[1]?.v, 'balance idéntico entre repartos').toBe(balanceA)
  // …y el SW no
  expect(Number(b[2]?.v) - swA, 'diferencia de SW').toBeGreaterThan(8)
})

test('Aprendizaje: sin scroll horizontal', async ({ page }) => {
  await page.goto('/aprendizaje', { waitUntil: 'networkidle' })
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
