<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import QrPanel from '@/components/analysis/QrPanel.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetDiagram from '@/components/analysis/RacquetDiagram.vue'
import RangeBar from '@/components/analysis/RangeBar.vue'
import { experimentUrl } from '@/services/experiment/codec'
import type { ExperimentInput } from '@/services/experiment/schema'
import type { ExperimentComparison } from '@/services/experiment/compute'
import { expandWeight } from '@/services/experiment/compute'
import { splitMassText } from '@/services/experiment/mass'
import { BALANCE_RULE, TYPICAL, WEIGHT_RULE } from '@/services/analysis/schema'
import { zoneAt } from '@/components/lab/racquet'
import { balanceMmToPoints, formatBalance, roundTo } from '@/services/physics/units'
import { useRacquetsStore } from '@/stores/racquets'

/**
 * Informe de la experimentación — las secciones que pidió el autor:
 *
 *  · **qué te ha aportado** — el mismo cambio contado en palabras: qué
 *    significan las cifras para quien juega (sin repetir los números);
 *  · **dónde queda** — cada peso colocado y cómo se reparte en la raqueta
 *    (en garganta/cabeza, dos bolas simétricas: 3 g → 2 × 1,5 g);
 *  · **cómo se comporta** — barras de rango con la marca ANTERIOR en azul
 *    hueco detrás de la actual, en naranja: se ve de un vistazo cuánto se ha
 *    movido cada magnitud;
 *  · **diagrama · balance / punto dulce** — la MISMA raqueta con el estado
 *    sin los pesos en azul y el actual encima, en naranja: balance, centro de
 *    percusión y nodo superpuestos en un solo dibujo.
 *
 * El QR comparte el experimento completo (`?e=`): al escanearlo aparecen la
 * raqueta y cada peso tal y como se colocaron.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()

const props = defineProps<{
  /** Comparación antes/después ya calculada por el motor. */
  comparison: ExperimentComparison
  /** Datos básicos de la raqueta (para el QR y la longitud del diagrama). */
  input: ExperimentInput
}>()

const emit = defineEmits<{ save: [name: string] }>()

const c = computed(() => props.comparison)

/** Sin pesos no hay «antes» que tachar: los deltas no se muestran. */
const hayPesos = computed(() => props.input.weights.length > 0)

/**
 * Raqueta elegida en el catálogo: se pinta también en la cabecera del
 * informe de experimentación, para que **no desaparezca** al generar
 * (petición del autor, 11/12/2026).
 */
const racquet = computed(() => props.input.base.racquet ?? null)

/**
 * Perfil del marco en tres puntos (punta · ancho · garganta), en mm.
 * Solo sale si la ficha del catálogo lo trae (dato de TWU, no editable).
 */
const beamProfile = computed(() => {
  const slug = racquet.value?.slug
  if (!slug) return null
  const entry = racquets.findBySlug(slug)
  return entry?.twu?.beamProfileMm ?? null
})

/* ------------------------------- formato ------------------------------- */

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

function signed(value: number, decimals: number): string {
  if (Math.abs(value) < 10 ** -decimals) return '±0'
  return `${value > 0 ? '+' : '−'}${fmt(Math.abs(value), decimals)}`
}

const lengthCm = computed(() => props.input.base.lengthCm ?? 68.58)

function balanceText(cm: number): string {
  return formatBalance({
    lengthMm: lengthCm.value * 10,
    balanceMm: cm * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
    // dos decimales para que el antes y el después cuadren con el delta
    decimals: 2,
  })
}

/* ---------------------------- dónde queda ---------------------------- */

/** Cada colocación, ya descompuesta en las bolas que se pintan. */
const placements = computed(() =>
  props.input.weights.map((w) => {
    const balls = expandWeight(w)
    return {
      id: w.id,
      paired: balls.length > 1,
      balls,
      label:
        balls.length > 1
          ? t('experiment.weights.twoBalls', { mass: splitMassText(w.massG, settings.locale) })
          : `${fmt(w.massG, 1)} g`,
      position: `${fmt(w.xCm, 1)} cm`,
      zone: t(`learn.zone.${zoneAt(w.xCm)}`),
      lateral: w.rCm > 0 ? `${fmt(w.rCm, 1)} cm` : t('experiment.weights.axis'),
    }
  }),
)

const totalAdded = computed(() => c.value.after.massG - c.value.before.massG)

/* -------------------------- cómo se comporta -------------------------- */

interface BarSpec {
  id: string
  label: string
  value: number
  ghost: number
  min: number
  max: number
  typical: readonly [number, number] | undefined
  unit: string
  decimals: number
}

/** Barra del balance en la unidad del modo configurado (cm o pts HL). */
function balanceBar(): BarSpec {
  const k = settings.units === 'metric' ? 10 : 25.4
  const unit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
  const base = {
    id: 'balance',
    label: t('analysis.field.balance'),
    min: BALANCE_RULE.min / k,
    max: BALANCE_RULE.max / k,
    typical: [TYPICAL.balanceMm[0] / k, TYPICAL.balanceMm[1] / k] as readonly [number, number],
    unit,
    decimals: 1,
  }
  if (settings.balance === 'points') {
    const lengthMm = lengthCm.value * 10
    const toPts = (mm: number): number => balanceMmToPoints(lengthMm, mm)
    return {
      ...base,
      value: roundTo(toPts(c.value.after.balanceCm * 10), 1),
      ghost: roundTo(toPts(c.value.before.balanceCm * 10), 1),
      min: roundTo(toPts(BALANCE_RULE.max), 1),
      max: roundTo(toPts(BALANCE_RULE.min), 1),
      typical: [roundTo(toPts(TYPICAL.balanceMm[1]), 1), roundTo(toPts(TYPICAL.balanceMm[0]), 1)],
      unit: t('analysis.unit.pt'),
    }
  }
  return {
    ...base,
    value: c.value.after.balanceCm / (settings.units === 'metric' ? 1 : 2.54),
    ghost: c.value.before.balanceCm / (settings.units === 'metric' ? 1 : 2.54),
    decimals: settings.units === 'metric' ? 1 : 2,
  }
}

const bars = computed<BarSpec[]>(() => {
  const strung = props.input.base.montaje.strung
  const before = c.value.before
  const after = c.value.after
  return [
    {
      id: 'mass',
      label: t('learn.metric.weight'),
      value: after.massG,
      ghost: before.massG,
      min: WEIGHT_RULE.min,
      max: WEIGHT_RULE.max,
      typical: TYPICAL.weightG[strung ? 'strung' : 'unstrung'],
      unit: t('analysis.unit.g'),
      decimals: 1,
    },
    balanceBar(),
    {
      id: 'sw',
      label: t('learn.metric.sw'),
      value: after.sw,
      ghost: before.sw,
      min: 100,
      max: 380,
      typical: TYPICAL.sw[strung ? 'strung' : 'unstrung'],
      unit: t('analysis.unit.kgcm2'),
      decimals: 1,
    },
    {
      id: 'tw',
      label: t('learn.metric.tw'),
      value: after.tw,
      ghost: before.tw,
      min: 1,
      max: 25,
      typical: TYPICAL.tw,
      unit: t('analysis.unit.kgcm2'),
      decimals: 2,
    },
  ]
})

/* --------------------- diagrama · balance / punto dulce --------------------- */

const diagram = computed(() => {
  const before = c.value.before
  const after = c.value.after
  return {
    balanceMm: after.balanceCm * 10,
    copCm: after.copCm,
    nodeCm: after.nodeCm,
    before: {
      balanceMm: before.balanceCm * 10,
      copCm: before.copCm,
      nodeCm: before.nodeCm,
    },
  }
})

const diagramReadouts = computed(() => {
  const before = c.value.before
  const after = c.value.after
  return [
    {
      id: 'mass',
      label: t('learn.metric.weight'),
      before: `${fmt(before.massG, 1)} g`,
      after: `${fmt(after.massG, 1)} g`,
      delta: signed(c.value.delta.massG, 1),
    },
    {
      id: 'balance',
      label: t('learn.metric.balance'),
      before: balanceText(before.balanceCm),
      after: balanceText(after.balanceCm),
      delta: `${signed(c.value.delta.balanceMm, 1)} mm`,
    },
    {
      id: 'sw',
      label: t('learn.metric.sw'),
      before: fmt(before.sw, 1),
      after: fmt(after.sw, 1),
      delta: signed(c.value.delta.sw, 1),
    },
    {
      id: 'tw',
      label: t('learn.metric.tw'),
      before: fmt(before.tw, 2),
      after: fmt(after.tw, 2),
      delta: signed(c.value.delta.tw, 2),
    },
    {
      id: 'cop',
      label: t('learn.ss.cop'),
      before: `${fmt(before.copCm, 1)} cm`,
      after: `${fmt(after.copCm, 1)} cm`,
      delta: `${signed(c.value.delta.copMm, 1)} mm`,
    },
    {
      id: 'node',
      label: t('learn.ss.node'),
      before: `${fmt(before.nodeCm, 1)} cm`,
      after: `${fmt(after.nodeCm, 1)} cm`,
      delta: `${signed(c.value.delta.nodeMm, 1)} mm`,
    },
    {
      id: 'mgr',
      label: 'MGR/I',
      before: fmt(before.mgrI, 2),
      after: fmt(after.mgrI, 2),
      delta: signed(c.value.delta.mgrI, 2),
    },
  ]
})

/* --------------------------------- QR --------------------------------- */

const url = computed(() => experimentUrl(props.input, window.location.origin))

/* ------------------------- resumen en palabras ------------------------- */

/**
 * Frases en lenguaje natural de **qué ha aportado** el cambio: no las cifras
 * (ya están en las barras), sino lo que significan para quien juega. Solo
 * entran las magnitudes que se han movido de verdad; si ninguna se mueve, se
 * dice de frente que el cambio se nota poco.
 */
const summary = computed<string[]>(() => {
  const d = c.value.delta
  const out: string[] = []

  const push = (key: string, value: string): void => {
    out.push(t(`experiment.report.effects.${key}`, { value }))
  }

  /** En «sube/baja» el signo sobra: la dirección ya la lleva el verbo. */
  const abs = (value: number, decimals: number): string => fmt(Math.abs(value), decimals)

  if (Math.abs(d.sw) >= 1) push(d.sw > 0 ? 'swUp' : 'swDown', abs(d.sw, 1))
  if (Math.abs(d.tw) >= 0.05) push(d.tw > 0 ? 'twUp' : 'twDown', abs(d.tw, 2))
  if (Math.abs(d.balanceMm) >= 1)
    push(d.balanceMm > 0 ? 'balanceUp' : 'balanceDown', `${abs(d.balanceMm, 1)} mm`)
  if (Math.abs(d.mgrI) >= 0.02) push(d.mgrI > 0 ? 'mgrUp' : 'mgrDown', abs(d.mgrI, 2))
  if (Math.abs(d.copMm) >= 1) push(d.copMm > 0 ? 'copUp' : 'copDown', `${abs(d.copMm, 1)} mm`)
  if (Math.abs(d.nodeMm) >= 1) push(d.nodeMm > 0 ? 'nodeUp' : 'nodeDown', `${abs(d.nodeMm, 1)} mm`)

  if (out.length === 0) out.push(t('experiment.report.effects.none'))
  return out
})
</script>

<template>
  <article class="sl-exprep">
    <header class="sl-exprep__head">
      <!-- la raqueta elegida, a la vista también dentro del informe -->
      <RacquetPhoto v-if="racquet" class="sl-exprep__photo" :entry="racquet" only />
      <p class="sl-exprep__kicker">{{ t('experiment.report.kicker') }}</p>
      <h2 class="sl-exprep__title">{{ t('experiment.report.title') }}</h2>
      <p v-if="racquet" class="sl-exprep__racquet">
        <span class="sl-exprep__racquetName">
          {{ racquet.name ?? `${racquet.brand} ${racquet.model}` }}
        </span>
        <span class="sl-exprep__racquetYear sl-num">{{ racquet.year }}</span>
      </p>
      <!-- perfil del marco: dato de ficha, no editable -->
      <p v-if="beamProfile" class="sl-exprep__beam sl-num">
        {{ t('analysis.report.beamProfile') }}:
        {{ beamProfile.map((v) => fmt(v, 1)).join(' / ') }} mm
      </p>
      <p class="sl-exprep__sub">{{ t('experiment.report.sub') }}</p>
    </header>

    <!-- ============ 0 · qué te ha aportado ============ -->
    <section class="sl-exprep__sec sl-exprep__sec--first">
      <h3 class="sl-exprep__secTitle">{{ t('experiment.report.summary') }}</h3>
      <p class="sl-exprep__secHint">{{ t('experiment.report.summaryHint') }}</p>

      <ul class="sl-exprep__summary">
        <li v-for="(phrase, i) in summary" :key="i" class="sl-exprep__summaryItem">
          {{ phrase }}
        </li>
      </ul>
    </section>

    <!-- ============ 1 · dónde queda ============ -->
    <section class="sl-exprep__sec">
      <h3 class="sl-exprep__secTitle">{{ t('experiment.report.where') }}</h3>
      <p class="sl-exprep__secHint">{{ t('experiment.report.whereHint') }}</p>

      <ul class="sl-exprep__list">
        <li v-for="p in placements" :key="p.id" class="sl-exprep__item">
          <span class="sl-exprep__mass sl-num">{{ p.label }}</span>
          <span class="sl-exprep__where"> {{ p.position }} · {{ p.zone }} · {{ p.lateral }} </span>
        </li>
      </ul>

      <p class="sl-exprep__total">
        {{ t('experiment.report.total') }}
        <strong class="sl-num">+{{ fmt(totalAdded, 1) }} g</strong>
        <span v-if="c.pairedCount > 0" class="sl-exprep__pairNote">
          · {{ t('experiment.report.pairedNote', { count: c.pairedCount }) }}
        </span>
      </p>
    </section>

    <!-- ============ 2 · cómo se comporta ============ -->
    <section class="sl-exprep__sec">
      <h3 class="sl-exprep__secTitle">{{ t('experiment.report.how') }}</h3>
      <p class="sl-exprep__secHint">{{ t('experiment.report.howHint') }}</p>

      <div class="sl-exprep__bars">
        <RangeBar
          v-for="b in bars"
          :key="b.id"
          :label="b.label"
          :value="b.value"
          :ghost="b.ghost"
          :min="b.min"
          :max="b.max"
          :typical="b.typical"
          :unit="b.unit"
          :decimals="b.decimals"
        />
      </div>
    </section>

    <!-- ============ 3 · diagrama · balance / punto dulce ============ -->
    <section class="sl-exprep__sec">
      <h3 class="sl-exprep__secTitle">{{ t('experiment.report.diagram') }}</h3>
      <p class="sl-exprep__secHint">{{ t('experiment.report.diagramHint') }}</p>

      <RacquetDiagram
        :balance-mm="diagram.balanceMm"
        :cop-cm="diagram.copCm"
        :node-cm="diagram.nodeCm"
        :length-cm="lengthCm"
        :strung="props.input.base.montaje.strung"
        :overgrip="props.input.base.montaje.overgrip"
        :before="diagram.before"
        :balls-after="c.balls"
      />

      <div class="sl-readouts">
        <div v-for="r in diagramReadouts" :key="r.id" class="sl-stat">
          <span class="sl-stat__k">{{ r.label }}</span>
          <span class="sl-stat__v sl-num">{{ r.after }}</span>
          <span v-if="hayPesos" class="sl-stat__d sl-num">
            <span class="sl-stat__before">{{ r.before }}</span>
            {{ r.delta }}
          </span>
        </div>
      </div>
    </section>

    <!-- ============ guardar y compartir ============ -->
    <QrPanel
      :input="props.input.base"
      :url="url"
      title-key="experiment.report.save"
      hint-key="experiment.report.saveHint"
      file-name-base="swinglab-experimento"
      @save="emit('save', $event)"
    />
  </article>
</template>

<style scoped>
.sl-exprep {
  display: grid;
  gap: var(--sl-space-5);
}

.sl-exprep__head {
  display: grid;
  gap: var(--sl-space-1);
}

.sl-exprep__kicker {
  margin: 0;
  font-size: var(--sl-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--sl-accent);
}

.sl-exprep__title {
  margin: 0;
  font-size: var(--sl-text-h2);
}

/* La raqueta elegida, en letras grandes (igual que en el análisis). */
.sl-exprep__racquet {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--sl-space-3);
  margin: 0;
  font-size: clamp(1.4rem, 4.5vw, 2.25rem);
  font-weight: var(--sl-weight-bold, 700);
  line-height: 1.1;
}

.sl-exprep__racquetYear {
  color: var(--sl-accent);
  font-size: 0.6em;
}

/* Perfil del marco (punta · ancho · garganta): línea discreta bajo el nombre. */
.sl-exprep__beam {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Foto de la raqueta elegida: más grande que en el buscador y sin caja.
   La cabecera de este informe va a la izquierda: la foto también. */
.sl-exprep__head .sl-exprep__photo {
  justify-content: flex-start;
}

.sl-exprep__photo :deep(.sl-photo__thumb),
.sl-exprep__photo :deep(.sl-photo__ph) {
  width: 92px;
  height: 128px;
}

.sl-exprep__sub {
  margin: 0;
  max-width: 68ch;
  color: var(--sl-text-mute);
}

/* ------------------------------ secciones ------------------------------ */

.sl-exprep__sec {
  display: grid;
  gap: var(--sl-space-3);
  padding-top: var(--sl-space-4);
  border-top: 1px solid var(--sl-divider);
}

/* La primera va pegada al encabezado: sin doble línea. */
.sl-exprep__sec--first {
  padding-top: 0;
  border-top: none;
}

.sl-exprep__secTitle {
  margin: 0;
  font-size: var(--sl-text-lg);
}

.sl-exprep__secHint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* ---------------------------- dónde queda ---------------------------- */

.sl-exprep__summary {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exprep__summaryItem {
  position: relative;
  padding-left: var(--sl-space-4);
  max-width: 78ch;
}

.sl-exprep__summaryItem::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.55em;
  width: 8px;
  height: 8px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-after);
}

.sl-exprep__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exprep__item {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  align-items: baseline;
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-exprep__mass {
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
}

.sl-exprep__where {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exprep__total {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exprep__total strong {
  color: var(--sl-text);
}

.sl-exprep__pairNote {
  color: var(--sl-accent);
}

/* -------------------------- cómo se comporta -------------------------- */

.sl-exprep__bars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: var(--sl-space-4);
}

/* ------------------------------- lecturas ------------------------------- */

.sl-readouts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: var(--sl-space-3);
}

.sl-stat {
  display: grid;
  gap: var(--sl-space-1);
  padding: var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-stat__k {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.sl-stat__v {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
}

.sl-stat__d {
  font-size: var(--sl-text-sm);
  color: var(--sl-accent);
}

.sl-stat__before {
  color: var(--sl-text-mute);
  text-decoration: line-through;
}
</style>
