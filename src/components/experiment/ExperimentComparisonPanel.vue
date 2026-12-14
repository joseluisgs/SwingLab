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
import { useSettingsStore } from '@/stores/settings'
import { zoneAt } from '@/components/lab/racquet'
import { buildReport, type AnalysisReport } from '@/services/analysis/report'
import {
  ANALYSIS_INITIAL,
  BALANCE_RULE,
  TYPICAL,
  WEIGHT_RULE,
  fieldRule,
  type OptionalFieldId,
} from '@/services/analysis/schema'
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
import { balanceMmToPoints, cmToInches, formatBalance, roundTo } from '@/services/physics/units'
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

/* --------------------------- relleno --------------------------- */

function setSide(key: SideKey, value: ExperimentInput | null): void {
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
  setSide('a', value.a)
  setSide('b', value.b)
}

function saveAs(name: string): void {
  if (!complete.value) return
  saveExperimentPair(name, { a: props.a, b: props.b })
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

function labelKeyOf(id: string): string {
  if (id === 'weightG') return 'analysis.field.weight'
  if (id === 'balanceMm') return 'analysis.field.balance'
  if (id === 'lengthCm') return 'analysis.field.length'
  if (id === 'headIn2') return 'analysis.field.head'
  return fieldRule(id as OptionalFieldId)?.labelKey ?? `analysis.field.${id}`
}

function unitKeyOf(id: string): string | null {
  if (id === 'weightG') return 'analysis.unit.g'
  if (id === 'lengthCm') return 'analysis.unit.cm'
  if (id === 'headIn2') return 'analysis.unit.in2'
  if (id === 'balanceMm' || id === 'ra') return null
  return fieldRule(id as OptionalFieldId)?.unitKey ?? null
}

function decimalsOf(id: string): number {
  if (id === 'lengthCm') return 2
  if (id === 'balanceMm' || id === 'balance' || id === 'tw' || id === 'mgrI') return 2
  const step = fieldRule(id as OptionalFieldId)?.step ?? 1
  return step >= 1 ? 0 : 1
}

/** Balance completo en el modo de Configuración, como en el informe. */
function balanceText(r: AnalysisReport): string {
  return formatBalance({
    lengthMm: (r.input.lengthCm ?? 68.58) * 10,
    balanceMm: r.input.balanceMm,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  })
}

const groups = computed<Group[]>(() => {
  const ra = baseA.value
  const rb = baseB.value
  const ea = resA.value
  const eb = resB.value
  if (!ra && !rb && !ea && !eb) return []

  /* ------------------- 1. datos de la raqueta ------------------- */

  const data: Row[] = []
  const ids: string[] = []
  const seen = new Set<string>()
  for (const m of ra?.metrics ?? []) {
    ids.push(m.id)
    seen.add(m.id)
  }
  for (const m of rb?.metrics ?? []) if (!seen.has(m.id)) ids.push(m.id)

  for (const id of ids) {
    const ma = ra?.metrics.find((m) => m.id === id)?.value ?? null
    const mb = rb?.metrics.find((m) => m.id === id)?.value ?? null

    if (id === 'balanceMm') {
      const d = ra && rb ? roundTo(ra.input.balanceMm - rb.input.balanceMm, 1) : null
      data.push({
        id,
        label: t(labelKeyOf(id)),
        unit: '',
        a: ra ? balanceText(ra) : '—',
        b: rb ? balanceText(rb) : '—',
        delta:
          d === null
            ? null
            : d === 0
              ? '0'
              : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} ${t('analysis.unit.mm')}`,
        winner: d === null ? null : d === 0 ? 'tie' : d > 0 ? 'a' : 'b',
      })
      continue
    }

    const a = typeof ma === 'number' ? ma : null
    const b = typeof mb === 'number' ? mb : null
    const { text, winner } = delta(a, b, decimalsOf(id))
    data.push({
      id,
      label: t(labelKeyOf(id)),
      unit: unitKeyOf(id) ? t(unitKeyOf(id) as string) : '',
      a: a === null ? (typeof ma === 'string' ? ma : '—') : fmt(a, decimalsOf(id)),
      b: b === null ? (typeof mb === 'string' ? mb : '—') : fmt(b, decimalsOf(id)),
      delta: text,
      winner,
    })
  }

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

  /** Estado resultante (con las masas) en la unidad configurada. */
  const st = (
    c: ExperimentComparison | null,
    key: 'balanceCm' | 'copCm' | 'nodeCm',
  ): number | null => (c ? len(c.after[key]).value : null)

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

  const beh: Row[] = [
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
      settings.units === 'metric' ? 2 : 2,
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
  ]

  return [
    { id: 'data', title: t('analysis.report.data'), rows: data },
    { id: 'mass', title: t('experiment.compare.masas'), rows: conf },
    { id: 'result', title: t('experiment.compare.result'), rows: beh },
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
  <section class="sl-xcmp">
    <header class="sl-xcmp__head">
      <h2>{{ t('experiment.compare.title') }}</h2>
      <p class="sl-xcmp__hint">{{ t('experiment.compare.hint') }}</p>
    </header>

    <!-- ==================== los dos lados ==================== -->
    <div class="sl-xcmp__sides">
      <section
        v-for="side in sides"
        :key="side.key"
        class="sl-card sl-xcmp__side"
        :class="`sl-xcmp__side--${side.key}`"
      >
        <h3 class="sl-card__title sl-xcmp__sideTitle">
          <span class="sl-xcmp__tag" aria-hidden="true">{{ side.tag }}</span>
          <span>{{ side.value ? titleOf(side.value) : t('experiment.compare.emptySide') }}</span>
          <button
            v-if="side.value"
            type="button"
            class="sl-btn sl-btn--ghost sl-xcmp__clear no-print"
            @click="clear(side.key)"
          >
            <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            {{ t('experiment.compare.clear') }}
          </button>
        </h3>

        <RacquetPhoto v-if="photoOf(side.value)" :entry="photoOf(side.value)" />

        <p v-if="side.value" class="sl-xcmp__summary">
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

        <div class="sl-xcmp__fill no-print">
          <RacquetSearch :id-suffix="`-xcmp-${side.key}`" @select="pick(side.key, $event)" />

          <div class="sl-xcmp__row">
            <label class="sl-xcmp__label" :for="`sl-xcmp-load-${side.key}`">
              {{ t('experiment.compare.loadSaved') }}
            </label>
            <div class="sl-xcmp__rowControls">
              <select
                :id="`sl-xcmp-load-${side.key}`"
                v-model="loadSel[side.key]"
                class="sl-xcmp__select"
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
      <div class="sl-xcmp__tableWrap">
        <table class="sl-xcmp__table">
          <thead>
            <tr>
              <th scope="col">{{ t('analysis.compare.colData') }}</th>
              <th scope="col" class="sl-xcmp__colA">{{ t('experiment.compare.colA') }}</th>
              <th scope="col" class="sl-xcmp__colB">{{ t('experiment.compare.colB') }}</th>
              <th scope="col">{{ t('analysis.compare.colDelta') }}</th>
            </tr>
          </thead>
          <tbody v-for="group in groups" :key="group.id">
            <tr class="sl-xcmp__group">
              <th colspan="4" scope="colgroup">{{ group.title }}</th>
            </tr>
            <tr v-for="r in group.rows" :key="r.id">
              <th scope="row">
                {{ r.label }}
                <span v-if="r.unit" class="sl-xcmp__unit"> · {{ r.unit }}</span>
              </th>
              <td class="sl-num">{{ r.a }}</td>
              <td class="sl-num">{{ r.b }}</td>
              <td class="sl-num sl-xcmp__delta" :class="deltaClass(r.winner)">
                {{ r.delta ?? '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="sl-card__note">{{ t('analysis.compare.foot') }}</p>
    </section>
    <p v-else class="sl-xcmp__empty">{{ t('experiment.compare.emptyBoth') }}</p>

    <!-- ==================== dónde quedan las masas ==================== -->
    <section v-if="placementsA.length > 0 || placementsB.length > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('experiment.report.where') }}</h3>
      <div class="sl-xcmp__two">
        <div v-for="side in sides" :key="`where-${side.key}`" class="sl-xcmp__col">
          <p class="sl-xcmp__colTag" :class="`sl-xcmp__colTag--${side.key}`">
            {{ side.tag }} ·
            {{ side.value ? titleOf(side.value) : t('experiment.compare.emptySide') }}
          </p>
          <ul class="sl-xcmp__list">
            <li
              v-for="p in side.key === 'a' ? placementsA : placementsB"
              :key="p.id"
              class="sl-xcmp__item"
            >
              <span class="sl-xcmp__mass sl-num">{{ p.label }}</span>
              <span class="sl-xcmp__where">{{ p.position }} · {{ p.zone }} · {{ p.lateral }}</span>
            </li>
            <li
              v-if="(side.key === 'a' ? placementsA : placementsB).length === 0"
              class="sl-xcmp__item"
            >
              {{ t('experiment.compare.noWeights') }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- ============ cómo se comporta (A y B superpuestos) ============ -->
    <section v-if="barRows.length > 0" class="sl-card">
      <h3 class="sl-card__title">{{ t('experiment.report.how') }}</h3>
      <p class="sl-xcmp__legend">
        <span class="sl-xcmp__legendItem sl-xcmp__legendItem--a">
          <span class="sl-xcmp__dot" aria-hidden="true" />A
        </span>
        <span class="sl-xcmp__legendItem sl-xcmp__legendItem--b">
          <span class="sl-xcmp__dot" aria-hidden="true" />B
        </span>
      </p>
      <div class="sl-xcmp__bars">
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
      title-key="experiment.compare.saveTitle"
      hint-key="experiment.compare.saveHint"
      name-key="experiment.compare.saveName"
      @save="saveAs"
    />
    <p v-else class="sl-xcmp__need no-print">{{ t('experiment.compare.needBoth') }}</p>

    <!-- ============ guardados: misma lista que en Experimentación ============ -->
    <SavedList
      kind="experiment-pair"
      title-key="experiment.compare.savedList"
      empty-key="experiment.compare.emptySaved"
      @load-experiment-pair="loadPair"
    />
  </section>
</template>

<style scoped>
.sl-xcmp {
  display: grid;
  gap: var(--sl-space-5);
}

.sl-xcmp__head {
  display: grid;
  gap: var(--sl-space-2);
  max-width: 74ch;
}

.sl-xcmp__head h2 {
  margin: 0;
}

.sl-xcmp__hint {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

/* --------------------------- tarjetas (mismas que el informe) --------------------------- */
.sl-card {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-card__title {
  margin: 0;
  font-size: var(--sl-text-base);
  text-align: center;
}

.sl-card__note {
  margin: 0;
  max-width: 68ch;
  margin-inline: auto;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

/* --------------------------- selectores de lado --------------------------- */

.sl-xcmp__sides {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

@media (min-width: 900px) {
  .sl-xcmp__sides {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}

.sl-xcmp__side {
  align-content: start;
}

.sl-xcmp__side--a {
  border-top: 3px solid var(--sl-accent);
}

.sl-xcmp__side--b {
  border-top: 3px solid var(--sl-after);
}

.sl-xcmp__sideTitle {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-2);
  text-align: left;
}

.sl-xcmp__tag {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--sl-accent);
  color: var(--sl-accent-contrast);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-xcmp__side--b .sl-xcmp__tag {
  background: var(--sl-after);
}

.sl-xcmp__clear {
  margin-left: auto;
}

.sl-xcmp__summary {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-xcmp__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-xcmp__fill {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-xcmp__row {
  display: grid;
  gap: var(--sl-space-1);
}

.sl-xcmp__rowControls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  align-items: center;
}

.sl-xcmp__select {
  flex: 1 1 180px;
  min-width: 0;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
}

/* --------------------------- las dos columnas --------------------------- */

.sl-xcmp__two {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

@media (min-width: 900px) {
  .sl-xcmp__two {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}

.sl-xcmp__col {
  display: grid;
  gap: var(--sl-space-3);
  align-content: start;
  min-width: 0;
}

.sl-xcmp__colTag {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-mute);
  overflow-wrap: anywhere;
}

.sl-xcmp__colTag--a {
  color: var(--sl-accent);
}

.sl-xcmp__colTag--b {
  color: var(--sl-after);
}

.sl-xcmp__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-xcmp__item {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  padding-bottom: var(--sl-space-1);
  border-bottom: 1px solid var(--sl-divider);
  font-size: var(--sl-text-sm);
}

.sl-xcmp__mass {
  font-weight: var(--sl-weight-bold);
}

.sl-xcmp__where {
  color: var(--sl-text-mute);
}

/* ------------------- superposición A (azul) · B (naranja) ------------------- */

.sl-xcmp__legend {
  display: flex;
  justify-content: center;
  gap: var(--sl-space-4);
  margin: 0;
  font-size: var(--sl-text-sm);
}

.sl-xcmp__legendItem {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
  font-weight: var(--sl-weight-bold);
}

.sl-xcmp__legendItem--a {
  color: var(--sl-accent);
}

.sl-xcmp__legendItem--b {
  color: var(--sl-after);
}

.sl-xcmp__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: currentColor;
}

.sl-xcmp__bars {
  display: grid;
  gap: var(--sl-space-3);
  max-width: 46rem;
  width: 100%;
  margin-inline: auto;
}

/* --------------------------- tabla --------------------------- */

.sl-xcmp__tableWrap {
  overflow-x: auto;
}

.sl-xcmp__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--sl-text-sm);
}

.sl-xcmp__table th,
.sl-xcmp__table td {
  padding: var(--sl-space-2) var(--sl-space-3);
  text-align: right;
  border-bottom: 1px solid var(--sl-divider);
  white-space: nowrap;
}

.sl-xcmp__table thead th {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
}

.sl-xcmp__table tbody th {
  text-align: left;
  font-weight: var(--sl-weight-regular);
  white-space: normal;
  min-width: 12ch;
}

.sl-xcmp__group th {
  text-align: left;
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-subtle);
  background: var(--sl-bg-alt);
  border-bottom: 1px solid var(--sl-divider);
}

.sl-xcmp__colA {
  color: var(--sl-accent) !important;
  font-weight: var(--sl-weight-bold);
}

.sl-xcmp__colB {
  color: var(--sl-after) !important;
  font-weight: var(--sl-weight-bold);
}

.sl-xcmp__unit {
  color: var(--sl-text-subtle);
  font-weight: var(--sl-weight-regular);
}

/* Δ = A − B: azul adelanta A, naranja adelanta B, negro si empatan. */
.sl-xcmp__delta {
  font-variant-numeric: tabular-nums;
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-subtle);
}

.sl-xcmp__delta.is-a {
  color: var(--sl-accent);
}

.sl-xcmp__delta.is-b {
  color: var(--sl-after);
}

.sl-xcmp__empty,
.sl-xcmp__need {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-xcmp__need {
  padding: var(--sl-space-3) var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

/* --------------------------- impresión --------------------------- */

@media print {
  .sl-xcmp {
    gap: 8px;
  }

  .sl-xcmp__head,
  .sl-xcmp__fill,
  .sl-xcmp__clear,
  .sl-xcmp__need {
    display: none;
  }

  .sl-card {
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 6px 8px;
  }

  .sl-xcmp__tableWrap {
    overflow: visible;
  }

  .sl-xcmp__table th,
  .sl-xcmp__table td {
    border-bottom: 1px solid #ddd;
    color: #000;
  }

  .sl-xcmp__group th {
    background: #f4f4f4;
    color: #000;
  }
}
</style>
