<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowDown, faArrowUp, faWrench } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from 'vue-i18n'
import TwinRacquets from '@/components/lab/TwinRacquets.vue'
import AxisSlider from '@/components/lab/AxisSlider.vue'

const { t } = useI18n({ useScope: 'global' })

/** Fichas de la ruta de aprendizaje (doc 14 §2) → claves `learn.items.*`. */
type LearnId =
  'peso' | 'balance' | 'swing' | 'twist' | 'sweet' | 'stringing' | 'lead' | 'overgrip' | 'damper'

const ITEMS: readonly LearnId[] = [
  'peso',
  'balance',
  'swing',
  'twist',
  'sweet',
  'stringing',
  'lead',
  'overgrip',
  'damper',
]

const CROSS: readonly ('cross1' | 'cross2' | 'cross3' | 'cross4')[] = [
  'cross1',
  'cross2',
  'cross3',
  'cross4',
]
</script>

<template>
  <article class="sl-learn sl-container sl-rise">
    <!-- ======================= Cabecera ======================= -->
    <header class="sl-learn__head">
      <h1>{{ t('learn.title') }}</h1>
      <p class="sl-learn__intro">{{ t('learn.intro') }}</p>
      <aside class="sl-learn__core">
        <span class="sl-learn__coreLabel">{{ t('learn.coreLabel') }}</span>
        <p>{{ t('learn.coreText') }}</p>
      </aside>
    </header>

    <!-- ===================== Ruta de 7 fichas ===================== -->
    <section class="sl-learn__section" :aria-label="t('learn.routeLabel')">
      <h2 class="sl-learn__h2">{{ t('learn.routeLabel') }}</h2>
      <div class="sl-learn__grid">
        <article v-for="(id, i) in ITEMS" :key="id" class="sl-ficha">
          <header class="sl-ficha__head">
            <span class="sl-ficha__num sl-num">{{ i + 1 }}</span>
            <h3>{{ t(`learn.items.${id}.title`) }}</h3>
          </header>

          <p class="sl-ficha__what">{{ t(`learn.items.${id}.what`) }}</p>

          <dl class="sl-ficha__list">
            <div class="sl-ficha__row">
              <dt>
                <FontAwesomeIcon :icon="faArrowUp" aria-hidden="true" />
                {{ t('learn.fields.up') }}
              </dt>
              <dd>{{ t(`learn.items.${id}.up`) }}</dd>
            </div>
            <div class="sl-ficha__row">
              <dt>
                <FontAwesomeIcon :icon="faArrowDown" aria-hidden="true" />
                {{ t('learn.fields.down') }}
              </dt>
              <dd>{{ t(`learn.items.${id}.down`) }}</dd>
            </div>
            <div class="sl-ficha__row">
              <dt>
                <FontAwesomeIcon :icon="faWrench" aria-hidden="true" />
                {{ t('learn.fields.changes') }}
              </dt>
              <dd>{{ t(`learn.items.${id}.changes`) }}</dd>
            </div>
          </dl>

          <RouterLink class="sl-ficha__link" :to="{ name: 'fisica' }">
            {{ t('learn.fields.formula') }}
            <FontAwesomeIcon :icon="faArrowUp" class="sl-ficha__arrow" aria-hidden="true" />
          </RouterLink>
        </article>
      </div>
    </section>

    <!-- ==================== Laboratorio interactivo ==================== -->
    <section class="sl-learn__section">
      <h2 class="sl-learn__h2">{{ t('learn.labLabel') }}</h2>
      <p class="sl-learn__lead">{{ t('learn.introLab') }}</p>
      <TwinRacquets />
    </section>

    <!-- ==================== Mismo SW, distinto tacto ==================== -->
    <section class="sl-learn__section">
      <h2 class="sl-learn__h2">{{ t('learn.tableTitle') }}</h2>
      <p class="sl-learn__lead">{{ t('learn.tableText') }}</p>

      <div class="sl-learn__axes">
        <div class="sl-axis">
          <h3>{{ t('learn.axisNS') }}</h3>
          <p class="sl-axis__what">{{ t('learn.axisNSWhat') }}</p>
          <p class="sl-axis__feel">{{ t('learn.axisNSFeel') }}</p>
          <AxisSlider axis="ns" />
        </div>
        <div class="sl-axis">
          <h3>{{ t('learn.axisEW') }}</h3>
          <p class="sl-axis__what">{{ t('learn.axisEWWhat') }}</p>
          <p class="sl-axis__feel">{{ t('learn.axisEWFeel') }}</p>
          <AxisSlider axis="ew" />
        </div>
      </div>
    </section>

    <!-- ==================== Las 4 observaciones ==================== -->
    <section class="sl-learn__section">
      <h2 class="sl-learn__h2">{{ t('learn.crossLabel') }}</h2>
      <ol class="sl-learn__cross">
        <li v-for="(key, i) in CROSS" :key="key">
          <span class="sl-learn__crossNum sl-num">{{ i + 1 }}</span>
          <p>{{ t(`learn.${key}`) }}</p>
        </li>
      </ol>
    </section>
  </article>
</template>

<style scoped>
.sl-learn {
  display: grid;
  gap: var(--sl-space-7);
}

.sl-learn__head {
  display: grid;
  gap: var(--sl-space-3);
  max-width: 74ch;
}

.sl-learn__intro {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

.sl-learn__core {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-4) var(--sl-space-5);
  border-left: 4px solid var(--sl-accent);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-accent-soft);
}
.sl-learn__coreLabel {
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--sl-accent);
}
.sl-learn__core p {
  margin: 0;
  color: var(--sl-text);
}

.sl-learn__section {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-learn__h2 {
  margin: 0;
  font-size: var(--sl-text-xl);
}

.sl-learn__lead {
  margin: 0;
  max-width: 74ch;
  color: var(--sl-text-mute);
}

/* ------------------------------ fichas ------------------------------ */
.sl-learn__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-4);
}

@media (max-width: 720px) {
  .sl-learn__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sl-ficha {
  display: grid;
  gap: var(--sl-space-3);
  align-content: start;
  padding: var(--sl-space-4) var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-ficha__head {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
}
.sl-ficha__head h3 {
  margin: 0;
  font-size: var(--sl-text-lg);
}
.sl-ficha__num {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-ficha__what {
  margin: 0;
  color: var(--sl-text);
}

.sl-ficha__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
}

.sl-ficha__row {
  display: grid;
  gap: 2px;
  padding-top: var(--sl-space-2);
  border-top: 1px solid var(--sl-divider);
}
.sl-ficha__row dt {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--sl-text-subtle);
}
.sl-ficha__row dt svg {
  color: var(--sl-accent);
}
.sl-ficha__row dd {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-ficha__link {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
  justify-self: start;
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-4);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  color: var(--sl-text);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  text-decoration: none;
  transition: background-color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-ficha__link:hover {
  background: var(--sl-control-hover);
  color: var(--sl-accent);
}
.sl-ficha__arrow {
  transform: rotate(45deg);
}

/* ------------------------------ ejes ------------------------------ */
.sl-learn__axes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-4);
}

@media (max-width: 720px) {
  .sl-learn__axes {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sl-axis {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-4) var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}
.sl-axis h3 {
  margin: 0;
  font-size: var(--sl-text-base);
  color: var(--sl-accent);
}
.sl-axis__what {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text);
}
.sl-axis__feel {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* --------------------- observaciones de Cross --------------------- */
.sl-learn__cross {
  display: grid;
  gap: var(--sl-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.sl-learn__cross li {
  display: flex;
  gap: var(--sl-space-3);
  padding: var(--sl-space-3) var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}
.sl-learn__crossNum {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}
.sl-learn__cross p {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
</style>
