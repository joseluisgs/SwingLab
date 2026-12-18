<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus, faTrash, faUpload } from '@fortawesome/free-solid-svg-icons'
import MassBar from './MassBar.vue'
import MgrBar from './MgrBar.vue'
import QrPanel from './QrPanel.vue'
import RacquetDiagram from './RacquetDiagram.vue'
import RangeBar from './RangeBar.vue'
import SavedList from './SavedList.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import { useSettingsStore } from '@/stores/settings'
import { pickRacquet } from '@/services/analysis/fromCatalog'
import { buildReport, type AnalysisReport } from '@/services/analysis/report'
import { useReportBars } from '@/services/analysis/bars'
import { useComparisonData } from '@/services/analysis/compareRows'
import { useReportDerived, type DerivedStat } from '@/services/analysis/derived'
import {
  ANALYSIS_INITIAL,
  fieldRule,
  type AnalysisInput,
  type OptionalFieldId,
} from '@/services/analysis/schema'
import { validateInput } from '@/services/analysis/validate'
import { loadSaved, readSaved, type SavedAnalysis } from '@/services/analysis/store'
import { comparisonUrl, saveComparison, type Comparison } from '@/services/analysis/comparison'
import { cmToInches, roundTo } from '@/services/physics/units'
import type { RacquetEntry, RacquetRef } from '@/services/racqix'

/**
 * Comparativa A/B — dos análisis lado a lado.
 *
 * **Tres formas de rellenar cada lado** (petición del autor, 14/12/2026):
 * el buscador una vez por lado, un informe guardado, o el análisis actual
 * de la otra pestaña trasladado a A o a B.
 *
 * **Secciones idénticas al informe** («tienes que unificar todo para que la
 * navegación en las dos pestañas y las secciones sean lo más parecidas
 * posibles»): mismos títulos y mismo orden — datos, cómo está configurada,
 * rangos, cómo se comporta, diagrama, guardar y compartir, guardados — con
 * la gráfica de cada lado dentro de su tarjeta.
 *
 * **La tabla lo reúne todo**: características completas (peso, balance,
 * longitud, cabeza, puño, patrón, SW, TW, RA, perfil del marco) y todas
 * las calculadas (masa desglosada, puntos de balance, MGR/I, polarización,
 * retroceso, CoP, nodo, banda del punto dulce, % en el aro, geometría).
 *
 * **Δ = A − B**: positivo en azul (adelanta A), negativo en naranja
 * (adelanta B), cero en negro — con el signo y el color se ve quién gana.
 * A es azul (`--sl-accent`) y B naranja (`--sl-after`), el mismo naranja
 * contrastado del «después» en experimentación.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{
  /** Lado A (azul). */
  a: AnalysisInput | null
  /** Lado B (naranja). */
  b: AnalysisInput | null
  /** Análisis válido de la pestaña Análisis, para trasladarlo a un lado. */
  current: AnalysisInput | null
}>()

const emit = defineEmits<{
  'update:a': [value: AnalysisInput | null]
  'update:b': [value: AnalysisInput | null]
}>()

type SideKey = 'a' | 'b'
type Winner = 'a' | 'b' | 'tie' | null

const savedAnalyses = ref<SavedAnalysis[]>(readSaved())
/** Guardado que se quiere cargar en cada lado (select + «Cargar»). */
const loadSel = ref<Record<SideKey, string>>({ a: '', b: '' })

const sides = computed<{ key: SideKey; tag: string; value: AnalysisInput | null }[]>(() => [
  { key: 'a', tag: 'A', value: props.a },
  { key: 'b', tag: 'B', value: props.b },
])

/** Los dos lados tienen análisis válido: solo entonces hay pareja que salvar. */
const complete = computed(() => props.a !== null && props.b !== null)

/* --------------------------- informes --------------------------- */

function reportOf(input: AnalysisInput | null): AnalysisReport | null {
  if (!input || validateInput(input).length > 0) return null
  return buildReport(input)
}

const reportA = computed(() => reportOf(props.a))
const reportB = computed(() => reportOf(props.b))

/**
 * Filas de «Datos de la raqueta»: la MISMA pieza que en la comparativa de
 * experimentación (`useComparisonData`) — métricas, perfil del marco,
 * balance en puntos y geometría — para que las dos tablas no diverjan.
 */
const dataRows = useComparisonData(
  () => reportA.value,
  () => reportB.value,
)

/** Gráficas y números de cada lado, con la misma lógica que el informe. */
const barsA = useReportBars(() => reportA.value)
const barsB = useReportBars(() => reportB.value)
const derivedA = useReportDerived(() => reportA.value)
const derivedB = useReportDerived(() => reportB.value)

/* ------------------- gráficas superpuestas: A azul · B naranja -------------------
   El autor (14/12/2026): «en Tu raqueta en comparación con la media ahí
   superpones las dos, una en azul y otra en naranja y nos ahorramos
   repetir… en Cómo se comporta superpones los valores… Diagrama · balance /
   punto dulce superpon». Una sola gráfica con las dos marcas, no dos
   columnas iguales. */

/** Cada barra con el valor de los dos lados, alineadas por id. */
const barRows = computed(() => {
  const aById = new Map(barsA.value.map((b) => [b.id, b]))
  const bById = new Map(barsB.value.map((b) => [b.id, b]))
  return [...new Set([...aById.keys(), ...bById.keys()])].map((id) => {
    const a = aById.get(id)
    const b = bById.get(id)
    const base = a ?? b!
    return {
      id,
      label: base.label,
      value: a ? a.value : b!.value,
      // Solo hay dos marcas si el lado tiene la magnitud en los dos.
      alt: a && b ? b.value : undefined,
      // Si solo está relleno B, su única marca va en naranja.
      side: (a ? 'a' : 'b') as 'a' | 'b',
      min: base.min,
      max: base.max,
      typical: base.typical,
      unit: base.unit,
      decimals: base.decimals,
      provenance: base.provenance,
    }
  })
})

/** Números sueltos de los dos lados, cada uno en su color y con su Δ. */
const statRows = computed(() => {
  const fmt = (s: DerivedStat | undefined): string =>
    s ? `${s.value}${s.unit ? ` ${s.unit}` : ''}` : '—'
  const aById = new Map(derivedA.value.map((s) => [s.id, s]))
  const bById = new Map(derivedB.value.map((s) => [s.id, s]))
  return [...new Set([...aById.keys(), ...bById.keys()])].map((id) => {
    const a = aById.get(id)
    const b = bById.get(id)
    // Δ = A − B con el MISMO esquema de color que la tabla: azul si adelanta
    // A, naranja si adelanta B, negro si empatan. La banda se compara por su
    // longitud (distancia CoP → nodo), no por sus extremos.
    const { text: delta, winner } =
      id === 'band'
        ? bandDelta(reportA.value, reportB.value)
        : deltaOf(id, a?.num ?? null, b?.num ?? null)
    return {
      id,
      label: (a ?? b!)!.label,
      a: fmt(a),
      b: fmt(b),
      delta,
      winner,
    }
  })
})

/**
 * Filas de masa (marco, cuerdas, overgrip, antivibrador) con su incremento:
 * las pinta SOLO la sección «Cómo está configurada», que es donde están las
 * barras — en la tabla no se repiten (petición del autor, 14/12/2026:
 * «¿y por qué repites esta fila? la del peso ya la he comparado en la
 * primera fila de datos de raqueta»).
 */
const massRows = computed<Row[]>(() => {
  const ra = reportA.value
  const rb = reportB.value
  // ¿El montaje lleva componentes en algún lado? Si ninguno los lleva, el
  // marco es exactamente el peso de la primera fila de «Datos de la raqueta»
  // y compararlo otra vez sería repetir la misma cifra.
  const mounted =
    (ra !== null && ra.mass.componentsG > 0) || (rb !== null && rb.mass.componentsG > 0)
  const masses: {
    id: string
    key: 'frameG' | 'stringsG' | 'overgripG' | 'damperG'
    labelKey: string
  }[] = [
    { id: 'massFrame', key: 'frameG', labelKey: 'analysis.mass.frame' },
    { id: 'massStrings', key: 'stringsG', labelKey: 'analysis.mass.strings' },
    { id: 'massOvergrip', key: 'overgripG', labelKey: 'analysis.mass.overgrip' },
    { id: 'massDamper', key: 'damperG', labelKey: 'analysis.mass.damper' },
  ]
  const out: Row[] = []
  for (const m of masses) {
    if (m.key === 'frameG' && !mounted) continue
    // Los componentes solo aparecen si el montaje los lleva: si no, la fila
    // daría a entender que esos gramos ya están en el peso (misma regla que
    // en el informe, petición del autor 11/12/2026).
    const va = ra ? ra.mass[m.key] : null
    const vb = rb ? rb.mass[m.key] : null
    const onA = ra !== null && (m.key === 'frameG' || ra.mass[m.key] > 0)
    const onB = rb !== null && (m.key === 'frameG' || rb.mass[m.key] > 0)
    if (!onA && !onB) continue
    const { text, winner } = deltaOf(m.id, va, vb)
    out.push({
      id: m.id,
      label: t(m.labelKey),
      unit: t('analysis.unit.g'),
      a: onA && va !== null ? num(va, 1) : '—',
      b: onB && vb !== null ? num(vb, 1) : '—',
      delta: text,
      winner,
    })
  }
  return out
})

/** Polarización de cada lado, con su letra, bajo la barra del MGR/I. */
const polNotes = computed(() => ({
  a: reportA.value ? `A · ${t(`analysis.polarizationText.${reportA.value.polarization}`)}` : '',
  b: reportB.value ? `B · ${t(`analysis.polarizationText.${reportB.value.polarization}`)}` : '',
}))

/** Informe que pinta el diagrama: B si está, si no el A. */
const mainReport = computed(() => reportB.value ?? reportA.value)

/** Estado del lado A para superponerlo en azul dentro del diagrama de B. */
const beforeA = computed(() => {
  const r = reportA.value
  return r
    ? { balanceMm: r.input.balanceMm, copCm: r.band.copCm, nodeCm: r.band.nodeCm }
    : undefined
})

/** Rótulos A/B de la leyenda del diagrama. */
const diagramLegend = computed(() => ({
  before: `A · ${titleOf({ value: props.a })}`,
  after: `B · ${titleOf({ value: props.b })}`,
}))

/* --------------------------- relleno --------------------------- */

/**
 * Id y nombre de la comparativa cargada desde la lista (vacío si ninguna).
 *
 * Sirven para que «salvar como» **reemplace en el sitio** (mismo id, sin
 * duplicados en la nube) y para enseñar el nombre en el campo — igual que
 * en Análisis y Experimentación (patrón unificado, 18/12/2026).
 */
const savedId = ref('')
const savedName = ref('')
/** Recrea la lista al salvar: si no, se queda con el nombre y la fecha viejos. */
const savedTick = ref(0)

/** Mientras se carga una pareja de la lista, tocar un lado no la suelta. */
let cargando = false

function setSide(key: SideKey, value: AnalysisInput | null): void {
  // Si el usuario cambia un lado, ya no es la pareja guardada: se suelta
  // el enlace para que guardar cree una entrada nueva y no pise la anterior.
  if (!cargando) {
    savedId.value = ''
    savedName.value = ''
  }
  if (key === 'a') emit('update:a', value)
  else emit('update:b', value)
}

/** Buscador: rellena ese lado con la raqueta elegida (sin pisar lo tecleado). */
function pick(key: SideKey, entry: RacquetEntry): void {
  const base = key === 'a' ? props.a : props.b
  setSide(key, pickRacquet(base ?? ANALYSIS_INITIAL, entry))
}

/** Guardado: carga el análisis elegido en ese lado. */
function loadInto(key: SideKey): void {
  const id = loadSel.value[key]
  const item = savedAnalyses.value.find((s) => s.id === id)
  if (!item) return
  const next = loadSaved(item)
  if (next) setSide(key, next)
  loadSel.value[key] = ''
}

/** Traslada el análisis de la otra pestaña a ese lado. */
function useCurrent(key: SideKey): void {
  if (props.current) setSide(key, props.current)
}

function clear(key: SideKey): void {
  setSide(key, null)
}

/** Carga una pareja completa desde la lista de comparativas guardadas. */
function loadPair(value: Comparison): void {
  cargando = true
  setSide('a', value.a)
  setSide('b', value.b)
  cargando = false
}

/** La lista dice qué comparativa se cargó: su nombre va al campo. */
function onLoaded(meta: { id: string; name: string }): void {
  savedId.value = meta.id
  savedName.value = meta.name
}

function saveAs(name: string, id?: string): void {
  if (!complete.value) return
  // Nombre vacío = el que ya tiene (nunca un renombrado a la fuerza).
  const efectivo = name.trim() || savedName.value || name
  const next = saveComparison(
    efectivo,
    { a: props.a, b: props.b },
    (id ?? savedId.value) || undefined,
  )
  const hecho = next[0]
  savedId.value = hecho?.id ?? ''
  savedName.value = hecho?.name ?? ''
  savedTick.value += 1
}

/** URL absoluta de la pareja para el QR, el enlace y la ventana de compartir. */
const shareUrl = computed(() =>
  complete.value ? comparisonUrl({ a: props.a, b: props.b }, window.location.origin) : '',
)

/** Nombre de archivo del QR: las dos raquetas, «A vs B». */
const fileNameBase = computed(() => {
  const tag = (i: AnalysisInput | null): string =>
    i?.racquet?.name ?? i?.alias ?? i?.weightG?.toString() ?? ''
  const both = `${tag(props.a)} vs ${tag(props.b)}`.trim()
  return both.replace(/^ vs | vs $/g, '') || 'swinglab-comparativa'
})

/* --------------------------- tabla --------------------------- */

interface Row {
  id: string
  label: string
  unit: string
  a: string
  b: string
  /** `null` cuando no hay dos números que restar (texto, o falta un lado). */
  delta: string | null
  /** Quién adelanta: azul A, naranja B, negro si empatan. */
  winner: Winner
}

interface Group {
  id: string
  title: string
  rows: Row[]
}

function decimalsOf(id: string): number {
  if (id === 'lengthCm') return 2
  if (id === 'mgrI') return 2
  // Magnitudes derivadas que se leen con decimal fijo (46,7 · 17,8 · 7,2).
  if (
    id === 'balanceMm' ||
    id === 'balancePoints' ||
    id === 'hoop' ||
    id === 'cop' ||
    id === 'node' ||
    id === 'geoGrip' ||
    id === 'geoThroat' ||
    id === 'geoHead' ||
    id === 'massFrame' ||
    id === 'massStrings' ||
    id === 'massOvergrip' ||
    id === 'massDamper' ||
    id === 'beamTip' ||
    id === 'beamWidth' ||
    id === 'beamThroat'
  ) {
    return 1
  }
  const step = fieldRule(id as OptionalFieldId)?.step ?? 1
  return step >= 1 ? 0 : 1
}

/**
 * Siempre con sus decimales: en una tabla de comparación «21» junto a
 * «21,02» parece un error de redondeo; con lo mismo en las dos columnas se
 * lee. Con 0 decimales no cambia nada.
 */
function num(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Δ = A − B con su signo y quién adelanta.
 *  · positivo → A por delante → azul;
 *  · negativo → B por delante → naranja;
 *  · cero → empate → negro.
 */
function deltaOf(
  id: string,
  a: number | string | null,
  b: number | string | null,
): { text: string | null; winner: Winner } {
  if (typeof a !== 'number' || typeof b !== 'number') return { text: null, winner: null }
  const d = roundTo(a - b, decimalsOf(id))
  if (d === 0) return { text: '0', winner: 'tie' }
  return {
    text: `${d > 0 ? '+' : '−'}${num(Math.abs(d), decimalsOf(id))}`,
    winner: d > 0 ? 'a' : 'b',
  }
}

/**
 * Banda del punto dulce: los dos extremos y la distancia entre ellos
 * («46,9 – 52,3 · 5,4»). La distancia es la que se compara: la banda es
 * una ZONA, no un punto (doc 01 §7.2).
 */
function bandText(r: AnalysisReport): string {
  const metric = settings.units === 'metric'
  const conv = (cm: number) => (metric ? cm : cmToInches(cm))
  const max = metric ? 1 : 2
  const f = (v: number) =>
    new Intl.NumberFormat(settings.locale, { maximumFractionDigits: max }).format(v)
  const from = conv(r.band.fromCm)
  const to = conv(r.band.toCm)
  return `${f(from)} – ${f(to)} · ${f(to - from)}`
}

/**
 * Δ de la banda: compara la LONGITUD de la banda — la distancia entre CoP y
 * nodo — y no dónde empieza o acaba (petición del autor, 14/12/2026:
 * «mires la distancia entre los dos puntos y las compares… compara cómo de
 * mayor es, en términos absolutos, no dónde empieza o termina»). Azul si la
 * de A es más larga, naranja si la de B, negro si miden lo mismo.
 */
function bandDelta(
  ra: AnalysisReport | null,
  rb: AnalysisReport | null,
): { text: string | null; winner: Winner } {
  if (!ra || !rb) return { text: null, winner: null }
  const dec = settings.units === 'metric' ? 1 : 2
  const widthOf = (r: AnalysisReport): number => {
    const cm = r.band.toCm - r.band.fromCm
    return settings.units === 'metric' ? cm : cmToInches(cm)
  }
  const d = roundTo(widthOf(ra) - widthOf(rb), dec)
  if (d === 0) return { text: '0', winner: 'tie' }
  return {
    text: `${d > 0 ? '+' : '−'}${num(Math.abs(d), dec)}`,
    winner: d > 0 ? 'a' : 'b',
  }
}

/** Longitud en la unidad configurada (cm o in) y su símbolo. */
function len(cm: number): { value: number; unit: string } {
  return settings.units === 'metric'
    ? { value: cm, unit: t('analysis.unit.cm') }
    : { value: cmToInches(cm), unit: 'in' }
}

/** Fila numérica genérica: dos valores, su Δ y quién adelanta. */
function row(id: string, label: string, unit: string, a: number | null, b: number | null): Row {
  const { text, winner } = deltaOf(id, a, b)
  return {
    id,
    label,
    unit,
    a: a === null ? '—' : num(a, decimalsOf(id)),
    b: b === null ? '—' : num(b, decimalsOf(id)),
    delta: text,
    winner,
  }
}

/** Fila de texto (patrón, polarización, clase…): sin Δ. */
function textRow(id: string, label: string, unit: string, a: string | null, b: string | null): Row {
  return { id, label, unit, a: a ?? '—', b: b ?? '—', delta: null, winner: null }
}

const groups = computed<Group[]>(() => {
  const ra = reportA.value
  const rb = reportB.value
  if (!ra && !rb) return []

  /* ------------------- 1. datos de la raqueta -------------------
     La MISMA pieza que la comparativa de experimentación
     (`useComparisonData`): métricas + perfil del marco + balance en
     puntos + geometría, con el puño sin repetir. */
  const data: Row[] = dataRows.value

  /* ------------------- 2. cómo está configurada -------------------
     Sin grupo en la tabla: esas filas viven en la sección de las barras,
     que es donde se comparan (no se repiten en dos sitios). */

  /* ------------------- 3. cómo se comporta ------------------- */

  const band = bandDelta(ra, rb)

  const beh: Row[] = [
    row('mgrI', t('analysis.derived.mgr'), '', ra?.mgrI ?? null, rb?.mgrI ?? null),
    textRow(
      'polarization',
      t('analysis.polarization.title'),
      '',
      ra ? t(`analysis.polarization.${ra.polarization}`) : null,
      rb ? t(`analysis.polarization.${rb.polarization}`) : null,
    ),
    row(
      'recoil',
      t('analysis.derived.recoil'),
      t('analysis.unit.kgcm2'),
      ra?.recoil ?? null,
      rb?.recoil ?? null,
    ),
    row(
      'cop',
      t('analysis.derived.cop'),
      len(0).unit,
      ra ? len(ra.copCm).value : null,
      rb ? len(rb.copCm).value : null,
    ),
    row(
      'node',
      t('analysis.derived.node'),
      len(0).unit,
      ra ? len(ra.nodeCm).value : null,
      rb ? len(rb.nodeCm).value : null,
    ),
    {
      // La banda se compara por su LONGITUD (distancia CoP → nodo), no por
      // dónde empieza o acaba: por eso el Δ no es la resta de los extremos.
      id: 'band',
      label: t('analysis.derived.band'),
      unit: len(0).unit,
      a: ra ? bandText(ra) : '—',
      b: rb ? bandText(rb) : '—',
      delta: band.text,
      winner: band.winner,
    },
    row('hoop', t('analysis.compare.hoop'), '%', ra?.hoopPct ?? null, rb?.hoopPct ?? null),
    textRow(
      'raClass',
      t('analysis.compare.raClass'),
      '',
      ra ? t(`analysis.raClass.${ra.raClass}`) : null,
      rb ? t(`analysis.raClass.${rb.raClass}`) : null,
    ),
  ]

  return [
    { id: 'data', title: t('analysis.report.data'), rows: data },
    { id: 'derived', title: t('analysis.report.derived'), rows: beh },
  ]
})

/** Filas visibles: para el estado vacío. */
const rowCount = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0))

/** Clase de color del Δ: azul gana A, naranja gana B, negro si empatan. */
function deltaClass(winner: Winner): string {
  if (winner === 'a') return 'is-a'
  if (winner === 'b') return 'is-b'
  return ''
}

/** Identidad de un lado para la cabecera: raqueta elegida o el nombre. */
function titleOf(side: { value: AnalysisInput | null }): string {
  const input = side.value
  if (!input) return ''
  return input.racquet?.name ?? input.alias ?? t('analysis.compare.untitled')
}

function photoOf(input: AnalysisInput | null): RacquetRef | null {
  return input?.racquet ?? null
}
</script>

<template>
  <section class="sl-cmp">
    <header class="sl-cmp__head">
      <h2>{{ t('analysis.compare.title') }}</h2>
      <p class="sl-cmp__hint">{{ t('analysis.compare.hint') }}</p>
    </header>

    <!-- ==================== los dos lados ==================== -->
    <div class="sl-cmp__sides">
      <section
        v-for="side in sides"
        :key="side.key"
        class="sl-card sl-cmp__side"
        :class="`sl-cmp__side--${side.key}`"
      >
        <h3 class="sl-card__title sl-cmp__sideTitle">
          <span class="sl-cmp__tag" aria-hidden="true">{{ side.tag }}</span>
          <span>{{ side.value ? titleOf(side) : t('analysis.compare.emptySide') }}</span>
          <button
            v-if="side.value"
            type="button"
            class="sl-btn sl-btn--ghost sl-cmp__clear no-print"
            @click="clear(side.key)"
          >
            <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            {{ t('analysis.compare.clear') }}
          </button>
        </h3>

        <RacquetPhoto v-if="photoOf(side.value)" :entry="photoOf(side.value)" />

        <div class="sl-cmp__fill no-print">
          <RacquetSearch :id-suffix="`-cmp-${side.key}`" @select="pick(side.key, $event)" />

          <div class="sl-cmp__row">
            <label class="sl-cmp__label" :for="`sl-cmp-load-${side.key}`">
              {{ t('analysis.compare.loadSaved') }}
            </label>
            <div class="sl-cmp__rowControls">
              <select
                :id="`sl-cmp-load-${side.key}`"
                v-model="loadSel[side.key]"
                class="sl-cmp__select"
              >
                <option value="">{{ t('analysis.compare.pickSaved') }}</option>
                <option v-for="item in savedAnalyses" :key="item.id" :value="item.id">
                  {{ item.name }}
                </option>
              </select>
              <button
                type="button"
                class="sl-btn sl-btn--ghost"
                :disabled="loadSel[side.key] === ''"
                @click="loadInto(side.key)"
              >
                <FontAwesomeIcon :icon="faUpload" aria-hidden="true" />
                {{ t('analysis.compare.load') }}
              </button>
            </div>
          </div>

          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            :disabled="current === null"
            :title="t('analysis.compare.useCurrentHint')"
            @click="useCurrent(side.key)"
          >
            <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
            {{ t('analysis.compare.useCurrent') }}
          </button>
        </div>
      </section>
    </div>

    <!-- ============ datos + características calculadas (tabla) ============ -->
    <section v-if="rowCount > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.data') }}</h3>
      <div class="sl-cmp__tableWrap">
        <table class="sl-cmp__table">
          <thead>
            <tr>
              <th scope="col">{{ t('analysis.compare.colData') }}</th>
              <th scope="col" class="sl-cmp__colA">{{ t('analysis.compare.colA') }}</th>
              <th scope="col" class="sl-cmp__colB">{{ t('analysis.compare.colB') }}</th>
              <th scope="col">{{ t('analysis.compare.colDelta') }}</th>
            </tr>
          </thead>
          <tbody v-for="group in groups" :key="group.id">
            <tr class="sl-cmp__group">
              <th colspan="4" scope="colgroup">{{ group.title }}</th>
            </tr>
            <tr v-for="r in group.rows" :key="r.id">
              <th scope="row">
                {{ r.label }}
                <span v-if="r.unit" class="sl-cmp__unit"> · {{ r.unit }}</span>
              </th>
              <td class="sl-num">{{ r.a }}</td>
              <td class="sl-num">{{ r.b }}</td>
              <td class="sl-num sl-cmp__delta" :class="deltaClass(r.winner)">
                {{ r.delta ?? '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="sl-card__note">{{ t('analysis.compare.foot') }}</p>
    </section>
    <p v-else class="sl-cmp__empty">{{ t('analysis.compare.emptyBoth') }}</p>

    <!-- ==================== cómo está configurada ==================== -->
    <section v-if="reportA || reportB" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.mass') }}</h3>
      <div class="sl-cmp__two">
        <div v-for="side in sides" :key="`mass-${side.key}`" class="sl-cmp__col">
          <p class="sl-cmp__colTag" :class="`sl-cmp__colTag--${side.key}`">
            {{ side.tag }} · {{ side.value ? titleOf(side) : t('analysis.compare.emptySide') }}
          </p>
          <MassBar
            v-if="side.key === 'a' ? reportA : reportB"
            :mass="(side.key === 'a' ? reportA : reportB)!.mass"
            :total-g="(side.key === 'a' ? reportA : reportB)!.input.weightG"
            :side="side.key"
          />
        </div>
      </div>
      <!-- El marco comparado: Δ = A − B con el esquema de color de siempre -->
      <dl class="sl-cmp__stats">
        <div v-for="m in massRows" :key="m.id" class="sl-stat">
          <dt>
            {{ m.label }}<span class="sl-cmp__unit"> · {{ m.unit }}</span>
          </dt>
          <dd class="sl-num">
            <span class="sl-cmp__valA">{{ m.a }}</span>
            <span class="sl-cmp__valB">{{ m.b }}</span>
            <span class="sl-cmp__delta" :class="deltaClass(m.winner)">{{ m.delta ?? '—' }}</span>
          </dd>
        </div>
      </dl>
    </section>

    <!-- ===== tu raqueta en comparación con la media (A y B superpuestas) ===== -->
    <section v-if="barRows.length > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.ranges') }}</h3>
      <p class="sl-cmp__legend">
        <span class="sl-cmp__legendItem sl-cmp__legendItem--a">
          <span class="sl-cmp__dot" aria-hidden="true" />A
        </span>
        <span class="sl-cmp__legendItem sl-cmp__legendItem--b">
          <span class="sl-cmp__dot" aria-hidden="true" />B
        </span>
      </p>
      <div class="sl-cmp__bars">
        <RangeBar
          v-for="r in barRows"
          :key="r.id"
          :label="r.label"
          :value="r.value"
          :alt="r.alt"
          :side="r.side"
          :min="r.min"
          :max="r.max"
          :typical="r.typical"
          :unit="r.unit"
          :decimals="r.decimals"
          :provenance="r.provenance"
        />
      </div>
    </section>

    <!-- ============ cómo se comporta (A y B superpuestos) ============ -->
    <section v-if="reportA || reportB" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.derived') }}</h3>
      <div class="sl-cmp__mgr">
        <MgrBar
          :value="(reportA ?? reportB)!.mgrI"
          :polarization="(reportA ?? reportB)!.polarization"
          :alt="reportA && reportB ? reportB.mgrI : undefined"
          :alt-polarization="reportA && reportB ? reportB.polarization : undefined"
          :side="reportA ? 'a' : 'b'"
        />
        <p class="sl-card__note sl-cmp__pol">
          <span v-if="polNotes.a" class="sl-cmp__polA">{{ polNotes.a }}</span>
          <span v-if="polNotes.b" class="sl-cmp__polB">{{ polNotes.b }}</span>
        </p>
      </div>
      <dl class="sl-cmp__stats">
        <div v-for="s in statRows" :key="s.id" class="sl-stat">
          <dt>{{ s.label }}</dt>
          <dd class="sl-num">
            <span class="sl-cmp__valA">{{ s.a }}</span>
            <span class="sl-cmp__valB">{{ s.b }}</span>
            <span class="sl-cmp__delta" :class="deltaClass(s.winner)">{{ s.delta ?? '—' }}</span>
          </dd>
        </div>
      </dl>
    </section>

    <!-- ============ diagrama · balance / punto dulce (superpuestos) ============ -->
    <section v-if="mainReport" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.diagram') }}</h3>
      <RacquetDiagram
        :balance-mm="mainReport.input.balanceMm"
        :cop-cm="mainReport.band.copCm"
        :node-cm="mainReport.band.nodeCm"
        :length-cm="mainReport.input.lengthCm ?? 68.58"
        :strung="mainReport.input.montaje.strung"
        :overgrip="mainReport.input.montaje.overgrip"
        :before="reportA && reportB ? beforeA : undefined"
        :legend="reportA && reportB ? diagramLegend : undefined"
        :side="reportB ? 'b' : 'a'"
      />
    </section>

    <!-- ==================== guardar y compartir ==================== -->
    <QrPanel
      v-if="complete"
      :url="shareUrl"
      :file-name-base="fileNameBase"
      :name-initial="savedName"
      title-key="analysis.compare.saveTitle"
      hint-key="analysis.compare.saveHint"
      name-key="analysis.compare.saveName"
      @save="saveAs"
    />
    <p v-else class="sl-cmp__need no-print">{{ t('analysis.compare.needBoth') }}</p>

    <!-- ============ guardados: misma lista que en Análisis ============ -->
    <SavedList
      :key="savedTick"
      kind="comparison"
      title-key="analysis.compare.savedList"
      empty-key="analysis.compare.emptySaved"
      @load-comparison="loadPair"
      @loaded="onLoaded"
      @update="saveAs"
    />
  </section>
</template>
