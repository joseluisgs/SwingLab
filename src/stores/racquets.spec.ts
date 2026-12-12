// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CATALOG_TTL_MS, useRacquetsStore } from '@/stores/racquets'
import { idbDel, idbGet, idbSet } from '@/services/storage/idb'

const KEY = 'cat.racqix'

const RAW = {
  dataset_version: '2026.1',
  last_updated: '2026-07-04',
  racquets: [
    {
      slug: 'yonex-ezone-100-2025',
      brand: 'Yonex',
      model: 'Ezone',
      year: '2025',
      weight: 300,
      swingweight: 320,
      ra: 68,
      balance_mm: 320,
      head_size: 100,
      string_pattern: '16x19',
    },
    {
      slug: 'babolat-pure-drive-2024',
      brand: 'Babolat',
      model: 'Pure Drive',
      year: '2024',
      weight: 300,
      swingweight: null,
      ra: 69,
      balance_mm: 315,
      head_size: 100,
      string_pattern: '16x19',
    },
  ],
}

function okFetch() {
  return vi.fn().mockResolvedValue({ ok: true, json: async () => RAW })
}

function failFetch(status = 500) {
  return vi.fn().mockResolvedValue({ ok: false, status })
}

describe('store racquets (IndexedDB)', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await idbDel(KEY)
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('descarga, persiste en IndexedDB y busca en local', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    expect(store.ready).toBe(false)

    await store.ensureCatalog()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(store.ready).toBe(true)
    expect(store.catalog?.version).toBe('2026.1')

    const cached = await idbGet<{ t: number; data: { version: string } }>(KEY)
    expect(cached?.t).toBeGreaterThan(0)
    expect(cached?.data.version).toBe('2026.1')

    expect(store.search('ezone').map((r) => r.slug)).toEqual(['yonex-ezone-100-2025'])
    expect(store.search('babolat')).toHaveLength(1)
    expect(store.search('')).toEqual([])
  })

  it('con copia fresca no vuelve a la red', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    await store.ensureCatalog()
    await store.ensureCatalog()
    await store.ensureCatalog()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('un store nuevo arranca vacío y se rehidrata desde IndexedDB sin red', async () => {
    vi.stubGlobal('fetch', okFetch())
    await useRacquetsStore().ensureCatalog()

    setActivePinia(createPinia())
    const fetchMock = failFetch()
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    // la hidratación es asíncrona: el store nuevo aún no tiene la copia
    expect(store.ready).toBe(false)

    await store.ensureCatalog()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(store.ready).toBe(true)
    expect(store.search('ezone')).toHaveLength(1)
  })

  it('pasado el TTL (24 h) vuelve a la red', async () => {
    // sin relojes falsos: los fake timers bloquean la cola interna de
    // fake-indexeddb. Se envejece la copia local y se hidrata de nuevo.
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    const first = useRacquetsStore()
    await first.ensureCatalog()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const cached = await idbGet<{ t: number; data: unknown }>(KEY)
    expect(cached).toBeTruthy()
    await idbSet(KEY, { t: Date.now() - CATALOG_TTL_MS - 1, data: cached!.data })

    setActivePinia(createPinia())
    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(store.isStale).toBe(false)
  })

  it('force descarga aunque haya copia fresca', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    await store.ensureCatalog()
    await store.ensureCatalog({ force: true })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('si la red falla con copia previa, sigue funcionando y anota el error', async () => {
    vi.stubGlobal('fetch', okFetch())
    const store = useRacquetsStore()
    await store.ensureCatalog()

    vi.stubGlobal('fetch', failFetch(503))
    await store.ensureCatalog({ force: true })

    expect(store.ready).toBe(true)
    expect(store.catalog?.racquets).toHaveLength(2)
    expect(store.error).toContain('503')
    expect(store.search('ezone')).toHaveLength(1)
  })

  it('sin copia y con la red caída: error y no listo', async () => {
    vi.stubGlobal('fetch', failFetch(0))

    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(store.ready).toBe(false)
    expect(store.error).toBeTruthy()
    expect(store.loading).toBe(false)
  })

  it('entrada inválida en la caché se ignora (no rompe el arranque)', async () => {
    await idbSet(KEY, 'no soy un catálogo')
    vi.stubGlobal('fetch', failFetch(0))

    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(store.ready).toBe(false)
    expect(store.isStale).toBe(true)
    expect(store.error).toBeTruthy()
  })
})
