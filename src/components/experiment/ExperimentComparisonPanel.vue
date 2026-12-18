<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus, faTrash, faUpload } from '@fortawesome/free-solid-svg-icons'
import QrPanel from '@/components/analysis/QrPanel.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import RacquetDiagram from '@/components/analysis/RacquetDiagram.vue'
import RangeBar from '@/components/analysis/RangeBar.vue'
import MgrBar from '@/components/analysis/MgrBar.vue'
import { useSettingsStore } from '@/stores/settings'
import { zoneAt } from '@/components/lab/racquet'
import { buildReport } from '@/services/analysis/report'
import { useComparisonData } from '@/services/analysis/compareRows'
import { ANALYSIS_INITIAL, BALANCE_RULE, TYPICAL, WEIGHT_RULE } from '@/services/analysis/schema'
import { pickRacquet } from '@/services/analysis/fromCatalog'
import { validateInput } from '@/services/analysis/validate'
import {
  compareExperiment,
  isPaired,
  type ExperimentComparison,
} from '@/services/experiment/compute'
import { splitMassText } from '@/services/experiment/mass'
import {
  experimentPairUrl,
  saveExperimentPair,
  type ExperimentPair,
} from '@/services/experiment/comparison'
import { loadSaved, readSaved, type SavedExperiment } from '@/services/experiment/store'
import { EXPERIMENT_VERSION, type ExperimentInput } from '@/services/experiment/schema'
import { balanceMmToPoints, cmToInches, roundTo } from '@/services/physics/units'
import type { RacquetEntry, RacquetRef } from '@/services/racqix'

/**
 * Comparativa A/B de experimentación — dos experimentos lado a lado.
 *
 * Réplica de la comparativa de Análisis (petición del autor, 14/12/2026:
 * «replicar esto en Experimentos»), con las mismas secciones que el informe
 * de un solo experimento — resumen, dónde quedan las masas, cómo se
 * comporta, diagrama, guardar y compartir, guardados — y el mismo esquema
 * de color: A en azul, B en naranja, Δ = A − B (azul adelanta A, naranja
 * adelanta B, negro si empatan).
 *
 * Tres formas de rellenar cada lado: el buscador (cambia los datos básicos
 * de ese lado), un experimento guardado, o el experimento actual de la
 * pestaña trasladado a A o a B.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{
  /** Lado A (azul). */
  a: ExperimentInput | null
  /** Lado B (naranja). */
  b: ExperimentInput | null
  /** Experimento válido de la pestaña, para trasladarlo a un lado. */
  current: ExperimentInput | null
}>()

const emit = defineEmits<{
  'update:a': [value: ExperimentInput | null]
  'update:b': [value: ExperimentInput | null]
}>()

type SideKey = 'a' | 'b'
type Winner = 'a' | 'b' | 'tie' | null

const savedExperiments = ref<SavedExperiment[]>(readSaved())
/** Experimento guardado que se quiere cargar en cada lado. */
const loadSel = ref<Record<SideKey, string>>({ a: '', b: '' })

const sides = computed<{ key: SideKey; tag: string; value: ExperimentInput | null }[]>(() => [
  { key: 'a', tag: 'A', value: props.a },
  { key: 'b', tag: 'B', value: props.b },
])

const complete = computed(() => props.a !== null && props.b !== null)

/* --------------------------- resultados --------------------------- */

function resultOf(input: ExperimentInput | null): ExperimentComparison | null {
  if (!input || validateInput(input.base).length > 0) return null
  return compareExperiment(input)
}

const resA = computed(() => resultOf(props.a))
const resB = computed(() => resultOf(props.b))

/** Informe de los datos básicos: mismas filas que el análisis. */
const baseA = computed(() =>
  props.a && validateInput(props.a.base).length === 0 ? buildReport(props.a.base) : null,
)
const baseB = computed(() =>
  props.b && validateInput(props.b.base).length === 0 ? buildReport(props.b.base) : null,
)

/**
 * Filas de «Datos de la raqueta»: la MISMA pieza que en la comparativa de
 * análisis (`useComparisonData`) — métricas, perfil del marco, balance en
 * puntos y geometría. Antes aquí solo salían las métricas y faltaba todo
 * lo demás (petición del autor, 14/12/2026).
 */
const dataRows = useComparisonData(
  () => baseA.value,
  () => baseB.value,
)

/* --------------------------- relleno --------------------------- */

/**
 * Id y nombre de la pareja cargada desde la lista (vacío si ninguna):
 * mismo patrón que en Análisis y Experimentación (18/12/2026).
 */
const savedId = ref('')
const savedName = ref('')
/** Recrea la lista al salvar: si no, se queda con el nombre y la fecha viejos. */
const savedTick = ref(0)

/** Mientras se carga una pareja de la lista, tocar un lado no la suelta. */
let cargando = false

function setSide(key: SideKey, value: ExperimentInput | null): void {
  // Cambiar un lado desde la pantalla suelta el enlace: guardar crea una
  // entrada nueva en vez de sobrescribir la pareja cargada.
  if (!cargando) {
    savedId.value = ''
    savedName.value = ''
  }
  if (key === 'a') emit('update:a', value)
  else emit('update:b', value)
}

/** Buscador: cambia los datos básicos de ese lado, conserva sus masas. */
function pick(key: SideKey, entry: RacquetEntry): void {
  const side = key === 'a' ? props.a : props.b
  const base = pickRacquet(side?.base ?? ANALYSIS_INITIAL, entry)
  setSide(key, { v: EXPERIMENT_VERSION, base, weights: side?.weights ?? [] })
}

/** Guardado: carga el experimento elegido en ese lado. */
function loadInto(key: SideKey): void {
  const id = loadSel.value[key]
  const item = savedExperiments.value.find((s) => s.id === id)
  if (!item) return
  const next = loadSaved(item)
  if (next) setSide(key, next)
  loadSel.value[key] = ''
}

/** Traslada el experimento de la otra pestaña a ese lado. */
function useCurrent(key: SideKey): void {
  if (props.current) setSide(key, props.current)
}

function clear(key: SideKey): void {
  setSide(key, null)
}

/** Carga una pareja completa desde la lista de comparativas guardadas. */
function loadPair(value: ExperimentPair): void {
  cargando = true
  setSide('a', value.a)
  setSide('b', value.b)
  cargando = false
}

/** La lista dice qué pareja se cargó: su nombre va al campo. */
function onLoaded(meta: { id: string; name: string }): void {
  savedId.value = meta.id
  savedName.value = meta.name
}

function saveAs(name: string, id?: string): void {
  if (!complete.value) return
  // Nombre vacío = el que ya tiene (nunca un renombrado a la fuerza).
  const efectivo = name.trim() || savedName.value || name
  const next = saveExperimentPair(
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
  complete.value ? experimentPairUrl({ a: props.a, b: props.b }, window.location.origin) : '',
)

/** Nombre de archivo del QR: las dos raquetas, «A vs B». */
const fileNameBase = computed(() => {
  const tag = (i: ExperimentInput | null): string =>
    i?.base.racquet?.name ?? i?.base.alias ?? (i ? `${i.base.weightG ?? ''} g` : '')
  const both = `${tag(props.a)} vs ${tag(props.b)}`.trim()
  return both.replace(/^ vs | vs $/g, '') || 'swinglab-comparativa-experimentos'
})

/** Identidad de un lado para la cabecera. */
function titleOf(input: ExperimentInput | null): string {
  if (!input) return ''
  return input.base.racquet?.name ?? input.base.alias ?? t('experiment.compare.untitled')
}

function photoOf(input: ExperimentInput | null): RacquetRef | null {
  return input?.base.racquet ?? null
}

/* --------------------------- tabla --------------------------- */

interface Row {
  id: string
  label: string
  unit: string
  a: string
  b: string
  /** `null` cuando no hay dos números que restar. */
  delta: string | null
  winner: Winner
}

interface Group {
  id: string
  title: string
  rows: Row[]
}

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Longitud/balance en la unidad configurada (cm o in) y su símbolo. */
function len(cm: number): { value: number; unit: string } {
  return settings.units === 'metric'
    ? { value: cm, unit: t('analysis.unit.cm') }
    : { value: cmToInches(cm), unit: 'in' }
}

/**
 * Δ = A − B con su signo y quién adelanta: azul si adelanta A, naranja si
 * adelanta B, negro si empatan (mismo esquema que la comparativa de
 * análisis).
 */
function delta(
  a: number | null,
  b: number | null,
  decimals: number,
): {
  text: string | null
  winner: Winner
} {
  if (a === null || b === null) return { text: null, winner: null }
  const d = roundTo(a - b, decimals)
  if (d === 0) return { text: '0', winner: 'tie' }
  return {
    text: `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), decimals)}`,
    winner: d > 0 ? 'a' : 'b',
  }
}

/** Fila numérica: dos valores, su Δ y quién adelanta. */
function row(
  id: string,
  label: string,
  unit: string,
  a: number | null,
  b: number | null,
  decimals: number,
): Row {
  const { text, winner } = delta(a, b, decimals)
  return {
    id,
    label,
    unit,
    a: a === null ? '—' : fmt(a, decimals),
    b: b === null ? '—' : fmt(b, decimals),
    delta: text,
    winner,
  }
}

/** Fila de texto (patrón, polarización…): sin Δ. */
function textRow(id: string, label: string, unit: string, a: string | null, b: string | null): Row {
  return { id, label, unit, a: a ?? '—', b: b ?? '—', delta: null, winner: null }
}

const groups = computed<Group[]>(() => {
  const ra = baseA.value
  const rb = baseB.value
  const ea = resA.value
  const eb = resB.value
  if (!ra && !rb && !ea && !eb) return []

  /* ------------------- 1. datos de la raqueta -------------------
     La MISMA pieza que la comparativa de análisis (`useComparisonData`):
     métricas + perfil del marco + balance en puntos + geometría, con el
     puño sin repetir (antes aquí solo salían las métricas). */
  const data: Row[] = dataRows.value

  /* ------------------- 2. masas colocadas ------------------- */

  const added = (c: ExperimentComparison | null): number | null =>
    c ? roundTo(c.after.massG - c.before.massG, 1) : null
  const placed = (i: ExperimentInput | null): number | null => (i ? i.weights.length : null)
  const balls = (c: ExperimentComparison | null): number | null => (c ? c.balls.length : null)

  const conf: Row[] = [
    row('added', t('experiment.compare.added'), t('analysis.unit.g'), added(ea), added(eb), 1),
    row('placements', t('experiment.compare.placements'), '', placed(props.a), placed(props.b), 0),
    row('balls', t('experiment.compare.balls'), '', balls(ea), balls(eb), 0),
  ]

  /* ------------------- 3. resultado ------------------- */

  return [
    { id: 'data', title: t('analysis.report.data'), rows: data },
    { id: 'mass', title: t('experiment.compare.masas'), rows: conf },
    { id: 'result', title: t('experiment.compare.result'), rows: resultRows.value },
  ]
})

/** «46,9 – 52,3 · 5,4»: extremos y la distancia entre ellos. */
function bandText(c: ExperimentComparison): string {
  const dec = settings.units === 'metric' ? 1 : 2
  const conv = (cm: number) => (settings.units === 'metric' ? cm : cmToInches(cm))
  const f = (v: number) => fmt(v, dec)
  const from = conv(c.after.band.fromCm)
  const to = conv(c.after.band.toCm)
  return `${f(from)} – ${f(to)} · ${f(to - from)}`
}

/** Estado resultante (con las masas) en la unidad configurada. */
function st(c: ExperimentComparison | null, key: 'balanceCm' | 'copCm' | 'nodeCm'): number | null {
  return c ? len(c.after[key]).value : null
}

/**
 * Filas del grupo «Resultado con las masas»: las usan **la tabla y la
 * lista de cifras** de la sección «Cómo se comporta», así no hay dos
 * versiones distintas (mismo criterio que en la comparativa de análisis).
 *
 * Además de las magnitudes del experimento, lleva la **masa en el aro** y
 * la **clase de rigidez** de la ficha — datos que antes faltaban (petición
 * del autor, 14/12/2026).
 */
const resultRows = computed<Row[]>(() => {
  const ra = baseA.value
  const rb = baseB.value
  const ea = resA.value
  const eb = resB.value
  if (!ra && !rb && !ea && !eb) return []

  // La banda se compara por su LONGITUD (distancia CoP → nodo), igual que
  // en la comparativa de análisis: no por dónde empieza o acaba.
  const bandDec = settings.units === 'metric' ? 1 : 2
  const bandWidth = (c: ExperimentComparison): number => {
    const cm = c.after.band.toCm - c.after.band.fromCm
    return settings.units === 'metric' ? cm : cmToInches(cm)
  }
  const bd = ea && eb ? roundTo(bandWidth(ea) - bandWidth(eb), bandDec) : null
  const band: Row = {
    id: 'band',
    label: t('analysis.derived.band'),
    unit: len(0).unit,
    a: ea ? bandText(ea) : '—',
    b: eb ? bandText(eb) : '—',
    delta:
      bd === null ? null : bd === 0 ? '0' : `${bd > 0 ? '+' : '−'}${fmt(Math.abs(bd), bandDec)}`,
    winner: bd === null ? null : bd === 0 ? 'tie' : bd > 0 ? 'a' : 'b',
  }

  return [
    row(
      'mass',
      t('learn.metric.weight'),
      t('analysis.unit.g'),
      ea?.after.massG ?? null,
      eb?.after.massG ?? null,
      1,
    ),
    row(
      'balance',
      t('analysis.field.balance'),
      len(0).unit,
      st(ea, 'balanceCm'),
      st(eb, 'balanceCm'),
      2,
    ),
    row(
      'sw',
      t('learn.metric.sw'),
      t('analysis.unit.kgcm2'),
      ea?.after.sw ?? null,
      eb?.after.sw ?? null,
      1,
    ),
    row(
      'tw',
      t('learn.metric.tw'),
      t('analysis.unit.kgcm2'),
      ea?.after.tw ?? null,
      eb?.after.tw ?? null,
      2,
    ),
    row('mgrI', t('analysis.derived.mgr'), '', ea?.after.mgrI ?? null, eb?.after.mgrI ?? null, 2),
    textRow(
      'polarization',
      t('analysis.polarization.title'),
      '',
      ea ? t(`analysis.polarization.${ea.after.polarization}`) : null,
      eb ? t(`analysis.polarization.${eb.after.polarization}`) : null,
    ),
    row(
      'recoil',
      t('analysis.derived.recoil'),
      t('analysis.unit.kgcm2'),
      ea?.after.recoil ?? null,
      eb?.after.recoil ?? null,
      0,
    ),
    row('cop', t('analysis.derived.cop'), len(0).unit, st(ea, 'copCm'), st(eb, 'copCm'), 1),
    row('node', t('analysis.derived.node'), len(0).unit, st(ea, 'nodeCm'), st(eb, 'nodeCm'), 1),
    band,
    // de la ficha: no las mueven las masas, pero eran datos que faltaban
    row('hoop', t('analysis.compare.hoop'), '%', ra?.hoopPct ?? null, rb?.hoopPct ?? null, 1),
    textRow(
      'raClass',
      t('analysis.compare.raClass'),
      '',
      ra ? t(`analysis.raClass.${ra.raClass}`) : null,
      rb ? t(`analysis.raClass.${rb.raClass}`) : null,
    ),
  ]
})

/** Las mismas cifras que en la lista de la comparativa de análisis. */
const STAT_IDS: readonly string[] = ['recoil', 'cop', 'node', 'band', 'sw']

const statRows = computed<Row[]>(() => {
  const byId = new Map(resultRows.value.map((r) => [r.id, r]))
  return STAT_IDS.map((id) => byId.get(id)).filter((r): r is Row => r !== undefined)
})

/** Polarización de cada lado, con su letra, bajo la barra del MGR/I. */
const polNotes = computed(() => ({
  a: resA.value ? `A · ${t(`analysis.polarizationText.${resA.value.after.polarization}`)}` : '',
  b: resB.value ? `B · ${t(`analysis.polarizationText.${resB.value.after.polarization}`)}` : '',
}))

/** Filas visibles: para el estado vacío. */
const rowCount = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0))

/** Clase de color del Δ: azul gana A, naranja gana B, negro si empatan. */
function deltaClass(winner: Winner): string {
  if (winner === 'a') return 'is-a'
  if (winner === 'b') return 'is-b'
  return ''
}

/* ------------------- rangos superpuestos (A azul · B naranja) ------------------- */

interface BarRow {
  id: string
  label: string
  value: number
  alt: number | undefined
  side: 'a' | 'b'
  min: number
  max: number
  typical: readonly [number, number] | undefined
  unit: string
  decimals: number
}

/** Barra del balance en la unidad del modo configurado (cm o pts HL). */
function balanceBarPair(): {
  a: number
  b: number
  min: number
  max: number
  typical: readonly [number, number]
  unit: string
  decimals: number
} | null {
  if (!resA.value && !resB.value) return null
  const k = settings.units === 'metric' ? 10 : 25.4
  const unit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
  const base = {
    min: BALANCE_RULE.min / k,
    max: BALANCE_RULE.max / k,
    typical: [TYPICAL.balanceMm[0] / k, TYPICAL.balanceMm[1] / k] as readonly [number, number],
    unit,
    decimals: settings.units === 'metric' ? 1 : 2,
  }
  const toUnit = (cm: number): number => cm / (settings.units === 'metric' ? 1 : 2.54)
  if (settings.balance === 'points') {
    const lengthMm = (props.a?.base.lengthCm ?? props.b?.base.lengthCm ?? 68.58) * 10
    const toPts = (mm: number): number => roundTo(balanceMmToPoints(lengthMm, mm), 1)
    return {
      a: resA.value ? toPts(resA.value.after.balanceCm * 10) : 0,
      b: resB.value ? toPts(resB.value.after.balanceCm * 10) : 0,
      min: toPts(BALANCE_RULE.max),
      max: toPts(BALANCE_RULE.min),
      typical: [toPts(TYPICAL.balanceMm[1]), toPts(TYPICAL.balanceMm[0])],
      unit: t('analysis.unit.pt'),
      decimals: 1,
    }
  }
  return {
    a: resA.value ? toUnit(resA.value.after.balanceCm) : 0,
    b: resB.value ? toUnit(resB.value.after.balanceCm) : 0,
    ...base,
  }
}

const barRows = computed<BarRow[]>(() => {
  const ea = resA.value
  const eb = resB.value
  if (!ea && !eb) return []
  const strung = (props.a ?? props.b)?.base.montaje.strung ?? false
  const side: 'a' | 'b' = ea ? 'a' : 'b'
  const out: BarRow[] = [
    {
      id: 'mass',
      label: t('learn.metric.weight'),
      value: ea ? ea.after.massG : eb!.after.massG,
      alt: ea && eb ? eb.after.massG : undefined,
      side,
      min: WEIGHT_RULE.min,
      max: WEIGHT_RULE.max,
      typical: TYPICAL.weightG[strung ? 'strung' : 'unstrung'],
      unit: t('analysis.unit.g'),
      decimals: 1,
    },
  ]

  const bal = balanceBarPair()
  if (bal) {
    out.push({
      id: 'balance',
      label: t('analysis.field.balance'),
      value: bal.a || bal.b,
      alt: resA.value && resB.value ? bal.b : undefined,
      side,
      min: bal.min,
      max: bal.max,
      typical: bal.typical,
      unit: bal.unit,
      decimals: bal.decimals,
    })
  }

  out.push(
    {
      id: 'sw',
      label: t('learn.metric.sw'),
      value: ea ? ea.after.sw : eb!.after.sw,
      alt: ea && eb ? eb.after.sw : undefined,
      side,
      min: 100,
      max: 380,
      typical: TYPICAL.sw[strung ? 'strung' : 'unstrung'],
      unit: t('analysis.unit.kgcm2'),
      decimals: 1,
    },
    {
      id: 'tw',
      label: t('learn.metric.tw'),
      value: ea ? ea.after.tw : eb!.after.tw,
      alt: ea && eb ? eb.after.tw : undefined,
      side,
      min: 1,
      max: 25,
      typical: TYPICAL.tw,
      unit: t('analysis.unit.kgcm2'),
      decimals: 2,
    },
  )
  return out
})

/* --------------------------- colocaciones --------------------------- */

interface Placement {
  id: string
  label: string
  position: string
  zone: string
  lateral: string
}

function placementsOf(input: ExperimentInput | null): Placement[] {
  if (!input) return []
  return input.weights.map((w) => {
    const balls = isPaired(w) ? 2 : 1
    return {
      id: w.id,
      label:
        balls > 1
          ? t('experiment.weights.twoBalls', { mass: splitMassText(w.massG, settings.locale) })
          : `${fmt(w.massG, 1)} g`,
      position: `${fmt(w.xCm, 1)} cm`,
      zone: t(`learn.zone.${zoneAt(w.xCm)}`),
      lateral: w.rCm > 0 ? `${fmt(w.rCm, 1)} cm` : t('experiment.weights.axis'),
    }
  })
}

const placementsA = computed(() => placementsOf(props.a))
const placementsB = computed(() => placementsOf(props.b))

/* --------------------------- diagrama --------------------------- */

/** Estado de A para superponerlo en azul dentro del diagrama de B. */
const beforeA = computed(() => {
  const c = resA.value
  return c
    ? { balanceMm: c.after.balanceCm * 10, copCm: c.after.copCm, nodeCm: c.after.nodeCm }
    : undefined
})

const diagramLegend = computed(() => ({
  before: `A · ${titleOf(props.a)}`,
  after: `B · ${titleOf(props.b)}`,
}))
</script>

<template>
  <section class="sl-cmp">
    <header class="sl-cmp__head">
      <h2>{{ t('experiment.compare.title') }}</h2>
      <p class="sl-cmp__hint">{{ t('experiment.compare.hint') }}</p>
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
          <span>{{ side.value ? titleOf(side.value) : t('experiment.compare.emptySide') }}</span>
          <button
            v-if="side.value"
            type="button"
            class="sl-btn sl-btn--ghost sl-cmp__clear no-print"
            @click="clear(side.key)"
          >
            <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            {{ t('experiment.compare.clear') }}
          </button>
        </h3>

        <RacquetPhoto v-if="photoOf(side.value)" :entry="photoOf(side.value)" />

        <p v-if="side.value" class="sl-cmp__summary">
          {{ t('experiment.compare.placements') }}:
          <strong class="sl-num">{{ side.value.weights.length }}</strong>
          · {{ t('experiment.compare.added') }}:
          <strong class="sl-num"
            >+{{
              fmt(
                (side.value.weights ?? []).reduce((sum, w) => sum + w.massG, 0),
                1,
              )
            }}
            g</strong
          >
        </p>

        <div class="sl-cmp__fill no-print">
          <RacquetSearch :id-suffix="`-xcmp-${side.key}`" @select="pick(side.key, $event)" />

          <div class="sl-cmp__row">
            <label class="sl-cmp__label" :for="`sl-cmp-load-${side.key}`">
              {{ t('experiment.compare.loadSaved') }}
            </label>
            <div class="sl-cmp__rowControls">
              <select
                :id="`sl-cmp-load-${side.key}`"
                v-model="loadSel[side.key]"
                class="sl-cmp__select"
              >
                <option value="">{{ t('experiment.compare.pickSaved') }}</option>
                <option v-for="item in savedExperiments" :key="item.id" :value="item.id">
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
                {{ t('experiment.compare.load') }}
              </button>
            </div>
          </div>

          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            :disabled="current === null"
            :title="t('experiment.compare.useCurrentHint')"
            @click="useCurrent(side.key)"
          >
            <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
            {{ t('experiment.compare.useCurrent') }}
          </button>
        </div>
      </section>
    </div>

    <!-- ==================== resumen (tabla) ==================== -->
    <section v-if="rowCount > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('experiment.compare.summary') }}</h3>
      <div class="sl-cmp__tableWrap">
        <table class="sl-cmp__table">
          <thead>
            <tr>
              <th scope="col">{{ t('analysis.compare.colData') }}</th>
              <th scope="col" class="sl-cmp__colA">{{ t('experiment.compare.colA') }}</th>
              <th scope="col" class="sl-cmp__colB">{{ t('experiment.compare.colB') }}</th>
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
    <p v-else class="sl-cmp__empty">{{ t('experiment.compare.emptyBoth') }}</p>

    <!-- ==================== dónde quedan las masas ==================== -->
    <section v-if="placementsA.length > 0 || placementsB.length > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('experiment.report.where') }}</h3>
      <div class="sl-cmp__two">
        <div v-for="side in sides" :key="`where-${side.key}`" class="sl-cmp__col">
          <p class="sl-cmp__colTag" :class="`sl-cmp__colTag--${side.key}`">
            {{ side.tag }} ·
            {{ side.value ? titleOf(side.value) : t('experiment.compare.emptySide') }}
          </p>
          <ul class="sl-cmp__list">
            <li
              v-for="p in side.key === 'a' ? placementsA : placementsB"
              :key="p.id"
              class="sl-cmp__item"
            >
              <span class="sl-cmp__mass sl-num">{{ p.label }}</span>
              <span class="sl-cmp__where">{{ p.position }} · {{ p.zone }} · {{ p.lateral }}</span>
            </li>
            <li
              v-if="(side.key === 'a' ? placementsA : placementsB).length === 0"
              class="sl-cmp__item"
            >
              {{ t('experiment.compare.noWeights') }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- ============ tu raqueta en comparación con la media ============
         Mismo título y mismo bloque que la comparativa de análisis: A en
         azul, B en naranja, superpuestos. -->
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
          v-for="bar in barRows"
          :key="bar.id"
          :label="bar.label"
          :value="bar.value"
          :alt="bar.alt"
          :side="bar.side"
          :min="bar.min"
          :max="bar.max"
          :typical="bar.typical"
          :unit="bar.unit"
          :decimals="bar.decimals"
        />
      </div>
    </section>

    <!-- ============ cómo se comporta (MGR/I + cifras de A y B) ============
         Mismo bloque que la comparativa de análisis: la barra del MGR/I con
         las dos cifras y su Δ, la polarización de cada lado y la lista de
         cifras con sus incrementos. -->
    <section v-if="resA || resB" class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.derived') }}</h3>
      <div class="sl-cmp__mgr">
        <MgrBar
          :value="(resA ?? resB)!.after.mgrI"
          :polarization="(resA ?? resB)!.after.polarization"
          :alt="resA && resB ? resB.after.mgrI : undefined"
          :alt-polarization="resA && resB ? resB.after.polarization : undefined"
          :side="resA ? 'a' : 'b'"
        />
        <p class="sl-card__note sl-cmp__pol">
          <span v-if="polNotes.a" class="sl-cmp__polA">{{ polNotes.a }}</span>
          <span v-if="polNotes.b" class="sl-cmp__polB">{{ polNotes.b }}</span>
        </p>
      </div>
      <dl class="sl-cmp__stats">
        <div v-for="r in statRows" :key="r.id" class="sl-stat">
          <dt>
            {{ r.label }}<span v-if="r.unit" class="sl-cmp__unit"> · {{ r.unit }}</span>
          </dt>
          <dd class="sl-num">
            <span class="sl-cmp__valA">{{ r.a }}</span>
            <span class="sl-cmp__valB">{{ r.b }}</span>
            <span class="sl-cmp__delta" :class="deltaClass(r.winner)">{{ r.delta ?? '—' }}</span>
          </dd>
        </div>
      </dl>
    </section>

    <!-- ============ diagrama · balance / punto dulce (superpuestos) ============ -->
    <section v-if="resA || resB" class="sl-card">
      <h3 class="sl-card__title">{{ t('experiment.report.diagram') }}</h3>
      <RacquetDiagram
        :balance-mm="(resB ?? resA)!.after.balanceCm * 10"
        :cop-cm="(resB ?? resA)!.after.copCm"
        :node-cm="(resB ?? resA)!.after.nodeCm"
        :length-cm="(props.b ?? props.a)!.base.lengthCm ?? 68.58"
        :strung="(props.b ?? props.a)!.base.montaje.strung"
        :overgrip="(props.b ?? props.a)!.base.montaje.overgrip"
        :before="resA && resB ? beforeA : undefined"
        :legend="resA && resB ? diagramLegend : undefined"
        :side="resB ? 'b' : 'a'"
        :balls-before="resA?.balls"
        :balls-after="resB?.balls"
      />
    </section>

    <!-- ==================== guardar y compartir ==================== -->
    <QrPanel
      v-if="complete"
      :url="shareUrl"
      :file-name-base="fileNameBase"
      :name-initial="savedName"
      title-key="experiment.compare.saveTitle"
      hint-key="experiment.compare.saveHint"
      name-key="experiment.compare.saveName"
      @save="saveAs"
    />
    <p v-else class="sl-cmp__need no-print">{{ t('experiment.compare.needBoth') }}</p>

    <!-- ============ guardados: misma lista que en Experimentación ============ -->
    <SavedList
      :key="savedTick"
      kind="experiment-pair"
      title-key="experiment.compare.savedList"
      empty-key="experiment.compare.emptySaved"
      @load-experiment-pair="loadPair"
      @loaded="onLoaded"
      @update="saveAs"
    />
  </section>
</template>

<style scoped>
/* Lo propio de la comparativa de experimentos: el resumen de cada lado y la
   lista de colocaciones. Todo lo demás —tarjetas, lados, tabla, Δ, leyenda,
   rangos y impresión— vive en `styles/compare.css`, compartido con la
   comparativa de Análisis (petición del autor, 14/12/2026). */

.sl-cmp__summary {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-cmp__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-cmp__item {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  padding-bottom: var(--sl-space-1);
  border-bottom: 1px solid var(--sl-divider);
  font-size: var(--sl-text-sm);
}

.sl-cmp__mass {
  font-weight: var(--sl-weight-bold);
}

.sl-cmp__where {
  color: var(--sl-text-mute);
}
</style>
