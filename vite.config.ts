import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    cssTarget: 'chrome100',
    // Presupuesto de rendimiento (doc 15 §6): **≤ 180 kB gzip** en el primer
    // load. Hoy: ~97 kB gzip (Vue + router + pinia + vue-i18n + Font Awesome).
    // El aviso de Vite es sobre el tamaño SIN comprimir, por eso es más laxo.
    chunkSizeWarningLimit: 320,
    sourcemap: true,
    reportCompressedSize: true,
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
})
