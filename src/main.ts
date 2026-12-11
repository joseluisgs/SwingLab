import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import { useSettingsStore } from './stores/settings'

// Tipografía auto-alojada (sin CDN): Ubuntu 400/500/700 + Ubuntu Mono
// 400/700 (doc 03 §1). Sin 300 ni itálica: no se usan en ningún sitio.
// Solo subsets latin/latin-ext: el español no necesita cirílico ni griego.
import '@fontsource/ubuntu/latin-400.css'
import '@fontsource/ubuntu/latin-500.css'
import '@fontsource/ubuntu/latin-700.css'
import '@fontsource/ubuntu/latin-ext-400.css'
import '@fontsource/ubuntu/latin-ext-700.css'
import '@fontsource/ubuntu-mono/latin-400.css'
import '@fontsource/ubuntu-mono/latin-700.css'

import './styles/tokens.css'
import './styles/base.css'
import './styles/transitions.css'
import './styles/back-to-top.css'
import './styles/scrollbar.css'
// Clases compartidas del laboratorio: pie, lecturas y tabs de los 5
// experimentos (doc 17 · G-3). Global a propósito para que no haya deriva.
import './styles/lab.css'

const app = createApp(App)

const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(i18n)

// El store aplica tema + idioma (y los persiste) al crearse, ANTES del montaje,
// así no hay parpadeo ni duplicamos lógica aquí.
useSettingsStore(pinia)

app.mount('#app')
