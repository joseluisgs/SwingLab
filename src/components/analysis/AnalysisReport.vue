<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPencil, faRotateLeft } from '@fortawesome/free-solid-svg-icons'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import {
  BALANCE_RULE,
  HEAD_RULE,
  LENGTH_RULE,
  TYPICAL,
  WEIGHT_RULE,
  fieldRule,
  type FieldId,
  type OptionalFieldId,
} from '@/services/analysis/schema'
import {
  metricsByProvenance,
  type AnalysisReport,
  type Provenance,
} from '@/services/analysis/report'
import MassBar from './MassBar.vue'
import ModelInsights from './ModelInsights.vue'
import MgrBar from './MgrBar.vue'
import QrPanel from './QrPanel.vue'
import RacquetDiagram from './RacquetDiagram.vue'
import RangeBar from './RangeBar.vue'
import BrandMark from '@/components/ui/BrandMark.vue'
import { useSettingsStore } from '@/stores/settings'
import { useRacquetsStore } from '@/stores/racquets'
import { balanceMmToPoints, cmToInches, formatBalance, roundTo } from '@/services/physics/units'

/**
 * Informe estático: los datos con su procedencia, la masa desglosada, las
 * barras de rango, el análisis (MGR/I, RW, punto dulce) y el diagrama.
 *
 * Sin animaciones (decisión del autor) y con estilos de impresión propios:
 * la impresión sale de «Descargar PDF» en el bloque del QR (`window.print()`)
 * y la hoja A4 sale con la identidad de la app (tokens, Ubuntu, fondo
 * claro).
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()

const props = defineProps<{
  report: AnalysisReport
}>()

const emit = defineEmits<{ edit: []; reset: []; save: [name: string] }>()

const PROVENANCES: readonly Provenance[] = ['introduced', 'catalog', 'default', 'estimated']

const counts = computed(() => {
  const by = metricsByProvenance(props.report)
  return PROVENANCES.map((p) => ({ id: p, count: by[p].length })).filter((x) => x.count > 0)
})

/* --------------------------- etiquetas --------------------------- */

function labelKeyOf(id: string): string {
  if (id === 'weightG') return 'analysis.field.weight'
  if (id === 'balanceMm') return 'analysis.field.balance'
  if (id === 'lengthCm') return 'analysis.field.length'
  if (id === 'headIn2') return 'analysis.field.head'
  return fieldRule(id as OptionalFieldId)?.labelKey ?? `analysis.field.${id}`
}

function unitOf(id: string): string {
  if (id === 'weightG') return t('analysis.unit.g')
  // El balance lleva su unidad dentro del texto (cm/in · pts según Configuración).
  if (id === 'balanceMm') return ''
  if (id === 'lengthCm') return t('analysis.unit.cm')
  if (id === 'headIn2') return t('analysis.unit.in2')
  // La rigidez se lee mejor con su clase (blando / rígido) que con «ra».
  if (id === 'ra') return t(`analysis.raClass.${props.report.raClass}`)
  const key = fieldRule(id as OptionalFieldId)?.unitKey
  return key ? t(key) : ''
}

function format(value: number | string): string {
  if (typeof value === 'string') return value
  return new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 1 }).format(value)
}

/** Siempre un decimal (24,5 / 26,5 / 23,0) para que las tres cifras casen. */
function fmt1(value: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)
}

/** Longitud con sus dos decimales: 68,58 cm no es 69 cm. */
function metricText(m: { id: string; value: number | string }): string {
  if (m.id === 'lengthCm' && typeof m.value === 'number') {
    return new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(m.value)
  }
  return format(m.value)
}

/** Balance completo según el modo de Configuración (cm/in · pts HL/HH). */
const balanceText = computed(() =>
  formatBalance({
    lengthMm: (props.report.input.lengthCm ?? 68.58) * 10,
    balanceMm: props.report.input.balanceMm,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)

/* --------------------------- barras de rango --------------------------- */

/** Magnitudes que merecen barra: tienen escala y banda típica. */
const BAR_IDS: readonly FieldId[] = [
  'weightG',
  'balanceMm',
  'sw',
  'tw',
  'lengthCm',
  'headIn2',
  'ra',
]

interface BarSpec {
  id: FieldId
  label: string
  value: number
  min: number
  max: number
  typical: readonly [number, number] | undefined
  unit: string
  decimals: number
  provenance: Provenance
}

function ruleRange(id: FieldId): { min: number; max: number; step: number } {
  if (id === 'weightG') return WEIGHT_RULE
  if (id === 'balanceMm') return BALANCE_RULE
  if (id === 'lengthCm') return LENGTH_RULE
  if (id === 'headIn2') return HEAD_RULE
  const rule = fieldRule(id as OptionalFieldId)
  return rule ?? { min: 0, max: 100, step: 1 }
}

/** Banda típica del campo (peso y SW cambian según si va encordada). */
function typicalOf(id: FieldId, strung: boolean): readonly [number, number] | undefined {
  switch (id) {
    case 'weightG':
      return TYPICAL.weightG[strung ? 'strung' : 'unstrung']
    case 'sw':
      return TYPICAL.sw[strung ? 'strung' : 'unstrung']
    case 'balanceMm':
      return TYPICAL.balanceMm
    case 'tw':
      return TYPICAL.tw
    case 'lengthCm':
      return TYPICAL.lengthCm
    case 'headIn2':
      return TYPICAL.headIn2
    case 'ra':
      return TYPICAL.ra
    default:
      return undefined
  }
}

const bars = computed<BarSpec[]>(() => {
  const strung = props.report.input.montaje.strung
  return BAR_IDS.map((id) => {
    const metric = props.report.metrics.find((m) => m.id === id)
    if (!metric || typeof metric.value !== 'number') return null
    if (id === 'balanceMm') return balanceBar(metric.provenance)
    const { min, max, step } = ruleRange(id)
    return {
      id,
      label: t(labelKeyOf(id)),
      value: metric.value,
      min,
      max,
      typical: typicalOf(id, strung),
      unit: unitOf(id),
      // La longitud va con dos decimales: 68,58 cm, no 69 cm.
      decimals: id === 'lengthCm' ? 2 : step >= 1 ? 0 : 1,
      provenance: metric.provenance,
    } satisfies BarSpec
  }).filter((b): b is BarSpec => b !== null)
})

/**
 * Barra del balance en la unidad del modo configurado:
 *  · distancia → cm (o in en imperial), escala 25–37;
 *  · puntos → escala invertida (más mm = menos puntos HL) en pts.
 */
function balanceBar(provenance: Provenance): BarSpec {
  const lengthMm = (props.report.input.lengthCm ?? 68.58) * 10
  const value = props.report.input.balanceMm
  const base = {
    id: 'balanceMm' as FieldId,
    label: t('analysis.field.balance'),
    provenance,
  }
  if (settings.balance === 'points') {
    const toPts = (mm: number) => balanceMmToPoints(lengthMm, mm)
    return {
      ...base,
      value: toPts(value),
      // escala invertida: 370 mm (más cabezota) son los puntos más bajos
      min: roundTo(toPts(BALANCE_RULE.max), 1),
      max: roundTo(toPts(BALANCE_RULE.min), 1),
      typical: [roundTo(toPts(TYPICAL.balanceMm[1]), 1), roundTo(toPts(TYPICAL.balanceMm[0]), 1)],
      unit: t('analysis.unit.pt'),
      decimals: 1,
    }
  }
  const k = settings.units === 'metric' ? 10 : 25.4
  const unit = settings.units === 'metric' ? t('analysis.unit.cm') : 'in'
  return {
    ...base,
    value: value / k,
    min: BALANCE_RULE.min / k,
    max: BALANCE_RULE.max / k,
    typical: [TYPICAL.balanceMm[0] / k, TYPICAL.balanceMm[1] / k],
    unit,
    decimals: settings.units === 'metric' ? 1 : 2,
  }
}

/* --------------------------- números sueltos --------------------------- */

const derived = computed(() => {
  const r = props.report
  /** Longitud en la unidad del sistema configurado (cm o in). */
  const len = (cm: number): { value: string; unit: string } =>
    settings.units === 'metric'
      ? { value: format(cm), unit: t('analysis.unit.cm') }
      : {
          value: new Intl.NumberFormat(settings.locale, { maximumFractionDigits: 2 }).format(
            cmToInches(cm),
          ),
          unit: 'in',
        }
  const cop = len(r.copCm)
  const node = len(r.nodeCm)
  const bandFrom = len(r.band.fromCm)
  const bandTo = len(r.band.toCm)
  return [
    {
      id: 'recoil',
      label: t('analysis.derived.recoil'),
      value: format(r.recoil),
      unit: t('analysis.unit.kgcm2'),
    },
    { id: 'cop', label: t('analysis.derived.cop'), value: cop.value, unit: cop.unit },
    { id: 'node', label: t('analysis.derived.node'), value: node.value, unit: node.unit },
    {
      id: 'band',
      label: t('analysis.derived.band'),
      value: `${bandFrom.value} – ${bandTo.value}`,
      unit: bandFrom.unit,
    },
    {
      // La magnitud estrella del informe: se lee aquí de un vistazo, aunque
      // también tenga barra en «dónde queda tu raqueta».
      id: 'sw',
      label: t('analysis.field.sw'),
      value: typeof r.sw.value === 'number' ? format(r.sw.value) : '—',
      unit: t('analysis.unit.kgcm2'),
    },
  ]
})

const title = computed(() => props.report.alias || t('analysis.report.title'))

/**
 * Raqueta elegida en el catálogo (marca · modelo · año): se remarca en
 * letras grandes en la cabecera del informe, que es lo que el autor pide
 * ver de un vistazo (11/12/2026). Viaja en el análisis, así que también
 * sale en el PDF y en el QR compartido.
 */
const racquet = computed(() => props.report.input.racquet ?? null)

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

/* --------------------------- acciones --------------------------- */
</script>

<template>
  <article class="sl-report">
    <!-- ==================== cabecera impresa ====================
         Solo aparece en papel: marca la hoja con el logo y el nombre del
         informe, para que el PDF se reconozca aunque empiece por la mitad. -->
    <header class="sl-report__printHead no-screen">
      <BrandMark :size="46" detail="full" accent="#2f7d4f" />
      <div class="sl-report__printBrand">
        <p class="sl-report__brandName">SwingLab Tennis</p>
        <p class="sl-report__printKicker">{{ t('analysis.report.kicker') }}</p>
        <p class="sl-report__printTitle">{{ title }}</p>
        <p v-if="racquet" class="sl-report__printRacquet">
          {{ racquet.brand }} {{ racquet.model }}
          <span v-if="racquet.year" class="sl-num">{{ racquet.year }}</span>
        </p>
      </div>
    </header>

    <!-- ==================== cabecera ==================== -->
    <header class="sl-report__head">
      <!-- la raqueta elegida, a la vista también dentro del informe -->
      <RacquetPhoto v-if="racquet" class="sl-report__photo" :entry="racquet" only />
      <p class="sl-report__kicker">{{ t('analysis.report.kicker') }}</p>
      <h2 class="sl-report__title">{{ title }}</h2>
      <!-- la raqueta elegida, en letras grandes -->
      <p v-if="racquet" class="sl-report__racquet">
        <span class="sl-report__racquetName">
          {{ racquet.name ?? `${racquet.brand} ${racquet.model}` }}
        </span>
        <span v-if="racquet.year" class="sl-report__racquetYear sl-num">
          {{ racquet.year }}
        </span>
      </p>
      <p class="sl-report__sub">{{ t('analysis.report.sub') }}</p>

      <ul class="sl-report__counts">
        <li v-for="c in counts" :key="c.id">
          <span class="sl-badge" :class="`sl-badge--${c.id}`">{{ c.count }}</span>
          {{ t(`analysis.badge.${c.id}`) }}
        </li>
      </ul>

      <div class="sl-report__actions no-print">
        <button type="button" class="sl-btn sl-btn--ghost" @click="emit('edit')">
          <FontAwesomeIcon :icon="faPencil" aria-hidden="true" />
          {{ t('analysis.report.edit') }}
        </button>
        <button
          type="button"
          class="sl-btn sl-btn--ghost"
          data-testid="report-reset"
          @click="emit('reset')"
        >
          <FontAwesomeIcon :icon="faRotateLeft" aria-hidden="true" />
          {{ t('analysis.report.reset') }}
        </button>
      </div>
    </header>

    <!-- ==================== datos ==================== -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.data') }}</h3>
      <dl class="sl-table">
        <div v-for="m in report.metrics" :key="m.id" class="sl-table__row">
          <dt>{{ t(labelKeyOf(m.id)) }}</dt>
          <dd class="sl-num">
            {{ m.id === 'balanceMm' ? balanceText : metricText(m) }}
            <span v-if="unitOf(m.id)" class="sl-table__unit">{{ unitOf(m.id) }}</span>
            <span class="sl-badge" :class="`sl-badge--${m.provenance}`">
              {{ t(`analysis.badge.${m.provenance}`) }}
            </span>
          </dd>
        </div>
        <!-- perfil del marco: dato de ficha, no editable -->
        <div v-if="beamProfile" class="sl-table__row">
          <dt>{{ t('analysis.report.beamProfile') }}</dt>
          <dd class="sl-num">
            {{ beamProfile.map((v) => fmt1(v)).join(' / ') }}
            <span class="sl-table__unit">mm</span>
            <span class="sl-badge sl-badge--catalog">{{ t('analysis.badge.catalog') }}</span>
          </dd>
        </div>
      </dl>
    </section>

    <!-- ==================== masa ==================== -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.mass') }}</h3>
      <MassBar :mass="report.mass" :total-g="report.input.weightG" />
    </section>

    <!-- ==================== rangos ==================== -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.ranges') }}</h3>
      <div class="sl-report__bars">
        <RangeBar
          v-for="b in bars"
          :key="b.id"
          :label="b.label"
          :value="b.value"
          :min="b.min"
          :max="b.max"
          :typical="b.typical"
          :unit="b.unit"
          :decimals="b.decimals"
          :provenance="b.provenance"
        />
      </div>
    </section>

    <!-- ==================== análisis ==================== -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.derived') }}</h3>
      <MgrBar :value="report.mgrI" :polarization="report.polarization" />
      <p class="sl-card__note">{{ t(`analysis.polarizationText.${report.polarization}`) }}</p>

      <div class="sl-readouts">
        <div v-for="d in derived" :key="d.id" class="sl-stat">
          <span class="sl-stat__k">{{ d.label }}</span>
          <span class="sl-stat__v sl-num">{{ d.value }}</span>
          <span class="sl-stat__u">{{ d.unit }}</span>
        </div>
      </div>
    </section>

    <!-- ============ lo que dice el modelo (A, B, C, E, F) ============ -->
    <ModelInsights :report="report" />

    <!-- ==================== diagrama ==================== -->
    <section class="sl-card">
      <h3 class="sl-card__title">{{ t('analysis.report.diagram') }}</h3>
      <RacquetDiagram
        :balance-mm="report.input.balanceMm"
        :cop-cm="report.band.copCm"
        :node-cm="report.band.nodeCm"
        :length-cm="report.input.lengthCm ?? 68.58"
        :strung="report.input.montaje.strung"
        :overgrip="report.input.montaje.overgrip"
      />
    </section>

    <!-- ==================== guardar y compartir ==================== -->
    <QrPanel :input="report.input" @save="emit('save', $event)" />

    <!-- ==================== pie impresa ==================== -->
    <footer class="sl-report__printFoot no-screen">
      <p>{{ t('analysis.report.foot') }}</p>
      <p class="sl-report__printUrl">swinglabtennis.netlify.app/analisis</p>
    </footer>
  </article>
</template>

<style scoped>
.sl-report {
  display: grid;
  gap: var(--sl-space-4);
}

/* Pie y cabecera de papel: fuera de pantalla. */
.no-screen {
  display: none;
}

/* --------------------------- cabecera --------------------------- */
/* Centrada: el informe se lee como una portada, no como una lista. */
.sl-report__head {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: center;
  text-align: center;
}

/* Foto de la raqueta elegida: más grande que en el buscador y sin caja. */
.sl-report__photo {
  margin-bottom: var(--sl-space-2);
}

.sl-report__photo :deep(.sl-photo__thumb),
.sl-report__photo :deep(.sl-photo__ph) {
  width: 92px;
  height: 128px;
}

.sl-report__kicker {
  margin: 0;
  font-size: var(--sl-text-xs);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--sl-accent);
}

.sl-report__title {
  margin: 0;
  font-size: var(--sl-text-h2);
}

/* La raqueta elegida (marca · modelo · año) en letras grandes: es lo que
   hay que identificar de un vistazo al abrir el informe. */
.sl-report__racquet {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: var(--sl-space-3);
  margin: 0;
  font-size: clamp(1.5rem, 5vw, 2.5rem);
  font-weight: var(--sl-weight-bold, 700);
  line-height: 1.1;
}

.sl-report__racquetYear {
  color: var(--sl-accent);
  font-size: 0.6em;
}

.sl-report__sub {
  margin: 0;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
}

.sl-report__counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sl-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-report__counts li {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-report__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sl-space-3);
  margin-top: var(--sl-space-2);
}

/* --------------------------- tarjetas --------------------------- */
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

/* --------------------------- tabla de datos --------------------------- */
.sl-table {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
}

@media (max-width: 560px) {
  .sl-table--grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sl-table__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding: var(--sl-space-2) 0;
  border-bottom: 1px solid var(--sl-divider);
}

.sl-table__row:last-child {
  border-bottom: none;
}

.sl-table__row dt {
  display: flex;
  align-items: baseline;
  gap: var(--sl-space-3);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-table__unit {
  margin-left: 0.4em;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-table__row dd {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
}

/* --------------------------- barras --------------------------- */
.sl-report__bars {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-4);
}

@media (max-width: 720px) {
  .sl-report__bars {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* ------------------------------------------------------------------
   Impresión: A4 con identidad propia (tokens, Ubuntu, fondo claro).
   `print-color-adjust` es imprescindible: sin él el navegador tira los
   fondos de las barras y el PDF sale en blanco y negro.
   ------------------------------------------------------------------ */
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  .sl-report {
    gap: 10px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .no-screen {
    display: none !important;
  }

  .sl-report__printHead {
    display: flex !important;
    align-items: center;
    gap: 12px;
    padding-bottom: 8px;
    border-bottom: 2px solid #253c8d;
    break-after: avoid;
  }

  .sl-report__printBrand {
    display: grid;
    gap: 2px;
  }

  .sl-report__brandName {
    margin: 0;
    font-size: 13pt;
    font-weight: 700;
    color: #253c8d;
  }

  .sl-report__printKicker {
    margin: 0;
    font-size: 8pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #666;
  }

  .sl-report__printTitle {
    margin: 0;
    font-size: 16pt;
    font-weight: 700;
    color: #000;
  }

  /* La raqueta elegida, también en letras grandes en papel. */
  .sl-report__printRacquet {
    margin: 0;
    font-size: 14pt;
    font-weight: 700;
    color: #253c8d;
  }

  .sl-report__printFoot {
    display: block !important;
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid #999;
    font-size: 7.5pt;
    color: #555;
    break-inside: avoid;
  }

  .sl-report__printFoot p {
    margin: 0;
  }

  .sl-report__printUrl {
    font-family: var(--sl-font-mono);
    color: #253c8d;
  }

  .sl-card {
    break-inside: avoid;
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 8px 10px;
  }

  .sl-report__head {
    break-after: avoid;
  }

  /* El rótulo, el título y la raqueta ya van en la cabecera de papel:
     no se repiten. */
  .sl-report__kicker,
  .sl-report__racquet,
  .sl-report__title {
    display: none;
  }

  .sl-table__row {
    border-bottom: 1px solid #ddd;
  }

  .sl-table__row dt,
  .sl-card__note,
  .sl-report__sub,
  .sl-report__counts {
    color: #333;
  }

  .sl-report__bars {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .sl-range__marker {
    background: #253c8d;
  }

  .sl-badge {
    border: 1px solid #999;
    background: #f2f2f2;
    color: #000;
  }
}
</style>
