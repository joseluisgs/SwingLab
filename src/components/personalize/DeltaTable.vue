<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { formatBalance } from '@/services/physics/units'
import type { ExperimentComparison } from '@/services/experiment/compute'

/**
 * Ficha **antes → Δ → después**, magnitud a magnitud, con el Δ coloreado.
 *
 * Pieza compartida: la usa la Directa (bloque «Lo que cambia») y la Inversa
 * (la worksheet de cada solución), para que las dos pantallas hablen de los
 * mismos números con la misma tabla.
 *
 * Lenguaje de color fijo de la casa: **azul = original, naranja =
 * personalizada**; el Δ pinta el color de quien manda (`is-up` naranja,
 * `is-down` azul, `is-tie` gris).
 */
const props = withDefaults(
  defineProps<{
    /** Comparación antes → después de la receta en pantalla. */
    comparison: ExperimentComparison
    /** Longitud de la raqueta, para formatear el balance (cm por defecto). */
    lengthCm?: number
  }>(),
  { lengthCm: 68.58 },
)

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Δ con signo: positivo = ha subido, negativo = ha bajado. */
function signed(value: number, decimals: number): string {
  if (Math.abs(value) < 10 ** -decimals) return '±0'
  return `${value > 0 ? '+' : '−'}${fmt(Math.abs(value), decimals)}`
}

/**
 * Dirección del Δ para el color (esquema fijo de la casa): **azul si
 * manda la original, naranja si manda lo que has añadido, gris si empatan**
 * — el mismo par de colores de toda la app.
 */
function dir(value: number): 'up' | 'down' | 'tie' {
  if (Math.abs(value) < 1e-9) return 'tie'
  return value > 0 ? 'up' : 'down'
}

function balanceLabel(cm: number): string {
  return formatBalance({
    lengthMm: props.lengthCm * 10,
    balanceMm: cm * 10,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
    // dos decimales: con uno, el antes y el después no cuadran con el delta
    // en milímetros (32,0 → 32,2 con +2,4 mm)
    decimals: 2,
  })
}

/** Ficha antes → después, magnitud a magnitud, con su Δ coloreado. */
const readouts = computed(() => {
  const c = props.comparison
  return [
    {
      id: 'mass',
      label: t('learn.metric.weight'),
      before: `${fmt(c.before.massG, 1)} g`,
      after: `${fmt(c.after.massG, 1)} g`,
      delta: signed(c.delta.massG, 1),
      dir: dir(c.delta.massG),
    },
    {
      id: 'balance',
      label: t('learn.metric.balance'),
      before: balanceLabel(c.before.balanceCm),
      after: balanceLabel(c.after.balanceCm),
      delta: `${signed(c.delta.balanceMm, 1)} mm`,
      dir: dir(c.delta.balanceMm),
    },
    {
      id: 'sw',
      label: t('learn.metric.sw'),
      before: fmt(c.before.sw, 1),
      after: fmt(c.after.sw, 1),
      delta: signed(c.delta.sw, 1),
      dir: dir(c.delta.sw),
    },
    {
      id: 'tw',
      label: t('learn.metric.tw'),
      before: fmt(c.before.tw, 2),
      after: fmt(c.after.tw, 2),
      delta: signed(c.delta.tw, 2),
      dir: dir(c.delta.tw),
    },
    {
      id: 'cop',
      label: t('learn.ss.cop'),
      before: `${fmt(c.before.copCm, 1)} cm`,
      after: `${fmt(c.after.copCm, 1)} cm`,
      delta: `${signed(c.delta.copMm, 1)} mm`,
      dir: dir(c.delta.copMm),
    },
    {
      id: 'node',
      label: t('learn.ss.node'),
      before: `${fmt(c.before.nodeCm, 1)} cm`,
      after: `${fmt(c.after.nodeCm, 1)} cm`,
      delta: `${signed(c.delta.nodeMm, 1)} mm`,
      dir: dir(c.delta.nodeMm),
    },
    {
      id: 'mgr',
      label: 'MGR/I',
      before: fmt(c.before.mgrI, 2),
      after: fmt(c.after.mgrI, 2),
      delta: signed(c.delta.mgrI, 2),
      dir: dir(c.delta.mgrI),
    },
  ]
})
</script>

<template>
  <div class="sl-duo">
    <div class="sl-duo__row sl-duo__row--head">
      <span class="sl-duo__label" aria-hidden="true" />
      <span class="sl-duo__before">{{ t('experiment.report.before') }}</span>
      <span class="sl-duo__delta" aria-hidden="true" />
      <span class="sl-duo__after">{{ t('experiment.report.after') }}</span>
    </div>
    <div v-for="r in readouts" :key="r.id" class="sl-duo__row">
      <span class="sl-duo__label">{{ r.label }}</span>
      <span class="sl-duo__before sl-num">{{ r.before }}</span>
      <span class="sl-duo__delta sl-num" :class="`is-${r.dir}`">{{ r.delta }}</span>
      <span class="sl-duo__after sl-num">{{ r.after }}</span>
    </div>
  </div>
</template>

<style scoped>
/* Ficha antes → después: la original en azul, la personalizada en naranja
   y el Δ en el color de quien manda. Es la pieza que responde «¿qué me ha
   cambiado?» de un vistazo. */
.sl-duo {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-duo__row {
  display: grid;
  grid-template-columns: minmax(6.5rem, 1.3fr) minmax(4.5rem, 1fr) auto minmax(4.5rem, 1fr);
  align-items: center;
  gap: var(--sl-space-2);
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
}

.sl-duo__row--head {
  background: transparent;
  padding-block: 0;
  /* al mismo cuerpo que sus datos (14): la cabecera no se lee menor */
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-duo__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-duo__before {
  color: var(--sl-accent);
}

.sl-duo__after {
  color: var(--sl-after);
  font-weight: var(--sl-weight-bold);
}

.sl-duo__delta {
  justify-self: center;
  padding: 1px var(--sl-space-2);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-bg-alt);
  font-size: var(--sl-text-sm);
}

.sl-duo__delta.is-down {
  color: var(--sl-accent);
}

.sl-duo__delta.is-up {
  color: var(--sl-after);
}

.sl-duo__delta.is-tie {
  color: var(--sl-text-mute);
}

/* En móvil, cada magnitud en dos líneas: rótulo arriba, antes · Δ ·
   después abajo (a 320 px las cuatro columnas no caben). */
@media (max-width: 560px) {
  .sl-duo__row--head {
    display: none;
  }

  .sl-duo__row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-areas:
      'label label label'
      'before delta after';
    row-gap: var(--sl-space-1);
  }

  .sl-duo__label {
    grid-area: label;
  }

  .sl-duo__before {
    grid-area: before;
  }

  .sl-duo__delta {
    grid-area: delta;
  }

  .sl-duo__after {
    grid-area: after;
    justify-self: end;
  }
}

/* Impresión: la tabla se queda con borde, sin fondo (misma receta que
   DirectFlow/impressión). */
@media print {
  .sl-duo__row {
    background: #fff;
    border: 1px solid #ddd;
    /* una fila entera: nunca a caballo entre dos páginas */
    break-inside: avoid;
  }
}
</style>
