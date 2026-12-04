import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

/**
 * Rutas con carga perezosa (doc 15 §1): cada vista es su propio chunk.
 * `meta.transition` alimenta el `<Transition>` por vista de `App.vue`.
 */
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { titleKey: 'nav.home', transition: 'sl-fade-up' },
  },
  {
    path: '/directo',
    name: 'directo',
    component: () => import('@/views/DirectoView.vue'),
    meta: { titleKey: 'nav.directo', transition: 'sl-slide-right' },
  },
  {
    path: '/inverso',
    name: 'inverso',
    component: () => import('@/views/InversoView.vue'),
    meta: { titleKey: 'nav.inverso', transition: 'sl-slide-right' },
  },
  {
    path: '/consejero',
    name: 'consejero',
    component: () => import('@/views/ConsejeroView.vue'),
    meta: { titleKey: 'nav.consejero', transition: 'sl-slide-right' },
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
    path: '/matching',
    name: 'matching',
    component: () => import('@/views/MatchingView.vue'),
    meta: { titleKey: 'nav.matching', transition: 'sl-fade-up' },
  },
  {
    path: '/bitacora',
    name: 'bitacora',
    component: () => import('@/views/BitacoraView.vue'),
    meta: { titleKey: 'nav.bitacora', transition: 'sl-fade-up' },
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
    path: '/ajustes',
    name: 'ajustes',
    component: () => import('@/views/AjustesView.vue'),
    meta: { titleKey: 'nav.ajustes', transition: 'sl-fade-up' },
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
