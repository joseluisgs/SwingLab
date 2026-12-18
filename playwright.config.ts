import { defineConfig, devices } from '@playwright/test'

/**
 * Matriz de 8 dispositivos — D17 / doc 08 §4.1 y §4.2.
 *
 * ⚠️ Si un proyecto define `viewport` propio, va DESPUÉS del spread de
 * `devices`, porque el descriptor ya trae el suyo.
 *
 * `webServer` sirve `dist/`: ejecuta antes `npm run build`.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  snapshotDir: 'tests/e2e/__screenshots__',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
    locale: 'es-ES',
    colorScheme: 'light',
    // El service worker queda BLOQUEADO en todos los proyectos: `page.route`
    // (y `unroute`/`abort`) no intercepta las peticiones que coge el SW, así
    // que con él activo los stubs de catálogo (`/api/racqix`) fallarían de
    // forma aleatoria. Las pruebas de la PWA lo activan con
    // `test.use({ serviceWorkers: 'allow' })` en `pwa.spec.ts`.
    serviceWorkers: 'block',
    // Por defecto el aviso de primera visita (D21) ya está aceptado, para no
    // tapar la cabecera en el resto de tests. `notice.spec.ts` lo limpia.
    storageState: './tests/e2e/storage-state.json',
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'] } },
    { name: 'mobile-small', use: { ...devices['iPhone SE'] } },
    { name: 'tablet-portrait', use: { ...devices['iPad (gen 7)'] } },
    {
      name: 'tablet-landscape',
      use: { ...devices['iPad (gen 7)'], viewport: { width: 1024, height: 768 } },
    },
  ],
})
