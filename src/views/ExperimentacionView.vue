<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { formatBalance } from '@/services/physics/units'
import { computeBalanceCm, totalMassG, type MassPlacement } from '@/services/physics/balance'
import { deltaSw } from '@/services/physics/swingweight'
import { BUILD_BASE } from '@/components/lab/build'
import RacquetArt from '@/components/lab/RacquetArt.vue'
import MassDot from '@/components/lab/MassDot.vue'
import { RACQUET, cmToX, zoneAt } from '@/components/lab/racquet'

/**
 * Experimentación (decisión del autor, 08/12/2026) — dos pestañas:
 *
 *  · **pesos** — el usuario elige masa y posición con un slider, añade todos
 *    los pesos que quiera y ve el informe de la raqueta resultante (masa,
 *    balance y SW sobre la ficha de fábrica). Todo sale del motor:
 *    `computeBalanceCm` + `deltaSw`, nada de tablas;
 *  · **consejos** — se le pregunta qué busca y se le dan recetas con su
 *    efecto y su cuidado, con los números del doc 01 §5 (matriz de efectos).
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

type Tab = 'weights' | 'advice'
const tab = ref<Tab>('weights')

/* ------------------------------ pestaña pesos ------------------------------ */

interface PlacedWeight {
  id: number
  massG: number
  xCm: number
}

const MASS_OPTIONS = [0.5, 1, 2, 3, 5] as const

const weights = ref<PlacedWeight[]>([])
const massChoice = ref(1)
const xChoice = ref(40)
let nextId = 1

function addWeight(): void {
  weights.value.push({ id: nextId++, massG: massChoice.value, xCm: xChoice.value })
}

function removeWeight(id: number): void {
  weights.value = weights.value.filter((w) => w.id !== id)
}

function clearWeights(): void {
  weights.value = []
}

const additions = computed<MassPlacement[]>(() =>
  weights.value.map((w) => ({ massG: w.massG, positionCm: w.xCm })),
)

const totalMass = computed(() => totalMassG(BUILD_BASE.massG, additions.value))

const balanceCm = computed(() =>
  computeBalanceCm(BUILD_BASE.massG, BUILD_BASE.balanceCm, additions.value),
)

const sw = computed(
  () => BUILD_BASE.sw + additions.value.reduce((sum, a) => sum + deltaSw(a.massG, a.positionCm), 0),
)

const balanceLabel = computed(() =>
  formatBalance({
    lengthMm: 685.8,
    balanceMm: balanceCm.value * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  }),
)

const xZone = computed(() => t(`learn.zone.${zoneAt(xChoice.value)}`))

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/* ----------------------------- pestaña consejos ---------------------------- */

const GOALS = ['stability', 'power', 'maneuver', 'sweet', 'arm'] as const
type Goal = (typeof GOALS)[number]

const goal = ref<Goal>('stability')
</script>

<template>
  <section class="sl-container sl-rise sl-exp">
    <header class="sl-exp__head">
      <h1>{{ t('sections.experimentacion.title') }}</h1>
      <p class="sl-exp__intro">{{ t('sections.experimentacion.text') }}</p>
    </header>

    <div class="sl-exp__switch" role="tablist" :aria-label="t('experiment.title')">
      <button
        type="button"
        class="sl-exp__btn"
        :class="{ 'is-active': tab === 'weights' }"
        role="tab"
        :aria-selected="tab === 'weights'"
        @click="tab = 'weights'"
      >
        {{ t('experiment.tabs.weights') }}
      </button>
      <button
        type="button"
        class="sl-exp__btn"
        :class="{ 'is-active': tab === 'advice' }"
        role="tab"
        :aria-selected="tab === 'advice'"
        @click="tab = 'advice'"
      >
        {{ t('experiment.tabs.advice') }}
      </button>
    </div>

    <!-- ======================= pestaña: pesos ======================= -->
    <template v-if="tab === 'weights'">
      <div class="sl-card">
        <p class="sl-exp__hint">{{ t('experiment.weights.hint') }}</p>

        <div class="sl-exp__controls">
          <fieldset class="sl-exp__group">
            <legend>{{ t('experiment.weights.mass') }}</legend>
            <div class="sl-exp__chips">
              <button
                v-for="m in MASS_OPTIONS"
                :key="m"
                type="button"
                class="sl-exp__chip"
                :class="{ 'is-active': massChoice === m }"
                :aria-pressed="massChoice === m"
                @click="massChoice = m"
              >
                {{ fmt(m, m % 1 === 0 ? 0 : 1) }} g
              </button>
            </div>
          </fieldset>

          <fieldset class="sl-exp__group sl-exp__group--grow">
            <legend>
              {{ t('experiment.weights.position') }}:
              <strong class="sl-num">{{ fmt(xChoice, 1) }} cm</strong>
              · {{ xZone }}
            </legend>
            <input
              v-model.number="xChoice"
              class="sl-exp__range"
              type="range"
              min="2"
              max="67.5"
              step="0.5"
              :aria-label="t('experiment.weights.position')"
            />
          </fieldset>

          <button type="button" class="sl-btn sl-btn--primary" @click="addWeight">
            {{ t('experiment.weights.add') }}
          </button>
        </div>

        <!-- raqueta con los pesos colocados -->
        <div class="sl-exp__stage">
          <svg
            class="sl-exp__svg"
            viewBox="0 -46 680 396"
            fill="none"
            role="img"
            :aria-label="t('experiment.weights.stageAlt')"
          >
            <RacquetArt inline :strings="true">
              <MassDot
                v-for="w in weights"
                :key="w.id"
                :x="cmToX(w.xCm)"
                :y="RACQUET.axisY"
                :label="`${fmt(w.massG, w.massG % 1 === 0 ? 0 : 1)} g`"
              />
            </RacquetArt>
          </svg>
        </div>

        <div class="sl-readouts">
          <div class="sl-stat">
            <span class="sl-stat__k">{{ t('learn.metric.weight') }}</span>
            <span class="sl-stat__v sl-num">{{ fmt(totalMass, 1) }} g</span>
            <span class="sl-stat__d sl-num">
              {{
                totalMass === BUILD_BASE.massG
                  ? '±0'
                  : `${totalMass > BUILD_BASE.massG ? '+' : '−'}${fmt(Math.abs(totalMass - BUILD_BASE.massG), 1)}`
              }}
            </span>
          </div>
          <div class="sl-stat">
            <span class="sl-stat__k">{{ t('learn.metric.balance') }}</span>
            <span class="sl-stat__v sl-num">{{ balanceLabel }}</span>
            <span class="sl-stat__d sl-num">
              {{ fmt((balanceCm - BUILD_BASE.balanceCm) * 10, 1) }} mm
            </span>
          </div>
          <div class="sl-stat">
            <span class="sl-stat__k">{{ t('learn.metric.sw') }}</span>
            <span class="sl-stat__v sl-num">{{ fmt(sw, 1) }} kg·cm²</span>
            <span class="sl-stat__d sl-num">
              {{
                sw === BUILD_BASE.sw
                  ? '±0'
                  : `${sw > BUILD_BASE.sw ? '+' : '−'}${fmt(Math.abs(sw - BUILD_BASE.sw), 1)}`
              }}
            </span>
          </div>
        </div>

        <div v-if="weights.length === 0" class="sl-exp__empty">
          {{ t('experiment.weights.empty') }}
        </div>

        <ul v-else class="sl-exp__list">
          <li v-for="w in weights" :key="w.id" class="sl-exp__item">
            <span class="sl-num">
              {{ fmt(w.massG, w.massG % 1 === 0 ? 0 : 1) }} g · {{ fmt(w.xCm, 1) }} cm ·
              {{ t(`learn.zone.${zoneAt(w.xCm)}`) }}
            </span>
            <button
              type="button"
              class="sl-exp__remove"
              :aria-label="t('experiment.weights.remove')"
              @click="removeWeight(w.id)"
            >
              ×
            </button>
          </li>
          <li class="sl-exp__item sl-exp__item--clear">
            <button type="button" class="sl-btn sl-btn--ghost" @click="clearWeights">
              {{ t('experiment.weights.clear') }}
            </button>
          </li>
        </ul>
      </div>
    </template>

    <!-- ======================= pestaña: consejos ======================= -->
    <template v-else>
      <div class="sl-card">
        <h2 class="sl-card__title">{{ t('experiment.advice.question') }}</h2>

        <div class="sl-exp__chips sl-exp__chips--wrap">
          <button
            v-for="g in GOALS"
            :key="g"
            type="button"
            class="sl-exp__chip"
            :class="{ 'is-active': goal === g }"
            :aria-pressed="goal === g"
            @click="goal = g"
          >
            {{ t(`experiment.advice.goals.${g}`) }}
          </button>
        </div>

        <p class="sl-exp__why">{{ t(`experiment.advice.${goal}.why`) }}</p>

        <div class="sl-exp__recipes">
          <article v-for="r in ['r1', 'r2']" :key="r" class="sl-exp__recipe">
            <h3 class="sl-exp__recipeTitle">
              {{ t(`experiment.advice.${goal}.${r}.where`) }}
            </h3>
            <p class="sl-exp__recipeEffect">
              {{ t(`experiment.advice.${goal}.${r}.effect`) }}
            </p>
            <p class="sl-exp__recipeCare">⚠ {{ t(`experiment.advice.${goal}.${r}.care`) }}</p>
          </article>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.sl-exp {
  display: grid;
  gap: var(--sl-space-4);
}

/* Tarjeta contenedora (mismo aspecto que las del informe). */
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

.sl-exp__head {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-exp__intro {
  margin: 0;
  max-width: 68ch;
  color: var(--sl-text-mute);
}

/* Interruptor de pestañas: mismo patrón segmentado que Configuración. */
.sl-exp__switch {
  display: flex;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  justify-self: start;
}

.sl-exp__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-5);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font: inherit;
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}

.sl-exp__btn:hover {
  color: var(--sl-text);
}

.sl-exp__btn.is-active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}

.sl-exp__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-4);
  align-items: end;
}

.sl-exp__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__group {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  border: none;
}

.sl-exp__group--grow {
  flex: 1 1 240px;
  min-width: 0;
}

.sl-exp__group legend {
  padding: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__chips {
  display: flex;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
}

.sl-exp__chips--wrap {
  flex-wrap: wrap;
  justify-content: center;
}

.sl-exp__chip {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-3);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font: inherit;
  font-size: var(--sl-text-sm);
  cursor: pointer;
}

.sl-exp__chip.is-active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}

.sl-exp__range {
  width: 100%;
  accent-color: var(--sl-accent);
}

.sl-exp__empty {
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-sm);
  color: var(--sl-text-subtle);
  font-size: var(--sl-text-sm);
  text-align: center;
}

.sl-exp__list {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exp__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
}

.sl-exp__item--clear {
  background: transparent;
  justify-content: end;
}

.sl-exp__remove {
  width: var(--sl-tap);
  height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-sm);
  background: transparent;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}

.sl-exp__remove:hover {
  color: var(--sl-danger);
}

.sl-exp__why {
  margin: 0;
  color: var(--sl-text-mute);
  text-align: center;
}

.sl-exp__recipes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-4);
}

@media (max-width: 720px) {
  .sl-exp__recipes {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sl-exp__recipe {
  display: grid;
  gap: var(--sl-space-2);
  align-content: start;
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-exp__recipeTitle {
  margin: 0;
  font-size: var(--sl-text-base);
  color: var(--sl-accent);
}

.sl-exp__recipeEffect {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text);
}

.sl-exp__recipeCare {
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-warning);
}
</style>
