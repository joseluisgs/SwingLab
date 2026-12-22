import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import { useSettingsStore } from './stores/settings'

// Tipografía auto-alojada (sin CDN): Ubuntu 400/500/700 + Ubuntu Mono
// 400/700 (doc 03 §1). Sin 300 ni itálica: no se usan en ningún sitio.
// Solo subsets latin/latin-ext: el español no necesita cirílico ni griego.
//
// Se importan los ficheros AGREGADOS (`400.css`), no los por-subconjunto
// (`latin-400.css`): los agregados declaran `unicode-range` por subset y el
// navegador solo baja el que toca. Los por-subconjunto NO llevan rango, así
// que latin y latin-ext quedan como dos declaraciones idénticas (familia,
// peso, estilo) y Chrome bajaba AMBAS: 83 KB de latin-ext en una visita en
// español, donde no hay ni un carácter de ese rango (medido 12/12/2026).
// Δ (U+0394) sí está en el subset greek y se descarga solo en su página.
import '@fontsource/ubuntu/400.css'
import '@fontsource/ubuntu/500.css'
import '@fontsource/ubuntu/700.css'
import '@fontsource/ubuntu-mono/400.css'
import '@fontsource/ubuntu-mono/700.css'

import './styles/tokens.css'
import './styles/base.css'
import './styles/transitions.css'
import './styles/back-to-top.css'
import './styles/scrollbar.css'
// Clases compartidas del laboratorio: pie, lecturas y tabs de los 5
// experimentos (doc 17 · G-3). Global a propósito para que no haya deriva.
import './styles/lab.css'
// Estilos de la comparativa A/B: UNA pieza para las dos (Análisis y
// Experimentación), también global a propósito — misma maquetación sin
// duplicar reglas (lo pedí el 14/12/2026).
import './styles/compare.css'

const app = createApp(App)

const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(i18n)

// El store aplica tema + idioma (y los persiste) al crearse, ANTES del montaje,
// así no hay parpadeo ni duplicamos lógica aquí.
useSettingsStore(pinia)

// La ruta inicial puede ser perezosa (`() => import(...)`): si se monta
// antes de resolverla, el cascarón pinta solo y la vista llega después,
// con lo que el contenido y el pie se mueven (es el CLS que marca
// Lighthouse). Montando con la ruta ya resuelta, las dos cosas se pintan
// juntas. Si la ruta falla (chunk caído) se monta igual: la app no se
// queda en blanco.
void router
  .isReady()
  .catch(() => undefined)
  .then(() => app.mount('#app'))

// PWA instalable (decidí el 18/12/2026: «sí, la quiero en su
// móvil»): el service worker solo en producción — en dev (Vite + HMR) su
// caché estorbaría los recargos. Sin SW la app funciona igual; solo no
// se ofrecería la instalación.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {
      /* sin service worker la app sigue igual de funcional */
    })
  })
}
