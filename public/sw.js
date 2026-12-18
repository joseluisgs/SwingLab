/**
 * SwingLab · service worker (PWA instalable, decisión del autor
 * 18/12/2026: «sí, la quiero en su móvil»).
 *
 * Estrategia, sin dependencias y sin romper lo que ya hace la app:
 *
 *  · solo peticiones GET del MISMO origen (catálogos, Firestore y
 *    Firebase van por otra parte: aquí no se tocan);
 *  · navegaciones en red primero (siempre la última versión) con
 *    respaldo de la caché: sin internet la app ARRANCA igual;
 *  · SOLO los estáticos con hash (`/assets/…`, inmutables) en caché
 *    primero. El resto —`/api` (catálogo), `/data` (caducidad TWU),
 *    iconos, robots— **pasa directo a la red**: la app gestiona esos
 *    datos con su propio TTL y, si el service worker se los guardara a
 *    ciegas, «Actualizar ahora» y la caducidad dejarían de servir.
 *    (También es lo que espera Playwright: `page.route` no intercepta
 *    las peticiones que coge el service worker.)
 *
 * La app es 100 % cliente, así que con la caché del shell es suficiente:
 * los datos viven en localStorage/IndexedDB (y la nube, cuando hay
 * sesión). El registro está en `main.ts` y solo en producción.
 */

const CACHE = 'swinglab-shell-v1'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((llaves) =>
        Promise.all(
          llaves.filter((k) => k.startsWith('swinglab-shell-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // navegación: red primero, caché si no hay (el valor del spec es
  // 'navigate' — con 'navigation' la rama nunca entraba y la navegación
  // caía a red: sin internet se rompía)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone()
          void caches.open(CACHE).then((cache) => cache.put('/', copia))
          return res
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // estáticos con hash: caché primero. Todo lo que NO es /assets pasa
  // a la red sin más (ver la cabecera: TTL de catálogos y stubs de e2e)
  if (!url.pathname.startsWith('/assets/')) return

  event.respondWith(
    caches.match(req).then(
      (guardado) =>
        guardado ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copia = res.clone()
            void caches.open(CACHE).then((cache) => cache.put(req, copia))
          }
          return res
        }),
    ),
  )
})
