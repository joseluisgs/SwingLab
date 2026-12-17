<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowDown, faArrowUp, faWrench } from '@fortawesome/free-solid-svg-icons'
import { useI18n } from 'vue-i18n'
import BuildLab from '@/components/lab/BuildLab.vue'
import TwinRacquets from '@/components/lab/TwinRacquets.vue'
import AxisSlider from '@/components/lab/AxisSlider.vue'
import BalanceSlider from '@/components/lab/BalanceSlider.vue'
import SweetSpotLab from '@/components/lab/SweetSpotLab.vue'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

/** Fichas de la ruta de aprendizaje (doc 14 §2) → claves `learn.items.*`. */
type LearnId =
  | 'peso'
  | 'balance'
  | 'swing'
  | 'retroceso'
  | 'twist'
  | 'mgr'
  | 'sweet'
  | 'lead'
  | 'complementos'
  | 'headsize'
  | 'shotspeed'
  | 'rigidez'
  | 'tiposMono'
  | 'tiposMulti'
  | 'calibre'
  | 'formaSpin'
  | 'rigidezC'
  | 'tension'
  | 'vida'
  | 'resiliencia'

/**
 * 12 tarjetas de Raquetas: **par**, que es lo que rellena la rejilla de2
 * columnas (1 en móvil). Ojo: el comentario antiguo decía «múltiplo de3»
 * por una rejilla de3 columnas que ya no existe.
 *
 * Cambios del autor (08/12/2026):
 *  · overgrip y antivibrador se **fusionan** en «Complementos» y el hueco lo
 *    ocupa **Rigidez (RA)**;
 *  · las **cuerdas pasan a «Montaje y complementos»** (todo lo que se monta
 *    sobre el marco desnudo) y el hueco lo ocupa **Inercia de retroceso (RW)**,
 *    que es una de las lecturas del informe y hasta ahora no estaba explicada
 *    en ningún sitio;
 *  · **«Velocidad de salida» + «Plow through» se fusionan** (las dos describen
 *    lo que pasa en el impacto) y el hueco lo ocupa **MGR/I y polarización**,
 *    la métrica que el informe enseña con su barra de zonas.
 *
 * El orden es el argumento: `headsize` va la 10.ª (A-10) porque enlaza cabeza
 * y punto dulce; `shotspeed` cierra con lo que nota el jugador.
 */
const ITEMS: readonly LearnId[] = [
  'peso',
  'balance',
  'swing',
  'retroceso',
  'twist',
  'mgr',
  'sweet',
  'lead',
  'complementos',
  'headsize',
  'shotspeed',
  'rigidez',
]

/**
 * Parámetros de los textos con **medidas**: van en el sistema activo
 * (23-24 in ≈ 58-61 cm). Las demás fichas no llevan y devuelven `{}`.
 */
function params(id: LearnId): Record<string, string> {
  if (id !== 'shotspeed') return {}
  return settings.units === 'metric' ? { zona: '58-61 cm' } : { zona: '23-24 in' }
}

/**
 * Laboratorio: **6 experimentos**, de lo más fácil a lo más difícil, para que
 * cada bloque construya sobre el anterior:
 *
 *  1. **BuildLab** — la ficha de fábrica y el montaje: qué cambia al
 *     encordar, poner overgrip y antivibrador. Punto de partida.
 *  2. **TwinRacquets** — mismo peso y balance, SW distinto: por qué la ficha
 *     no basta para describir una raqueta.
 *  3. **BalanceSlider** — el fulcro: dónde se apoya y qué pasa al mover masa.
 *  4. **SweetSpotLab** — dónde golpeas: la banda CoP → nodo.
 *  5. **AxisSlider ns** — plomo longitudinal (N-S): SW y balance por gramo.
 *  6. **AxisSlider ew** — plomo lateral (E-O): twistweight y el aro.
 *
 * `q`/`a` son las claves de la pregunta y la respuesta; van explícitas (y no
 * derivadas de `n`) porque el número de orden cambia sin que cambie el texto
 * de cada experimento.
 */
const EXPERIMENTS: readonly {
  n: number
  component: typeof BuildLab
  props: Record<string, unknown>
  q: string
  a: string
  sub?: string
}[] = [
  { n: 1, component: BuildLab, props: {}, q: 'learn.exp.q1', a: 'learn.exp.a1' },
  { n: 2, component: TwinRacquets, props: {}, q: 'learn.exp.q2', a: 'learn.exp.a2' },
  { n: 3, component: BalanceSlider, props: {}, q: 'learn.exp.q3', a: 'learn.exp.a3' },
  { n: 4, component: SweetSpotLab, props: {}, q: 'learn.exp.q4', a: 'learn.exp.a4' },
  {
    n: 5,
    component: AxisSlider,
    props: { axis: 'ns' as const },
    q: 'learn.exp.q5',
    a: 'learn.exp.a5',
    sub: 'learn.axisNS',
  },
  {
    n: 6,
    component: AxisSlider,
    props: { axis: 'ew' as const },
    q: 'learn.exp.q6',
    a: 'learn.exp.a6',
    sub: 'learn.axisEW',
  },
]

const CROSS: readonly ('cross1' | 'cross2' | 'cross3')[] = ['cross1', 'cross2', 'cross3']

/** Observaciones de cordajes (17/12/2026): siguen la numeración,4-6. */
const CROSS_STRINGS: readonly ('cross4' | 'cross5' | 'cross6')[] = ['cross4', 'cross5', 'cross6']

/** La lista entera de la pestaña Observaciones:1 a6, sin agrupar. */
const OBSERVACIONES: readonly string[] = [...CROSS, ...CROSS_STRINGS]

/**
 * Fichas de la pestaña Cordajes (17/12/2026): **8, par** — la rejilla es
 * de2 columnas (1 en móvil), así que el par rellena sin huecos (el
 * «múltiplo de3» de las fichas de Raquetas era de una rejilla antigua de3
 * columnas que ya no existe). Misma estructura `learn.items.*`.
 */
const CORDAJES: readonly LearnId[] = [
  'tiposMono',
  'tiposMulti',
  'calibre',
  'formaSpin',
  'rigidezC',
  'tension',
  'vida',
  'resiliencia',
]

/* --------------------------- pestañas reales --------------------------- */
/**
 * Cuatro pestañas que **cargan su pantalla** (decisión del autor,
 * 17/12/2026): antes la página era gigante, con todo apilado, y el estado
 * de pestaña se seguía por la posición del scroll — con sus problemas en
 * móvil. Ahora es un conmutador puro: un clic, un contenido.
 */
type SectionKey = 'raquetas' | 'cordajes' | 'labs' | 'observaciones'

const LEARN_TABS: readonly SectionKey[] = ['raquetas', 'cordajes', 'labs', 'observaciones']

const activeSection = ref<SectionKey>('raquetas')

/** Raquetas y Cordajes comparten la misma rejilla de fichas. */
const fichas = computed(() => (activeSection.value === 'cordajes' ? CORDAJES : ITEMS))
const fichasTitle = computed(() =>
  t(activeSection.value === 'cordajes' ? 'learn.cordajesTitle' : 'learn.routeLabel'),
)
const fichasLead = computed(() =>
  activeSection.value === 'cordajes' ? t('learn.cordajesLead') : '',
)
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

    <!-- ====== Pestañas: raquetas · cordajes · laboratorios · observaciones ====== -->
    <nav class="sl-learn__nav" :aria-label="t('learn.navLabel')">
      <!-- misma píldora que el resto de la app (.sl-tablist / .sl-tab de
           lab.css); ahora son pestañas de verdad: cada una carga su
           pantalla y no hay scroll que sincronizar (decisión del autor,
           17/12/2026) -->
      <div class="sl-tablist" role="tablist" :aria-label="t('learn.navLabel')">
        <button
          v-for="k in LEARN_TABS"
          :key="k"
          type="button"
          class="sl-tab"
          :class="{ 'is-active': activeSection === k }"
          role="tab"
          :aria-selected="activeSection === k"
          :data-testid="`learn-tab-${k}`"
          @click="activeSection = k"
        >
          {{ t(`learn.tabs.${k}`) }}
        </button>
      </div>
    </nav>

    <!-- ============ Raquetas / Cordajes: la misma rejilla de fichas ============ -->
    <section
      v-if="activeSection === 'raquetas' || activeSection === 'cordajes'"
      role="tabpanel"
      class="sl-learn__section"
    >
      <h2 class="sl-learn__h2">{{ fichasTitle }}</h2>
      <p v-if="fichasLead" class="sl-learn__lead">{{ fichasLead }}</p>
      <div class="sl-learn__grid">
        <article v-for="(id, i) in fichas" :key="id" class="sl-ficha">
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
              <dd>{{ t(`learn.items.${id}.down`, params(id)) }}</dd>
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

    <!-- ==================== Laboratorio: 6 experimentos ==================== -->
    <section v-else-if="activeSection === 'labs'" role="tabpanel" class="sl-learn__section">
      <h2 class="sl-learn__h2">{{ t('learn.expTitle', { n: EXPERIMENTS.length }) }}</h2>
      <p class="sl-learn__lead">{{ t('learn.expLead') }}</p>

      <ol class="sl-learn__exps">
        <li v-for="exp in EXPERIMENTS" :key="exp.n" class="sl-exp">
          <header class="sl-exp__head">
            <span class="sl-exp__num sl-num">{{ exp.n }}</span>
            <div class="sl-exp__titles">
              <h3 class="sl-exp__q">{{ t(exp.q) }}</h3>
              <p class="sl-exp__a">{{ t(exp.a) }}</p>
            </div>
          </header>

          <!-- subtítulo del bloque (p. ej. «Norte ↔ Sur») -->
          <p v-if="exp.sub" class="sl-exp__sub">{{ t(exp.sub) }}</p>

          <component :is="exp.component" v-bind="exp.props" />

          <!-- textos de apoyo: cada experimento lleva su propio pie -->
        </li>
      </ol>
    </section>

    <!-- ==================== Observaciones:6, numeración continua ==================== -->
    <section
      v-else-if="activeSection === 'observaciones'"
      role="tabpanel"
      class="sl-learn__section"
    >
      <h2 class="sl-learn__h2">{{ t('learn.crossLabel') }}</h2>
      <ol class="sl-learn__cross">
        <li v-for="(key, i) in OBSERVACIONES" :key="key">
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
  /* La barra de pestañas es sticky: sin este margen, el scroll suave deja
     el título de la sección debajo de la barra y no se ve. */
  scroll-margin-top: calc(var(--sl-header-real) + 76px);
}

/* --------------------- pestañas conceptos / laboratorios --------------------- */
.sl-learn__nav {
  position: sticky;
  /* Altura REAL de la cabecera (medida en App.vue): con el valor fijo de
     60 px las pestañas se metían debajo de la cabecera en escritorio, donde
     la navegación va en su propia fila y la cabecera mide 113 px. */
  top: var(--sl-header-real);
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  /* la píldora de pestañas, centrada (lo pidió el autor) */
  justify-content: center;
  gap: var(--sl-space-2);
  padding-block: var(--sl-space-2);
  background: var(--sl-bg-soft);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--sl-divider);
}
/* El aspecto lo manda `.sl-tablist` / `.sl-tab` de lab.css: aquí solo se
   define el estado activo, que en este caso va por `aria-current` (navegación
   por secciones) y no por `aria-selected` (que es de un tabpanel real). */

.sl-learn__h2 {
  margin: 0;
  font-size: var(--sl-text-h2);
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

/* ------------------------- laboratorio (6 experimentos) ------------------------- */
/* De fácil a difícil, y **2 por fila solo en escritorio**: en pantallas
   grandes un experimento a ancho completo quedaba inmenso; desde iPad
   (≤1024 px) hacia abajo va uno por fila, que es donde el SVG a ancho
   completo se lee mejor. */
.sl-learn__exps {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 1024px) {
  .sl-learn__exps {
    grid-template-columns: minmax(0, 1fr);
  }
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

.sl-exp__sub {
  margin: 0;
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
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
