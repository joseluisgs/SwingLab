import { dirname, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import vue from '@vitejs/plugin-vue'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'

/**
 * Mensajes ya compilados en el build.
 *
 * Por defecto vue-i18n se empaqueta con su **compilador de mensajes**
 * (~56 kB de fuentes) para traducir en caliente; con este plugin los
 * JSON de `src/locales` salen convertidos en funciones y se apunta al
 * build **runtime only** (`vue-i18n.runtime.esm-bundler`), así que el
 * compilador no viaja en el bundle. Es lo que recomendaba la propia
 * documentación de vue-i18n para bajar el peso de la primera carga.
 */
const mensajes = VueI18nPlugin({
  include: resolve(dirname(fileURLToPath(import.meta.url)), 'src/locales/**'),
  runtimeOnly: true,
  // los mensajes ya salen compilados del build, así que el compilador
  // (`@intlify/message-compiler`, ~56 kB de fuentes) no hace falta
  dropMessageCompiler: true,
})

/**
 * KaTeX reparte cada una de sus caras en woff2 + woff + ttf. Los
 * navegadores que soportamos leen woff2 (y woff de respaldo): el ttf
 * solo pesa en el despliegue —20 ficheros— y nunca se pide, así que se
 * quita de la hoja compilada y se dejan de emitir.
 *
 * Va en `generateBundle` y no en `transform`: Vite 8 construye con
 * Rolldown y el CSS no pasa por ahí.
 */
const quitaTtfKatex = (): Plugin => ({
  name: 'quita-ttf-katex',
  generateBundle(_opciones, bundle) {
    let quitado = false
    for (const [nombre, item] of Object.entries(bundle)) {
      if (item.type !== 'asset') continue
      if (nombre.endsWith('.css')) {
        const src = String(item.source)
        if (!src.includes('KaTeX')) continue
        const limpio = src.replace(/,\s*url\([^)]*\.ttf\)\s*format\(["']truetype["']\)/g, '')
        if (limpio !== src) {
          item.source = limpio
          quitado = true
        }
      }
    }
    // sin la referencia, el fichero no lo pide nadie: fuera del bundle
    if (quitado) {
      for (const nombre of Object.keys(bundle)) {
        if (nombre.endsWith('.ttf') && nombre.includes('KaTeX')) delete bundle[nombre]
      }
    }
  },
})

/**
 * Precarga las Ubuntu críticas (latin 400/500/700 y mono 400): si el
 * navegador las pide desde el CSS, llegan después del primer pintado,
 * el texto sale con la fuente de respaldo y, cuando llega Ubuntu,
 * cambia de ancho — eso es el CLS de Lighthouse. Con
 * `<link rel="preload">` empiezan a bajar con el HTML y el texto nace
 * ya con su fuente.
 *
 * Va en `generateBundle` y no en `transform`: Vite 8 construye con
 * Rolldown y el HTML tampoco pasa por `transformIndexHtml` con los
 * nombres ya hasheados.
 */
const precargaFuentes = (): Plugin => ({
  name: 'precarga-fuentes',
  enforce: 'post',
  generateBundle(_opciones, bundle) {
    const entrada = Object.entries(bundle).find(([n]) => n.endsWith('index.html'))
    if (!entrada) return
    const [, item] = entrada
    if (item.type !== 'asset') return
    const html = String(item.source)
    if (html.includes('rel="preload"')) return
    // solo el subset `latin` y solo lo que se pinta en la primera
    // pantalla: el mono 700 (números en negrita) no se usa en la home
    // y precargarlo eran 25 kB de regalo en cada visita
    const fuentes = Object.keys(bundle).filter((n) => {
      const nombre = n.split('/').pop() ?? ''
      return (
        /^ubuntu-(?:mono-)?latin-\d+-normal-.+\.woff2$/.test(nombre) &&
        !/mono-latin-700/.test(nombre)
      )
    })
    if (!fuentes.length) return
    const enlaces = fuentes
      .map((n) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${n}">`)
      .join('')
    item.source = html.replace('</head>', `${enlaces}</head>`)
  },
})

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
  plugins: [vue(), mensajes, quitaTtfKatex(), precargaFuentes()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    cssTarget: 'chrome100',
    // Presupuesto de rendimiento (doc 15 §6): **≤ 180 kB gzip** en el primer
    // load. Medido el 22/12/2026: **283 kB gzip** sin backend configurado
    // (93,6 de `index` + 61 de `vue` + 119,8 de fuentes + 8 de CSS).
    // El aviso de Vite es sobre el tamaño SIN comprimir y por eso es más
    // laxo: el único chunk por encima de 320 kB en bruto es `store`
    // (Firestore, **perezoso**: solo entra al tocar la nube y nunca en la
    // primera carga), así que el límite sube a 600 para que el aviso
    // vuelva a significar algo. El de `index` (290 kB) sigue vigilado.
    chunkSizeWarningLimit: 600,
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
