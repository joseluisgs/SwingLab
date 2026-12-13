<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  BALANCE_MODES,
  TTL_DAYS,
  UNIT_SYSTEMS,
  useSettingsStore,
  type ThemeMode,
} from '@/stores/settings'
import { SUPPORTED_LOCALES } from '@/i18n'
import { formatBalance } from '@/services/physics/units'
import { useRacquetsStore } from '@/stores/racquets'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()

const THEMES: ThemeMode[] = ['light', 'dark']

/**
 * Pestañas de la vista (petición del autor, 13/12/2026): así no queda todo
 * apilado en una sola vista — tema e idioma en «General», unidades y balance
 * en «Unidades» y el catálogo en «Fuentes de datos».
 */
type SettingsTab = 'general' | 'unidades' | 'fuentes'
const TABS: SettingsTab[] = ['general', 'unidades', 'fuentes']
const tab = ref<SettingsTab>('general')

/** Ejemplo vivo del modo elegido: la misma raqueta de referencia (Ezone). */
const balancePreview = () =>
  formatBalance({
    lengthMm: 685.8,
    balanceMm: 320,
    mode: settings.balance,
    units: settings.units,
    locale: settings.locale,
  })

/* ------------------------ fuentes de datos (TWU) ------------------------ */

/** Fecha y hora de la última actualización (13/12/2026 15:32:10). */
function formatDate(ts: number): string {
  if (!ts) return ''
  return new Intl.DateTimeFormat(settings.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ts))
}

/** Aviso emergente al terminar de actualizar (se va solo a los 6 s). */
const aviso = ref<{ ok: boolean; texto: string } | null>(null)
let avisoTimer: ReturnType<typeof setTimeout> | null = null

function mostrarAviso(ok: boolean, texto: string): void {
  if (avisoTimer) clearTimeout(avisoTimer)
  aviso.value = { ok, texto }
  avisoTimer = setTimeout(() => {
    aviso.value = null
  }, 6000)
}

/**
 * Actualiza las dos fuentes y **comprueba que de verdad ha pasado**: mira
 * si las marcas de tiempo de cada fuente han avanzado. Si alguna no avanza
 * (la red falló), el aviso lo dice con el motivo — no basta con que el
 * botón deje de girar.
 */
async function refresh(): Promise<void> {
  const rAntes = racquets.fuentes.racqix.actualizado
  const tAntes = racquets.fuentes.twu.actualizado

  await racquets.ensureCatalog({ force: true })

  const rOk = racquets.fuentes.racqix.actualizado > rAntes
  const tOk = racquets.fuentes.twu.actualizado > tAntes

  if (rOk && tOk) {
    mostrarAviso(
      true,
      t('sources.toastOk', {
        date: formatDate(racquets.fuentes.racqix.actualizado),
        count: racquets.fuentes.total,
      }),
    )
    return
  }
  const motivos = [rOk ? null : racquets.error, tOk ? null : racquets.twuError]
    .filter(Boolean)
    .join(' · ')
  mostrarAviso(false, t('sources.toastFail', { msg: motivos || t('sources.never') }))
}

// el catálogo solo se pide al abrir su pestaña (las vistas de cálculo ya lo
// piden ellas solas al montar)
watch(
  tab,
  (value) => {
    if (value === 'fuentes') void racquets.ensureCatalog()
  },
  { immediate: true },
)
</script>

<template>
  <section class="sl-settings sl-container sl-rise">
    <h1>{{ t('sections.configuracion.title') }}</h1>
    <p class="sl-settings__intro">{{ t('sections.configuracion.text') }}</p>

    <!-- barra de pestañas centrada: misma píldora que el resto de la app
         (.sl-tablist / .sl-tab de lab.css) -->
    <div class="sl-settings__tabs">
      <div class="sl-tablist" role="tablist" :aria-label="t('sections.configuracion.title')">
        <button
          v-for="id in TABS"
          :key="id"
          type="button"
          class="sl-tab"
          :class="{ 'is-active': tab === id }"
          role="tab"
          :aria-selected="tab === id"
          data-testid="settings-tab"
          @click="tab = id"
        >
          {{ t(`settings.tabs.${id}`) }}
        </button>
      </div>
    </div>

    <template v-if="tab === 'general'">
      <fieldset class="sl-field">
        <legend>{{ t('theme.label') }}</legend>
        <div class="sl-segmented">
          <button
            v-for="mode in THEMES"
            :key="mode"
            type="button"
            class="sl-segmented__btn"
            :class="{ active: settings.theme === mode }"
            :aria-pressed="settings.theme === mode"
            @click="settings.setTheme(mode)"
          >
            {{ t(`theme.${mode}`) }}
          </button>
        </div>
      </fieldset>

      <fieldset class="sl-field">
        <legend>{{ t('lang.label') }}</legend>
        <div class="sl-segmented">
          <button
            v-for="code in SUPPORTED_LOCALES"
            :key="code"
            type="button"
            class="sl-segmented__btn"
            :class="{ active: settings.locale === code }"
            :aria-pressed="settings.locale === code"
            @click="settings.setLocale(code)"
          >
            {{ t(`lang.${code}`) }}
          </button>
        </div>
      </fieldset>
    </template>

    <template v-else-if="tab === 'unidades'">
      <fieldset class="sl-field">
        <legend>{{ t('units.label') }}</legend>
        <div class="sl-segmented sl-segmented--centered">
          <button
            v-for="system in UNIT_SYSTEMS"
            :key="system"
            type="button"
            class="sl-segmented__btn"
            :class="{ active: settings.units === system }"
            :aria-pressed="settings.units === system"
            @click="settings.setUnits(system)"
          >
            {{ t(`units.${system}`) }}
          </button>
        </div>
      </fieldset>

      <fieldset class="sl-field">
        <legend>{{ t('balance.label') }}</legend>
        <div class="sl-segmented">
          <button
            v-for="mode in BALANCE_MODES"
            :key="mode"
            type="button"
            class="sl-segmented__btn"
            :class="{ active: settings.balance === mode }"
            :aria-pressed="settings.balance === mode"
            @click="settings.setBalance(mode)"
          >
            {{ t(`balance.${mode}`) }}
          </button>
        </div>
        <p class="sl-settings__preview sl-num" data-testid="balance-preview">
          {{ balancePreview() }}
        </p>
      </fieldset>
    </template>

    <!-- ==================== fuentes de datos ====================
         TTL elegible (1 · 7 · 15 · 30 días), estado de cada fuente y
         botón de actualización forzada (petición del autor, 13/12/2026). -->
    <template v-else>
      <fieldset class="sl-field sl-field--wide" data-testid="sources">
        <legend>{{ t('sources.label') }}</legend>

        <fieldset class="sl-field sl-field--inner">
          <legend>{{ t('sources.ttlLabel') }}</legend>
          <div class="sl-segmented sl-segmented--centered">
            <button
              v-for="dias in TTL_DAYS"
              :key="dias"
              type="button"
              class="sl-segmented__btn"
              :class="{ active: settings.ttlDias === dias }"
              :aria-pressed="settings.ttlDias === dias"
              data-testid="ttl-option"
              @click="settings.setTtlDias(dias)"
            >
              {{ t(`sources.ttl.${dias}`) }}
            </button>
          </div>
          <p class="sl-settings__hint">{{ t('sources.ttlHint') }}</p>
        </fieldset>

        <dl class="sl-sources">
          <div class="sl-sources__row">
            <dt>{{ t('sources.fetched.racqix') }}</dt>
            <dd class="sl-num">
              <template v-if="racquets.fuentes.racqix.actualizado">
                {{
                  t('sources.updated', { date: formatDate(racquets.fuentes.racqix.actualizado) })
                }}
                <template v-if="racquets.fuentes.racqix.fichas">
                  · {{ t('sources.count', { count: racquets.fuentes.racqix.fichas }) }}
                </template>
              </template>
              <template v-else>{{ t('sources.never') }}</template>
            </dd>
          </div>
          <div class="sl-sources__row">
            <dt>{{ t('sources.fetched.twu') }}</dt>
            <dd class="sl-num">
              <template v-if="racquets.fuentes.twu.actualizado">
                {{ t('sources.updated', { date: formatDate(racquets.fuentes.twu.actualizado) }) }}
                <template v-if="racquets.fuentes.twu.fichas">
                  · {{ t('sources.count', { count: racquets.fuentes.twu.fichas }) }}
                </template>
              </template>
              <template v-else>{{ t('sources.never') }}</template>
            </dd>
          </div>
          <div class="sl-sources__row sl-sources__row--total">
            <dt>{{ t('sources.total') }}</dt>
            <dd class="sl-num">
              <template v-if="racquets.fuentes.total">
                {{ t('sources.count', { count: racquets.fuentes.total }) }}
              </template>
              <template v-else>{{ t('sources.never') }}</template>
            </dd>
          </div>
        </dl>

        <p v-if="racquets.error" class="sl-settings__error" role="status">
          {{ t('sources.error', { msg: racquets.error }) }}
        </p>
        <p v-if="racquets.twuError" class="sl-settings__error" role="status">
          {{ t('sources.twuError', { msg: racquets.twuError }) }}
        </p>

        <button
          type="button"
          class="sl-btn sl-btn--primary"
          data-testid="refresh-data"
          :disabled="racquets.loading"
          @click="refresh"
        >
          {{ racquets.loading ? t('sources.refreshing') : t('sources.refresh') }}
        </button>

        <!-- qué se está descargando mientras dura (petición del autor) -->
        <p v-if="racquets.paso" class="sl-settings__step" role="status" data-testid="refresh-step">
          {{ t(`sources.step.${racquets.paso}`) }}
        </p>
      </fieldset>
    </template>

    <!-- resultado de la actualización: fecha, hora y fichas — o el motivo
         por el que no ha pasado. Se va solo a los 6 s. -->
    <Transition name="sl-toast">
      <p
        v-if="aviso"
        class="sl-toast"
        :class="{ 'sl-toast--error': !aviso.ok }"
        role="status"
        data-testid="refresh-toast"
      >
        {{ aviso.texto }}
      </p>
    </Transition>
  </section>
</template>

<style scoped>
.sl-settings {
  display: grid;
  /* Pista con suelo a cero: sin esto la columna crece hasta el min-content
     de un fieldset (que el navegador declara con `min-width: min-content`)
     y las cajas se salen 3 px del contenedor a 320 px. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-5);
  /* Centra las cajas cuando solo hay una columna (petición del autor:
     «centra el contenido de las pestañas»). En dos columnas manda el
     `stretch` del media query de más abajo. */
  justify-items: center;
}

/* Título, entradilla y pestañas ocupan las dos columnas cuando las hay. */
.sl-settings > h1,
.sl-settings__intro,
.sl-settings__tabs {
  grid-column: 1 / -1;
}

/* …pero título y entradilla siguen pegados a la izquierda: son texto de
   página, no una caja centrada. */
.sl-settings > h1,
.sl-settings__intro {
  justify-self: stretch;
}

/* Barra de pestañas centrada (mismo aspecto que Aprendizaje y
   Experimentación: `.sl-tablist` / `.sl-tab` de lab.css).
   `justify-self: center` es lo que la centra SIEMPRE: por debajo de 900 px
   la rejilla alinea a la izquierda (`justify-items: start`) y la barra se
   encogía a su ancho y se quedaba pegada al borde. */
.sl-settings__tabs {
  display: flex;
  justify-content: center;
  justify-self: center;
}

/* Pantallas grandes: dos columnas de dos (tema · idioma / unidades · balance)
   para que la vista quepa sin scroll. En pantallas pequeñas se queda en una. */
@media (min-width: 900px) {
  .sl-settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    justify-items: stretch;
  }

  .sl-field {
    width: 100%;
  }
}

.sl-settings__intro {
  margin: 0;
  color: var(--sl-text-mute);
  max-width: 60ch;
}

.sl-settings__preview {
  margin: var(--sl-space-3) 0 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-accent);
  font-weight: var(--sl-weight-medium);
}

.sl-field {
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-elv);
  padding: var(--sl-space-4) var(--sl-space-5) var(--sl-space-5);
  margin: 0;
  width: min(100%, 460px);
  /* El fieldset del navegador no baja de su min-content: lo anulamos para
     que la caja se ajuste al contenedor en pantallas estrechas. */
  min-width: 0;
}

.sl-field legend {
  padding-inline: var(--sl-space-2);
  font-weight: var(--sl-weight-bold);
  font-size: var(--sl-text-sm);
}

/* Fuentes de datos: caja ancha con un fieldset anidado para el TTL, al
   mismo estilo que el resto de campos. Ocupa las dos columnas y va
   **centrada**: mide 640 px y a la derecha sobraba medio hueco. */
.sl-field--wide {
  width: min(100%, 640px);
  grid-column: 1 / -1;
  justify-self: center;
  display: grid;
  gap: var(--sl-space-4);
  justify-items: start;
}

.sl-field--inner {
  width: 100%;
  padding: var(--sl-space-3) var(--sl-space-4) var(--sl-space-4);
  background: var(--sl-bg-alt);
  box-shadow: none;
}

.sl-settings__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  max-width: 60ch;
}

.sl-settings__error {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-danger, #b3261e);
}

/* Estado de cada fuente: etiqueta a la izquierda, fecha a la derecha. */
.sl-sources {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  width: 100%;
}

.sl-sources__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sl-space-2);
  padding-bottom: var(--sl-space-2);
  border-bottom: 1px dashed var(--sl-divider);
}

.sl-sources__row dt {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-sources__row dd {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text);
}

/* Fila del total: es la cifra que importa de un vistazo. */
.sl-sources__row--total {
  border-bottom: none;
  padding-bottom: 0;
}
.sl-sources__row--total dt,
.sl-sources__row--total dd {
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}

/* Rejilla con columnas de mínimo 5,5 rem: a 320 px no caben tres
   opciones en una fila y **pasa a dos** en lugar de desbordar; desde
   375 px caben las tres, igual que antes. */
.sl-segmented {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr));
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
}

.sl-segmented__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  color: var(--sl-text-mute);
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}

.sl-segmented__btn:hover {
  color: var(--sl-text);
}

/* Mismo activo que las pestañas del resto de la app: acento sólido con
   sombreado (petición del autor: estilo consistente en toda la app). */
.sl-segmented__btn.active {
  background: var(--sl-accent);
  color: var(--sl-accent-contrast);
  box-shadow: var(--sl-elev-1);
}

/* ------------------- pestañas centradas (petición del autor) --------------
   En «Unidades» y en «Fuentes de datos» el grupo no se estira a todo el
   ancho de la caja: queda centrado, con botones de ancho de contenido.
   Va al final del fichero a propósito: así gana a `.sl-segmented`. */
.sl-segmented--centered {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  width: 100%;
  grid-template-columns: none;
}

.sl-segmented--centered .sl-segmented__btn {
  flex: 0 1 auto;
}

/* Paso que se está ejecutando: se ve qué se está descargando. */
.sl-settings__step {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-accent);
}

/* Aviso del resultado de la actualización: centrado abajo y se va solo. */
.sl-toast {
  position: fixed;
  left: 50%;
  bottom: var(--sl-space-6);
  z-index: var(--sl-z-toast);
  max-width: min(92vw, 34rem);
  margin: 0;
  padding: var(--sl-space-3) var(--sl-space-5);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-success-bg);
  color: var(--sl-success);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  text-align: center;
  box-shadow: var(--sl-elev-3);
  transform: translateX(-50%);
}

.sl-toast--error {
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
}

.sl-toast-enter-active,
.sl-toast-leave-active {
  transition:
    opacity var(--sl-dur-base) var(--sl-ease-out),
    transform var(--sl-dur-base) var(--sl-ease-out);
}

.sl-toast-enter-from,
.sl-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
