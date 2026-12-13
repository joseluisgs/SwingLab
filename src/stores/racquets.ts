import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { idbGet, idbSet } from '@/services/storage/idb'
import {
  buildIndex,
  fetchCatalog,
  searchRacquets,
  type RacquetCatalog,
  type RacquetEntry,
} from '@/services/racqix'
import { fetchTwuCatalog, type TwuCatalog } from '@/services/data/twu'
import { mergeWithTwu } from '@/services/data/merge'

/** Clave con namespace dentro de la almacén `kv` de IndexedDB. */
const CATALOG_KEY = 'cat.racqix'
const TWU_KEY = 'cat.twu'

/** El dataset cambia poco (última actualización: julio de 2026). */
export const CATALOG_TTL_MS = 24 * 60 * 60 * 1000

/**
 * El volcado TWU lo publicamos nosotros (`public/data/twu.json`) y el cron
 * de Actions lo refresca el 1 de cada mes → la copia local sirve 30 días.
 */
export const TWU_TTL_MS = 30 * 24 * 60 * 60 * 1000

interface CachedCatalog {
  t: number
  data: RacquetCatalog
}

interface CachedTwu {
  t: number
  data: TwuCatalog
}

/** Entrada de caché solo válida si trae marca de tiempo y un array de raquetas. */
function validCache(entry: unknown): entry is CachedCatalog {
  const e = entry as CachedCatalog | null
  return !!e && typeof e.t === 'number' && Array.isArray(e.data?.racquets)
}

function validTwuCache(entry: unknown): entry is CachedTwu {
  const e = entry as CachedTwu | null
  return !!e && typeof e.t === 'number' && Array.isArray(e.data?.racquets)
}

/**
 * Catálogo de raquetas reales con caché local (TTL de 24 h) y búsqueda.
 *
 * **Almacenamiento híbrido (opción 3, §12 del estudio)**: el catálogo vive
 * en **IndexedDB** (240 kB y creciendo — cuerdas, fotos —; `localStorage`
 * tiene techo de 5 MB y su API síncrona bloquea el hilo), mientras que
 * ajustes y avisos siguen en `localStorage`. La segunda visita (y cualquier
 * visita sin red con datos previos) funciona **sin service worker**: la
 * caché es de la app, no del navegador.
 *
 * **Dos snapshots, un catálogo** (§10 del estudio de TWU): Racqix + el
 * volcado de racquetfinder.com, descargado **desde nuestro hosting** en
 * background (el navegador nunca rastrea TWU). `catalog` ya devuelve el
 * resultado **fusionado**, así que el resto de la app no se entera de que
 * hay dos fuentes; `origen: 'twu'` dice de dónde sale cada número.
 *
 * La hidratación es **asíncrona**: un store recién creado arranca vacío
 * (`ready === false`) hasta el primer `ensureCatalog()`, que primero lee la
 * copia local y solo va a la red si hace falta.
 */
export const useRacquetsStore = defineStore('racquets', () => {
  /** Snapshot de Racqix (identidad, fotos, año). */
  const fuente = ref<RacquetCatalog | null>(null)
  const fetchedAt = ref<number>(0)
  /** Snapshot de TWU (specs de banco). Puede faltar: la app no depende de él. */
  const twu = ref<TwuCatalog | null>(null)
  const twuFetchedAt = ref<number>(0)
  const twuError = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  /** Si ya se intentó leer la caché en este store (una sola vez). */
  let hydrated = false

  /** Catálogo fusionado: lo que ven búsqueda, ficha e informe. */
  const catalog = computed<RacquetCatalog | null>(() =>
    fuente.value
      ? {
          ...fuente.value,
          racquets: mergeWithTwu(fuente.value.racquets, twu.value?.racquets ?? []),
        }
      : null,
  )

  /** Texto de búsqueda precargado, junto al catálogo. */
  const index = computed<string[]>(() => (catalog.value ? buildIndex(catalog.value.racquets) : []))
  const isStale = computed(
    () => fetchedAt.value === 0 || Date.now() - fetchedAt.value > CATALOG_TTL_MS,
  )
  const ready = computed(() => catalog.value !== null)

  /** Fechas para la pantalla de fuentes («TWU 13/12/2026 · Racqix v…»). */
  const fuentes = computed(() => ({
    racqix: { actualizado: fetchedAt.value, version: fuente.value?.version ?? '' },
    twu: {
      actualizado: twuFetchedAt.value,
      version: twu.value?.version ?? '',
      error: twuError.value,
    },
  }))

  /** Carga las dos copias de IndexedDB (si las hay) una sola vez por store. */
  async function hydrate(): Promise<void> {
    if (hydrated) return
    hydrated = true
    const [cache, cacheTwu] = await Promise.all([
      idbGet<CachedCatalog>(CATALOG_KEY),
      idbGet<CachedTwu>(TWU_KEY),
    ])
    if (validCache(cache)) {
      fuente.value = cache.data
      fetchedAt.value = cache.t
    }
    if (validTwuCache(cacheTwu)) {
      twu.value = cacheTwu.data
      twuFetchedAt.value = cacheTwu.t
    }
  }

  /**
   * Baja `public/data/twu.json` (nuestro hosting) si la copia local está
   * caducada. **Nunca es bloqueante**: si falla (sin red la primera vez),
   * la app sigue con Racqix y el aviso queda en `twuError`.
   */
  async function ensureTwu(force = false): Promise<void> {
    try {
      if (!force && twu.value !== null && Date.now() - twuFetchedAt.value < TWU_TTL_MS) {
        return
      }
      const data = await fetchTwuCatalog()
      twu.value = data
      twuFetchedAt.value = Date.now()
      twuError.value = null
      await idbSet(TWU_KEY, { t: twuFetchedAt.value, data } satisfies CachedTwu)
    } catch (e) {
      // sin TWU no se corta nada: Racqix sigue siendo el catálogo base
      twuError.value = e instanceof Error ? e.message : String(e)
    }
  }

  /**
   * Asegura el catálogo: primero la copia local, y si no está o está
   * caducada, la descarga. Si la red falla pero hay copia previa, se
   * sigue funcionando con ella (el error queda anotado). El volcado TWU se
   * descarga en el mismo paso, sin bloquear la búsqueda.
   */
  async function ensureCatalog(options: { force?: boolean } = {}): Promise<void> {
    if (loading.value) return
    loading.value = true
    error.value = null
    try {
      await hydrate()
      if (!options.force && fuente.value !== null && !isStale.value) {
        await ensureTwu(options.force)
        return
      }
      try {
        const data = await fetchCatalog()
        fuente.value = data
        fetchedAt.value = Date.now()
        await idbSet(CATALOG_KEY, { t: fetchedAt.value, data } satisfies CachedCatalog)
      } catch (e) {
        if (fuente.value === null) throw e
        error.value = e instanceof Error ? e.message : String(e)
      }
      await ensureTwu(options.force)
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      loading.value = false
    }
  }

  /** Búsqueda local instantánea (sin red). */
  function search(query: string, limit = 20): RacquetEntry[] {
    if (catalog.value === null) return []
    return searchRacquets(catalog.value.racquets, query, limit, index.value)
  }

  return {
    catalog,
    fetchedAt,
    fuentes,
    loading,
    error,
    twuError,
    ready,
    isStale,
    ensureCatalog,
    search,
  }
})
