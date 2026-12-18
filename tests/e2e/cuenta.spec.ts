import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ANALYSIS_PRESET } from '@/services/analysis/schema'
import { encodeAnalysis } from '@/services/analysis/codec'

/**
 * Zona privada `/cuenta` (fase 7 · e2e con el servicio mockeado): sin red
 * y sin tocar el proyecto real.
 *
 * La sesión se siembra en la persistencia de Firebase (IndexedDB, mismo
 * esquema que un login real) con un token que no caduca, y las llamadas a
 * Firestore se cortan: el motor ve «sin red» y la app vive en local, que
 * es justo lo que se verifica aquí — la zona con sesión, el control de
 * orden (oculto sin informes, pestañas con informes) y el «PDF», que
 * tiene que abrir el informe de verdad y disparar la impresión.
 *
 * Sin `VITE_FB_*` (CI sin backend configurado) el fichero se salta.
 */

/** API key del proyecto: `.env.local` (local) o el entorno (CI). */
function apiKey(): string | null {
  const entorno = process.env.VITE_FB_API_KEY?.trim()
  if (entorno) return entorno
  for (const archivo of ['.env.local', '.env']) {
    if (!existsSync(archivo)) continue
    const bruto = readFileSync(archivo, 'utf8')
    const valor = bruto.match(/^VITE_FB_API_KEY\s*=\s*(.+)$/m)?.[1]
    if (valor) return valor.trim().replace(/^["']|["']$/g, '')
  }
  return null
}

const API_KEY = apiKey()
test.skip(!API_KEY, 'sin backend configurado en este entorno')

/**
 * Prepara la página: sesión falsa + dos guardados locales («Zeta» más
 * reciente que «Alfa», para que el orden por fecha y por nombre sean
 * distintos), espía de `window.print()` y Firestore cortado.
 */
async function sembrar(page: Page, clave: string): Promise<void> {
  const payload = encodeAnalysis(ANALYSIS_PRESET)
  const guardados = [
    { id: 'z1', name: 'Zeta informe', payload, at: '2026-12-18T12:00:00.000Z', tipo: 'analisis' },
    { id: 'a1', name: 'Alfa informe', payload, at: '2026-12-18T10:00:00.000Z', tipo: 'analisis' },
  ]
  await page.route('**firestore.googleapis.com/**', (ruta) => void ruta.abort())
  await page.addInitScript(
    ({ apiKey: key, lista }) => {
      localStorage.setItem('sl-notice-ack', '1')
      localStorage.setItem('swinglab.analysis.saved', JSON.stringify(lista))

      // espía de impresión: en headless no se abre diálogo, pero la
      // llamada tiene que llegar DESPUÉS de navegar al informe
      const w = window as unknown as { __prints: number; print: () => void }
      w.__prints = 0
      const original = window.print.bind(window)
      window.print = () => {
        w.__prints += 1
        original()
      }

      // sesión: mismo esquema que la dejaría un login (IndexedDB
      // `firebaseLocalStorageDb`, store `firebaseLocalStorage`)
      const registro = {
        fbase_key: `firebase:authUser:${key}:[DEFAULT]`,
        value: {
          apiKey: key,
          appName: '[DEFAULT]',
          createdAt: '2026-12-18T10:00:00.000Z',
          email: 'e2e@example.com',
          emailVerified: false,
          isAnonymous: false,
          lastLoginAt: '2026-12-18T10:00:00.000Z',
          providerData: [],
          stsTokenManager: {
            accessToken: 'e2e',
            expirationTime: Date.now() + 86_400_000,
            refreshToken: 'e2e',
          },
          uid: 'e2e-uid',
        },
      }
      void new Promise<void>((listo) => {
        const rq = indexedDB.open('firebaseLocalStorageDb', 1)
        rq.onupgradeneeded = () => {
          const db = rq.result
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
            db.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' })
          }
        }
        rq.onsuccess = () => {
          const db = rq.result
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
            db.close()
            listo()
            return
          }
          const tx = db.transaction('firebaseLocalStorage', 'readwrite')
          tx.objectStore('firebaseLocalStorage').put(registro)
          tx.oncomplete = () => {
            db.close()
            listo()
          }
          tx.onerror = () => {
            db.close()
            listo()
          }
        }
        rq.onerror = () => listo()
      })
    },
    { apiKey: clave, lista: guardados },
  )
}

/** Texto de la primera fila de la sección. */
function primeraFila(page: Page): Promise<string> {
  return page
    .locator('.sl-account__item')
    .first()
    .textContent()
    .then((t) => t ?? '')
}

test('Z1 · con sesión la zona se pinta con sus secciones', async ({ page }) => {
  await sembrar(page, API_KEY!)
  await page.goto('/cuenta', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.sl-account__h1')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.sl-account__tabs .sl-tab')).toHaveCount(5)
  await expect(page.getByRole('tab', { name: 'Análisis' })).toBeVisible()
})

test('Z2 · una sección sin informes no enseña el control de orden', async ({ page }) => {
  await sembrar(page, API_KEY!)
  await page.goto('/cuenta', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.sl-account__h1')).toBeVisible({ timeout: 15_000 })
  // la sección por defecto (Personalización) está vacía en este contexto
  await expect(page.locator('.sl-account__empty')).toBeVisible()
  await expect(page.locator('.sl-account__orden')).toHaveCount(0)
})

test('Z3 · con informes el orden sale como pestañas y reordena', async ({ page }) => {
  await sembrar(page, API_KEY!)
  await page.goto('/cuenta', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.sl-account__h1')).toBeVisible({ timeout: 15_000 })
  await page.locator('.sl-account__tabs .sl-tab', { hasText: 'Análisis' }).click()

  const orden = page.locator('.sl-account__orden')
  await expect(orden).toBeVisible()
  await expect(orden.locator('.sl-tab')).toHaveCount(2)

  // por fecha: «Zeta» (12:00) antes que «Alfa» (10:00)
  await expect(orden.getByRole('button', { name: 'Fecha' })).toHaveAttribute('aria-pressed', 'true')
  expect(await primeraFila(page)).toContain('Zeta informe')

  // por nombre: «Alfa» antes que «Zeta»
  await orden.getByRole('button', { name: 'Nombre' }).click()
  await expect(orden.getByRole('button', { name: 'Nombre' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(await primeraFila(page)).toContain('Alfa informe')
})

test('Z4 · el PDF de la zona abre el informe y dispara la impresión', async ({ page }) => {
  await sembrar(page, API_KEY!)
  await page.goto('/cuenta', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.sl-account__h1')).toBeVisible({ timeout: 15_000 })
  await page.locator('.sl-account__tabs .sl-tab', { hasText: 'Análisis' }).click()

  await page
    .locator('.sl-account__item')
    .filter({ hasText: 'Zeta informe' })
    .getByRole('button', { name: 'Descargar PDF' })
    .click()

  // el informe real en pantalla (no la lista de la cuenta) y la
  // impresión disparada desde la vista ya cargada
  await expect(page.locator('article.sl-report')).toBeVisible({ timeout: 15_000 })
  await expect
    .poll(
      async () => page.evaluate(() => (window as unknown as { __prints: number }).__prints ?? 0),
      { timeout: 15_000 },
    )
    .toBeGreaterThanOrEqual(1)
  const url = page.url()
  expect(url).toContain('/analisis?d=')
  expect(url).not.toContain('imprimir')
})
