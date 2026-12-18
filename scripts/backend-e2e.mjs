/**
 * Fase 8 · cuenta de prueba end-to-end contra el backend REAL (plan
 * PLAN-BACKEND-PRIVADO, fase 8.3 [YO]): dos navegadores independientes,
 * la misma cuenta, verificación de subida, bajada y cola offline.
 *
 *   node scripts/backend-e2e.mjs [base] [correo] [clave]
 *
 * Flujo:
 *   1. ctx1 crea la cuenta en /cuenta y guarda un análisis (sube a la nube).
 *   2. ctx2 entra con la misma cuenta y ese análisis aparece (bajada).
 *   3. ctx1 se queda SIN RED y guarda otro: queda en local, ctx2 no lo ve.
 *   4. ctx1 vuelve en línea: la cola retoma y ctx2 acaba viéndolo.
 *
 * Si la cuenta ya existe (de una pasada anterior) se entra en lugar de
 * crearla, para no acumular usuarios de prueba en el proyecto.
 *
 * El usuario de prueba queda en el proyecto (el cliente no puede borrar
 * cuentas): se imprimen las credenciales al final para que el autor lo
 * limpie desde la consola si quiere.
 *
 * Nota: con sesión abierta Firestore mantiene conexión viva, así que
 * NADA se espera con `networkidle` (nunca se calma).
 */
import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const CORREO = process.argv[3] ?? `prueba-swinglab-${Date.now()}@example.com`
const CLAVE = process.argv[4] ?? 'SwingLab!2026'

let fallos = 0
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`)
  if (!cond) fallos++
}

const espera = async (fn, ms = 15000, cada = 200) => {
  const limite = Date.now() + ms
  for (;;) {
    try {
      const v = await fn()
      if (v) return v
    } catch {
      /* sigue esperando */
    }
    if (Date.now() > limite) return null
    await new Promise((r) => setTimeout(r, cada))
  }
}

/** Crea el contexto con el aviso de primera visita reconocido. */
async function navegador(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'es-ES' })
  const page = await ctx.newPage()
  await page.addInitScript(() => localStorage.setItem('sl-notice-ack', '1'))
  return { ctx, page }
}

/** Rellena y envía el formulario de acceso en el modo dado. */
async function intentar(page, correo, clave, crear) {
  if (crear) await page.getByRole('tab', { name: 'Crear cuenta' }).click()
  await page.getByLabel('Correo electrónico').fill(correo)
  await page.locator('input[type="password"]').first().fill(clave)
  await page.getByRole('button', { name: crear ? 'Crear cuenta' : 'Entrar' }).click()
  return espera(
    () =>
      page
        .locator('.sl-account__h1')
        .count()
        .then((n) => n > 0),
    10000,
  )
}

/** Entra (o crea) la cuenta y espera a ver la zona privada. */
async function entrar(page, correo, clave, crear) {
  await page.goto(`${BASE}/cuenta`, { waitUntil: 'domcontentloaded' })
  if (await intentar(page, correo, clave, crear)) {
    return crear ? 'creada' : 'existent'
  }
  if (!crear) return null
  // quizá ya existía de una pasada anterior: se entra en su lugar
  await page.getByRole('tab', { name: 'Iniciar sesión' }).click()
  return (await intentar(page, correo, clave, false)) ? 'existente' : null
}

/** Sección de la zona privada + textos de sus filas. */
async function seccion(page, nombre) {
  await page.locator('.sl-account__tabs .sl-tab', { hasText: nombre }).first().click()
  await page.waitForTimeout(400)
  return page.locator('.sl-account__item').allTextContents()
}

/**
 * Guarda un análisis. Cada `goto` es un montaje nuevo (savedId vacío), así
 * que el primer «Guardar como» siempre crea una entrada nueva.
 */
async function guardarAnalisis(page, nombre) {
  await page.goto(`${BASE}/analisis`, { waitUntil: 'domcontentloaded' })
  await page.locator('form.sl-form').waitFor()
  await page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
  await page.locator('article.sl-report').waitFor({ state: 'visible', timeout: 5000 })
  await page.locator('#sl-save-name').fill(nombre)
  await page.locator('.sl-qr__save button[type="submit"]').click()
  await page.waitForTimeout(1200)
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('swinglab.analysis.saved') || '[]').length,
  )
}

const browser = await chromium.launch()

/* 1 · ctx1 crea la cuenta y guarda el primer análisis */
console.log(`· cuenta de prueba: ${CORREO}`)
const a = await navegador(browser)
const estado = await entrar(a.page, CORREO, CLAVE, true)
ok(
  estado === 'creada' || estado === 'existente',
  `ctx1: ${estado === 'creada' ? 'cuenta creada y' : 'cuenta ya existente:'} zona privada visible`,
)
ok(estado !== null, 'ctx1: hay sesión')
ok((await guardarAnalisis(a.page, 'Sync A')) === 1, 'ctx1: análisis «Sync A» guardado')
await a.page.waitForTimeout(2500) // subida a la nube

/* 2 · ctx2 entra con la misma cuenta y lo ve (bajada) */
const b = await navegador(browser)
ok(
  (await entrar(b.page, CORREO, CLAVE, false)) !== null,
  'ctx2: sesión iniciada con la misma cuenta',
)
const filasB = await espera(async () => {
  const lista = await seccion(b.page, 'Análisis')
  return lista.some((t) => t.includes('Sync A')) ? lista : null
})
ok(!!filasB, `ctx2: «Sync A» bajó de la nube (${(filasB ?? []).length} fila(s))`)

/* 3 · ctx1 sin red guarda otro: solo local, ctx2 no lo ve.
   OJO: `setOffline` corta TAMBIÉN localhost, así que la vista se carga
   (y todos sus trozos) ANTES de cortar la red; después solo se interactúa
   con la página ya montada. */
await a.page.goto(`${BASE}/analisis`, { waitUntil: 'domcontentloaded' })
await a.page.locator('form.sl-form').waitFor()
await a.page.locator('form.sl-form').getByRole('button', { name: 'ver informe' }).click()
await a.page.locator('article.sl-report').waitFor({ state: 'visible', timeout: 5000 })
await a.ctx.setOffline(true)
await a.page.locator('#sl-save-name').fill('Sync B sin red')
await a.page.locator('.sl-qr__save button[type="submit"]').click()
await a.page.waitForTimeout(1500)
const nLocal = await a.page.evaluate(
  () => JSON.parse(localStorage.getItem('swinglab.analysis.saved') || '[]').length,
)
ok(nLocal === 2, `ctx1: «Sync B» guardado en local sin red (${nLocal} guardados)`)
const filasB2 = await seccion(b.page, 'Análisis')
ok(!filasB2.some((t) => t.includes('Sync B')), 'ctx2: sin red en ctx1, «Sync B» no llega')

/* 4 · ctx1 vuelve en línea: la cola retoma y ctx2 lo acaba viendo */
await a.ctx.setOffline(false)
await a.page.reload({ waitUntil: 'domcontentloaded' })
const llego = await espera(async () => {
  const lista = await seccion(b.page, 'Análisis')
  return lista.some((t) => t.includes('Sync B')) ? lista : null
}, 20000)
ok(!!llego, 'ctx2: al volver la red, «Sync B» llega (cola reanudada)')

await browser.close()
console.log(`\ncuenta de prueba: ${CORREO} · clave: ${CLAVE}`)
console.log(fallos ? `${fallos} fallos` : 'backend end-to-end correcto')
process.exit(fallos ? 1 : 0)
