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
    path: '/personalizacion',
    name: 'personalizacion',
    component: () => import('@/views/PersonalizacionView.vue'),
    meta: { titleKey: 'nav.personalizacion', transition: 'sl-slide-right' },
  },
  {
    path: '/inversa',
    name: 'inversa',
    component: () => import('@/views/InversaView.vue'),
    meta: { titleKey: 'nav.inversa', transition: 'sl-slide-right' },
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
