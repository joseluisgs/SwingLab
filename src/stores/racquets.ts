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
import { fusionar } from '@/services/data/fusion'
import { useSettingsStore } from '@/stores/settings'

/** Clave con namespace dentro de la almacén `kv` de IndexedDB. */
const CATALOG_KEY = 'cat.racqix'
const TWU_KEY = 'cat.twu'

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
 * Catálogo de raquetas reales con caché local, búsqueda y **dos fuentes**.
 *
 * **Almacenamiento híbrido (opción 3, §12 del estudio)**: los catálogos
 * viven en **IndexedDB**, mientras que ajustes y avisos siguen en
 * `localStorage`. La segunda visita (y cualquier visita sin red con datos
 * previos) funciona **sin service worker**: la caché es de la app, no del
 * navegador.
 *
 * **Racqix + TWU, un solo catálogo** (§10 del estudio): Racqix aporta la
 * identidad y las fotos; el volcado de racquetfinder.com (TWU), descargado
 * **desde nuestro hosting**, aporta las magnitudes de banco. La fusión se
 * calcula en un **worker** (~100 ms) para no congelar la interfaz, y el
 * resultado es lo que ven `search`, la ficha y el informe: `origen: 'twu'`
 * dice de dónde sale cada número.
 *
 * **Caducidad**: la controla el usuario en Configuración → fuentes de
 * datos (1 · 7 · 15 · 30 días). Mientras no pasa, manda la copia local:
 * cero consultas.
 *
 * La hidratación es **asíncrona**: un store recién creado arranca vacío
 * (`ready === false`) hasta el primer `ensureCatalog()`, que primero lee la
 * copia local y solo va a la red si hace falta.
 */
export const useRacquetsStore = defineStore('racquets', () => {
  const settings = useSettingsStore()

  /** Snapshot de Racqix (identidad, fotos, año). */
  const fuente = ref<RacquetCatalog | null>(null)
  const fetchedAt = ref<number>(0)
  /** Snapshot de TWU (specs de banco). Puede faltar: la app no depende de él. */
  const twu = ref<TwuCatalog | null>(null)
  const twuFetchedAt = ref<number>(0)
  const twuError = ref<string | null>(null)
  /** Catálogo fusionado: lo que ven búsqueda, ficha e informe. */
  const catalog = ref<RacquetCatalog | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  /**
   * Paso que se está ejecutando en la actualización (`racqix` → `twu` →
   * `fusion`): la pantalla de fuentes lo pinta mientras dura, para que se
   * vea que algo se está descargando (petición del autor, 13/12/2026).
   */
  const paso = ref<'racqix' | 'twu' | 'fusion' | null>(null)
  /** Si ya se intentó leer la caché en este store (una sola vez). */
  let hydrated = false

  /** Caducidad elegida en Configuración (en milisegundos). */
  const ttlMs = computed(() => settings.ttlDias * 24 * 60 * 60 * 1000)

  /** Texto de búsqueda precargado, junto al catálogo. */
  const index = computed<string[]>(() => (catalog.value ? buildIndex(catalog.value.racquets) : []))
  const isStale = computed(
    () => fetchedAt.value === 0 || Date.now() - fetchedAt.value > ttlMs.value,
  )
  const ready = computed(() => catalog.value !== null)

  /** Fechas y tamaños para la pantalla de fuentes («TWU 13/12/2026 · …»). */
  const fuentes = computed(() => ({
    racqix: {
      actualizado: fetchedAt.value,
      version: fuente.value?.version ?? '',
      fichas: fuente.value?.racquets.length ?? 0,
    },
    twu: {
      actualizado: twuFetchedAt.value,
      version: twu.value?.version ?? '',
      fichas: twu.value?.racquets.length ?? 0,
      error: twuError.value,
    },
    /** Fichas del catálogo ya fusionado (lo que se busca y se pinta). */
    total: catalog.value?.racquets.length ?? 0,
  }))

  /** Recalcula el catálogo fusionado (en el worker cuando el navegador lo admite). */
  async function recomputar(): Promise<void> {
    if (!fuente.value) {
      catalog.value = null
      return
    }
    const merged = await fusionar({
      racqix: fuente.value.racquets,
      twu: twu.value?.racquets ?? [],
    })
    catalog.value = { ...fuente.value, racquets: merged }
  }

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
      if (!force && twu.value !== null && Date.now() - twuFetchedAt.value < ttlMs.value) return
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
      const caducado = options.force || fuente.value === null || isStale.value
      if (caducado) {
        paso.value = 'racqix'
        try {
          const data = await fetchCatalog()
          fuente.value = data
          fetchedAt.value = Date.now()
          await idbSet(CATALOG_KEY, { t: fetchedAt.value, data } satisfies CachedCatalog)
        } catch (e) {
          if (fuente.value === null) throw e
          error.value = e instanceof Error ? e.message : String(e)
        }
      }
      paso.value = 'twu'
      await ensureTwu(options.force)
      paso.value = 'fusion'
      await recomputar()
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      paso.value = null
      loading.value = false
    }
  }

  /** Búsqueda local instantánea (sin red). */
  function search(query: string, limit = 20): RacquetEntry[] {
    if (catalog.value === null) return []
    return searchRacquets(catalog.value.racquets, query, limit, index.value)
  }

  /** Ficha completa por slug (para informes que solo guardan la identidad). */
  function findBySlug(slug: string): RacquetEntry | undefined {
    return catalog.value?.racquets.find((r) => r.slug === slug)
  }

  return {
    catalog,
    fetchedAt,
    fuentes,
    loading,
    paso,
    error,
    twuError,
    ready,
    isStale,
    ensureCatalog,
    search,
    findBySlug,
  }
})
