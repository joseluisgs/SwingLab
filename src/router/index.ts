import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
// La home es la única que NO va perezosa: es la página que más se visita
// y la que mide Lighthouse. Con su chunk aparte, el título llegaba
// después de una petición más y el LCP subía medio segundo (medido el
// 22/12/2026); pesa0,9 kB gzip, así que entra en el bundle de entrada.
import HomeView from '@/views/HomeView.vue'

/**
 * Rutas con carga perezosa (doc 15 §1): cada vista es su propio chunk,
 * salvo la home. `meta.transition` alimenta el `<Transition>` por vista
 * de `App.vue`.
 */
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { titleKey: 'nav.home', transition: 'sl-fade-up' },
  },
  {
    path: '/personalizacion',
    name: 'personalizacion',
    component: () => import('@/views/PersonalizacionView.vue'),
    meta: { titleKey: 'nav.personalizacion', transition: 'sl-slide-right' },
  },
  {
    // La inversa vive dentro de Personalización (pestaña «inversa»): la ruta
    // antigua redirige conservando el payload `?d=` de los enlaces del informe.
    path: '/inversa',
    redirect: (to) => ({ name: 'personalizacion', query: { ...to.query, tab: 'inversa' } }),
  },
  {
    path: '/fisica',
    name: 'fisica',
    component: () => import('@/views/FisicaView.vue'),
    meta: { titleKey: 'nav.fisica', transition: 'sl-fade-up' },
  },
  {
    path: '/aprendizaje',
    name: 'aprendizaje',
    component: () => import('@/views/AprendizajeView.vue'),
    meta: { titleKey: 'nav.aprendizaje', transition: 'sl-fade-up' },
  },
  {
    path: '/igualacion',
    name: 'igualacion',
    component: () => import('@/views/IgualacionView.vue'),
    meta: { titleKey: 'nav.igualacion', transition: 'sl-fade-up' },
  },
  {
    path: '/analisis',
    name: 'analisis',
    component: () => import('@/views/AnalisisView.vue'),
    meta: { titleKey: 'nav.analisis', transition: 'sl-fade-up' },
  },
  {
    path: '/experimentacion',
    name: 'experimentacion',
    component: () => import('@/views/ExperimentacionView.vue'),
    meta: { titleKey: 'nav.experimentacion', transition: 'sl-fade-up' },
  },
  {
    path: '/ayuda',
    name: 'ayuda',
    component: () => import('@/views/AyudaView.vue'),
    meta: { titleKey: 'nav.ayuda', transition: 'sl-fade-up' },
  },
  {
    path: '/acerca',
    name: 'acerca',
    component: () => import('@/views/AcercaView.vue'),
    meta: { titleKey: 'nav.acerca', transition: 'sl-fade-up' },
  },
  {
    path: '/advertencias',
    name: 'advertencias',
    component: () => import('@/views/AdvertenciasView.vue'),
    meta: { titleKey: 'nav.advertencias', transition: 'sl-fade-up' },
  },
  {
    path: '/configuracion',
    name: 'configuracion',
    component: () => import('@/views/ConfiguracionView.vue'),
    meta: { titleKey: 'nav.configuracion', transition: 'sl-fade-up' },
  },
  {
    // Zona privada (backend · fase 1): sesión y cuenta
    path: '/cuenta',
    name: 'cuenta',
    component: () => import('@/views/CuentaView.vue'),
    meta: { titleKey: 'nav.cuenta', transition: 'sl-fade-up' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { transition: 'sl-fade-up' },
  },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0, behavior: 'smooth' }
  },
})
