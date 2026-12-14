<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Provenance } from '@/services/analysis/report'
import { useSettingsStore } from '@/stores/settings'

/**
 * Barra de rango: sitúa un valor dentro de la escala completa del campo y
 * marca la banda típica de una raqueta adulta corriente. El novato entiende
 * de un vistazo si su raqueta es normal o se sale, sin saber qué es un
 * swingweight.
 *
 * Todo en píxeles relativos: sirve en pantalla y en papel (A4).
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = withDefaults(
  defineProps<{
    /** Etiqueta de la magnitud (ya traducida). */
    label: string
    /** Valor a marcar. */
    value: number
    /** Extremos de la escala (el rango realista del campo). */
    min: number
    max: number
    /** Banda típica opcional [mín, máx]. */
    typical?: readonly [number, number] | undefined
    /** Unidad ya traducida. */
    unit?: string
    /** Decimales del valor mostrado. */
    decimals?: number
    provenance?: Provenance
    /**
     * Valor ANTERIOR (Exp 5): se dibuja como marca hueca detrás de la actual,
     * para ver de un vistazo cuánto se ha movido la magnitud.
     */
    ghost?: number | undefined
    /**
     * Segundo valor (Comparativa A/B): se superpone en naranja junto al
     * principal, que va en azul — el mismo par de colores de toda la app.
     */
    alt?: number | undefined
    /**
     * Qué lado pinta el valor principal. Solo importa cuando NO hay `alt`
     * (un solo lado relleno): así una raqueta sola en el lado B no se pinta
     * de azul.
     */
    side?: 'a' | 'b'
  }>(),
  {
    unit: '',
    decimals: 0,
    typical: undefined,
    provenance: undefined,
    ghost: undefined,
    alt: undefined,
    side: 'a',
  },
)

/** % de la escala (0-100) de un valor, recortado a los extremos. */
function pct(value: number): number {
  const span = props.max - props.min
  if (!Number.isFinite(span) || span <= 0) return 0
  const raw = ((value - props.min) / span) * 100
  return Math.min(100, Math.max(0, raw))
}

const markerPct = computed(() => pct(props.value))
const ghostPct = computed(() => (props.ghost === undefined ? null : pct(props.ghost)))
/** ¿Se ha movido lo suficiente como para que las dos marcas no se solapen? */
const moved = computed(
  () => ghostPct.value !== null && Math.abs(ghostPct.value - markerPct.value) > 0.6,
)

const shownGhost = computed(() =>
  props.ghost === undefined
    ? ''
    : new Intl.NumberFormat(settings.locale, {
        minimumFractionDigits: props.decimals,
        maximumFractionDigits: props.decimals,
      }).format(props.ghost),
)

/** Marca y cifra del segundo lado (Comparativa A/B), en naranja. */
const altPct = computed(() => (props.alt === undefined ? null : pct(props.alt)))
const shownAlt = computed(() =>
  props.alt === undefined
    ? ''
    : new Intl.NumberFormat(settings.locale, {
        minimumFractionDigits: props.decimals,
        maximumFractionDigits: props.decimals,
      }).format(props.alt),
)
const typicalLeft = computed(() => (props.typical ? pct(props.typical[0]) : 0))
const typicalWidth = computed(() =>
  props.typical ? Math.max(0, pct(props.typical[1]) - pct(props.typical[0])) : 0,
)

const shown = computed(() =>
  new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: props.decimals,
    maximumFractionDigits: props.decimals,
  }).format(props.value),
)
</script>

<template>
  <div
    class="sl-range"
    :class="{ 'is-compare': moved, 'is-ab': altPct !== null, 'is-b': side === 'b' }"
  >
    <div class="sl-range__head">
      <span class="sl-range__label">{{ label }}</span>
      <span class="sl-range__value sl-num">
        {{ shown }}<span v-if="unit" class="sl-range__unit"> {{ unit }}</span>
      </span>
      <!-- segundo lado de la comparativa (B), en naranja -->
      <span v-if="altPct !== null" class="sl-range__alt sl-num">
        {{ shownAlt }}<span v-if="unit" class="sl-range__unit"> {{ unit }}</span>
      </span>
      <!-- valor anterior (Exp 5): solo si las dos marcas no se solapan -->
      <span v-if="ghostPct !== null && moved" class="sl-range__prev sl-num">
        {{ shownGhost }}<span v-if="unit" class="sl-range__unit"> {{ unit }}</span>
      </span>
      <span v-if="provenance" class="sl-badge" :class="`sl-badge--${provenance}`">
        {{ t(`analysis.badge.${provenance}`) }}
      </span>
    </div>

    <div
      class="sl-range__track"
      role="img"
      :aria-label="
        altPct !== null
          ? `${label}: A ${shown} ${unit} · B ${shownAlt} ${unit}`
          : `${label}: ${shown} ${unit}`
      "
    >
      <span
        v-if="typical"
        class="sl-range__typical"
        :style="{ left: `${typicalLeft}%`, width: `${typicalWidth}%` }"
      />
      <!-- marca hueca = donde estaba antes de los pesos -->
      <span
        v-if="ghostPct !== null"
        class="sl-range__ghost"
        :class="{ 'is-moved': moved }"
        :style="{ left: `${ghostPct}%` }"
      />
      <span class="sl-range__marker" :style="{ left: `${markerPct}%` }" />
      <!-- B se pinta DESPUÉS del azul, como en el diagrama: encima -->
      <span
        v-if="altPct !== null"
        class="sl-range__marker sl-range__marker--alt"
        :style="{ left: `${altPct}%` }"
      />
    </div>

    <div class="sl-range__scale sl-num" aria-hidden="true">
      <span>{{ min }}</span>
      <span v-if="typical" class="sl-range__typicalLabel">
        {{ t('analysis.range.typical') }} {{ typical[0] }}–{{ typical[1] }}
      </span>
      <span>{{ max }}</span>
    </div>
  </div>
</template>

<style scoped>
.sl-range {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-range__head {
  display: flex;
  align-items: baseline;
  gap: var(--sl-space-2);
  flex-wrap: wrap;
}

.sl-range__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-range__value {
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
}

.sl-range__unit {
  margin-left: 0.4em;
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-regular);
  color: var(--sl-text-subtle);
}

.sl-range__track {
  position: relative;
  height: 10px;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
}

.sl-range__typical {
  position: absolute;
  inset-block: 0;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent-soft);
}

.sl-range__marker {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 18px;
  border-radius: var(--sl-radius-xs);
  background: var(--sl-accent);
  transform: translate(-50%, -50%);
}
/* Al comparar, la marca ACTUAL pasa a naranja (Exp 5) y la anterior se
   queda en el azul de siempre. Sin comparación no cambia ni un pixel. */
.sl-range.is-compare .sl-range__marker {
  background: var(--sl-after);
}

/* --------------------- comparativa A/B (dos marcas) ---------------------
   El valor principal es el lado A (azul) y `alt` el lado B (naranja): el
   mismo par de colores de todo el resto. Si solo hay un lado relleno, `side`
   dice de qué color va su única marca. */
.sl-range__marker--alt {
  background: var(--sl-after);
}
.sl-range.is-b .sl-range__marker {
  background: var(--sl-after);
}
.sl-range.is-ab .sl-range__value {
  color: var(--sl-accent);
}
.sl-range.is-b .sl-range__value {
  color: var(--sl-after);
}
.sl-range__alt {
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-after);
}

/* Marca del valor ANTES de las masas añadidas (Exp 5): MISMO tamaño que la
   marca actual (4 px) y en azul, «como estábamos». Si fuera más ancha o
   hueca envolvería a la naranja y parecería que una queda dentro de otra:
   aquí solo cambia el color y la posición, que es lo que hay que comparar.
   Si no se ha movido lo suficiente, se queda oculta detrás de la actual. */
.sl-range__ghost {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 18px;
  border-radius: var(--sl-radius-xs);
  background: var(--sl-accent);
  transform: translate(-50%, -50%);
}
.sl-range__ghost:not(.is-moved) {
  opacity: 0;
}

.sl-range__prev {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
  text-decoration: line-through;
}

.sl-range__scale {
  display: flex;
  justify-content: space-between;
  gap: var(--sl-space-2);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-range__typicalLabel {
  color: var(--sl-text-subtle);
}
</style>
