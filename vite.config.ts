import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type ProxyOptions } from 'vite'
import vue from '@vitejs/plugin-vue'

// Proxy de la API Racqix en LOCAL (dev y preview): en producción lo hace
// Netlify con la misma forma de URL (/api/racqix/* → www.racqix.com/api/*),
// así el código no distingue entornos y no choca con el CORS.
// Ver docs/ESTUDIO-VIABILIDAD-RACQIX.md.
const racqixProxy: ProxyOptions = {
  target: 'https://www.racqix.com',
  changeOrigin: true,
  rewrite: (path) => path.replace(/^\/api\/racqix/, '/api'),
}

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
    rollupOptions: {
      output: {
        // El ecosistema de Vue va a su propio chunk: el `index` baja de los
        // 320 kB en bruto que marca el límite de arriba (el presupuesto real
        // es el de gzip, ≤180 kB) y el vendor se cachea aparte, que cambia
        // mucho menos que el código de la app.
        manualChunks: (id: string): string | undefined =>
          /node_modules\/(vue|@vue\/|vue-router|pinia|vue-i18n)/.test(id) ? 'vue' : undefined,
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api/racqix': racqixProxy,
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api/racqix': racqixProxy,
    },
  },
})
