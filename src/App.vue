<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faBars, faCode, faMoon, faSun, faUser } from '@fortawesome/free-solid-svg-icons'
import SwingMark from '@/components/ui/SwingMark.vue'
import SocialLinks from '@/components/ui/SocialLinks.vue'
import NavDrawer from '@/components/layout/NavDrawer.vue'
import FirstVisitNotice from '@/components/layout/FirstVisitNotice.vue'
import BackToTop from '@/components/layout/BackToTop.vue'
import { NAV_ITEMS } from '@/constants/nav'
import { authUser, backendConfigured } from '@/services/backend/session'
import { startConexion } from '@/services/backend/sync'
import SyncChip from '@/components/ui/SyncChip.vue'
import { useSettingsStore } from '@/stores/settings'
import { SUPPORTED_LOCALES } from '@/i18n'

const { t } = useI18n({ useScope: 'global' })
const route = useRoute()
const router = useRouter()
const settings = useSettingsStore()

const drawerOpen = ref(false)

/** Si la foto de Google no carga, el botón de cuenta vuelve al icono. */
const fotoRotaCab = ref(false)

/**
 * Nombre accesible del botón de idioma: **tiene que llevar el texto
 * visible** («ES»/«EN»), no solo «Idioma» — con el rótulo suelto el
 * navegador leía «Idioma» y Lighthouse lo marcaba como nombre que no
 * coincide con lo que se ve.
 */
const langAria = computed(() => `${t('lang.label')}: ${settings.locale === 'en' ? 'EN' : 'ES'}`)
watch(authUser, () => {
  fotoRotaCab.value = false
})

/**
 * Altura REAL de la cabecera → `--sl-header-real`.
 *
 * La cabecera no siempre mide `--sl-header-h` (60 px): con la navegación en
 * su propia fila pasa a ~113 px, y en móvil a veces envuelve la marca. Las
 * barras sticky de abajo (pestañas de Aprendizaje) se posicionaban con el
 * valor fijo y se metían debajo de la cabecera (z-index 100 > 30): las
 * pestañas «desaparecían» al hacer scroll.
 */
let headerObserver: ResizeObserver | undefined

function syncHeaderHeight(): void {
  const h = document.querySelector<HTMLElement>('.sl-header')?.offsetHeight
  if (h) document.documentElement.style.setProperty('--sl-header-real', `${h}px`)
}

/**
 * Informes (PDF de toda la app): al imprimir se abren TODOS los
 * `<details>` cerrados para que salga su contenido —los esquemas de
 * `/igualacion`, los acordeones de los informes— y al terminar vuelven
 * exactamente como estaban.
 */
let detallesCerrados: HTMLDetailsElement[] = []

function abrirDetalles(): void {
  detallesCerrados = [...document.querySelectorAll<HTMLDetailsElement>('details:not([open])')]
  detallesCerrados.forEach((d) => {
    d.open = true
  })
}

function restaurarDetalles(): void {
  detallesCerrados.forEach((d) => {
    d.open = false
  })
  detallesCerrados = []
}

onMounted(() => {
  syncHeaderHeight()
  const el = document.querySelector<HTMLElement>('.sl-header')
  if (el && 'ResizeObserver' in window) {
    headerObserver = new ResizeObserver(syncHeaderHeight)
    headerObserver.observe(el)
  }
  window.addEventListener('resize', syncHeaderHeight)
  window.addEventListener('beforeprint', abrirDetalles)
  window.addEventListener('afterprint', restaurarDetalles)
  // sesión del backend (fase 1): el SDK entra con import perezoso y
  // SOLO si hay configuración — sin ella (la realidad desplegada) no
  // se descarga ni una línea y la app sigue viva en local
  if (backendConfigured()) {
    void import('@/services/backend/auth')
      .then((m) => m.startAuthWatching())
      .catch(() => {
        /* sin backend: la app sigue en local */
      })
  }
  // red (fase 5): al volver, se reintenta la cola de subida — el motor
  // entra con import dinámico, igual que con la sesión
  startConexion(() => {
    void import('@/services/backend/syncEngine')
      .then((m) => m.subirPendientes())
      .catch(() => {
        /* sin backend: la app sigue en local */
      })
  })
})

onBeforeUnmount(() => {
  headerObserver?.disconnect()
  window.removeEventListener('resize', syncHeaderHeight)
  window.removeEventListener('beforeprint', abrirDetalles)
  window.removeEventListener('afterprint', restaurarDetalles)
})

const year = new Date().getFullYear()

/**
 * «PDF» de la zona privada (`/cuenta`): el botón navega al informe con
 * `?imprimir=1` y AQUÍ se dispara la impresión cuando la vista ya lo ha
 * cargado y pintado — igual que si el usuario estuviera en Análisis y
 * pulsara «Descargar PDF». Sin esto solo se imprimía la lista de la cuenta.
 *
 * El parámetro se quita de la URL (router.replace) justo antes de
 * imprimir, así que una recarga o un «atrás» no vuelven a abrir el
 * diálogo.
 */
watch(
  () => route.query.imprimir,
  (valor) => {
    if (valor !== '1') return
    void imprimirInformes()
  },
  { immediate: true },
)

async function imprimirInformes(): Promise<void> {
  // La vista nueva entra con transición (out-in): monta, decodifica el
  // payload y pinta el informe animándose. Imprimir durante la animación
  // (opacidad a medias) daba el PDF EN BLANCO, así que se espera a que:
  // 1) exista el informe en el DOM, 2) terminen sus animaciones de
  // entrada (opacity 1) y 3) carguen las fuentes. Tope 3 s por si el
  // enlace venía roto.
  const informe = '.sl-report, .sl-exprep, .sl-cmp, .sl-direct, .sl-mch'
  const limite = Date.now() + 3000
  while (!document.querySelector(informe) && Date.now() < limite) {
    await new Promise((r) => window.setTimeout(r, 50))
  }
  const raiz = document.querySelector(informe)
  const animaciones = raiz?.getAnimations({ subtree: true }) ?? []
  await Promise.all(animaciones.map((a) => a.finished.catch(() => undefined))).catch(
    () => undefined,
  )
  // un frame más: con la opacidad ya a 1 el layout está asentado
  await new Promise((r) => requestAnimationFrame(() => r(undefined)))
  try {
    await document.fonts.ready
  } catch {
    /* sin soporte: se imprime con lo que haya */
  }
  // el parámetro se quita ANTES de imprimir (y esperando al router): así
  // una recarga o un «atrás» durante el diálogo no vuelven a abrirlo, y
  // la URL ya está limpia en cuanto se dispara la impresión
  const query = { ...route.query }
  delete query.imprimir
  await router.replace({ query })
  window.print()
}

const transitionName = computed(() => (route.meta.transition as string | undefined) ?? 'sl-fade-up')

/** Cambia es-ES ↔ en y actualiza el idioma del documento. */
function cycleLocale(): void {
  const index = SUPPORTED_LOCALES.indexOf(settings.locale)
  const next = SUPPORTED_LOCALES[(index + 1) % SUPPORTED_LOCALES.length] ?? SUPPORTED_LOCALES[0]
  if (next !== undefined) settings.setLocale(next)
}

// Título del documento: solo el nombre de la app (decisión mía: nada de
// sección ni subtítulo en la barra de título).
//
// SEO por ruta: el canonical apunta siempre a la URL canónica de la página
// actual (sin query ni hash) y las páginas utilitarias —Configuración y 404—
// salen con `noindex` para no competir en el buscador.
watch(
  () => [route.name, route.path] as const,
  () => {
    document.title = t('app.name')

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (canonical) canonical.href = `${window.location.origin}${route.path}`

    const util = route.name === 'configuracion' || route.name === 'not-found'
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (robots) robots.content = util ? 'noindex, follow' : 'index, follow'
  },
  { immediate: true },
)
</script>

<template>
  <a class="sl-skip-link" href="#main">{{ t('common.skipContent') }}</a>

  <header class="sl-header">
    <div class="sl-header__inner sl-container">
      <RouterLink :to="{ name: 'home' }" class="sl-brand" :aria-label="t('app.name')">
        <SwingMark :size="34" class="sl-brand__mark" />
        <span class="sl-brand__text">
          <strong class="sl-brand__name">SwingLab Tennis</strong>
        </span>
      </RouterLink>

      <div class="sl-actions">
        <button
          type="button"
          class="sl-iconbtn"
          :aria-label="t('theme.toggle')"
          :title="t('theme.toggle')"
          @click="settings.toggleTheme()"
        >
          <FontAwesomeIcon :icon="settings.theme === 'dark' ? faSun : faMoon" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="sl-iconbtn sl-iconbtn--lang"
          :aria-label="langAria"
          :title="langAria"
          @click="cycleLocale"
        >
          {{ settings.locale === 'en' ? 'EN' : 'ES' }}
        </button>
        <RouterLink
          :to="{ name: 'cuenta' }"
          class="sl-iconbtn"
          :aria-label="t('nav.cuenta')"
          :title="t('nav.cuenta')"
        >
          <!-- con Google: su foto; si falla la carga o no la trae, el icono -->
          <img
            v-if="authUser?.photoURL && !fotoRotaCab"
            class="sl-header__avatar"
            :src="authUser.photoURL"
            alt=""
            referrerpolicy="no-referrer"
            @error="fotoRotaCab = true"
          />
          <FontAwesomeIcon v-else :icon="faUser" aria-hidden="true" />
        </RouterLink>
        <button
          type="button"
          class="sl-burger"
          :aria-label="t('nav.label')"
          :aria-expanded="drawerOpen"
          aria-controls="sl-drawer"
          @click="drawerOpen = true"
        >
          <FontAwesomeIcon :icon="faBars" :size="'lg'" aria-hidden="true" />
        </button>
      </div>

      <SyncChip class="sl-header__sync" />

      <nav class="sl-nav" :aria-label="t('nav.label')">
        <ul class="sl-nav__list">
          <li v-for="item in NAV_ITEMS" :key="item.name">
            <RouterLink :to="{ name: item.name }" class="sl-nav__link">
              {{ t(item.labelKey) }}
            </RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>

  <NavDrawer :open="drawerOpen" @close="drawerOpen = false" />
  <FirstVisitNotice />

  <main id="main" class="sl-main">
    <RouterView v-slot="{ Component }">
      <Transition :name="transitionName" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>

  <footer class="sl-footer">
    <div class="sl-container sl-footer__inner">
      <p class="sl-footer__credits">
        <span class="sl-footer__name">
          <FontAwesomeIcon :icon="faCode" aria-hidden="true" />
          {{ t('author.name') }}.
        </span>
        <span>© {{ year }}</span>
        <a href="https://joseluisgs.dev" target="_blank" rel="noopener noreferrer">
          {{ t('author.site') }}
        </a>
      </p>

      <SocialLinks :size="15" class="sl-footer__social" />
    </div>
  </footer>

  <BackToTop />
</template>

<style scoped>
.sl-header {
  position: sticky;
  top: 0;
  z-index: var(--sl-z-header);
  background: var(--sl-bg-soft);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--sl-divider);
}

.sl-header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-2) var(--sl-space-4);
  min-height: var(--sl-header-h);
  padding-block: var(--sl-space-2);
}

.sl-brand {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  text-decoration: none;
  color: inherit;
  flex: none;
  /* Target táctil ≥44 px (doc 03 §5) — el icono solo mide 34 px */
  min-height: var(--sl-tap);
}

.sl-brand__mark {
  color: var(--sl-accent);
}

.sl-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.sl-brand__name {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  letter-spacing: -0.02em;
}

/* Navegación en su propia fila: nunca se corta ningún elemento.
   Desplazable horizontalmente cuando no cabe (móvil/tablet). */
.sl-nav {
  order: 3;
  flex-basis: 100%;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none !important;
  margin-inline: calc(-1 * var(--sl-space-4));
  padding-inline: var(--sl-space-4);
}
/* !important: la barra global (scrollbar.css) fuerza `thin` con !important y
   esta navegación es la única que va SIN scrollbar por diseño. */
.sl-nav::-webkit-scrollbar {
  display: none !important;
}

.sl-nav__list {
  display: flex;
  gap: var(--sl-space-1);
  width: max-content;
  min-width: 100%;
  list-style: none;
  margin: 0;
  padding: 0;
  justify-content: flex-start;
}

.sl-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  color: var(--sl-text-mute);
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out),
    transform var(--sl-dur-fast) var(--sl-ease-spring);
}

.sl-nav__link:hover {
  background: var(--sl-control-hover);
  color: var(--sl-text);
}

.sl-nav__link.router-link-active {
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
}

/* Con los nombres largos la fila de 9 enlaces desbordaba a 1024 px y hacía
   falta apretar el relleno. Con «Componentes» / «Receta» (antes «Personalización
   directa/inversa») sobran 180 px a ese ancho, así que la excepción se quitó:
   todos los enlaces llevan el mismo relleno. */

.sl-actions {
  display: flex;
  gap: var(--sl-space-2);
  flex: none;
  /* Empuja los controles al extremo derecho de la fila (la marca ocupa la izquierda) */
  margin-left: auto;
}

/* Foto de Google en el botón de cuenta (si la trae). */
.sl-header__avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
}

.sl-iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--sl-tap);
  min-height: var(--sl-tap);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    transform var(--sl-dur-fast) var(--sl-ease-spring);
}
.sl-iconbtn:hover {
  background: var(--sl-control-hover);
}
.sl-iconbtn:active {
  transform: scale(0.94);
}
.sl-iconbtn--lang {
  font-family: var(--sl-font-mono);
}

/* Chip de sincronización: en su fila cuando hay sitio; en pantallas
   estrechas baja a una fila propia, centrado, para no apretar los botones. */
.sl-header__sync {
  order: 2;
}

@media (max-width: 899px) {
  .sl-header__sync {
    order: 4;
    flex-basis: 100%;
    justify-content: center;
  }
}

/* Burger: solo cuando la navegación en línea no cabe (< 1024 px) */
.sl-burger {
  display: none;
  align-items: center;
  justify-content: center;
  min-width: var(--sl-tap);
  min-height: var(--sl-tap);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  color: var(--sl-text);
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    transform var(--sl-dur-fast) var(--sl-ease-spring);
}
.sl-burger:hover {
  background: var(--sl-control-hover);
}
.sl-burger:active {
  transform: scale(0.94);
}

.sl-main {
  /* Crece hasta completar la ventana (ver #app en base.css): el pie queda
     abajo y las vistas cortas no desplazan. Con `0 auto` nunca por debajo
     de su contenido. */
  flex: 1 0 auto;
  padding-block: var(--sl-space-6) var(--sl-space-7);
}

.sl-footer {
  border-top: 1px solid var(--sl-divider);
  background: var(--sl-bg-alt);
  padding-block: var(--sl-space-4);
}

.sl-footer__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--sl-space-1);
}

.sl-footer__credits {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: 0.7rem;
  line-height: 1.4;
  color: var(--sl-text-subtle);
}

.sl-footer__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.sl-footer__credits a {
  /* objetivo táctil ≥ 24 px (WCAG 2.5.8): con el cuerpo de0,7rem el
     enlace medía 15,7 px de alto y Lighthouse lo rechazaba; el alto
     mínimo lo sube sin tocar el tamaño de letra */
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  color: var(--sl-text-subtle);
  text-decoration: none;
}
.sl-footer__credits a:hover {
  color: var(--sl-accent);
  text-decoration: underline;
}

.sl-footer__social {
  justify-content: center;
}

/* Por debajo de 1120 px la navegación en línea ya no cabe con 10
   secciones (medido: a 1024 la lista llegaba a 1031 px y desbordaba)
   → burger + cajón. Con 1023 sí cabían9; con «Ayuda» ya no. */
@media (max-width: 1119px) {
  .sl-nav {
    display: none;
  }
  .sl-burger {
    display: inline-flex;
  }
}
</style>
