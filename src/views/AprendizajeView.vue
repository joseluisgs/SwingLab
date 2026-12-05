<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowDown, faArrowUp, faWrench } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from 'vue-i18n'
import TwinRacquets from '@/components/lab/TwinRacquets.vue'
import AxisSlider from '@/components/lab/AxisSlider.vue'
import BalanceSlider from '@/components/lab/BalanceSlider.vue'
import SweetSpotLab from '@/components/lab/SweetSpotLab.vue'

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

/**
 * Laboratorio: 5 experimentos, cada uno = pregunta → respuesta en una línea →
 * gráfico interactivo → qué observar.
 *
 * `sub` y `extra` recuperan los textos que ya tenían los ejes (title/what/feel)
 * para que nada de lo anterior se pierda al reagruparlos.
 *
 * El orden es el argumento: 1 demuestra que el SW manda · 2 enseña a mover
 * masa · 3 y 5 son los dos ejes · 4 es la consecuencia directa de 3 (la banda
 * del punto dulce se mueve POR la polarización).
 */
const EXPERIMENTS = [
  { n: 1, component: TwinRacquets, props: {}, extra: ['learn.introLab'] },
  { n: 2, component: BalanceSlider, props: {}, extra: [] },
  {
    n: 3,
    component: AxisSlider,
    props: { axis: 'ns' as const },
    bridge: true,
    sub: 'learn.axisNS',
    extra: ['learn.axisNSWhat', 'learn.axisNSFeel'],
  },
  { n: 4, component: SweetSpotLab, props: {}, extra: [] },
  {
    n: 5,
    component: AxisSlider,
    props: { axis: 'ew' as const },
    sub: 'learn.axisEW',
    extra: ['learn.axisEWWhat', 'learn.axisEWFeel'],
  },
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

    <!-- ==================== Laboratorio: 5 experimentos ==================== -->
    <section class="sl-learn__section">
      <h2 class="sl-learn__h2">{{ t('learn.expTitle') }}</h2>
      <p class="sl-learn__lead">{{ t('learn.expLead') }}</p>

      <ol class="sl-learn__exps">
        <li v-for="exp in EXPERIMENTS" :key="exp.n" class="sl-exp">
          <!-- puente: reagrupa los dos ejes bajo el enunciado de la sección -->
          <p v-if="exp.bridge" class="sl-exp__bridge">
            <strong>{{ t('learn.tableTitle') }}</strong> {{ t('learn.tableText') }}
          </p>

          <header class="sl-exp__head">
            <span class="sl-exp__num sl-num">{{ exp.n }}</span>
            <div class="sl-exp__titles">
              <h3 class="sl-exp__q">{{ t(`learn.exp.q${exp.n}`) }}</h3>
              <p class="sl-exp__a">{{ t(`learn.exp.a${exp.n}`) }}</p>
            </div>
          </header>

          <!-- subtítulo del bloque (p. ej. «Norte ↔ Sur») -->
          <p v-if="exp.sub" class="sl-exp__sub">{{ t(exp.sub) }}</p>

          <component :is="exp.component" v-bind="exp.props" />

          <!-- textos de apoyo que ya existían -->
          <div v-if="exp.extra.length" class="sl-exp__extra">
            <p v-for="key in exp.extra" :key="key">{{ t(key) }}</p>
          </div>
        </li>
      </ol>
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

/* ------------------------- laboratorio (5 experimentos) ------------------------- */
.sl-learn__exps {
  display: grid;
  gap: var(--sl-space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exp {
  display: grid;
  gap: var(--sl-space-4);
  padding: var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

/* sin content-visibility: dejaba las cajas en blanco hasta que entraban
   en pantalla (y en capturas/impreión salían vacías) */
.sl-exp__bridge {
  margin: 0;
  padding: var(--sl-space-3) var(--sl-space-4);
  border-left: 3px solid var(--sl-accent);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-accent-soft);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
.sl-exp__bridge strong {
  display: block;
  color: var(--sl-text);
  font-size: var(--sl-text-base);
}

.sl-exp__sub {
  margin: 0;
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
}

.sl-exp__extra {
  display: grid;
  gap: var(--sl-space-2);
  padding-top: var(--sl-space-3);
  border-top: 1px solid var(--sl-divider);
}
.sl-exp__extra p {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__head {
  display: flex;
  gap: var(--sl-space-3);
  align-items: flex-start;
}
.sl-exp__num {
  flex: none;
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
.sl-exp__titles {
  display: grid;
  gap: var(--sl-space-1);
  min-width: 0;
}
.sl-exp__q {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text);
}
.sl-exp__a {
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
