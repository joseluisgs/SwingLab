<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faMinus, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import WeightStage from '@/components/experiment/WeightStage.vue'
import { zoneAt } from '@/components/lab/racquet'
import { splitMassText } from '@/services/experiment/mass'
import { canPair, expandWeight, lateralRAt } from '@/services/experiment/compute'
import { LATERAL_RULE, MASS_RULE, POS_RULE, type PlacedWeight } from '@/services/experiment/schema'

/**
 * Editor de colocaciones de plomo — pieza compartida por la pestaña Pesos de
 * Experimentación y por la pantalla Directa de Personalización
 * (contrato del 15/12/2026: mismos datos de entrada, dos salidas).
 *
 * La escena **arrastrable**, las píldoras de posición conocida (12 en punto,
 * 10 y 2, garganta…), el campo de masa a ±0,1 g, los deslizadores de posición
 * y de lateral —solo en «Posición libre»— y la lista de colocaciones con su
 * quitar. Todo el estado vive aquí: quien lo monta solo pasa y recibe la
 * lista de pesos.
 *
 *  · `weights` / `selectedId` — controlados por el padre (v-model);
 *  · `hint` / `state` — textos ya traducidos por el padre, porque dependen
 *    de datos suyos (si hay raqueta elegida, de la masa de partida);
 *  · `startNew` — «Nuevo experimento» lo decide el padre (reinicia también
 *    la ficha y la pestaña).
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = withDefaults(
  defineProps<{
    weights: PlacedWeight[]
    selectedId: string | null
    strung: boolean
    overgrip: boolean
    hint?: string | null
    state?: string | null
  }>(),
  { hint: null, state: null },
)

const emit = defineEmits<{
  'update:weights': [value: PlacedWeight[]]
  'update:selectedId': [value: string | null]
  startNew: []
}>()

/* ------------------------------- formato ------------------------------- */

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/* ------------------------------- pesos ------------------------------- */

let seq = 0

/**
 * Id libre: recorre el contador hasta dar con uno que no esté en la lista.
 * Así una lista cargada desde fuera (guardado, QR) nunca choca con los ids
 * que salgan de aquí — el padre no tiene que recalcular nada.
 */
function newId(): string {
  let id: string
  do {
    seq += 1
    id = `w${seq}`
  } while (props.weights.some((w) => w.id === id))
  return id
}

/** Estado del «añadir» cuando no hay nada seleccionado. */
const draft = ref<PlacedWeight>({ id: '', massG: 2, xCm: 54, rCm: lateralRAt(54) })

/** La colocación que se está editando, o `null` para estar preparando una nueva. */
const editing = computed(() => props.weights.find((w) => w.id === props.selectedId) ?? null)

function select(id: string): void {
  emit('update:selectedId', id)
}

function deselect(): void {
  emit('update:selectedId', null)
}

function addWeight(): void {
  const w: PlacedWeight = { ...draft.value, id: newId() }
  emit('update:weights', [...props.weights, w])
  emit('update:selectedId', w.id)
}

function removeWeight(id: string): void {
  emit(
    'update:weights',
    props.weights.filter((w) => w.id !== id),
  )
  if (props.selectedId === id) emit('update:selectedId', null)
}

function clearWeights(): void {
  emit('update:weights', [])
  emit('update:selectedId', null)
}

/** Mueve una colocación arrastrándola en el lienzo. */
function onMove(id: string, xCm: number, rCm: number): void {
  // arrastrar es decidir a mano: la posición deja de ser una píldora
  posicionForzada.value = null
  // la posición llega hasta el final de la raqueta; donde el aro ya no da
  // para las dos bolas, la masa se queda sobre el eje
  const r = canPair(xCm) ? rCm : 0
  emit(
    'update:weights',
    props.weights.map((w) => (w.id === id ? { ...w, xCm, rCm: r } : w)),
  )
}

/** Actualiza un campo de la colocación seleccionada. */
function patch(partial: Partial<PlacedWeight>): void {
  const id = props.selectedId
  if (!id) {
    draft.value = { ...draft.value, ...partial }
    return
  }
  emit(
    'update:weights',
    props.weights.map((w) => (w.id === id ? { ...w, ...partial } : w)),
  )
}

/**
 * Cambia la posición. Si la lateral estaba **en su valor automático** (pegada
 * al aro), la nueva posición la vuelve a calcular; si el usuario la había
 * movido a mano, se respeta su decisión — salvo que la posición deje de
 * admitir pareja (punta estrecha, mango), donde vuelve al eje.
 *
 * Regla del autor (15/12/2026): en zona de aro el plomo **nunca vuelve al
 * eje**; el mínimo de esa posición es su propio aro.
 */
function patchX(xCm: number): void {
  const id = props.selectedId
  const base = id ? (props.weights.find((w) => w.id === id) ?? draft.value) : draft.value
  const auto = base.rCm === lateralRAt(base.xCm) || base.rCm === 0
  const rMax = lateralRAt(xCm)
  const r = auto ? rMax : rMax > 0 ? Math.min(base.rCm, rMax) : 0
  if (!id) {
    draft.value = { ...draft.value, xCm, rCm: r }
    return
  }
  emit(
    'update:weights',
    props.weights.map((w) => (w.id === id ? { ...w, xCm, rCm: r } : w)),
  )
}

/** El lateral solo existe donde el aro da para las dos bolas; si no, al eje. */
function patchR(rCm: number): void {
  const x = editing.value?.xCm ?? draft.value.xCm
  // y donde existe, por debajo del aro tampoco: el plomo no va al centro
  patch({ rCm: canPair(x) ? Math.max(rCm, lateralRAt(x)) : 0 })
}

/** Reinicia el estado interno («empezar de cero» del padre). */
function reset(): void {
  draft.value = { id: '', massG: 2, xCm: 54, rCm: lateralRAt(54) }
}

defineExpose({ reset })

/* ------------------------------- lecturas ------------------------------- */

const zoneLabel = computed(() => {
  const x = posValue.value
  return t(`learn.zone.${zoneAt(x)}`)
})

const lateralEnabled = computed(() => canPair(posValue.value))

const massValue = computed({
  get: () => editing.value?.massG ?? draft.value.massG,
  set: (v: number) => patch({ massG: v }),
})

/** Masa a paso de 0,1 g con los botones del campo (sin deslizador). */
function pasoMasa(dir: -1 | 1): void {
  const next = Math.round((massValue.value + dir * MASS_RULE.step) * 10) / 10
  massValue.value = Math.min(MASS_RULE.max, Math.max(MASS_RULE.min, next))
}

/** El campo solo acepta números: lo vacío no pone la masa a 0. */
function onMassInput(evt: Event): void {
  const el = evt.target as HTMLInputElement
  if (el.value === '') return
  const v = Number(el.value)
  if (Number.isFinite(v)) massValue.value = v
}

/** Al salir del campo, el valor se recorta al rango y el texto se recompone. */
function clampMass(evt: Event): void {
  const el = evt.target as HTMLInputElement
  if (el.value === '') {
    el.value = String(massValue.value)
    return
  }
  massValue.value = Math.min(MASS_RULE.max, Math.max(MASS_RULE.min, Number(el.value)))
  el.value = String(massValue.value)
}

const posValue = computed({
  get: () => editing.value?.xCm ?? draft.value.xCm,
  set: (v: number) => patchX(v),
})

const lateralValue = computed({
  get: () => editing.value?.rCm ?? draft.value.rCm,
  set: (v: number) => patchR(v),
})

/* ------------------- atajos de nodo (idea del «mod lab») ------------------- */

/**
 * Nodos con nombre: la misma idea que el simulador que pasó el autor — en
 * lugar de arrastrar, se preselecciona una posición conocida (12 en punto,
 * 10 y 2, garganta, tapón del puño) y el usuario solo elige la masa.
 */
const NODOS = [
  { id: 'tip', xCm: 67, rCm: 0 },
  { id: 'upper', xCm: 60, rCm: lateralRAt(60) },
  { id: 'wide', xCm: 51, rCm: lateralRAt(51) },
  { id: 'throat', xCm: 35, rCm: 0 },
  { id: 'butt', xCm: 2, rCm: 0 },
] as const

/** Nodo que coincide con la posición actual (para marcarlo como activo). */
const nodoActivo = computed(() => {
  const x = posValue.value
  const r = lateralValue.value
  return NODOS.find((n) => Math.abs(n.xCm - x) < 0.05 && Math.abs(n.rCm - r) < 0.05)?.id ?? null
})

/**
 * Modo de la posición (decisión del autor, 11/12/2026): con una píldora
 * elegida **no hay deslizadores** de posición ni de lateral; solo aparecen en
 * «Posición libre».
 *
 *  · `true`  → el usuario ha pulsado «Posición libre»;
 *  · `false` → ha pulsado una píldora;
 *  · `null`  → sin decisión (arrastre o carga): se decide solo, según si la
 *              posición coincide con alguna píldora.
 */
const posicionForzada = ref<boolean | null>(null)

/**
 * ¿Se muestran activos los deslizadores de posición y de lateral?
 *
 * Solo se apagan al pulsar una píldora. **No se ocultan**: si desaparecen, la
 * fila salta y el arrastre se corta a mitad (bug del autor, 11/12/2026: «los
 * controles se mueven» y «el deslizador se vuelve loco»). Arrastrar pone la
 * decisión a `null` y los vuelve a dejar operativos.
 */
const libre = computed(() => posicionForzada.value !== false || nodoActivo.value === null)

/** Píldora «Posición libre»: vuelven los deslizadores. */
function aplicarLibre(): void {
  posicionForzada.value = true
}

/** Preselecciona un nodo: pone posición y lateral; la masa la elige él. */
function aplicarNodo(n: (typeof NODOS)[number]): void {
  posicionForzada.value = false
  posValue.value = n.xCm
  lateralValue.value = n.rCm
}
</script>

<template>
  <div class="sl-editor">
    <p v-if="hint" class="sl-editor__hint">{{ hint }}</p>

    <WeightStage
      :weights="props.weights"
      :selected-id="props.selectedId"
      :locale="settings.locale"
      :alt="t('experiment.weights.stageAlt')"
      :strung="props.strung"
      :overgrip="props.overgrip"
      @select="select"
      @move="onMove"
    />

    <!-- estado de la raqueta de partida: sin este rótulo, el peso de la
         ficha se lee como si ya incluyera lo que no está montado -->
    <p v-if="state" class="sl-exp__state">{{ state }}</p>

    <!-- posición: mismos tabs-píldora que Aprendizaje y las secciones de
         Datos/Pesos/Consejos (.sl-tablist / .sl-tab de lab.css, 12/12/2026);
         los deslizadores solo se activan en «Posición libre» -->
    <div class="sl-exp__pos">
      <span class="sl-exp__posLabel">{{ t('experiment.weights.positionLabel') }}</span>
      <div class="sl-tablist" role="group" :aria-label="t('experiment.weights.nodesLabel')">
        <button
          v-for="n in NODOS"
          :key="n.id"
          type="button"
          class="sl-tab sl-exp__node"
          :class="{ 'is-active': !libre && nodoActivo === n.id }"
          :aria-pressed="!libre && nodoActivo === n.id"
          @click="aplicarNodo(n)"
        >
          {{ t(`experiment.weights.nodes.${n.id}`) }}
        </button>
        <button
          type="button"
          class="sl-tab sl-exp__node"
          :class="{ 'is-active': libre }"
          :aria-pressed="libre"
          @click="aplicarLibre"
        >
          {{ t('experiment.weights.nodes.free') }}
        </button>
      </div>
      <!-- con una píldora no hay deslizador: aquí se ve la posición que
           ha fijado la píldora -->
      <p v-if="!libre" class="sl-exp__posValue sl-num">
        {{ fmt(posValue, 1) }} cm · {{ zoneLabel }}
      </p>
    </div>

    <!-- control único: edita la seleccionada o prepara la siguiente -->
    <div class="sl-exp__controls">
      <!-- masa: campo con botones de ±0,1 g. Sin deslizador (decisión del
           autor, 11/12/2026): el rango es de 0,1 a 5 g y el deslizador
           medía 668 px en un modo y 128 px en el otro -->
      <fieldset class="sl-exp__group sl-exp__group--mass">
        <legend>
          {{ t('experiment.weights.mass') }}:
          <strong class="sl-num">{{ fmt(massValue, 1) }} g</strong>
        </legend>
        <div class="sl-exp__row">
          <button
            type="button"
            class="sl-exp__step"
            :disabled="massValue <= MASS_RULE.min"
            :aria-label="t('experiment.weights.stepDown')"
            @click="pasoMasa(-1)"
          >
            <FontAwesomeIcon :icon="faMinus" aria-hidden="true" />
          </button>
          <input
            :value="massValue"
            class="sl-exp__number sl-num"
            type="number"
            inputmode="decimal"
            :min="MASS_RULE.min"
            :max="MASS_RULE.max"
            :step="MASS_RULE.step"
            :aria-label="t('experiment.weights.mass')"
            @input="onMassInput"
            @blur="clampMass"
          />
          <span class="sl-exp__unit" aria-hidden="true">g</span>
          <button
            type="button"
            class="sl-exp__step"
            :disabled="massValue >= MASS_RULE.max"
            :aria-label="t('experiment.weights.stepUp')"
            @click="pasoMasa(1)"
          >
            <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
          </button>
        </div>
      </fieldset>

      <fieldset class="sl-exp__group sl-exp__group--grow" :disabled="!libre" :aria-hidden="!libre">
        <legend>
          {{ t('experiment.weights.position') }}:
          <strong class="sl-num">{{ fmt(posValue, 1) }} cm</strong>
          · {{ zoneLabel }}
        </legend>
        <input
          :value="posValue"
          class="sl-exp__range"
          type="range"
          :min="POS_RULE.min"
          :max="POS_RULE.max"
          :step="POS_RULE.step"
          :aria-label="t('experiment.weights.position')"
          @input="posValue = Number(($event.target as HTMLInputElement).value)"
        />
      </fieldset>

      <fieldset
        class="sl-exp__group sl-exp__group--grow"
        :disabled="!lateralEnabled"
        :aria-hidden="!lateralEnabled"
      >
        <legend>
          {{ t('experiment.weights.lateral') }}:
          <strong class="sl-num">
            {{ lateralEnabled ? `${fmt(lateralValue, 1)} cm` : t('experiment.weights.axis') }}
          </strong>
        </legend>
        <input
          :value="lateralValue"
          class="sl-exp__range"
          type="range"
          min="0"
          :max="LATERAL_RULE.max"
          :step="LATERAL_RULE.step"
          :aria-label="t('experiment.weights.lateral')"
          @input="lateralValue = Number(($event.target as HTMLInputElement).value)"
        />
      </fieldset>

      <!-- acciones en SU PROPIA FILA: dentro de la fila de controles, el
           botón «Añadir peso» (uno solo) repartía el espacio distinto que
           «Dejar de editar + Quitar» y toda la fila cambiaba de ancho
           (medido: 352 ↔ 251 px; petición del autor, 11/12/2026) -->
    </div>

    <div class="sl-exp__actions">
      <button v-if="editing" type="button" class="sl-btn sl-btn--ghost" @click="deselect">
        {{ t('experiment.weights.deselect') }}
      </button>
      <button
        v-if="editing"
        type="button"
        class="sl-btn sl-btn--ghost"
        @click="removeWeight(editing.id)"
      >
        <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
        {{ t('experiment.weights.remove') }}
      </button>
      <button v-else type="button" class="sl-btn sl-btn--primary" @click="addWeight">
        <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
        {{ t('experiment.weights.add') }}
      </button>
    </div>

    <div v-if="props.weights.length === 0" class="sl-exp__empty">
      {{ t('experiment.weights.empty') }}
    </div>

    <ul v-else class="sl-exp__list">
      <li
        v-for="w in props.weights"
        :key="w.id"
        class="sl-exp__item"
        :class="{ 'is-selected': w.id === props.selectedId }"
      >
        <button type="button" class="sl-exp__pick" @click="select(w.id)">
          <span class="sl-num">
            <template v-if="expandWeight(w)[0]?.paired">
              {{
                t('experiment.weights.twoBalls', {
                  mass: splitMassText(w.massG, settings.locale),
                })
              }}
            </template>
            <template v-else>{{ fmt(w.massG, 1) }} g</template>
            · {{ fmt(w.xCm, 1) }} cm · {{ t(`learn.zone.${zoneAt(w.xCm)}`) }} ·
            {{ w.rCm > 0 ? `${fmt(w.rCm, 1)} cm` : t('experiment.weights.axis') }}
          </span>
        </button>
        <button
          type="button"
          class="sl-exp__remove"
          :aria-label="t('experiment.weights.remove')"
          @click="removeWeight(w.id)"
        >
          <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
        </button>
      </li>
      <li class="sl-exp__item sl-exp__item--clear">
        <button type="button" class="sl-btn sl-btn--ghost" @click="clearWeights">
          <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
          {{ t('experiment.weights.clear') }}
        </button>
        <!-- empezar de cero: lo decide el padre, que es quien guarda la
             ficha y la pestaña -->
        <button type="button" class="sl-btn sl-btn--ghost" @click="emit('startNew')">
          <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
          {{ t('experiment.weights.new') }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* El wrapper es un grid como el de la tarjeta que lo contiene: así el hueco
   entre piezas es el de siempre, venga de Experimentación o de la Directa. */
.sl-editor {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-editor__hint {
  margin: 0;
  color: var(--sl-text-mute);
}

/* Estado de la raqueta de partida: sin este rótulo, el peso de la ficha se
   lee como si ya incluyera lo que no está montado. Centrado, igual que las
   píldoras y los botones (petición del autor, 12/12/2026). */
.sl-exp__state {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  text-align: center;
}

/* --------------------------------- controles --------------------------------- */

/* Bloque de posición: rótulo, píldoras y la posición que fija la píldora. */
.sl-exp__pos {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: center;
}

.sl-exp__posLabel {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Posición que ha fijado la píldora: con ella no hay deslizador que la
   muestre, así que va en su propia línea. */
.sl-exp__posValue {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__controls {
  /* Tres controles, TRES filas (petición del autor, 15/12/2026): la masa
     centrada arriba y, debajo, los dos deslizadores cada uno en su fila a
     todo el ancho. Antes iban 2+1 en una fila y el desbarajuste era feo. */
  display: flex;
  flex-direction: column;
  gap: var(--sl-space-3);
  align-items: stretch;
}

.sl-exp__group {
  /* flex, no grid: con `display: grid` WebKit no limita el ancho del
     <legend> y «Posición en la raqueta: 54,0 cm · Cabeza» se salía 27 px
     de su caja a 320 px (E11). Como flex, el legend es un ítem que se
     reduce y envuelve en los dos motores; `justify-content: flex-end`
     deja el control pegado abajo. */
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--sl-space-2);
  max-width: 100%;
  min-width: 0;
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
}

/* los dos deslizadores: cada uno en su fila, a todo el ancho */
.sl-exp__group--grow {
  flex: 0 0 auto;
  width: 100%;
}

/* masa: su ancho es el de su contenido (fila de botones + campo) y va
   centrada en su propia fila */
.sl-exp__group--mass {
  flex: 0 0 auto;
  width: fit-content;
  max-width: 100%;
  margin-inline: auto;
}

.sl-exp__group legend {
  padding-inline: var(--sl-space-1);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-exp__group:disabled {
  opacity: 0.55;
}

.sl-exp__range {
  width: 100%;
}

/* masa: el deslizador y el campo numérico van de la mano, para poder
   teclear «0,3» sin apartar la vista del control. Los dos se apoyan en la
   MISMA línea de abajo: el campo es más alto que el deslizador y, centrado,
   lo dejaba 14 px por encima de los otros dos (petición del autor).
   Los botones van CENTRADOS dentro de la caja (petición del autor,
   12/12/2026): la caja mide 17 rem y los cuatro elementos no la llenan. */
.sl-exp__row {
  display: flex;
  gap: var(--sl-space-2);
  align-items: center;
  justify-content: center;
}

/* botones ± del campo de masa: 44 px, toque cómodo en móvil */
.sl-exp__step {
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  flex: 0 0 auto;
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
  color: var(--sl-text);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}

.sl-exp__step:disabled {
  opacity: 0.45;
  cursor: default;
}

.sl-exp__unit {
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
}

.sl-exp__row .sl-exp__range {
  flex: 1;
  min-width: 0;
}

.sl-exp__number {
  width: 6rem;
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-2);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm, var(--sl-radius-md));
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
  text-align: center;
}

.sl-exp__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  /* fila propia: siempre en el mismo sitio, con el mismo ancho, y centrada
     como el resto de la sección (petición del autor, 12/12/2026) */
  justify-content: center;
}

/* --------------------------------- lista --------------------------------- */

.sl-exp__empty {
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text-mute);
  text-align: center;
}

.sl-exp__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-exp__item {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  padding: var(--sl-space-1) var(--sl-space-2);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-exp__item.is-selected {
  outline: 2px solid var(--sl-accent);
}

.sl-exp__item--clear {
  justify-content: center;
  background: transparent;
}

.sl-exp__pick {
  flex: 1;
  min-height: var(--sl-tap);
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.sl-exp__remove {
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
  cursor: pointer;
}

.sl-exp__remove:hover {
  color: var(--sl-danger, var(--sl-text));
}

/* Sin media query de apilado: los tres controles van SIEMPRE en tres filas
   (autor, 15/12/2026) — la masa centrada y los dos deslizadores a todo el
   ancho, que es el mismo reparto en escritorio y en móvil. */
</style>
