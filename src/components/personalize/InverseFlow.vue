<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCheck, faMagnifyingGlass, faRotateLeft } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import { useCustomizationStore } from '@/stores/customization'
import DeltaTable from '@/components/personalize/DeltaTable.vue'
import RacquetDiagram from '@/components/analysis/RacquetDiagram.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import {
  solveInverse,
  type InverseSolution,
  type InverseTargets,
  type TargetKey,
} from '@/services/experiment/inverse'
import { encodeExperiment } from '@/services/experiment/codec'
import {
  readInverse,
  savedExperiment,
  stableJson,
  writeInverse,
  type InverseSaved,
} from '@/services/experiment/inverseStore'
import { EXPERIMENT_VERSION } from '@/services/experiment/schema'
import type { RacquetEntry } from '@/services/racqix'

/**
 * Personalización · pestaña **Inversa** (especificación propia,
 * 15/12/2026): **parámetros objetivo → imágenes y medidas de las posibles
 * soluciones**.
 *
 * El usuario dice qué quiere (masa final, balance, SW, TW — solo los ejes
 * que le importen) y el solver (`services/experiment/inverse.ts`) devuelve
 * de 1 a 3 recetas posibles, cada una con:
 *
 *  · su **worksheet de medidas** — la MISMA tabla antes → Δ → después que
 *    la Directa (`DeltaTable`, compartida);
 *  · su **dibujo con las bolas** — dónde va cada gramo sobre el marco;
 *  · su **checklist de objetivos** — qué cumple y qué se queda corto, con
 *    el criterio «en conflicto manda el SW»;
 *  · **«Aplicar esta receta»** — escribe en `useCustomizationStore` (la
 *    máquina compartida P1) y salta a la Directa, donde el cambio se
 *    analiza en vivo.
 *
 * No es un clon de Experimentación: aquí no hay banco de trabajo ni
 * pestañas, solo «lo que tengo → lo que quiero → soluciones».
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const store = useCustomizationStore()

const K = 'sections.personalizacion.inverse'

const emit = defineEmits<{ applied: [] }>()

/* ----------------------------- lo que quiero ----------------------------- */

/** Objetivos rellenos (null = ese eje no se busca). */
const targets = ref<Record<TargetKey, number | null>>({
  massG: null,
  balanceCm: null,
  sw: null,
  tw: null,
})

const error = ref<string | null>(null)
const solutions = ref<InverseSolution[] | null>(null)
const appliedId = ref<string | null>(null)

/** Estado actual de cada eje: rótulo «actual» de cada campo. */
const actual = computed(() => {
  const c = store.comparison
  if (!c) return null
  return { massG: c.before.massG, balanceCm: c.before.balanceCm, sw: c.before.sw, tw: c.before.tw }
})

/** Orden de pintar los objetivos (siempre el mismo en formulario y checklist). */
const TARGET_ORDER: readonly TargetKey[] = ['massG', 'balanceCm', 'sw', 'tw']

const TARGET_META: Record<TargetKey, { label: string; dec: number; unit: string; input: string }> =
  {
    massG: { label: 'learn.metric.weight', dec: 1, unit: ' g', input: 'targetMass' },
    balanceCm: { label: 'learn.metric.balance', dec: 2, unit: ' cm', input: 'targetBalance' },
    sw: { label: 'learn.metric.sw', dec: 1, unit: '', input: 'targetSw' },
    tw: { label: 'learn.metric.tw', dec: 2, unit: '', input: 'targetTw' },
  }

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Objetivos rellenos en el formulario. */
function readTargets(): InverseTargets {
  const out: InverseTargets = {}
  for (const key of TARGET_ORDER) {
    const value = targets.value[key]
    if (value !== null && Number.isFinite(value)) out[key] = value
  }
  return out
}

/* --------------------- última búsqueda (persistida) ---------------------- */

/**
 * La última búsqueda se guarda al hacerla y se recupera al volver — o tras
 * importar una copia de seguridad (lo pedí el 15/12/2026): los
 * informes de la Inversa tienen que sobrevivir a un recargar, igual que
 * los de la Directa.
 *
 * · si la escena guardada es LA MISMA que hay ahora → se restaura sola
 *   (objetivos + soluciones), sin tocar lo que haya en la escena;
 * · si la escena ha cambiado → se ofrece un botón: recuperar cambia la
 *   escena, así que eso lo decide el usuario.
 */
const pending = ref<InverseSaved | null>(null)
const recovered = ref(false)

function applySnapshot(saved: InverseSaved): void {
  const next: Record<TargetKey, number | null> = {
    massG: null,
    balanceCm: null,
    sw: null,
    tw: null,
  }
  for (const key of TARGET_ORDER) {
    const value = saved.targets[key]
    if (typeof value === 'number' && Number.isFinite(value)) next[key] = value
  }
  targets.value = next
  solutions.value = saved.solutions
  appliedId.value = null
  recovered.value = true
}

const stored = readInverse()
if (stored) {
  const input = savedExperiment(stored)
  if (input && stableJson(input.base) === stableJson(store.base)) {
    applySnapshot(stored)
  } else {
    pending.value = stored
  }
}

/** «Recuperar tu última búsqueda»: trae la escena de la búsqueda y sus soluciones. */
function recuperar(): void {
  const saved = pending.value
  if (!saved) return
  const input = savedExperiment(saved)
  if (!input) return
  store.loadExperiment(input)
  applySnapshot(saved)
  pending.value = null
}

function buscar(): void {
  const wanted = readTargets()
  if (Object.keys(wanted).length === 0) {
    error.value = t(`${K}.needTarget`)
    solutions.value = null
    return
  }
  error.value = null
  appliedId.value = null
  pending.value = null
  recovered.value = false
  const found = solveInverse(store.base, wanted)
  solutions.value = found
  // la búsqueda se guarda: entra en la copia de seguridad con lo demás
  writeInverse({
    at: new Date().toISOString(),
    input: encodeExperiment(store.experimentInput),
    targets: wanted,
    solutions: found,
  })
}

/* ------------------------------ soluciones ------------------------------ */

/** Añadido total de una receta, en gramos. */
function addedG(sol: InverseSolution): number {
  return sol.comparison.delta.massG
}

/** Checklist de objetivos de una solución: objetivo · conseguido · estado. */
function checklist(sol: InverseSolution) {
  const wanted = readTargets()
  return TARGET_ORDER.filter((k) => wanted[k] !== undefined).map((k) => {
    const meta = TARGET_META[k]
    return {
      id: k,
      label: t(meta.label),
      objetivo: `${fmt(wanted[k] as number, meta.dec)}${meta.unit}`,
      conseguido: `${fmt(sol.comparison.after[k], meta.dec)}${meta.unit}`,
      met: sol.met.includes(k),
    }
  })
}

/** Dibujo de una solución: estado sin receta (gris) y con las bolas. */
function diagramOf(sol: InverseSolution) {
  const c = sol.comparison
  return {
    balanceMm: c.after.balanceCm * 10,
    copCm: c.after.copCm,
    nodeCm: c.after.nodeCm,
    lengthCm: store.base.lengthCm ?? 68.58,
    before: {
      balanceMm: c.before.balanceCm * 10,
      copCm: c.before.copCm,
      nodeCm: c.before.nodeCm,
    },
    balls: c.balls,
  }
}

function pickRacquet(entry: RacquetEntry): void {
  store.pickRacquet(entry)
  // la ficha ha cambiado: las soluciones de antes ya no valen
  solutions.value = null
}

/** «Aplicar esta receta»: escribe en la máquina compartida y salta. */
function aplicar(sol: InverseSolution): void {
  store.loadExperiment({ v: EXPERIMENT_VERSION, base: store.base, weights: sol.weights })
  appliedId.value = sol.id
  emit('applied')
}
</script>

<template>
  <article class="sl-inv">
    <!-- ============ 1 · lo que tengo ============ -->
    <section class="sl-inv__sec" aria-labelledby="sl-inv-have-title">
      <header class="sl-inv__head">
        <span class="sl-inv__num" aria-hidden="true">1</span>
        <h2 id="sl-inv-have-title" class="sl-inv__title">{{ t(`${K}.have`) }}</h2>
      </header>
      <p class="sl-inv__small">{{ t(`${K}.haveHint`) }}</p>

      <!-- última búsqueda guardada con OTRA escena: recuperarla cambia la
           escena, así que lo decide el usuario (no se aplica sola) -->
      <div v-if="pending" class="sl-inv__recover" role="status">
        <p class="sl-inv__small">{{ t(`${K}.recoverHint`) }}</p>
        <button type="button" class="sl-btn sl-btn--ghost" @click="recuperar">
          <FontAwesomeIcon :icon="faRotateLeft" aria-hidden="true" />
          {{ t(`${K}.recover`) }}
        </button>
      </div>

      <div class="sl-card sl-inv__have">
        <template v-if="store.picked">
          <RacquetPhoto class="sl-inv__photo" :entry="store.picked" only />
          <div class="sl-inv__identity">
            <strong class="sl-inv__name">
              {{ store.picked.brand }} {{ store.picked.model }}
              <span v-if="store.picked.year" class="sl-inv__year"> · {{ store.picked.year }} </span>
            </strong>
            <dl v-if="actual" class="sl-inv__specs">
              <div class="sl-inv__spec">
                <dt>{{ t('learn.metric.weight') }}</dt>
                <dd class="sl-num">{{ fmt(actual.massG, 1) }} g</dd>
              </div>
              <div class="sl-inv__spec">
                <dt>{{ t('learn.metric.balance') }}</dt>
                <dd class="sl-num">{{ fmt(actual.balanceCm, 2) }} cm</dd>
              </div>
              <div class="sl-inv__spec">
                <dt>{{ t('learn.metric.sw') }}</dt>
                <dd class="sl-num">{{ fmt(actual.sw, 1) }}</dd>
              </div>
            </dl>
          </div>
        </template>
        <div v-else class="sl-inv__pick">
          <p class="sl-inv__small">{{ t(`${K}.choose`) }}</p>
          <RacquetSearch @select="pickRacquet" />
        </div>
      </div>
    </section>

    <!-- ============ 2 · lo que quiero ============ -->
    <section class="sl-inv__sec" aria-labelledby="sl-inv-want-title">
      <header class="sl-inv__head">
        <span class="sl-inv__num" aria-hidden="true">2</span>
        <h2 id="sl-inv-want-title" class="sl-inv__title">{{ t(`${K}.want`) }}</h2>
      </header>
      <p class="sl-inv__small">{{ t(`${K}.wantHint`) }}</p>

      <form class="sl-card sl-inv__form" novalidate @submit.prevent="buscar">
        <div class="sl-inv__grid">
          <label v-for="key in TARGET_ORDER" :key="key" class="sl-inv__field">
            <span class="sl-inv__label">{{ t(`${K}.${TARGET_META[key].input}`) }}</span>
            <input
              v-model.number="targets[key]"
              class="sl-inv__input sl-num"
              type="number"
              inputmode="decimal"
              step="0.1"
              :placeholder="actual ? fmt(actual[key], TARGET_META[key].dec) : ''"
            />
            <span v-if="actual" class="sl-inv__actual sl-num">
              {{ t(`${K}.current`) }}: {{ fmt(actual[key], TARGET_META[key].dec)
              }}{{ TARGET_META[key].unit }}
            </span>
          </label>
        </div>

        <p v-if="error" class="sl-inv__error" role="alert">{{ error }}</p>

        <div class="sl-inv__actions">
          <button type="submit" class="sl-btn sl-btn--primary">
            <FontAwesomeIcon :icon="faMagnifyingGlass" aria-hidden="true" />
            {{ t(`${K}.search`) }}
          </button>
        </div>
      </form>
    </section>

    <!-- ============ 3 · soluciones ============ -->
    <section class="sl-inv__sec" aria-labelledby="sl-inv-sol-title">
      <header class="sl-inv__head">
        <span class="sl-inv__num" aria-hidden="true">3</span>
        <h2 id="sl-inv-sol-title" class="sl-inv__title">{{ t(`${K}.solutions`) }}</h2>
      </header>
      <p class="sl-inv__small">{{ t(`${K}.solutionsHint`) }}</p>

      <!-- aviso de que lo que se ve viene de una búsqueda guardada -->
      <p v-if="recovered && solutions" class="sl-inv__recovered" role="status">
        {{ t(`${K}.recovered`) }}
      </p>

      <p v-if="!solutions" class="sl-inv__empty">{{ t(`${K}.empty`) }}</p>

      <template v-else-if="solutions.length === 0">
        <p class="sl-inv__empty">{{ t(`${K}.none`) }}</p>
      </template>

      <p v-else-if="solutions[0]!.weights.length === 0" class="sl-inv__empty">
        {{ t(`${K}.nothing`) }}
      </p>

      <ol v-else class="sl-inv__list">
        <li v-for="(sol, i) in solutions" :key="sol.id" class="sl-card sl-inv__sol">
          <header class="sl-inv__solHead">
            <h3 class="sl-inv__solTitle">{{ t(`${K}.solution`, { n: i + 1 }) }}</h3>
            <span
              class="sl-badge"
              :class="sol.complete ? 'sl-badge--catalog' : 'sl-badge--estimated'"
            >
              {{ sol.complete ? t(`${K}.complete`) : t(`${K}.partial`) }}
            </span>
          </header>

          <p class="sl-inv__added sl-num">
            {{
              sol.weights.length === 1
                ? t(`${K}.addedOne`, { mass: fmt(addedG(sol), 1) })
                : t(`${K}.added`, { mass: fmt(addedG(sol), 1), count: sol.weights.length })
            }}
          </p>

          <!-- qué cumple y qué se queda corto: el criterio explicado -->
          <p v-if="!sol.complete" class="sl-inv__why">{{ t(`${K}.partialWhy`) }}</p>
          <ul class="sl-inv__check">
            <li v-for="row in checklist(sol)" :key="row.id" class="sl-inv__checkRow">
              <span
                class="sl-inv__mark"
                :class="row.met ? 'is-ok' : 'is-no'"
                :aria-label="row.met ? t(`${K}.met`) : t(`${K}.missed`)"
              >
                <FontAwesomeIcon :icon="faCheck" aria-hidden="true" />
              </span>
              <span class="sl-inv__checkLabel">{{ row.label }}</span>
              <span class="sl-inv__checkVal sl-inv__checkVal--obj sl-num">
                {{ t(`${K}.obj`) }} {{ row.objetivo }}
              </span>
              <span
                class="sl-inv__checkVal sl-inv__checkVal--got sl-num"
                :class="{ 'is-no': !row.met }"
              >
                {{ t(`${K}.got`) }} {{ row.conseguido }}
              </span>
            </li>
          </ul>

          <!-- worksheet: la MISMA tabla antes → Δ → después que la Directa -->
          <DeltaTable :comparison="sol.comparison" :length-cm="store.base.lengthCm ?? 68.58" />

          <!-- dibujo: dónde va cada gramo -->
          <RacquetDiagram
            :balance-mm="diagramOf(sol).balanceMm"
            :cop-cm="diagramOf(sol).copCm"
            :node-cm="diagramOf(sol).nodeCm"
            :length-cm="diagramOf(sol).lengthCm"
            :strung="store.base.montaje.strung"
            :overgrip="store.base.montaje.overgrip"
            :before="diagramOf(sol).before"
            :balls-after="diagramOf(sol).balls"
          />

          <div class="sl-inv__solActions">
            <button type="button" class="sl-btn sl-btn--primary" @click="aplicar(sol)">
              <FontAwesomeIcon :icon="faCheck" aria-hidden="true" />
              {{ t(`${K}.apply`) }}
            </button>
            <p v-if="appliedId === sol.id" class="sl-inv__applied" role="status">
              {{ t(`${K}.applied`) }}
            </p>
          </div>
        </li>
      </ol>
    </section>
  </article>
</template>

<style scoped>
.sl-inv {
  display: grid;
  gap: var(--sl-space-5);
}

.sl-inv__sec {
  display: grid;
  gap: var(--sl-space-3);
}

/* Cabecera numerada, misma receta que la Directa (1 → 3). */
.sl-inv__head {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-inv__num {
  display: inline-grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent);
  color: var(--sl-on-accent, #fff);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-inv__title {
  margin: 0;
  font-size: var(--sl-text-h3);
}

.sl-inv__small {
  margin: 0;
  max-width: 68ch;
  /* secundario: por debajo del cuerpo (16) y de los títulos */
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-inv__empty {
  margin: 0;
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text-mute);
}

/* Búsqueda guardada de otra escena: se ofrece, no se aplica sola. */
.sl-inv__recover {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-3);
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

.sl-inv__recover .sl-inv__small {
  flex: 1 1 18rem;
}

/* Lo que se ve viene de la búsqueda guardada (recuperada o automática). */
.sl-inv__recovered {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-after);
}

/* --- 1 · lo que tengo --- */
.sl-inv__have {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-4);
}

.sl-inv__photo {
  width: 96px;
  flex: 0 0 auto;
}

.sl-inv__identity {
  display: grid;
  gap: var(--sl-space-2);
  min-width: 0;
}

.sl-inv__name {
  font-size: var(--sl-text-md, 1rem);
}

.sl-inv__year {
  color: var(--sl-text-mute);
  font-weight: var(--sl-weight-regular, 400);
}

.sl-inv__specs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-4);
  margin: 0;
}

.sl-inv__spec {
  display: grid;
  gap: 2px;
}

.sl-inv__spec dt {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
}

.sl-inv__spec dd {
  margin: 0;
  font-weight: var(--sl-weight-bold);
}

.sl-inv__pick {
  display: grid;
  gap: var(--sl-space-3);
  width: 100%;
}

/* --- 2 · lo que quiero --- */
.sl-inv__form {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-inv__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: var(--sl-space-3);
}

.sl-inv__field {
  display: grid;
  gap: var(--sl-space-1);
  min-width: 0;
}

.sl-inv__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-inv__input {
  width: 100%;
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
  color: var(--sl-text);
  font: inherit;
}

.sl-inv__input:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 1px;
}

.sl-inv__actual {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-inv__error {
  margin: 0;
  color: var(--sl-danger, var(--sl-warning));
}

.sl-inv__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
}

/* --- 3 · soluciones --- */
.sl-inv__list {
  display: grid;
  gap: var(--sl-space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-inv__sol {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-inv__solHead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-2);
}

.sl-inv__solTitle {
  margin: 0;
  font-size: var(--sl-text-h3);
}

.sl-inv__added {
  margin: 0;
  color: var(--sl-text-mute);
}

.sl-inv__why {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-warning, var(--sl-text-mute));
}

.sl-inv__check {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-inv__checkRow {
  display: grid;
  grid-template-columns: auto minmax(5rem, 1fr) auto auto;
  align-items: center;
  gap: var(--sl-space-2);
  padding: var(--sl-space-1) var(--sl-space-2);
  border-radius: var(--sl-radius-sm, var(--sl-radius-md));
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
}

.sl-inv__mark {
  display: inline-grid;
  place-items: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: var(--sl-radius-pill);
  font-size: 0.7rem;
}

.sl-inv__mark.is-ok {
  background: var(--sl-after);
  color: #fff;
}

.sl-inv__mark.is-no {
  background: var(--sl-text-subtle);
  color: #fff;
}

.sl-inv__checkLabel {
  color: var(--sl-text-mute);
}

/* el valor no conseguido se distingue solo por el color: sin subrayado
   (lo pedí el 15/12/2026: «queda horroroso») */
.sl-inv__checkVal.is-no {
  color: var(--sl-warning, var(--sl-text-mute));
}

.sl-inv__solActions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-3);
}

.sl-inv__applied {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-after);
}

/* En móvil, el checklist en dos líneas: rótulo arriba, valores abajo. */
@media (max-width: 560px) {
  .sl-inv__checkRow {
    grid-template-columns: auto 1fr;
    grid-template-areas:
      'mark label'
      '. obj'
      '. got';
    row-gap: 2px;
  }

  .sl-inv__mark {
    grid-area: mark;
  }

  .sl-inv__checkLabel {
    grid-area: label;
  }

  .sl-inv__checkVal--obj {
    grid-area: obj;
  }

  .sl-inv__checkVal--got {
    grid-area: got;
  }
}
</style>
