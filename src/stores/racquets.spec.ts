// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useRacquetsStore } from '@/stores/racquets'
import { useSettingsStore, TTL_DAYS } from '@/stores/settings'
import { idbDel, idbGet, idbSet } from '@/services/storage/idb'

const KEY = 'cat.racqix'
const TWU_KEY = 'cat.twu'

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

/** Ficha TWU que empareja con la Ezone de arriba (encordada, como publica TWU). */
const TWU_EZONE = {
  slug: 'twu-yez100',
  pcode: 'YEZ100',
  brand: 'Yonex',
  model: 'EZONE 100',
  year: 2025,
  name: 'Yonex EZONE 100 - 2025',
  weightG: 318,
  balancePts: 4,
  balanceMm: 330.2,
  swingweight: 315,
  ra: 68,
  headSizeIn2: 100,
  lengthIn: 27,
  beamMm: 26.5,
  stringPattern: '16x19',
  mainSkip: '8T,10T',
  tension: '50-60',
  composition: 'HM Graphite',
  powerLevel: 'Medium',
  tipShaft: '25.5mm / 27.5mm',
}

const TWU_RAW = {
  version: '2026-12-13',
  generatedAt: '2026-12-13T05:00:00.000Z',
  count: 1,
  racquets: [TWU_EZONE],
}

const esTwu = (url: unknown): boolean => String(url).includes('/data/twu.json')

/** Mock que responde según la URL: Racqix (RAW) o el volcado TWU. */
function okFetch(twu: unknown = TWU_RAW) {
  return vi
    .fn()
    .mockImplementation((url: string) =>
      Promise.resolve({ ok: true, json: async () => (esTwu(url) ? twu : RAW) }),
    )
}

function failFetch(status = 500) {
  return vi.fn().mockResolvedValue({ ok: false, status })
}

/** Peticiones al catálogo de Racqix (las de TWU se apuntan aparte). */
function racqixCalls(mock: ReturnType<typeof vi.fn>): number {
  return mock.mock.calls.filter(([url]) => !esTwu(url)).length
}

describe('store racquets (IndexedDB)', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await idbDel(KEY)
    await idbDel(TWU_KEY)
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

    expect(racqixCalls(fetchMock)).toBe(1)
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

    expect(racqixCalls(fetchMock)).toBe(1)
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

    expect(racqixCalls(fetchMock)).toBe(0)
    expect(store.ready).toBe(true)
    expect(store.search('ezone')).toHaveLength(1)
  })

  it('pasado el TTL elegido en Configuración vuelve a la red', async () => {
    // sin relojes falsos: los fake timers bloquean la cola interna de
    // fake-indexeddb. Se envejece la copia local y se hidrata de nuevo.
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    // TTL más corto del menú (1 día): la caducidad la manda Configuración
    useSettingsStore().setTtlDias(TTL_DAYS[0])
    const ttl = TTL_DAYS[0] * 24 * 60 * 60 * 1000

    const first = useRacquetsStore()
    await first.ensureCatalog()
    expect(racqixCalls(fetchMock)).toBe(1)

    const cached = await idbGet<{ t: number; data: unknown }>(KEY)
    expect(cached).toBeTruthy()
    await idbSet(KEY, { t: Date.now() - ttl - 1, data: cached!.data })

    setActivePinia(createPinia())
    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(racqixCalls(fetchMock)).toBe(2)
    expect(store.isStale).toBe(false)
  })

  it('con el TTL largo la copia local sigue valiendo (sin consultas)', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    useSettingsStore().setTtlDias(TTL_DAYS[TTL_DAYS.length - 1]!) // 30 días
    const store = useRacquetsStore()
    await store.ensureCatalog()
    expect(racqixCalls(fetchMock)).toBe(1)

    // una copia de hace 3 días no está caducada con TTL de 30
    const cached = await idbGet<{ t: number; data: unknown }>(KEY)
    await idbSet(KEY, {
      t: Date.now() - 3 * 24 * 60 * 60 * 1000,
      data: cached!.data,
    })

    setActivePinia(createPinia())
    const segunda = useRacquetsStore()
    await segunda.ensureCatalog()

    expect(racqixCalls(fetchMock)).toBe(1)
    expect(segunda.ready).toBe(true)
  })

  it('force descarga aunque haya copia fresca', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    await store.ensureCatalog()
    await store.ensureCatalog({ force: true })

    expect(racqixCalls(fetchMock)).toBe(2)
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

  it('fusiona TWU: el SW sale del banco y el origen queda anotado', async () => {
    vi.stubGlobal('fetch', okFetch())
    const store = useRacquetsStore()
    await store.ensureCatalog()

    const ezone = store.catalog?.racquets.find((r) => r.slug === 'yonex-ezone-100-2025')
    expect(ezone).toBeTruthy()
    // identidad de Racqix, magnitudes de TWU convertidas a sin encordar
    expect(ezone?.origen).toBe('twu')
    expect(ezone?.weightG).toBe(300)
    expect(ezone?.swingweight).toBe(286.2) // 315 − 28,8
    expect(ezone?.balanceMm).toBe(320)
    expect(ezone?.twu?.beamMm).toBe(26.5)
    expect(ezone?.twu?.composition).toBe('HM Graphite')
    // la identidad (slug, modelo, año) sigue siendo de Racqix
    expect(ezone?.model).toBe('Ezone')
    expect(ezone?.year).toBe(2025)
  })

  it('las fichas de TWU sin pareja entran en el catálogo', async () => {
    const solo = {
      ...TWU_RAW,
      count: 2,
      racquets: [
        TWU_EZONE,
        {
          ...TWU_EZONE,
          slug: 'twu-old1',
          pcode: 'OLD1',
          brand: 'Yonex',
          model: 'Old Model',
          year: 0,
          name: 'Yonex Old Model',
          headSizeIn2: 98,
        },
      ],
    }
    vi.stubGlobal('fetch', okFetch(solo))
    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(store.catalog?.racquets).toHaveLength(3)
    const nueva = store.catalog?.racquets.find((r) => r.slug === 'twu-old1')
    expect(nueva?.origen).toBe('twu')
    expect(nueva?.headSizeIn2).toBe(98)
    expect(store.search('old model').map((r) => r.slug)).toContain('twu-old1')
  })

  it('si el volcado TWU no está, la app sigue con Racqix', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string) =>
        Promise.resolve(
          esTwu(url) ? { ok: false, status: 404 } : { ok: true, json: async () => RAW },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)

    const store = useRacquetsStore()
    await store.ensureCatalog()

    expect(store.ready).toBe(true)
    expect(store.error).toBeNull()
    expect(store.twuError).toContain('404')
    expect(store.catalog?.racquets).toHaveLength(2)
    expect(store.catalog?.racquets[0]?.origen).toBeUndefined()
  })

  it('las fechas de las dos fuentes se exponen para la pantalla de fuentes', async () => {
    vi.stubGlobal('fetch', okFetch())
    const store = useRacquetsStore()
    await store.ensureCatalog()

    const f = store.fuentes
    expect(f.racqix.version).toBe('2026.1')
    expect(f.racqix.actualizado).toBeGreaterThan(0)
    expect(f.twu.version).toBe('2026-12-13')
    expect(f.twu.actualizado).toBeGreaterThan(0)
    expect(f.twu.error).toBeNull()
  })
})
