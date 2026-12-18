<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons'

/**
 * Ayuda (18/12/2026, encargo del autor): guía breve de la app con
 * **pestañas centradas, una por sección** (la misma píldora que
 * Configuración) y, dentro de cada una, **un acordeón con lo que hay y lo
 * que se puede hacer** —incluida la de «Mi cuenta» con todo lo que
 * ofrece—. El patrón del acordeón es el de los consejos: uno abierto a
 * la vez, botón con `aria-expanded`.
 *
 * Los textos están **solo en español** por decisión del autor («nada de
 * traducciones»): el `fallbackLocale` del i18n es el español, así que en
 * el resto de idiomas se ven tal cual, sin claves sueltas.
 */
const { t } = useI18n({ useScope: 'global' })

/** Sección de la app que explica esta pestaña, con sus entradas.
 * Cuatro secciones se quedaron FUERA por decisión del autor (18/12/2026):
 * Aprendizaje, Física, Advertencias y Acerca de — «no aportan» como
 * guía. Siguen en el menú; esto es solo la ayuda. */
interface Seccion {
  readonly id: string
  readonly items: readonly string[]
}

const SECCIONES: readonly Seccion[] = [
  { id: 'personalizacion', items: ['flujos', 'directa', 'inversa', 'guardar'] },
  { id: 'igualacion', items: ['lote', 'objetivo', 'planes', 'guardar'] },
  { id: 'analisis', items: ['ficha', 'informe', 'comparativa', 'guardar'] },
  { id: 'experimentacion', items: ['pestanas', 'pesos', 'informe', 'recetas'] },
  {
    id: 'configuracion',
    items: ['general', 'unidades', 'fuentes', 'calibracion', 'copia'],
  },
  { id: 'cuenta', items: ['entrar', 'secciones', 'acciones', 'orden', 'copia'] },
] as const

const pestana = ref<string>(SECCIONES[0]!.id)
const abierto = ref<string | null>(SECCIONES[0]!.items[0] ?? null)

/** Entradas de la pestaña activa. */
const items = computed(
  () => SECCIONES.find((s) => s.id === pestana.value)?.items ?? ([] as readonly string[]),
)

/** Cambia de pestaña y deja abierta la primera entrada de la nueva. */
function elegir(id: string): void {
  pestana.value = id
  abierto.value = SECCIONES.find((s) => s.id === id)?.items[0] ?? null
}

/** Uno abierto a la vez: pulsar el abierto lo cierra. */
function alternar(item: string): void {
  abierto.value = abierto.value === item ? null : item
}
</script>

<template>
  <section class="sl-help sl-container sl-rise">
    <h1>{{ t('sections.ayuda.title') }}</h1>
    <p class="sl-help__lead">{{ t('sections.ayuda.text') }}</p>
    <p class="sl-help__hint">{{ t('help.lead') }}</p>

    <!-- pestañas centradas: la misma píldora de Configuración -->
    <div class="sl-help__tabs">
      <div class="sl-tablist" role="tablist" :aria-label="t('sections.ayuda.title')">
        <button
          v-for="s in SECCIONES"
          :key="s.id"
          type="button"
          class="sl-tab"
          :class="{ 'is-active': pestana === s.id }"
          role="tab"
          :aria-selected="pestana === s.id"
          :data-testid="`help-tab-${s.id}`"
          @click="elegir(s.id)"
        >
          {{ t(`help.tabs.${s.id}`) }}
        </button>
      </div>
    </div>

    <!-- acordeón de la pestaña activa -->
    <div class="sl-help__pane" role="tabpanel">
      <ul class="sl-help__list">
        <li v-for="item in items" :key="`${pestana}-${item}`" class="sl-help__item">
          <button
            type="button"
            class="sl-help__head"
            :aria-expanded="abierto === item"
            :aria-controls="`help-${pestana}-${item}`"
            :data-testid="`help-item-${item}`"
            @click="alternar(item)"
          >
            <span class="sl-help__title">{{ t(`help.${pestana}.items.${item}.title`) }}</span>
            <span class="sl-help__mark" aria-hidden="true">
              <FontAwesomeIcon :icon="abierto === item ? faMinus : faPlus" />
            </span>
          </button>
          <div
            v-if="abierto === item"
            :id="`help-${pestana}-${item}`"
            class="sl-help__body"
            data-testid="help-body"
          >
            <p class="sl-help__text">{{ t(`help.${pestana}.items.${item}.text`) }}</p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.sl-help {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-help__lead {
  margin: 0;
  color: var(--sl-text);
  max-width: 65ch;
}

.sl-help__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  max-width: 65ch;
}

/* píldora centrada, igual que en Configuración */
.sl-help__tabs {
  display: flex;
  justify-content: center;
  margin-block: var(--sl-space-2);
}

.sl-help__pane {
  width: min(100%, 960px);
}

.sl-help__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--sl-space-2);
}

.sl-help__item {
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  overflow: hidden;
}

.sl-help__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-3);
  width: 100%;
  min-height: var(--sl-tap);
  padding: var(--sl-space-3);
  border: 0;
  background: transparent;
  color: var(--sl-text);
  font-family: inherit;
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold, 600);
  text-align: start;
  cursor: pointer;
}

.sl-help__head:hover {
  background: var(--sl-control);
}

.sl-help__head:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: -2px;
}

.sl-help__mark {
  color: var(--sl-accent);
  font-size: var(--sl-text-sm);
}

.sl-help__body {
  padding: 0 var(--sl-space-3) var(--sl-space-3);
}

.sl-help__text {
  margin: 0;
  color: var(--sl-text-mute);
  line-height: 1.55;
}
</style>
