<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { cmToInches, formatBalance, gToOz } from '@/services/physics/units'
import RacquetArt from './RacquetArt.vue'
import MassDot from './MassDot.vue'
import { RACQUET, cmToX } from './racquet'
import { BUILD_BASE, BUILD_PARTS, buildState, type BuildPartId } from './build'

/**
 * Experimento 1 — «De fábrica a la pista».
 *
 * La ficha del fabricante describe **solo el marco**: 300 g · 320 mm · SW 286,2
 * sin encordar. Aquí se monta la raqueta con tres checkboxes y se leen peso,
 * balance, SW, TW y punto dulce en directo, todos saliendo del motor
 * (`build.ts`): el alumno ve que la especificación de serie y lo que se lleva
 * a la pista son dos cosas distintas.
 *
 * Posiciones y masas: doc 09 §1 (cuerdas 18 g @ 50 cm · overgrip 6 g @ 12,7 cm
 * · antivibrador 3 g @ 40 cm), verificadas contra la ficha de TW en
 * `build.spec.ts`.
 *
 * El antivibrador va **deshabilitado sin cuerdas**: se pega al cordaje, no
 * existe montaje sin encordar que lo lleve.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

/** Componentes montados. Se arranca sin nada: la ficha de fábrica. */
const selected = ref<BuildPartId[]>([])

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** El antivibrador solo existe sobre cordaje. */
const damperDisabled = computed(() => !selected.value.includes('strings'))

/**
 * Alterna un componente. Regla de negocio: **sin cuerdas no hay antivibrador**
 * —se pega al cordaje—, así que si se desmarcan las cuerdas el antivibrador
 * se cae solo en la misma pasada. Sin esto quedaba marcado un componente que
 * la raqueta no puede llevar y la lectura de TW mentía.
 */
function toggle(id: BuildPartId) {
  const next = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id]

  selected.value = next.includes('strings') ? next : next.filter((x) => x !== 'damper')
}

const state = computed(() => buildState(selected.value))

/** Estado de fábrica, para los Δ de las lecturas. */
const base = buildState([])

/* ---------------------------- lecturas ---------------------------- */
const weightLabel = computed(() =>
  isMetric.value ? `${fmt(state.value.mass, 1)} g` : `${fmt(gToOz(state.value.mass), 2)} oz`,
)

const balanceLabel = computed(() =>
  formatBalance({
    lengthMm: 685.8,
    balanceMm: state.value.balanceCm * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)

const swLabel = computed(() => `${fmt(state.value.sw, 1)} kg·cm²`)

/**
 * TW: la app calcula **solo ΔTW** (el absoluto tiene ambigüedad de
 * convención, doc 01 §4), así que la lectura es el acumulado del montaje.
 */
const twLabel = computed(() => `${fmt(state.value.twDelta, 1)} kg·cm²`)

/** Δ con signo legible: «+18,0» / «−3,8» / «±0,0». */
function delta(value: number, decimals: number): string {
  const rounded = Number(fmt(value, decimals).replace(',', '.'))
  if (Math.abs(rounded) < 10 ** -decimals) return `±${fmt(0, decimals)}`
  return `${value > 0 ? '+' : '−'}${fmt(Math.abs(value), decimals)}`
}

const weightDelta = computed(() => {
  const d = state.value.mass - BUILD_BASE.massG
  if (Math.abs(d) < 0.05) return t('learn.build.same')
  return isMetric.value ? `+${fmt(d, 1)} g` : `+${fmt(gToOz(d), 2)} oz`
})

const balanceDelta = computed(() => {
  const d = (state.value.balanceCm - BUILD_BASE.balanceCm) * 10
  if (Math.abs(d) < 0.05) return t('learn.build.same')
  return isMetric.value
    ? `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} mm`
    : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d) / 25.4, 3)} in`
})

const swDelta = computed(() => {
  const d = state.value.sw - BUILD_BASE.sw
  return Math.abs(d) < 0.05 ? t('learn.build.same') : delta(d, 1)
})

const twDeltaLabel = computed(() => {
  const d = state.value.twDelta
  return Math.abs(d) < 0.05 ? t('learn.build.twNone') : delta(d, 1)
})

const copLabel = computed(() =>
  isMetric.value
    ? `${fmt(state.value.band.copCm, 1)} cm`
    : `${fmt(cmToInches(state.value.band.copCm), 2)} in`,
)

const copDelta = computed(() => {
  const d = state.value.band.copCm - base.band.copCm
  if (Math.abs(d) < 0.05) return t('learn.build.same')
  return isMetric.value
    ? `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 1)} cm`
    : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d) / 2.54, 2)} in`
})

/* --------------------------- gráfico --------------------------- */
/**
 * Una bola por componente montado, en su posición real sobre el eje:
 * cuerdas en el centro del cordaje, antivibrador en el fondo del cordaje y
 * overgrip sobre el mango. La posición sale de `positionCm`, no de números
 * escritos en el template.
 */
const dots = computed(() =>
  BUILD_PARTS.filter((p) => selected.value.includes(p.id)).map((p) => ({
    id: p.id,
    x: cmToX(p.positionCm),
    y: RACQUET.axisY,
    label: isMetric.value ? `${fmt(p.massG, 1)} g` : `${fmt(gToOz(p.massG), 2)} oz`,
  })),
)

const baseNote = computed(() =>
  isMetric.value
    ? `Base: ${fmt(BUILD_BASE.massG, 0)} g · ${fmt(BUILD_BASE.balanceCm * 10, 0)} mm · SW ${fmt(BUILD_BASE.sw, 1)}`
    : `Base: ${fmt(gToOz(BUILD_BASE.massG), 2)} oz · ${fmt(cmToInches(BUILD_BASE.balanceCm), 2)} in · SW ${fmt(BUILD_BASE.sw, 1)}`,
)
</script>

<template>
  <div class="sl-build">
    <!-- ==================== componentes ==================== -->
    <fieldset class="sl-build__parts">
      <legend class="sl-build__legend">{{ t('learn.build.legend') }}</legend>
      <label
        v-for="p in BUILD_PARTS"
        :key="p.id"
        class="sl-build__part"
        :class="{ 'is-on': selected.includes(p.id), 'is-off': p.id === 'damper' && damperDisabled }"
      >
        <input
          class="sl-build__check"
          type="checkbox"
          :checked="selected.includes(p.id)"
          :disabled="p.id === 'damper' && damperDisabled"
          @change="toggle(p.id)"
        />
        <span class="sl-build__name">{{ t(p.labelKey) }}</span>
        <span class="sl-build__spec sl-num">{{ t(`learn.build.spec.${p.id}`) }}</span>
      </label>
      <p v-if="damperDisabled" class="sl-build__hint">{{ t('learn.build.damperNeedsStrings') }}</p>
    </fieldset>

    <!-- ==================== la raqueta montada ==================== -->
    <div class="sl-exp__stage">
      <svg
        class="sl-build__svg"
        :viewBox="RACQUET.fullViewBox"
        fill="none"
        role="img"
        :aria-label="t('learn.exp.a1')"
      >
        <RacquetArt
          inline
          :strings="selected.includes('strings')"
          :design="selected.includes('overgrip') ? 'overgrip' : 'linea'"
        />
        <MassDot v-for="d in dots" :key="d.id" :x="d.x" :y="d.y" :label="d.label" />
      </svg>
    </div>

    <p class="sl-build__note sl-num">{{ baseNote }}</p>

    <!-- ==================== lecturas ==================== -->
    <div class="sl-readouts">
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('learn.metric.weight') }}</span>
        <span class="sl-stat__v sl-num">{{ weightLabel }}</span>
        <span class="sl-stat__d sl-num">{{ weightDelta }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('learn.metric.balance') }}</span>
        <span class="sl-stat__v sl-num">{{ balanceLabel }}</span>
        <span class="sl-stat__d sl-num">{{ balanceDelta }}</span>
      </div>
      <div class="sl-stat sl-stat--hl">
        <span class="sl-stat__k">{{ t('learn.metric.sw') }}</span>
        <span class="sl-stat__v sl-num">{{ swLabel }}</span>
        <span class="sl-stat__d sl-num">{{ swDelta }}</span>
      </div>
      <div class="sl-stat">
        <span class="sl-stat__k">{{ t('learn.metric.tw') }}</span>
        <span class="sl-stat__v sl-num">{{ twLabel }}</span>
        <span class="sl-stat__d sl-num">{{ twDeltaLabel }}</span>
      </div>
      <div class="sl-stat sl-stat--hl">
        <span class="sl-stat__k">{{ t('learn.build.cop') }}</span>
        <span class="sl-stat__v sl-num">{{ copLabel }}</span>
        <span class="sl-stat__d sl-num">{{ copDelta }}</span>
      </div>
    </div>

    <footer class="sl-exp__foot">
      <h3>{{ t('learn.whyTitle') }}</h3>
      <p>{{ t('learn.exp.obs1') }}</p>
      <p>{{ t('learn.exp.feel1') }}</p>
    </footer>
  </div>
</template>

<style scoped>
.sl-build {
  display: grid;
  gap: var(--sl-space-4);
}

/* --------------------------- componentes --------------------------- */
.sl-build__parts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  border: none;
}
.sl-build__legend {
  width: 100%;
  padding: 0;
  margin-bottom: var(--sl-space-1);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
.sl-build__part {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  cursor: pointer;
  transition: background-color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-build__part:hover {
  background: var(--sl-control-hover);
}
.sl-build__part.is-on {
  background: var(--sl-accent-soft);
}
.sl-build__part.is-off {
  opacity: 0.55;
  cursor: not-allowed;
}
.sl-build__check {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--sl-accent);
  cursor: pointer;
}
.sl-build__check:disabled {
  cursor: not-allowed;
}
.sl-build__name {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
}
.sl-build__spec {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}
/* Ayuda del antivibrador: ocupa la línea entera, bajo las píldoras. */
.sl-build__hint {
  flex: 1 0 100%;
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

/* --------------------------- escena --------------------------- */
.sl-build__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.sl-build__note {
  margin: 0;
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
  text-align: center;
}

@media (max-width: 560px) {
  .sl-build__part {
    flex: 1 1 100%;
  }
}
</style>
