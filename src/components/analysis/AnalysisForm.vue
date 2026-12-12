<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faArrowRight,
  faFileLines,
  faPlus,
  faRotateLeft,
  faTrash,
} from '@fortawesome/free-solid-svg-icons'
import {
  ANALYSIS_INITIAL,
  BALANCE_RULE,
  FIELDS,
  HEAD_RULE,
  LENGTH_RULE,
  WEIGHT_RULE,
  fieldRule,
  type AnalysisInput,
  type FieldId,
  type Montaje,
  type OptionalFieldId,
} from '@/services/analysis/schema'
import { pendingFields } from '@/services/analysis/report'
import { normalizePattern, warnInput, type FieldIssue } from '@/services/analysis/validate'
import { useSettingsStore } from '@/stores/settings'
import { balanceMmToPoints, pointsToBalanceMm, roundTo } from '@/services/physics/units'

/**
 * Formulario del análisis — tres perfiles en la misma interfaz, sin modos
 * (decisión del autor):
 *
 *  · **novato** rellena lo obligatorio (peso, balance, estado de montaje) y
 *    se va con el informe: lo demás sale por defecto o estimado;
 *  · **normal** pulsa «+ añadir dato» y va añadiendo lo que sí conoce;
 *  · **avanzado** añade hasta el peso de sus cuerdas y sus mediciones de
 *    tienda, y así no queda nada estimado.
 *
 * La validación es en vivo pero **solo después de tocar el campo**, para que
 * escribir «3» no muestre un error de «entre 140 y 450» a mitad de palabra.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{
  modelValue: AnalysisInput
  issues: readonly FieldIssue[]
  /**
   * Clave i18n del botón principal. Por defecto es la del análisis
   * («generar informe»); la experimentación lo reutiliza para pasar a la
   * siguiente pestaña («siguiente: pesos»).
   */
  generateLabelKey?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: AnalysisInput]
  generate: []
  /** El usuario ha pulsado «Empezar de cero»: la vista puede reiniciar más. */
  reset: []
}>()

/** Icono del botón principal: avanzar (experimentación) o informe (análisis). */
const submitIcon = computed(() => (props.generateLabelKey ? faArrowRight : faFileLines))

/** Campos que el usuario ya tocó (o que se han forzado al intentar generar). */
const touched = ref<Set<string>>(new Set())
/** Menú de «+ añadir dato» abierto. */
const adding = ref(false)

const input = computed(() => props.modelValue)

/* --------------------------- mutaciones --------------------------- */

/**
 * Emite un solo cambio combinando el dato y su procedencia: los dos van en
 * la misma pasada porque `modelValue` tarda un tick en volver del padre y
 * dos emisiones seguidas se pisarían.
 */
function update(partial: Partial<AnalysisInput>, givenId?: FieldId): void {
  const given = input.value.given ?? []
  const nextGiven = givenId !== undefined && !given.includes(givenId) ? [...given, givenId] : given
  // Lo que se teclea a mano deja de ser «De serie»: manda el usuario.
  const nextCatalog =
    givenId !== undefined
      ? (input.value.catalog ?? []).filter((x) => x !== givenId)
      : input.value.catalog
  emit('update:modelValue', { ...input.value, ...partial, given: nextGiven, catalog: nextCatalog })
}

/** Marca un campo como escrito a mano (base de los badges del informe). */
function unmarkGiven(id: FieldId): void {
  update({
    given: (input.value.given ?? []).filter((x) => x !== id),
    catalog: (input.value.catalog ?? []).filter((x) => x !== id),
  })
}

function onText(id: 'alias', event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  update({ alias: raw }, id)
}

function onNumber(id: FieldId, event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  if (raw.trim() === '') {
    if (id === 'weightG' || id === 'balanceMm') {
      update({ [id]: Number.NaN } as Partial<AnalysisInput>, id)
    } else {
      dropField(id as OptionalFieldId)
    }
    return
  }
  if (id === 'balanceMm') {
    onBalance(Number(raw))
    return
  }
  update({ [id]: Number(raw) } as Partial<AnalysisInput>, id)
}

/* -------------------- entrada de balance (según modo) -------------------- */

/** ¿Se escribe en puntos HL/HH? (modo «puntos» de Configuración). */
const balanceInPoints = computed(() => settings.balance === 'points')

const balanceLengthMm = computed(() => (input.value.lengthCm ?? 68.58) * 10)

/** Valor mostrado en el input: puntos o cm, según el modo. */
const balanceInputValue = computed(() => {
  const mm = input.value.balanceMm
  if (!Number.isFinite(mm)) return ''
  return balanceInPoints.value
    ? String(roundTo(balanceMmToPoints(balanceLengthMm.value, mm), 1))
    : String(roundTo(mm / 10, 1))
})

const balanceInputUnit = computed(() =>
  balanceInPoints.value ? t('analysis.unit.pt') : t('analysis.unit.cm'),
)

/** Límites y paso en la unidad de entrada (la validación sigue en mm). */
const balanceInputRange = computed(() => {
  if (balanceInPoints.value) {
    const lo = balanceMmToPoints(balanceLengthMm.value, BALANCE_RULE.max)
    const hi = balanceMmToPoints(balanceLengthMm.value, BALANCE_RULE.min)
    return { min: roundTo(lo, 1), max: roundTo(hi, 1), step: 0.1 }
  }
  return { min: BALANCE_RULE.min / 10, max: BALANCE_RULE.max / 10, step: 0.1 }
})

/** Convierte lo escrito (puntos o cm) a mm canónicos. */
function onBalance(raw: number): void {
  const mm = balanceInPoints.value ? pointsToBalanceMm(balanceLengthMm.value, raw) : raw * 10
  update({ balanceMm: roundTo(mm, 1) }, 'balanceMm')
}

function onPattern(event: Event): void {
  update({ pattern: normalizePattern((event.target as HTMLInputElement).value) }, 'pattern')
}

function toggleMontaje(key: keyof Montaje): void {
  const montaje: Montaje = { ...input.value.montaje, [key]: !input.value.montaje[key] }
  const next: Record<string, unknown> = { ...input.value, montaje }

  // Reglas del montaje: sin cuerdas no hay antivibrador (se pega al cordaje)
  // y, si se quita un componente, su peso deja de tener sentido. Todo sale en
  // una sola emisión: dos seguidas se pisarían con el valor anterior.
  if (!montaje.strung) {
    montaje.damper = false
    delete next.stringWeightG
    delete next.damperWeightG
    delete next.damperPositionCm
  }
  if (!montaje.overgrip) {
    delete next.overgripWeightG
  }

  // Los campos que desaparecen también dejan de estar «introducidos» o
  // «de serie».
  next.given = (input.value.given ?? []).filter((id) => next[id] !== undefined)
  next.catalog = (input.value.catalog ?? []).filter((id) => next[id] !== undefined)

  emit('update:modelValue', next as unknown as AnalysisInput)
}

/** Un solo gesto para la plantilla: cambia el montaje y marca el campo. */
function onMountChange(key: keyof Montaje): void {
  toggleMontaje(key)
  touch('montaje')
}

/* --------------------- campos añadidos / pendientes --------------------- */

/** ¿Se puede ofrecer este campo con el montaje actual? */
function available(id: OptionalFieldId): boolean {
  const rule = fieldRule(id)
  if (!rule?.requires) return true
  return input.value.montaje[rule.requires]
}

const visibleFields = computed(() =>
  FIELDS.filter(
    (rule) => input.value[rule.id as keyof AnalysisInput] !== undefined && available(rule.id),
  ),
)

const pending = computed(() => pendingFields(input.value).filter((id) => available(id)))

/** Reglas de los pendientes, ya resueltas (para no negar en la plantilla). */
const pendingRules = computed(() =>
  pending.value
    .map((id) => fieldRule(id))
    .filter((rule): rule is NonNullable<typeof rule> => rule !== undefined),
)

function addField(id: OptionalFieldId): void {
  const rule = fieldRule(id)
  if (!rule) return
  update({ [id]: rule.default } as Partial<AnalysisInput>, id)
  adding.value = false
}

function removeField(id: OptionalFieldId): void {
  dropField(id)
  unmarkGiven(id)
}

/** Quita un campo del dato (sin tocar `given`: lo hace quien lo pida). */
function dropField(id: OptionalFieldId): void {
  const next = { ...input.value } as Record<string, unknown>
  delete next[id]
  // El campo ya no existe: su procedencia tampoco.
  next.given = (input.value.given ?? []).filter((x) => x !== id)
  next.catalog = (input.value.catalog ?? []).filter((x) => x !== id)
  emit('update:modelValue', next as unknown as AnalysisInput)
}

/* --------------------------- validación --------------------------- */

function issuesFor(field: string): FieldIssue[] {
  return props.issues.filter((i) => i.field === field)
}

function showError(field: string): boolean {
  return touched.value.has(field) && issuesFor(field).length > 0
}

const montajeIssues = computed(() => issuesFor('montaje'))

/** Avisos suaves (no bloquean): p. ej. un SW que no cuadra con el montaje. */
const warnings = computed(() => warnInput(input.value))
const showMontajeError = computed(
  () => touched.value.has('montaje') && montajeIssues.value.length > 0,
)

const valid = computed(() => props.issues.length === 0)

function touch(field: string): void {
  if (touched.value.has(field)) return
  const next = new Set(touched.value)
  next.add(field)
  touched.value = next
}

function submit(): void {
  // Fuerza a mostrar todos los errores pendientes antes de rendirse.
  touched.value = new Set([...touched.value, ...props.issues.map((i) => i.field)])
  if (valid.value) emit('generate')
}

const aliasPlaceholder = computed(() => t('analysis.form.aliasHint'))

/** Mensaje ya traducido del primer problema de un campo (o vacío). */
function messageFor(field: string): string {
  const issue = issuesFor(field)[0]
  if (!issue) return ''
  // El rango del balance se valida en mm, pero se escribe en cm o puntos:
  // se traducen los límites a la unidad de entrada para que el aviso cuadre.
  if (field === 'balanceMm' && issue.key === 'analysis.error.range') {
    const k = balanceInPoints.value ? balanceLengthMm.value : 0
    const conv = (mm: number): number =>
      balanceInPoints.value ? roundTo(balanceMmToPoints(k, mm), 1) : roundTo(mm / 10, 1)
    return t(issue.key, {
      ...issue.params,
      min: conv(Number(issue.params.min)),
      max: conv(Number(issue.params.max)),
      value: conv(Number(issue.params.value)),
    })
  }
  return t(issue.key, issue.params)
}

/** Reinicio: vuelve al estado inicial (solo lo obligatorio, Ezone). */
function reset(): void {
  touched.value = new Set()
  adding.value = false
  emit('update:modelValue', {
    ...ANALYSIS_INITIAL,
    montaje: { ...ANALYSIS_INITIAL.montaje },
    given: [],
    catalog: [],
  })
  // Avisa a la vista: en Experimentación hay que borrar también los pesos.
  emit('reset')
}
</script>

<template>
  <form class="sl-form" novalidate @submit.prevent="submit">
    <!-- ==================== obligatorios ==================== -->
    <fieldset class="sl-form__box">
      <legend class="sl-form__legend">{{ t('analysis.form.basics') }}</legend>

      <div class="sl-form__grid">
        <label class="sl-field">
          <span class="sl-field__label">{{ t('analysis.field.weight') }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input sl-num"
              type="number"
              inputmode="decimal"
              data-field="weightG"
              :min="WEIGHT_RULE.min"
              :max="WEIGHT_RULE.max"
              :step="WEIGHT_RULE.step"
              :value="Number.isFinite(input.weightG) ? input.weightG : ''"
              :aria-invalid="showError('weightG')"
              :aria-describedby="showError('weightG') ? 'err-weightG' : undefined"
              @input="onNumber('weightG', $event)"
              @blur="touch('weightG')"
            />
            <span class="sl-field__unit">{{ t('analysis.unit.g') }}</span>
          </span>
          <span v-if="showError('weightG')" id="err-weightG" class="sl-field__error">
            {{ messageFor('weightG') }}
          </span>
        </label>

        <label class="sl-field">
          <span class="sl-field__label">{{ t('analysis.field.balance') }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input sl-num"
              type="number"
              inputmode="decimal"
              data-field="balanceMm"
              :min="balanceInputRange.min"
              :max="balanceInputRange.max"
              :step="balanceInputRange.step"
              :value="balanceInputValue"
              :aria-invalid="showError('balanceMm')"
              @input="onNumber('balanceMm', $event)"
              @blur="touch('balanceMm')"
            />
            <span class="sl-field__unit">{{ balanceInputUnit }}</span>
          </span>
          <span v-if="showError('balanceMm')" class="sl-field__error">
            {{ messageFor('balanceMm') }}
          </span>
        </label>

        <label class="sl-field">
          <span class="sl-field__label">{{ t('analysis.field.length') }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input sl-num"
              type="number"
              inputmode="decimal"
              data-field="lengthCm"
              :min="LENGTH_RULE.min"
              :max="LENGTH_RULE.max"
              :step="LENGTH_RULE.step"
              :value="input.lengthCm ?? ''"
              :aria-invalid="showError('lengthCm')"
              :aria-describedby="showError('lengthCm') ? 'err-lengthCm' : undefined"
              @input="onNumber('lengthCm', $event)"
              @blur="touch('lengthCm')"
            />
            <span class="sl-field__unit">{{ t('analysis.unit.cm') }}</span>
          </span>
          <span v-if="showError('lengthCm')" id="err-lengthCm" class="sl-field__error">
            {{ messageFor('lengthCm') }}
          </span>
        </label>

        <label class="sl-field">
          <span class="sl-field__label">{{ t('analysis.field.head') }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input sl-num"
              type="number"
              inputmode="decimal"
              data-field="headIn2"
              :min="HEAD_RULE.min"
              :max="HEAD_RULE.max"
              :step="HEAD_RULE.step"
              :value="input.headIn2 ?? ''"
              :aria-invalid="showError('headIn2')"
              :aria-describedby="showError('headIn2') ? 'err-headIn2' : undefined"
              @input="onNumber('headIn2', $event)"
              @blur="touch('headIn2')"
            />
            <span class="sl-field__unit">{{ t('analysis.unit.in2') }}</span>
          </span>
          <span v-if="showError('headIn2')" id="err-headIn2" class="sl-field__error">
            {{ messageFor('headIn2') }}
          </span>
        </label>

        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">{{ t('analysis.field.alias') }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input"
              type="text"
              data-field="alias"
              maxlength="40"
              :placeholder="aliasPlaceholder"
              :value="input.alias ?? ''"
              @input="onText('alias', $event)"
              @blur="touch('alias')"
            />
          </span>
          <span v-if="showError('alias')" class="sl-field__error">
            {{ messageFor('alias') }}
          </span>
        </label>
      </div>
    </fieldset>

    <!-- ==================== estado de montaje ==================== -->
    <fieldset class="sl-form__box">
      <legend class="sl-form__legend">{{ t('analysis.form.mounted') }}</legend>
      <p class="sl-form__hint">{{ t('analysis.form.mountedHint') }}</p>

      <div class="sl-form__mount">
        <label
          v-for="key in ['strung', 'overgrip', 'damper'] as const"
          :key="key"
          class="sl-chip"
          :class="{
            'is-on': input.montaje[key],
            'is-off': key === 'damper' && !input.montaje.strung,
          }"
        >
          <input
            class="sl-chip__check"
            type="checkbox"
            :checked="input.montaje[key]"
            :disabled="key === 'damper' && !input.montaje.strung"
            @change="onMountChange(key)"
          />
          <span>{{ t(`analysis.form.mount.${key}`) }}</span>
        </label>
      </div>

      <p v-if="showMontajeError" class="sl-field__error">
        {{ messageFor('montaje') }}
      </p>
      <p v-else-if="!input.montaje.strung" class="sl-form__hint">
        {{ t('analysis.form.damperNeedsStrings') }}
      </p>
      <!-- SW que no cuadra con el estado de montaje: aviso suave, no bloquea -->
      <p v-for="w in warnings" :key="w.key" class="sl-form__hint" role="status">
        {{ t(w.key, w.params) }}
      </p>
    </fieldset>

    <!-- ==================== + añadir dato ==================== -->
    <fieldset class="sl-form__box">
      <legend class="sl-form__legend">{{ t('analysis.form.extra') }}</legend>
      <p class="sl-form__hint">{{ t('analysis.form.extraHint') }}</p>

      <div v-for="rule in visibleFields" :key="rule.id" class="sl-added">
        <label class="sl-field sl-field--row">
          <span class="sl-field__label">{{ t(rule.labelKey) }}</span>
          <span class="sl-field__control">
            <input
              class="sl-field__input sl-num"
              :type="rule.kind === 'pattern' ? 'text' : 'number'"
              :data-field="rule.id"
              :inputmode="rule.kind === 'pattern' ? 'text' : 'decimal'"
              :min="rule.kind === 'number' ? rule.min : undefined"
              :max="rule.kind === 'number' ? rule.max : undefined"
              :step="rule.kind === 'number' ? rule.step : undefined"
              :placeholder="rule.kind === 'pattern' ? '16×19' : undefined"
              :value="String(input[rule.id as keyof AnalysisInput] ?? '')"
              :aria-invalid="showError(rule.id)"
              @input="rule.kind === 'pattern' ? onPattern($event) : onNumber(rule.id, $event)"
              @blur="touch(rule.id)"
            />
            <span v-if="rule.unitKey" class="sl-field__unit">{{ t(rule.unitKey) }}</span>
          </span>
        </label>
        <button
          type="button"
          class="sl-added__remove"
          :aria-label="t('analysis.form.remove', { field: t(rule.labelKey) })"
          @click="removeField(rule.id)"
        >
          <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
        </button>
        <span v-if="showError(rule.id)" class="sl-field__error sl-field--wide">
          {{ messageFor(rule.id) }}
        </span>
      </div>

      <div class="sl-form__add">
        <button
          v-if="pending.length > 0"
          type="button"
          class="sl-btn sl-btn--ghost sl-form__addBtn"
          :aria-expanded="adding"
          @click="adding = !adding"
        >
          <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
          {{ t('analysis.form.add') }}
        </button>
        <span v-else class="sl-form__hint">{{ t('analysis.form.addAll') }}</span>
      </div>

      <div v-if="adding && pendingRules.length > 0" class="sl-form__menu">
        <button
          v-for="rule in pendingRules"
          :key="rule.id"
          type="button"
          class="sl-menuItem"
          @click="addField(rule.id)"
        >
          <span>{{ t(rule.labelKey) }}</span>
          <span class="sl-menuItem__value sl-num">
            {{ rule.default }}{{ rule.unitKey ? ` ${t(rule.unitKey)}` : '' }}
          </span>
        </button>
      </div>
    </fieldset>

    <!-- ==================== acciones ==================== -->
    <p v-if="!valid" class="sl-form__alert" role="status">
      {{ t('analysis.form.fix') }}
    </p>

    <div class="sl-form__actions">
      <button type="submit" class="sl-btn sl-btn--primary">
        <FontAwesomeIcon :icon="submitIcon" aria-hidden="true" />
        {{ t(generateLabelKey ?? 'analysis.form.generate') }}
      </button>
      <button type="button" class="sl-btn sl-btn--ghost" @click="reset">
        <FontAwesomeIcon :icon="faRotateLeft" aria-hidden="true" />
        {{ t('analysis.form.reset') }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.sl-form {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-form__box {
  display: grid;
  gap: var(--sl-space-3);
  margin: 0;
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

.sl-form__legend {
  padding: 0 var(--sl-space-2);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-mute);
}

.sl-form__hint {
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-3);
}

@media (max-width: 560px) {
  .sl-form__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* --------------------------- campos --------------------------- */
.sl-field {
  display: grid;
  gap: var(--sl-space-1);
  min-width: 0;
}

.sl-field--wide {
  grid-column: 1 / -1;
}

.sl-field--row {
  grid-template-columns: minmax(0, 1fr);
}

.sl-field__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-field__control {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  min-width: 0;
}

.sl-field__input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
}

.sl-field__input:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 1px;
}

.sl-field__input[aria-invalid='true'] {
  border-color: var(--sl-danger);
}

.sl-field__unit {
  flex: 0 0 auto;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
}

.sl-field__error {
  font-size: var(--sl-text-xs);
  color: var(--sl-danger);
}

/* --------------------------- montaje --------------------------- */
.sl-form__mount {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

.sl-chip {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
  cursor: pointer;
}

.sl-chip.is-on {
  background: var(--sl-accent-soft);
}

.sl-chip.is-off {
  opacity: 0.55;
  cursor: not-allowed;
}

.sl-chip__check {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--sl-accent);
  cursor: pointer;
}

/* --------------------------- campos añadidos --------------------------- */
.sl-added {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: var(--sl-space-2);
}

.sl-added__remove {
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}

.sl-added__remove:hover {
  background: var(--sl-control-hover);
  color: var(--sl-danger);
}

.sl-form__add {
  display: flex;
  gap: var(--sl-space-2);
}

.sl-form__addBtn {
  min-height: var(--sl-tap);
}

.sl-form__menu {
  display: grid;
  gap: var(--sl-space-1);
  padding: var(--sl-space-2);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-sm);
}

.sl-menuItem {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border: none;
  border-radius: var(--sl-radius-sm);
  background: transparent;
  color: var(--sl-text);
  font: inherit;
  font-size: var(--sl-text-sm);
  text-align: left;
  cursor: pointer;
}

.sl-menuItem:hover {
  background: var(--sl-control-hover);
}

.sl-menuItem__value {
  color: var(--sl-text-subtle);
  font-size: var(--sl-text-xs);
}

/* --------------------------- acciones --------------------------- */
.sl-form__alert {
  margin: 0;
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
  font-size: var(--sl-text-sm);
}

.sl-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
}
</style>
