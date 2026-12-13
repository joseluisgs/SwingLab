<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { racquetImageCandidates, type RacquetRef } from '@/services/racqix'

/**
 * Raqueta elegida en el buscador: **tarjeta marcada** con su foto, su
 * marca, su modelo y su año, más el **visor en grande** al pulsar la imagen
 * (peticiones del autor, 11/12/2026: «no se queda marcada», «ni se sabe,
 * se borra» y «una imagen muy triste al lado»).
 *
 * La identidad vive en `input.racquet`, no aquí: este componente solo
 * pinta. Reglas (opción A del §11):
 *  · dos candidatas por raqueta; si ninguna carga, se pinta un silueta
 *    neutra — **nunca un hueco roto**;
 *  · la foto es decoración: el nombre de la raqueta está en texto;
 *  · el visor es un diálogo modal: Escape, × o clic fuera lo cierran y
 *    devuelven el foco al botón que lo abrió.
 */
const { t } = useI18n({ useScope: 'global' })

const props = defineProps<{
  entry: RacquetRef | null
  /**
   * Solo la imagen, sin la tarjeta de texto: es lo que lleva el informe,
   * para que la raqueta elegida siga **visible al abrir el informe**
   * (petición del autor, 11/12/2026) sin repetir el nombre de la cabecera.
   */
  only?: boolean
}>()

const open = ref(false)
/** Candidata que se está intentando (0 = slug, 1 = marca-año-modelo). */
const tried = ref(0)
/** `null` = agotadas las candidatas → sin foto. */
const resolved = ref<string | null | undefined>(undefined)

/* Scroll de la página bloqueado mientras el visor está abierto: si no, la
   rueda/arrastre sigue moviendo el fondo detrás del diálogo y al cerrarlo
   apareces en otro sitio («se pierde»). */
watch(open, (v) => {
  document.body.style.overflow = v ? 'hidden' : ''
})

const candidates = computed(() => (props.entry ? racquetImageCandidates(props.entry) : []))
const alt = computed(() => {
  if (!props.entry) return ''
  const name = props.entry.name ?? `${props.entry.brand} ${props.entry.model}`
  // el año 0 = TWU no lo publica: no sale un cero inventado
  return props.entry.year ? `${name} (${props.entry.year})` : name
})

/** URL de la miniatura (o `null` si no hay foto). */
const thumbUrl = computed(() => {
  if (resolved.value !== undefined) return resolved.value
  return candidates.value[tried.value] ?? null
})

function onError(): void {
  if (resolved.value !== undefined) return
  if (tried.value + 1 < candidates.value.length) {
    tried.value += 1
  } else {
    resolved.value = null
  }
}

function onLoad(event: Event): void {
  if (resolved.value !== undefined) return
  resolved.value = (event.target as HTMLImageElement).src
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) close()
}

function close(): void {
  open.value = false
}

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
document.addEventListener('keydown', onKey)
</script>

<template>
  <aside
    v-if="entry"
    class="sl-photo"
    :class="{ 'sl-photo--only': only }"
    :aria-label="t('racqix.picked.label')"
  >
    <!-- foto (o silueta si no hay): nunca un hueco roto -->
    <button
      v-if="thumbUrl"
      type="button"
      class="sl-photo__btn"
      :aria-label="t('racqix.photo.open', { name: alt })"
      @click="open = true"
    >
      <img
        class="sl-photo__thumb"
        :src="thumbUrl"
        :alt="alt"
        loading="lazy"
        decoding="async"
        width="72"
        height="100"
        @error="onError"
        @load="onLoad"
      />
      <span class="sl-photo__zoom" aria-hidden="true">＋</span>
    </button>
    <span v-else class="sl-photo__ph" aria-hidden="true">
      <svg viewBox="0 0 40 64" fill="none" stroke="currentColor" stroke-width="2">
        <ellipse cx="20" cy="18" rx="13" ry="16" />
        <path d="M20 34v18M14 52h12" stroke-linecap="round" />
      </svg>
    </span>

    <p v-if="!only" class="sl-photo__text">
      <span class="sl-photo__kicker">{{ t('racqix.picked.kicker') }}</span>
      <strong class="sl-photo__name">
        {{ entry.name ?? `${entry.brand} ${entry.model}` }}
      </strong>
      <span v-if="entry.year" class="sl-photo__year sl-num">{{ entry.year }}</span>
      <!-- Procedencia de la ficha: si las medidas vienen del volcado de
           banco, se dice (los análisis guardados antiguos no lo traen). -->
      <span v-if="entry.origen === 'twu'" class="sl-badge sl-badge--catalog sl-photo__origen">
        {{ t('racqix.picked.origenTwu') }}
      </span>
    </p>

    <!-- visor en grande: TELEPORT al body — así el diálogo es hijo directo del
         documento y ningún transform de las vistas (entradas de router, etc.)
         lo containe: cubre SIEMPRE la ventana y la foto queda centrada en
         todos los dispositivos (fallo del autor, 12/12/2026). -->
    <Teleport to="body">
      <div
        v-if="open && thumbUrl"
        class="sl-photo__overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="alt"
        @click.self="close"
      >
        <figure class="sl-photo__figure">
          <img class="sl-photo__big" :src="thumbUrl" :alt="alt" />
          <figcaption class="sl-photo__caption">{{ alt }}</figcaption>
          <button
            type="button"
            class="sl-photo__close"
            :aria-label="t('racqix.photo.close')"
            @click="close"
          >
            <FontAwesomeIcon :icon="faXmark" aria-hidden="true" />
          </button>
        </figure>
      </div>
    </Teleport>
  </aside>
</template>

<style scoped>
.sl-photo {
  display: flex;
  align-items: center;
  gap: var(--sl-space-4);
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-photo__btn {
  position: relative;
  flex: 0 0 auto;
  padding: 0;
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg-elv);
  cursor: zoom-in;
}

.sl-photo__btn:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 2px;
}

.sl-photo__thumb {
  display: block;
  width: 64px;
  height: 88px;
  object-fit: contain;
  border-radius: var(--sl-radius-sm);
}

/* Sin foto: silueta neutra en el mismo hueco (sin img rota). */
.sl-photo__ph {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 64px;
  height: 88px;
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-sm);
  color: var(--sl-text-subtle);
}

.sl-photo__ph svg {
  width: 34px;
  height: 54px;
}

.sl-photo__zoom {
  position: absolute;
  right: 4px;
  bottom: 2px;
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-photo__text {
  display: grid;
  gap: 2px;
  margin: 0;
  min-width: 0;
}

.sl-photo__kicker {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
  text-transform: none;
}

.sl-photo__name {
  font-size: var(--sl-text-lg);
  line-height: 1.2;
}

.sl-photo__year {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Hijo de una rejilla: sin esto la pastilla del badge se estira. */
.sl-photo__origen {
  justify-self: start;
}

/* Modo «solo imagen» (informe): sin caja ni texto, centrada. */
.sl-photo--only {
  justify-content: center;
  padding: 0;
  border: none;
  background: transparent;
}

/* En el informe la foto no lleva marco: solo la imagen. */
.sl-photo--only .sl-photo__btn {
  border: none;
  background: transparent;
}

.sl-photo__overlay {
  position: fixed;
  inset: 0;
  /* Token del proyecto (300): por encima del header (100) y del cajón (200). */
  z-index: var(--sl-z-modal);
  display: grid;
  place-items: center;
  padding: var(--sl-space-4);
  background: rgb(0 0 0 / 0.78);
  /* Sin arrastre de scroll: el gesto termina aquí y no mueve el fondo. */
  overscroll-behavior: contain;
}

.sl-photo__figure {
  position: relative;
  display: grid;
  gap: var(--sl-space-3);
  justify-items: center;
  margin: 0;
  max-width: min(92vw, 640px);
}

.sl-photo__big {
  max-width: min(92vw, 560px);
  max-height: 74vh;
  object-fit: contain;
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-photo__caption {
  color: #fff;
  font-size: var(--sl-text-sm);
  text-align: center;
}

.sl-photo__close {
  position: absolute;
  top: -8px;
  right: -8px;
  display: inline-grid;
  place-items: center;
  width: var(--sl-tap);
  height: var(--sl-tap);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: var(--sl-bg-elv);
  color: var(--sl-text);
  font-size: var(--sl-text-lg);
  line-height: 1;
  cursor: pointer;
}
</style>
