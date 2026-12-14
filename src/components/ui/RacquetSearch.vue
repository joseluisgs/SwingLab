<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { displayName, pistasDe, racquetImageCandidates, type RacquetEntry } from '@/services/racqix'
import { useRacquetsStore } from '@/stores/racquets'
import RacquetPlaceholder from '@/components/ui/RacquetPlaceholder.vue'

/**
 * Buscador de raquetas reales (Racqix) — reutilizable en los 4 formularios
 * (§8 del estudio). Escribe marca/modelo → resultados con sus datos; al
 * elegir uno se emite `select` y el formulario rellena la ficha.
 *
 * Detalles:
 *  · **debounce de 200 ms**: la búsqueda es en memoria (<1 ms) pero así no
 *    se re-renderiza en cada tecla;
 *  · **teclado**: ↑ ↓ para moverse, Enter para elegir, Escape para cerrar;
 *  · **foto (opción A)**: dos candidatas por raqueta; si ninguna carga, no
 *    se pinta nada (sin hueco roto);
 *  · sin datos todavía → se pide el catálogo; sin red y sin copia → aviso.
 */
const { t } = useI18n({ useScope: 'global' })
const store = useRacquetsStore()

const props = defineProps<{
  /**
   * Sufijo para los ids del campo y de la lista. La comparativa A/B pinta
   * **dos buscadores** en la misma página y dos `id` iguales rompen el
   * `<label for>` y el `aria-controls` (accesibilidad); con sufijo, cada
   * instancia es su propia combobox.
   */
  idSuffix?: string
}>()

const emit = defineEmits<{ select: [entry: RacquetEntry] }>()

/** Ids propios de esta instancia. */
const inputId = computed(() => `sl-racqix-input${props.idSuffix ?? ''}`)
const resultsId = computed(() => `sl-racqix-results${props.idSuffix ?? ''}`)
const optId = (i: number): string => `sl-racqix-opt${props.idSuffix ?? ''}-${i}`

const query = ref('')
const open = ref(false)
const active = ref(-1)
/** Resultados ya calculados (se congelan al abrir para no saltar al teclear). */
const results = ref<RacquetEntry[]>([])
/**
 * Por qué ha salido cada resultado: los números de la consulta que encajan
 * en la ficha («100 in²», «300 g», «SW 286»), calculados al buscar.
 */
const pistas = ref<Record<string, string[]>>({})
let timer: ReturnType<typeof setTimeout> | null = null

const loading = computed(() => store.loading && !store.ready)
const failed = computed(() => !store.ready && !store.loading && store.error !== null)

function searchNow(value: string): void {
  results.value = store.search(value, 8)
  pistas.value = Object.fromEntries(results.value.map((e) => [e.slug, pistasDe(e, value)]))
  active.value = results.value.length > 0 ? 0 : -1
}

watch(query, (value) => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    if (value.trim() === '') {
      results.value = []
      open.value = false
      return
    }
    searchNow(value)
    open.value = true
  }, 200)
})

function onInput(event: Event): void {
  query.value = (event.target as HTMLInputElement).value
}

function onFocus(): void {
  if (query.value.trim() !== '') open.value = true
}

/** Espera un tick para que el clic en un resultado llegue antes de cerrar. */
function onBlur(): void {
  setTimeout(close, 120)
}

function choose(entry: RacquetEntry): void {
  emit('select', entry)
  query.value = ''
  results.value = []
  open.value = false
  active.value = -1
}

function close(): void {
  open.value = false
  active.value = -1
}

function onKeydown(event: KeyboardEvent): void {
  if (!open.value || results.value.length === 0) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    active.value = (active.value + 1) % results.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    active.value = (active.value - 1 + results.value.length) % results.value.length
  } else if (event.key === 'Enter') {
    const entry = results.value[active.value]
    if (entry) {
      event.preventDefault()
      choose(entry)
    }
  } else if (event.key === 'Escape') {
    close()
  }
}

/* --------------------------- fotos (opción A) --------------------------- */

/** URL viva por raqueta: `null` cuando ninguna candidata ha cargado. */
const photoUrl = ref<Record<string, string | null>>({})
/** Candidata que se está intentando por raqueta (0 = slug, 1 = marca-año-modelo). */
const photoTry = ref<Record<string, number>>({})

function photoOf(entry: RacquetEntry): string | null | undefined {
  return photoUrl.value[entry.slug]
}

/** Primera candidata para pintar (la que se intenta al abrir la lista). */
function photoSrc(entry: RacquetEntry): string {
  return racquetImageCandidates(entry)[photoTry.value[entry.slug] ?? 0]!
}

/** Si falla, se intenta la otra candidata; si agota, sin foto (sin hueco). */
function onPhotoError(entry: RacquetEntry, event: Event): void {
  if (photoUrl.value[entry.slug] !== undefined) return
  const tried = photoTry.value[entry.slug] ?? 0
  const candidates = racquetImageCandidates(entry)
  if (tried + 1 < candidates.length) {
    photoTry.value = { ...photoTry.value, [entry.slug]: tried + 1 }
    ;(event.target as HTMLImageElement).src = candidates[tried + 1]!
  } else {
    photoUrl.value = { ...photoUrl.value, [entry.slug]: null }
  }
}

function onPhotoLoad(entry: RacquetEntry, event: Event): void {
  if (photoUrl.value[entry.slug] !== undefined) return
  photoUrl.value = { ...photoUrl.value, [entry.slug]: (event.target as HTMLImageElement).src }
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

/* --------------------------- etiquetas --------------------------- */

function specOf(entry: RacquetEntry): string {
  const parts: string[] = []
  // el año 0 = TWU no lo publica: no se pinta un cero inventado
  if (entry.year) parts.push(`${entry.year}`)
  parts.push(`${entry.weightG} g`)
  if (entry.balanceMm !== null) parts.push(`${entry.balanceMm} mm`)
  if (entry.headSizeIn2 !== null) parts.push(`${entry.headSizeIn2} in²`)
  if (entry.swingweight !== null) parts.push(`SW ${entry.swingweight}`)
  return parts.join(' · ')
}
</script>

<template>
  <div class="sl-search" @keydown="onKeydown">
    <div class="sl-field">
      <label class="sl-field__label" :for="inputId">
        {{ t('racqix.search.label') }}
      </label>
      <div class="sl-field__control">
        <input
          :id="inputId"
          class="sl-field__input"
          type="search"
          role="combobox"
          :aria-expanded="open"
          :aria-controls="resultsId"
          :aria-activedescendant="active >= 0 ? optId(active) : undefined"
          :placeholder="t('racqix.search.placeholder')"
          :value="query"
          data-testid="racqix-search"
          autocomplete="off"
          @input="onInput"
          @focus="onFocus"
          @blur="onBlur"
        />
        <span v-if="loading" class="sl-search__status" role="status">
          {{ t('racqix.search.loading') }}
        </span>

        <ul
          v-if="open && results.length > 0"
          :id="resultsId"
          class="sl-search__list"
          role="listbox"
        >
          <li
            v-for="(entry, i) in results"
            :id="optId(i)"
            :key="entry.slug"
            class="sl-search__item"
            :class="{ 'is-active': i === active }"
            role="option"
            :aria-selected="i === active"
            @mouseenter="active = i"
            @mousedown.prevent="choose(entry)"
          >
            <!-- foto (opción A): si falla, nuestra raqueta por defecto —
                 nunca un hueco roto ni una `<img>` fallida -->
            <span
              v-if="photoOf(entry) === null"
              class="sl-search__thumb sl-search__ph"
              aria-hidden="true"
            >
              <RacquetPlaceholder />
            </span>
            <img
              v-else
              class="sl-search__thumb"
              :src="photoOf(entry) ?? photoSrc(entry)"
              :alt="displayName(entry)"
              loading="lazy"
              decoding="async"
              width="40"
              height="56"
              @error="onPhotoError(entry, $event)"
              @load="onPhotoLoad(entry, $event)"
            />
            <span class="sl-search__text">
              <span class="sl-search__name">{{ displayName(entry) }}</span>
              <span class="sl-search__spec sl-num">{{ specOf(entry) }}</span>
              <!-- por qué ha salido: los números de la consulta que encajan -->
              <span
                v-if="(pistas[entry.slug] ?? []).length > 0"
                class="sl-search__pistas"
                data-testid="search-match"
              >
                <span v-for="p in pistas[entry.slug]" :key="p" class="sl-badge sl-badge--default">
                  {{ p }}
                </span>
              </span>
              <!-- Procedencia: la ficha de TWU trae las medidas de banco -->
              <span
                v-if="entry.origen === 'twu'"
                class="sl-badge sl-badge--catalog sl-search__origen"
                :title="t('racqix.picked.origenTwuHint')"
              >
                {{ t('racqix.search.origenTwu') }}
              </span>
            </span>
          </li>
        </ul>

        <p v-else-if="open && query.trim() !== '' && !loading" class="sl-search__hint">
          {{ t('racqix.search.empty') }}
        </p>
      </div>
    </div>

    <p v-if="failed" class="sl-search__hint" role="status">
      {{ t('racqix.search.offline') }}
    </p>
  </div>
</template>

<style scoped>
.sl-search {
  position: relative;
  display: grid;
  gap: var(--sl-space-3);
  min-width: 0;
}

/* Campo: etiqueta ARRIBA del cuadro, con su aire — antes salían pegadas
   en la misma línea (petición del autor, 11/12/2026). */
.sl-field {
  display: grid;
  gap: var(--sl-space-2);
  min-width: 0;
}

.sl-field__label {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold, 600);
  color: var(--sl-text-mute);
}

.sl-field__control {
  position: relative;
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

.sl-search__status,
.sl-search__hint {
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

/* La lista cae justo debajo del cuadro (anclada al control, no al bloque
   entero: así no se abre un hueco cuando hay aviso de carga). */
.sl-search__list {
  position: absolute;
  z-index: 5;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  margin: 0;
  padding: var(--sl-space-1);
  list-style: none;
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-shadow-md, 0 8px 24px rgb(0 0 0 / 0.18));
  max-height: 320px;
  overflow-y: auto;
}

.sl-search__item {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-sm);
  cursor: pointer;
}

.sl-search__item.is-active {
  background: var(--sl-accent-soft);
}

.sl-search__thumb {
  flex: 0 0 auto;
  width: 34px;
  height: 48px;
  object-fit: contain;
}

/* Sin foto: el mismo hueco con nuestra raqueta por defecto. */
.sl-search__ph {
  display: grid;
  place-items: center;
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-sm);
  color: var(--sl-text-subtle);
  overflow: hidden;
}

.sl-search__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.sl-search__name {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-search__spec {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

/* El badge es un hijo de una rejilla: sin esto se estira a todo el ancho
   de la fila y la pastilla queda enorme. */
.sl-search__origen {
  justify-self: start;
}

/* Por qué ha salido la raqueta («100 in²» · «300 g» · «SW 286»). */
.sl-search__pistas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-1);
  justify-self: start;
}
</style>
