<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Polarization } from '@/services/physics/polarization'
import { useSettingsStore } from '@/stores/settings'

/**
 * Barra del MGR/I con sus tres zonas (doc 01 §6.1):
 *
 *  · < 20,5 → polarizada (masa en extremos): látigo y spin;
 *  · 20,5 – 21,5 → zona normal: equilibrio;
 *  · > 21,5 → despolarizada (masa al centro): empuje y control.
 *
 * La escala 18–24 cubre lo que se ve en raquetas reales; el marcador se
 * recorta a los extremos para que nunca se salga de la barra.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

const props = defineProps<{
  /** MGR/I ya calculado. */
  value: number
  polarization: Polarization
  /**
   * Segundo MGR/I (Comparativa A/B): se superpone en naranja junto al
   * principal, que va en azul.
   */
  alt?: number | undefined
  /** Polarización del segundo valor, para su distintivo. */
  altPolarization?: Polarization | undefined
  /** Qué lado pinta el valor principal cuando no hay `alt`. */
  side?: 'a' | 'b'
}>()

const MIN = 18
const MAX = 24

const ZONES = [
  { id: 'polarized', from: MIN, to: 20.5 },
  { id: 'neutral', from: 20.5, to: 21.5 },
  { id: 'depolarized', from: 21.5, to: MAX },
] as const

function pct(value: number): number {
  const raw = ((value - MIN) / (MAX - MIN)) * 100
  return Math.min(100, Math.max(0, raw))
}

const markerPct = computed(() => pct(props.value))
const shown = computed(() =>
  new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(props.value),
)

/** Segunda marca (lado B de la comparativa), en naranja. */
const altPct = computed(() => (props.alt === undefined ? null : pct(props.alt)))
const shownAlt = computed(() =>
  props.alt === undefined
    ? ''
    : new Intl.NumberFormat(settings.locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(props.alt),
)

const zoneWidth = (z: (typeof ZONES)[number]) => pct(z.to) - pct(z.from)

/**
 * Incremento Δ = A − B (solo con los dos lados): el MISMO esquema de color
 * que la tabla de la comparativa — azul si adelanta A, naranja si adelanta
 * B, negro si empatan.
 */
const deltaValue = computed(() =>
  props.alt === undefined ? null : Math.round((props.value - props.alt) * 100) / 100,
)

const deltaText = computed(() => {
  const d = deltaValue.value
  if (d === null) return ''
  if (d === 0) return 'Δ 0'
  return `Δ ${d > 0 ? '+' : '−'}${new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(d))}`
})

const deltaClass = computed(() => {
  const d = deltaValue.value
  if (d === null || d === 0) return ''
  return d > 0 ? 'is-a' : 'is-b'
})
</script>

<template>
  <div class="sl-mgr" :class="{ 'is-ab': altPct !== null, 'is-b': side === 'b' }">
    <div class="sl-mgr__head">
      <span class="sl-mgr__label">{{ t('analysis.derived.mgr') }}</span>
      <span class="sl-mgr__value sl-num">{{ shown }}</span>
      <!-- segundo lado de la comparativa (B), en naranja -->
      <span v-if="altPct !== null" class="sl-mgr__value sl-mgr__value--alt sl-num">{{
        shownAlt
      }}</span>
      <!-- incremento con su color: azul adelanta A, naranja adelanta B -->
      <span v-if="deltaText" class="sl-mgr__delta sl-num" :class="deltaClass">{{ deltaText }}</span>
      <span
        class="sl-badge"
        :class="`sl-badge--${polarization === 'neutral' ? 'default' : 'info'}`"
      >
        {{ t(`analysis.polarization.${polarization}`) }}
      </span>
      <span v-if="altPct !== null && altPolarization" class="sl-badge sl-badge--after">
        {{ t(`analysis.polarization.${altPolarization}`) }}
      </span>
    </div>

    <div
      class="sl-mgr__track"
      role="img"
      :aria-label="
        altPct !== null
          ? `${t('analysis.derived.mgr')}: A ${shown} · B ${shownAlt}`
          : `${t('analysis.derived.mgr')}: ${shown}`
      "
    >
      <span
        v-for="z in ZONES"
        :key="z.id"
        class="sl-mgr__zone"
        :class="`sl-mgr__zone--${z.id}`"
        :style="{ left: `${pct(z.from)}%`, width: `${zoneWidth(z)}%` }"
      />
      <span class="sl-mgr__marker" :style="{ left: `${markerPct}%` }" />
      <!-- B se pinta después del azul, como en el diagrama: encima -->
      <span
        v-if="altPct !== null"
        class="sl-mgr__marker sl-mgr__marker--alt"
        :style="{ left: `${altPct}%` }"
      />
    </div>

    <ul class="sl-mgr__legend">
      <li v-for="z in ZONES" :key="z.id" class="sl-mgr__legendItem">
        <span class="sl-mgr__dot" :class="`sl-mgr__dot--${z.id}`" aria-hidden="true" />
        {{ t(`analysis.polarization.${z.id}`) }}
        <span class="sl-mgr__range sl-num">{{
          z.id === 'polarized'
            ? `< ${z.to}`
            : z.id === 'neutral'
              ? `${z.from}–${z.to}`
              : `> ${z.from}`
        }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.sl-mgr {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-mgr__head {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: var(--sl-space-2);
  flex-wrap: wrap;
}

.sl-mgr__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-mgr__value {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
}

/* --------------------- comparativa A/B (dos marcas) --------------------- */
.sl-mgr__value--alt {
  color: var(--sl-after);
}
.sl-mgr.is-ab .sl-mgr__value {
  color: var(--sl-accent);
}
/* El `--alt` manda sobre el azul anterior: specificity más alta. */
.sl-mgr.is-ab .sl-mgr__value--alt {
  color: var(--sl-after);
}
.sl-mgr.is-b .sl-mgr__value {
  color: var(--sl-after);
}
/* Las dos marcas: A en azul y B en naranja. Van con la raíz en la clase
   (specificity más alta que la marca genérica, que es del color del texto). */
.sl-mgr.is-ab .sl-mgr__marker {
  background: var(--sl-accent);
}
.sl-mgr.is-ab .sl-mgr__marker--alt {
  background: var(--sl-after);
}
.sl-mgr.is-b .sl-mgr__marker {
  background: var(--sl-after);
}
/* Distintivo naranja del lado B: mismo relleno/letra que los demás badges. */
.sl-badge--after {
  background: var(--sl-after-soft);
  color: var(--sl-after);
}
/* Δ = A − B junto a las dos cifras: azul si adelanta A, naranja si
   adelanta B, gris si empatan (mismo esquema que la tabla). */
.sl-mgr__delta {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-subtle);
}
.sl-mgr__delta.is-a {
  color: var(--sl-accent);
}
.sl-mgr__delta.is-b {
  color: var(--sl-after);
}

.sl-mgr__track {
  position: relative;
  display: flex;
  height: 12px;
  border-radius: var(--sl-radius-pill);
  overflow: hidden;
  background: var(--sl-control);
}

.sl-mgr__zone {
  height: 100%;
}

/* Zonas con el MISMO tono que los puntos de la leyenda (a pleno), pero
   al 50 % para que el marcador siga leyéndose encima: antes usaban los
   `*-bg` (alfa 12 %) y la barra salía lavada, sin relación con la leyenda. */
.sl-mgr__zone--polarized {
  background: color-mix(in srgb, var(--sl-info) 50%, transparent);
}
.sl-mgr__zone--neutral {
  background: color-mix(in srgb, var(--sl-success) 50%, transparent);
}
.sl-mgr__zone--depolarized {
  background: color-mix(in srgb, var(--sl-warning) 50%, transparent);
}

/* En oscuro el fondo es casi negro: al 50 % los tonos se apagan, así que
   suben a 70 % para que las tres zonas se distingan igual que en claro.
   Solo en pantalla: en papel mandan los tonos del tema claro. */
@media screen {
  :root[data-theme='dark'] .sl-mgr__zone--polarized {
    background: color-mix(in srgb, var(--sl-info) 70%, transparent);
  }
  :root[data-theme='dark'] .sl-mgr__zone--neutral {
    background: color-mix(in srgb, var(--sl-success) 70%, transparent);
  }
  :root[data-theme='dark'] .sl-mgr__zone--depolarized {
    background: color-mix(in srgb, var(--sl-warning) 70%, transparent);
  }
}

.sl-mgr__marker {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--sl-text);
  transform: translateX(-50%);
  box-shadow: 0 0 0 1px var(--sl-bg);
}

.sl-mgr__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sl-space-2) var(--sl-space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mgr__legendItem {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
}

.sl-mgr__range {
  color: var(--sl-text-subtle);
}

.sl-mgr__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.sl-mgr__dot--polarized {
  background: var(--sl-info);
}
.sl-mgr__dot--neutral {
  background: var(--sl-success);
}
.sl-mgr__dot--depolarized {
  background: var(--sl-warning);
}
</style>
