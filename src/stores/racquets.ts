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

/** Clave con namespace dentro de la almacén `kv` de IndexedDB. */
const CATALOG_KEY = 'cat.racqix'

/** El dataset cambia poco (última actualización: julio de 2026). */
export const CATALOG_TTL_MS = 24 * 60 * 60 * 1000

interface CachedCatalog {
  t: number
  data: RacquetCatalog
}

/** Entrada de caché solo válida si trae marca de tiempo y un array de raquetas. */
function validCache(entry: unknown): entry is CachedCatalog {
  const e = entry as CachedCatalog | null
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
 * La hidratación es **asíncrona**: un store recién creado arranca vacío
 * (`ready === false`) hasta el primer `ensureCatalog()`, que primero lee la
 * copia local y solo va a la red si hace falta.
 */
export const useRacquetsStore = defineStore('racquets', () => {
  const catalog = ref<RacquetCatalog | null>(null)
  const fetchedAt = ref<number>(0)
  const loading = ref(false)
  const error = ref<string | null>(null)
  /** Si ya se intentó leer la caché en este store (una sola vez). */
  let hydrated = false

  /** Texto de búsqueda precargado, junto al catálogo. */
  const index = computed<string[]>(() => (catalog.value ? buildIndex(catalog.value.racquets) : []))
  const isStale = computed(
    () => fetchedAt.value === 0 || Date.now() - fetchedAt.value > CATALOG_TTL_MS,
  )
  const ready = computed(() => catalog.value !== null)

  /** Carga la copia de IndexedDB (si la hay) una sola vez por store. */
  async function hydrate(): Promise<void> {
    if (hydrated) return
    hydrated = true
    const cached = await idbGet<CachedCatalog>(CATALOG_KEY)
    if (validCache(cached)) {
      catalog.value = cached.data
      fetchedAt.value = cached.t
    }
  }

  /**
   * Asegura el catálogo: primero la copia local, y si no está o está
   * caducada, la descarga. Si la red falla pero hay copia previa, se
   * sigue funcionando con ella (el error queda anotado).
   */
  async function ensureCatalog(options: { force?: boolean } = {}): Promise<void> {
    if (loading.value) return
    loading.value = true
    error.value = null
    try {
      await hydrate()
      if (!options.force && catalog.value !== null && !isStale.value) return
      try {
        const data = await fetchCatalog()
        catalog.value = data
        fetchedAt.value = Date.now()
        await idbSet(CATALOG_KEY, { t: fetchedAt.value, data } satisfies CachedCatalog)
      } catch (e) {
        if (catalog.value === null) throw e
        error.value = e instanceof Error ? e.message : String(e)
      }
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

  return { catalog, fetchedAt, loading, error, ready, isStale, ensureCatalog, search }
})
