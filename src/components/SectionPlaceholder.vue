<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { SectionId } from '@/types/sections'

/**
 * Contenido provisional de una sección mientras se construye su vista real.
 * La claves se resuelven con la unión `SectionId`, así el `t()` sigue tipado.
 *
 * Se pinta siempre `.text`. «Igualación» **conserva** sus tolerancias con
 * unidades en `sections.igualacion.textMetric` / `.textImperial` (±1 g ↔
 * ±0,04 oz), pero hoy no se muestran porque el texto del autor no las incluye:
 * están guardadas para cuando la página vuelva a necesitarlas. Si se vuelven a
 * usar, hay que recuperar aquí la rama por `settings.units` y las aserciones
 * de `/igualacion` que había en `tests/e2e/units.spec.ts`.
 *
 * **No lleva `sl-container` en la raíz**: quien lo enmarca decide. En
 * `/igualacion` e `/inversa` lo añade la vista (es hijo directo de `main`);
 * en `/personalizacion` el contenedor ya está arriba y anidar otro hacía que
 * la caja se saliera del suyo a 320 px (bug medido 11/12/2026).
 */
const props = withDefaults(
  defineProps<{
    section: SectionId
    /**
     * Nivel del título. Por defecto `h1` (es el titular de la página);
     * `/personalizacion` ya lleva el suyo propio, así que ahí el del
     * placeholder baja a `h2` — un solo `h1` por página (smoke E1).
     */
    heading?: 'h1' | 'h2'
  }>(),
  { heading: 'h1' },
)

const { t } = useI18n({ useScope: 'global' })

const title = computed(() => t(`sections.${props.section}.title`))
const text = computed(() => t(`sections.${props.section}.text`))
</script>

<template>
  <section class="sl-placeholder sl-rise">
    <p class="sl-placeholder__badge">{{ t('common.soon') }}</p>
    <component :is="heading" class="sl-placeholder__title">{{ title }}</component>
    <p class="sl-placeholder__text">{{ text }}</p>
    <RouterLink class="sl-placeholder__link" :to="{ name: 'home' }">
      ← {{ t('nav.home') }}
    </RouterLink>
  </section>
</template>

<style scoped>
.sl-placeholder {
  display: grid;
  gap: var(--sl-space-4);
  justify-items: start;
  padding: var(--sl-space-6);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-alt);
}

.sl-placeholder__badge {
  margin: 0;
  padding: var(--sl-space-1) var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-warning-bg);
  color: var(--sl-warning);
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.sl-placeholder__title {
  margin: 0;
  /* Tamaño propio: en /personalizacion el título baja a h2 (la vista ya
     lleva el suyo) y el titular del placeholder no debe encogerse. Si aun
     así faltara sitio, se parte la palabra antes que desbordar. */
  font-size: clamp(1.5rem, 7vw, var(--sl-text-3xl));
  overflow-wrap: anywhere;
}

.sl-placeholder__text {
  margin: 0;
  max-width: 60ch;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
}

.sl-placeholder__link {
  display: inline-flex;
  align-items: center;
  /* Objetivo táctil mínimo (44 px): medido 58×25 px antes del arreglo
     (12/12/2026), por debajo del mínimo propio `--sl-tap`. */
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-2);
  font-weight: var(--sl-weight-medium);
  text-decoration: none;
}
</style>
