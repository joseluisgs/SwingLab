import { expect, test } from '@playwright/test'

/**
 * Matching de set — la pantalla de `/igualacion` (fase B, doc 23 §7).
 *
 * Se monta un lote de dos raquetas a mano (el buscador depende del
 * catálogo en línea) y se comprueba lo esencial: la ley de mínimos, el
 * recálculo al excluir y los planes en el modo continuo.
 */

/** Rellena el formulario manual y pulsa «Añadir raqueta». */
async function add(
  page: import('@playwright/test').Page,
  name: string,
  weight: string,
  balance: string,
  sw: string,
): Promise<void> {
  // solo el formulario de la ficha: en la tarjeta 2 hay otro «Peso (g)»
  // y otro «Balance (cm)», los del estudio de dos parámetros (E1)
  const form = page.locator('form.sl-mch__form')
  await form.getByLabel('Marca y modelo').fill(name)
  await form.getByLabel('Peso (g)').fill(weight)
  await form.getByLabel('Balance (cm)').fill(balance)
  await form.getByLabel('Swingweight (kg·cm²)').fill(sw)
  await page.getByRole('button', { name: 'Añadir raqueta' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/igualacion', { waitUntil: 'networkidle' })
})

test('M1 · con dos raquetas sale la ley de mínimos y lo que le falta a cada una', async ({
  page,
}) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await expect(page.getByRole('heading', { name: '1 · El lote' })).toBeVisible()
  await expect(page.getByText('Raqueta A').first()).toBeVisible()
  await expect(page.getByText('Raqueta B').first()).toBeVisible()

  // la ley de mínimos: el peso al que hay que igualar el lote
  const wStar = page.getByText('Peso común (ley de mínimos)')
  await expect(wStar).toBeVisible()
  const bloque = page.locator('.sl-mch__stat', { has: wStar })
  const valor = await bloque.locator('.sl-mch__big').innerText()
  expect(Number(valor.replace(/[^\d,]/g, '').replace(',', '.'))).toBeGreaterThanOrEqual(300)

  // en modo «solo objetivo» cada raqueta recibe su masa (exact: la ayuda
  // visible del modo contiene una subcadena similar y casaba con dos)
  await expect(page.getByText('Masa que le falta a cada raqueta', { exact: true })).toBeVisible()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)
})

test('M1 · excluir una raqueta recalcula al vuelo', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)

  await page.getByRole('checkbox').first().uncheck()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(1)

  // «restaurar todas» vuelve a meterla en el cálculo
  await page.getByRole('button', { name: 'Incluir todas' }).click()
  await expect(page.locator('.sl-mch__needs li')).toHaveCount(2)
})

test('M3 · el modo continuo muestra los planes con antes y después', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')

  await page.getByRole('button', { name: 'Con plan' }).click()

  await expect(page.getByRole('heading', { name: 'Plan A' })).toBeVisible()
  await expect(page.getByText('Antes', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Después', { exact: true }).first()).toBeVisible()
  // cada pieza indica su zona y su masa
  await expect(page.locator('.sl-mch__adds li').first()).toBeVisible()
})

test('T5 · el combo presenta los planes por polarización y guarda la elección', async ({
  page,
}) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')
  await page.getByRole('button', { name: 'Con plan' }).click()

  // el combo arranca por polarización (lejanía al cuello)
  const combo = page.getByLabel('Ordenar los planes por')
  await expect(combo).toBeVisible()
  await expect(combo).toHaveValue('polar')

  // cada alternativa dice a qué distancia del cuello va su masa
  await expect(page.getByText(/cm del cuello/).first()).toBeVisible()
  const titulos = await page.locator('.sl-mch__planTitle').allInnerTexts()
  if (titulos.length > 1) {
    // con alternativas distintas, la primera es la más polarizada
    await expect(page.getByText('más polarizada').first()).toBeVisible()
  }

  // otra forma de presentar y recargar: la elección se guarda
  await combo.selectOption('pieces')
  await expect(combo).toHaveValue('pieces')
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Con plan' }).click()
  await expect(page.getByLabel('Ordenar los planes por')).toHaveValue('pieces')
})

test('T8 · la pieza se arrastra en el esquema y el PDF abre los gráficos', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')
  await add(page, 'Raqueta B', '295', '33', '325')
  await page.getByRole('button', { name: 'Con plan' }).click()
  await expect(page.getByRole('heading', { name: 'Plan A' })).toBeVisible()

  // abrir el esquema y entrar en modo retoque
  await page.locator('summary', { hasText: 'Ver esquema de configuración' }).first().click()
  await page.getByRole('button', { name: 'Retocar el plan' }).first().click()
  await expect(page.getByText(/Arrastra una pieza/).first()).toBeVisible()

  // arrastrar la primera bola movible: su posición cambia (hacia el centro,
  // que en un extremo el arrastre se quedaría en el tope)
  const bola = page.locator('.sl-mch__ball--grab').first()
  const antes = (await bola.getAttribute('aria-label')) ?? ''
  const cm = Number(
    antes
      .split('·')[1]
      ?.replace(',', '.')
      .replace(/[^\d.]/g, ''),
  )
  const dx = cm > 34 ? -45 : 45
  const box = await bola.boundingBox()
  expect(box).not.toBeNull()
  await bola.scrollIntoViewIfNeeded()
  const caja = await bola.boundingBox()
  await page.mouse.move(caja!.x + caja!.width / 2, caja!.y + caja!.height / 2)
  await page.mouse.down()
  await page.mouse.move(caja!.x + caja!.width / 2 + dx, caja!.y + caja!.height / 2, {
    steps: 5,
  })
  await page.mouse.up()
  await expect(bola).not.toHaveAttribute('aria-label', antes)

  // «Volver a la propuesta del motor» deshace el retoque
  await page.getByTestId('plan-reset').click()
  await expect(bola).toHaveAttribute('aria-label', antes)

  // el PDF: el botón está y, al imprimir, los esquemas salen abiertos
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toHaveCount(1)
  const todosAbiertos = await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeprint'))
    return [...document.querySelectorAll<HTMLDetailsElement>('.sl-mch details')].every(
      (d) => d.open,
    )
  })
  expect(todosAbiertos).toBe(true)
})

test('el lote y la configuración quedan guardados en la copia de seguridad', async ({ page }) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')

  const guardado = await page.evaluate(() => localStorage.getItem('swinglab.matching.last'))
  expect(guardado).toContain('Raqueta A')

  // al recargar, el lote sigue ahí
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByText('Raqueta A').first()).toBeVisible()
})

test('T9 · guardar el informe, la lista lo recupera y el QR abre esta pantalla', async ({
  page,
}) => {
  await add(page, 'Raqueta A', '300', '32.5', '318')

  // el QR apunta a ESTA pantalla con su parámetro m, y el enlace es corto
  // (el payload va deflate, con el config por omisión — T9)
  const qr = page.locator('.sl-qr__img')
  await expect(qr).toBeVisible()
  const dataUrl = await qr.getAttribute('data-url')
  expect(dataUrl).toContain('/igualacion?m=z.')
  expect(dataUrl!.length).toBeLessThan(800)

  // el botón de PDF (T8): la impresión de /igualacion ya existe
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toHaveCount(1)

  // «Guardar como» con nombre → aparece en la lista
  await page.locator('#sl-save-name').fill('Set del sábado')
  await page.locator('.sl-qr__save button[type="submit"]').click()
  await expect(page.getByText('Set del sábado')).toBeVisible()

  // el campo NO se borra tras guardar: pulsar de nuevo actualiza ese mismo
  // guardado en vez de crear otro con el nombre por defecto (patrón
  // unificado del 18/12/2026: nunca se renombra ni se duplica a la fuerza)
  await page.locator('.sl-qr__save button[type="submit"]').click()
  await expect(page.getByText('Set del sábado')).toBeVisible()
  expect(await page.locator('.sl-saved__item', { hasText: 'Set del sábado' }).count()).toBe(1)
  expect(await page.locator('.sl-saved__item', { hasText: 'Lote de 1 raquetas' }).count()).toBe(0)

  // sin nada cargado ni escrito, el informe guarda con el nombre por defecto
  // (estado limpio: al recargar se pierde el enlace con el guardado actual)
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('#sl-save-name').fill('')
  await page.locator('.sl-qr__save button[type="submit"]').click()
  await expect(page.getByText('Lote de 1 raquetas')).toBeVisible()

  // «Actualizar» sobrescribe ese nombre sin duplicarlo (la fecha manda)
  const guardado = page.locator('.sl-saved__item', { hasText: 'Set del sábado' })
  expect(await guardado.count()).toBe(1)
  await guardado.getByTestId('saved-update').click()
  expect(await page.locator('.sl-saved__item', { hasText: 'Set del sábado' }).count()).toBe(1)

  // el enlace, en un navegador limpio, monta el lote y limpia la URL
  await page.evaluate(() => localStorage.clear())
  await page.goto(dataUrl!, { waitUntil: 'networkidle' })
  await expect(page.getByText('Raqueta A').first()).toBeVisible()
  expect(new URL(page.url()).search).toBe('')

  // un enlace roto no inventa nada: avisa en pantalla
  await page.goto('/igualacion?m=z.basura', { waitUntil: 'networkidle' })
  await expect(
    page.getByText('El enlace no es válido: no se puede abrir esta igualación.'),
  ).toBeVisible()
})
