<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faQrcode, faXmark } from '@fortawesome/free-solid-svg-icons'

/**
 * Escáner de QR con la cámara (objetivo obligatorio del autor): abre el
 * flujo de vídeo, decuadra con `jsqr` (puro JS, sin WASM) y devuelve el
 * texto leído. Si no hay cámara o el permiso se niega, se avisa y no se
 * rompe nada: el informe se puede cargar igual a mano o por enlace.
 *
 * `jsqr` se importa bajo demanda: solo quien pulsa «escanear» paga su peso.
 */
const { t } = useI18n({ useScope: 'global' })

const emit = defineEmits<{ scan: [text: string] }>()

const video = ref<HTMLVideoElement>()
const active = ref(false)
const error = ref('')

let stream: MediaStream | null = null
let raf = 0
let canvas: HTMLCanvasElement | null = null

async function start(): Promise<void> {
  error.value = ''
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
    active.value = true
    // El vídeo puede tardar un tick en montarse en el DOM.
    await new Promise((r) => window.setTimeout(r, 0))
    if (!video.value) return
    video.value.srcObject = stream
    await video.value.play()
    loop()
  } catch {
    error.value = t('analysis.scan.denied')
    stop()
  }
}

function loop(): void {
  const el = video.value
  if (!el || !active.value) return
  if (el.readyState === el.HAVE_ENOUGH_DATA) {
    if (!canvas) canvas = document.createElement('canvas')
    canvas.width = el.videoWidth
    canvas.height = el.videoHeight
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
      void import('jsqr').then(({ default: jsQR }) => {
        const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
        if (found && active.value) {
          emit('scan', found.data)
          stop()
        }
      })
    }
  }
  raf = window.requestAnimationFrame(loop)
}

function stop(): void {
  active.value = false
  if (raf) window.cancelAnimationFrame(raf)
  raf = 0
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
  if (video.value) video.value.srcObject = null
}

defineExpose({ stop })
onBeforeUnmount(stop)
</script>

<template>
  <div class="sl-scan no-print">
    <button
      v-if="!active"
      type="button"
      class="sl-btn sl-btn--ghost"
      data-testid="scan-start"
      @click="start"
    >
      <FontAwesomeIcon :icon="faQrcode" aria-hidden="true" />
      {{ t('analysis.scan.start') }}
    </button>

    <div v-else class="sl-scan__view">
      <video ref="video" class="sl-scan__video" playsinline muted />
      <button type="button" class="sl-btn sl-btn--ghost" data-testid="scan-stop" @click="stop">
        <FontAwesomeIcon :icon="faXmark" aria-hidden="true" />
        {{ t('analysis.scan.stop') }}
      </button>
    </div>

    <p v-if="error" class="sl-scan__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.sl-scan {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: start;
}

.sl-scan__view {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: start;
}

.sl-scan__video {
  width: min(100%, 320px);
  aspect-ratio: 4 / 3;
  border-radius: var(--sl-radius-sm);
  background: #000;
  object-fit: cover;
}

.sl-scan__error {
  margin: 0;
  font-size: var(--sl-text-xs);
  color: var(--sl-danger);
}
</style>
