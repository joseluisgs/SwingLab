import { fileURLToPath, URL } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Por defecto, entorno Node puro: services/** es TS sin DOM (D17).
    // Los specs de componentes pueden sobreescribirlo con
    // `// @vitest-environment happy-dom` en la primera línea.
    environment: 'node',
    include: ['src/**/*.{test,spec}.ts', 'tests/**/*.{test,spec}.ts'],
    // Los E2E son de Playwright, no de Vitest.
    exclude: [...configDefaults.exclude, 'tests/e2e/**', '**/node_modules/**'],
    globals: false,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: ['src/services/**', 'src/composables/**'],
      exclude: ['**/*.spec.ts', '**/index.ts'],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 85,
        statements: 90,
      },
    },
  },
})
