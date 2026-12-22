<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faDownload,
  faFilePdf,
  faFloppyDisk,
  faShareNodes,
} from '@fortawesome/free-solid-svg-icons'
import { analysisUrl } from '@/services/analysis/codec'
import type { AnalysisInput } from '@/services/analysis/schema'

/**
 * QR del informe: la misma URL que se abre en el móvil, dibujada para
 * escanearla desde la pantalla o desde el PDF impreso.
 *
 * `qrcode` se importa **bajo demanda**: solo quien pide el informe paga el
 * peso del módulo. La imagen sale en PNG (data URL), así que se ve, se
 * descarga y se imprime con el mismo archivo.
 */
const { t } = useI18n({ useScope: 'global' })

const props = withDefaults(
  defineProps<{
    /**
     * Análisis del que derivar la URL/nombre. **Obligatorio salvo** que se
     * pase `url` a mano (la comparativa A/B comparte su propia URL).
     */
    input?: AnalysisInput
    /**
     * URL a compartir. Por defecto, la del análisis (`/analisis?d=`); la
     * experimentación pasa la suya (`/experimentacion?e=`), la comparativa
     * la suya (`/analisis?c=`) y la igualación la suya (`/igualacion?m=`)
     * para que el QR abra lo que se ve en pantalla.
     */
    url?: string
    /** Claves i18n del título, la ayuda y el campo de nombre. */
    titleKey?: string
    hintKey?: string
    nameKey?: string
    /** Base del nombre de archivo descargado (por defecto, el alias). */
    fileNameBase?: string
    /**
     * Nombre del guardado actual. Al cargar uno de la lista **entra en el
     * campo** (lo pedí el 18/12/2026: «si cargo un informe o lo
     * recargo su nombre debe ir en el campo»): así se ve qué se actualiza y
     * se puede cambiar de nombre desde ahí.
     */
    nameInitial?: string
    /**
     * Mostrar el botón «Descargar PDF» (por defecto, sí). Lo apagaba la
     * igualación hasta T8; ya imprime su informe (con los gráficos).
     */
    pdf?: boolean
  }>(),
  {
    // opcionales sin valor por defecto: `undefined` es lo que ya veían
    // los componentes cuando no los pasaban (nada cambia en pantalla)
    input: undefined,
    url: undefined,
    titleKey: undefined,
    hintKey: undefined,
    nameKey: undefined,
    fileNameBase: undefined,
    nameInitial: undefined,
    pdf: true,
  },
)

const emit = defineEmits<{ save: [name: string] }>()

const dataUrl = ref('')
const copied = ref(false)
const savedOk = ref(false)
const name = ref('')

// El nombre del guardado cargado manda sobre el campo (borra al empezar
// uno nuevo, rellena al cargar). Si el usuario ya ha escrito otro distinto
// y la vista no cambia, su texto se queda tal cual.
watch(
  () => props.nameInitial,
  (v) => {
    name.value = v ?? ''
  },
  { immediate: true },
)

/** ¿El navegador soporta la ventana nativa de compartir? */
const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

/** URL absoluta del informe a compartir (la que se pase, o la del análisis).
 *
 *  No se **muestra** en pantalla (lo pedí el 14/12/2026): ni
 *  entera ni cortada — un `?c=` de ~700 caracteres no lo lee nadie y asusta
 *  más de lo que informa. La llevan el QR, «Copiar enlace» y «Compartir». */
const shareUrl = computed(() => props.url ?? analysisUrl(props.input!, window.location.origin))

/** Nombre de archivo seguro para la descarga. */
const fileName = computed(() => {
  const base = (props.fileNameBase || props.input?.alias || 'swinglab-analisis')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${base || 'swinglab-analisis'}.png`
})

async function render(): Promise<void> {
  try {
    const QRCode = await import('qrcode')
    dataUrl.value = await QRCode.toDataURL(shareUrl.value, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: 'M',
      // Azul de la marca, más oscuro que el blanco para que cualquier
      // lector lo resuelva (y aguante la impresión en color o en B/N).
      color: { dark: '#1f3473ff', light: '#ffffffff' },
    })
  } catch {
    // Sin QR la app sigue: solo se queda sin la imagen.
    dataUrl.value = ''
  }
}

function download(): void {
  if (!dataUrl.value) return
  const a = document.createElement('a')
  a.href = dataUrl.value
  a.download = fileName.value
  a.rel = 'noopener'
  a.click()
}

async function copy(): Promise<void> {
  // Ventana nativa de compartir (móvil): WhatsApp, Telegram, correo…
  if (canShare) {
    try {
      await navigator.share({ title: document.title, url: shareUrl.value })
      return
    } catch {
      // Cancelado o sin soporte: seguimos con copiar enlace.
    }
  }
  // Fallback: copiar al portapapeles.
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    copied.value = true
    window.setTimeout(() => (copied.value = false), 2000)
  } catch {
    copied.value = false
  }
}

function save(): void {
  // El texto NO se borra: el campo debe seguir enseñando el nombre con el
  // que acaba de guardarse, para poder pulsar «salvar como» otra vez y
  // actualizar ese mismo guardado en lugar de crear otro.
  emit('save', name.value)
  savedOk.value = true
  window.setTimeout(() => (savedOk.value = false), 2500)
}

/** «Descargar PDF»: la impresión del informe que enmarca este panel. */
function printReport(): void {
  window.print()
}

onMounted(render)
watch(shareUrl, render)
</script>

<template>
  <section class="sl-qr">
    <h3 class="sl-qr__title">{{ t(titleKey ?? 'analysis.save.title') }}</h3>
    <p class="sl-qr__hint">{{ t(hintKey ?? 'analysis.save.hint') }}</p>

    <div class="sl-qr__body">
      <div class="sl-qr__code">
        <img
          v-if="dataUrl"
          class="sl-qr__img"
          :src="dataUrl"
          :data-url="shareUrl"
          :alt="t('analysis.save.download')"
          width="220"
          height="220"
        />
        <span v-else class="sl-qr__placeholder" role="status">{{
          t('analysis.save.loading')
        }}</span>
      </div>

      <div class="sl-qr__side">
        <div class="sl-qr__buttons no-print">
          <button type="button" class="sl-btn sl-btn--ghost" :disabled="!dataUrl" @click="download">
            <FontAwesomeIcon :icon="faDownload" aria-hidden="true" />
            {{ t('analysis.save.download') }}
          </button>
          <button type="button" class="sl-btn sl-btn--ghost" @click="copy">
            <FontAwesomeIcon :icon="faShareNodes" aria-hidden="true" />
            {{ copied ? t('analysis.save.copied') : t('analysis.save.share') }}
          </button>
          <button v-if="pdf" type="button" class="sl-btn sl-btn--primary" @click="printReport">
            <FontAwesomeIcon :icon="faFilePdf" aria-hidden="true" />
            {{ t('analysis.save.pdf') }}
          </button>
        </div>

        <form class="sl-qr__save no-print" @submit.prevent="save">
          <label class="sl-qr__label" for="sl-save-name">
            {{ t(nameKey ?? 'analysis.save.name') }}
          </label>
          <div class="sl-qr__saveRow">
            <input
              id="sl-save-name"
              v-model="name"
              class="sl-qr__input"
              type="text"
              size="1"
              maxlength="40"
              :placeholder="input?.alias || t('analysis.save.saveAs')"
            />
            <button type="submit" class="sl-btn sl-btn--primary">
              <FontAwesomeIcon :icon="faFloppyDisk" aria-hidden="true" />
              {{ t('analysis.save.saveAs') }}
            </button>
          </div>
          <span v-if="savedOk" class="sl-qr__ok" role="status">
            {{ t('analysis.save.saved') }}
          </span>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sl-qr {
  display: grid;
  /* La columna puede encogerse por debajo de su contenido: a 320 px el suelo
     lo ponía el ancho intrínseco del input (20 caracteres, más ancho con las
     fuentes de Linux) y la rejilla estiraba los TRES hijos más allá del
     panel — el fallo de E11 en CI (15/12/2026). Con minmax(0, 1fr) los hijos
     miden siempre lo que mide la caja. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-qr__title {
  margin: 0;
  font-size: var(--sl-text-base);
}

.sl-qr__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-qr__body {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-4);
  align-items: flex-start;
  /* hijo de rejilla: sin esto, su mínimo (la caja del QR) lo estira más allá
     del panel en pantallas estrechas */
  min-width: 0;
}

.sl-qr__code {
  /* ancho EXPLÍCITO: con `flex: 0 1 auto` solo, la base sale del
     max-content y el `min(200px, 100%)` del img no resuelve su porcentaje
     en la fase intrínseca → aporta los 640 px naturales del PNG y la caja
     blanca salía inmensa (658 px) con un QR de 200 dentro. Con el ancho
     mandado aquí, la caja abraza al QR y sigue encogiéndose si no cabe. */
  flex: 0 1 auto;
  width: min(218px, 100%);
  min-width: 0;
  padding: var(--sl-space-2);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-sm);
  background: #fff;
}

.sl-qr__img {
  display: block;
  /* hasta 200 px y, si no hay sitio, encoge manteniendo el cuadrado (los
     atributos width/height 220 dan la relación de aspecto) */
  width: min(200px, 100%);
  height: auto;
}

.sl-qr__placeholder {
  display: grid;
  place-items: center;
  width: min(200px, 100%);
  aspect-ratio: 1;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
}

.sl-qr__side {
  display: grid;
  gap: var(--sl-space-3);
  flex: 1 1 260px;
  min-width: 0;
}

.sl-qr__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

.sl-qr__save {
  display: grid;
  gap: var(--sl-space-1);
}

.sl-qr__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-qr__saveRow {
  display: flex;
  gap: var(--sl-space-2);
  flex-wrap: wrap;
}

.sl-qr__input {
  /* size="1" en el atributo: el ancho intrínseco por defecto (20 caracteres)
     era el suelo de todo el panel y crece con la fuente del sistema — en CI
     (Linux) empujaba el panel 18 px más allá de su caja (E11). Aquí el ancho
     lo manda el flex, no la fuente. */
  flex: 1 1 160px;
  width: 100%;
  min-width: 0;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
}

.sl-qr__ok {
  font-size: var(--sl-text-xs);
  color: var(--sl-success);
}

/* --------------------------- impresión --------------------------- */
@media print {
  .sl-qr {
    break-inside: avoid;
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 8px 10px;
  }

  .sl-qr__body {
    gap: 8px;
  }

  .sl-qr__img {
    width: 46mm;
    height: 46mm;
  }

  .sl-qr__placeholder {
    display: none;
  }

  .sl-qr__hint,
  .sl-qr__label {
    color: #333;
  }
}
</style>
