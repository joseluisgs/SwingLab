<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCheck,
  faCircleCheck,
  faCloud,
  faCloudArrowUp,
  faEye,
  faEyeSlash,
  faFilePdf,
  faKey,
  faRightFromBracket,
  faShareNodes,
  faTrash,
  faTriangleExclamation,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { faGoogle } from '@fortawesome/free-brands-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import { syncEstado, conexion } from '@/services/backend/sync'
import {
  authErrorKey,
  authReady,
  authUser,
  changePassword,
  sendResetEmail,
  signInEmail,
  signInGoogle,
  signOutSession,
  signUpEmail,
} from '@/services/backend/auth'
import { backendConfigured } from '@/services/backend/firebase'
import { syncTick } from '@/services/backend/syncEngine'
import { decodeAnalysis } from '@/services/analysis/codec'
import {
  encodeComparison,
  readComparisons as readAnalisisCmp,
  removeComparison,
} from '@/services/analysis/comparison'
import { readSaved as readAnalisis, removeSaved as quitarAnalisis } from '@/services/analysis/store'
import { decodeExperiment } from '@/services/experiment/codec'
import {
  encodeExperimentPair,
  readExperimentPairs,
  removeExperimentPair,
} from '@/services/experiment/comparison'
import {
  readSaved as readExperimentos,
  removeSaved as quitarExperimento,
  type SavedExperiment,
} from '@/services/experiment/store'
import {
  parseMatching,
  readSavedMatching,
  removeSavedMatching,
} from '@/services/matching/matchingStore'
import { encodeMatching } from '@/services/matching/codec'

/**
 * Zona privada (backend · fase 1): entrar, crear cuenta, la contraseña de
 * la web y cerrar sesión. Sin configuración (`VITE_FB_*` ausente) la
 * tarjeta lo dice y el resto de la app sigue viva en local.
 *
 * Todo error de Firebase pasa por `authErrorKey`: en pantalla solo sale
 * un texto traducido, nunca un código crudo.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

type Modo = 'login' | 'signup' | 'reset'

const modo = ref<Modo>('login')
const email = ref('')
const password = ref('')
const nuevaPass = ref('')
const ocupado = ref(false)
const error = ref('')
const ok = ref('')
/** Mostrar la contraseña en claro mientras se escribe. */
const verPass = ref(false)
/** La foto de Google puede fallar (bloqueos): se cae a la inicial. */
const fotoRota = ref(false)
/** El formulario de contraseña está detrás de un botón: nunca se impone. */
const revelarPass = ref(false)

/**
 * ¿La sesión tiene contraseña propia? Solo las cuentas de email — con
 * Google la contraseña es de Google y aquí no se toca (ni se pide nada
 * al entrar).
 */
const tienePassword = computed(() =>
  (authUser.value?.providerData ?? []).some((p) => p.providerId === 'password'),
)

// al cambiar de usuario, la foto vuelve a intentarse y el formulario se cierra
watch(authUser, () => {
  fotoRota.value = false
  revelarPass.value = false
  verPass.value = false
})

function limpiar(): void {
  error.value = ''
  ok.value = ''
}

function irA(m: Modo): void {
  modo.value = m
  limpiar()
}

/** Cierra el formulario de contraseña sin guardar nada. */
function cancelarPass(): void {
  revelarPass.value = false
  nuevaPass.value = ''
  limpiar()
}

async function enviar(): Promise<void> {
  limpiar()
  ocupado.value = true
  try {
    if (modo.value === 'reset') {
      await sendResetEmail(email.value)
      ok.value = t('backend.resetSent')
      modo.value = 'login'
      return
    }
    if (modo.value === 'signup') await signUpEmail(email.value, password.value)
    else await signInEmail(email.value, password.value)
    password.value = ''
    verPass.value = false
  } catch (e) {
    error.value = t(authErrorKey(e))
  } finally {
    ocupado.value = false
  }
}

async function google(): Promise<void> {
  limpiar()
  ocupado.value = true
  try {
    await signInGoogle()
  } catch (e) {
    error.value = t(authErrorKey(e))
  } finally {
    ocupado.value = false
  }
}

async function cambiarPassword(): Promise<void> {
  limpiar()
  ocupado.value = true
  try {
    await changePassword(nuevaPass.value)
    nuevaPass.value = ''
    revelarPass.value = false
    ok.value = t('backend.passChanged')
  } catch (e) {
    error.value = t(authErrorKey(e))
  } finally {
    ocupado.value = false
  }
}

async function salir(): Promise<void> {
  limpiar()
  try {
    await signOutSession()
  } catch (e) {
    error.value = t(authErrorKey(e))
  }
}

/** Iniciales para el avatar sin foto: el nombre de Google o el correo. */
const inicial = computed(() => {
  const origen = authUser.value?.displayName ?? authUser.value?.email ?? '?'
  return origen.trim().charAt(0).toUpperCase()
})

/** Fecha legible en el idioma de la app (con hora, como las listas). */
function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat(settings.locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/**
 * Guardados que hay AHORA en este dispositivo (las cinco listas). Se
 * cuentan con los MISMOS lectores validados que usan las secciones, así
 * que el número que sale aquí es exactamente lo que aparece allí: si un
 * payload es de un formato viejo y la vista lo descarta, este contador
 * también lo descarta (antes contaba crudos y decía «hay cosas» con las
 * secciones vacías).
 */
const localTotal = computed(() => {
  if (!authUser.value) return 0
  return (
    readAnalisis().length +
    readAnalisisCmp().length +
    readExperimentos().length +
    readExperimentPairs().length +
    readSavedMatching().length
  )
})

/**
 * Texto, icono y color del estado de la nube, todo en una pieza para que
 * no se pueda desincronizar el glifo del texto. Se lee de un vistazo.
 */
const syncVista = computed(() => {
  // sin red no se puede comprobar nada: no se dice ni «actualizados» ni
  // «sin datos», que serían mentiras
  if (conexion.value === 'offline') {
    return { texto: t('backend.syncOffline'), icon: faTriangleExclamation, clase: 'is-warn' }
  }
  const s = syncEstado.value
  if (s.estado === 'actualizado') {
    return {
      texto: t('backend.syncOk', { when: fechaCorta(s.momento) }),
      icon: faCircleCheck,
      clase: 'is-ok',
    }
  }
  if (s.estado === 'pendiente') {
    return { texto: t('backend.syncPending'), icon: faCloudArrowUp, clase: 'is-warn' }
  }
  // «sin datos» con cosas en el dispositivo = aún no ha subido nada
  if (localTotal.value > 0) {
    return {
      texto: t('backend.syncLocalN', { n: localTotal.value }),
      icon: faCloudArrowUp,
      clase: 'is-warn',
    }
  }
  return { texto: t('backend.syncNone'), icon: faCloud, clase: 'is-mute' }
})

/* -------------- zona privada: maqueta con datos mock (fase 6) -------------- */
type Zona = 'personalizacion' | 'igualacion' | 'analisis' | 'experimentacion'

const ZONAS: readonly Zona[] = ['personalizacion', 'igualacion', 'analisis', 'experimentacion']

/** Ítem real de la zona: lo que hay en este dispositivo (y en la nube). */
type ZonaItem = {
  id: string
  nombre: string
  fecha: string
  ts: number
  /** Enlace que abre el artículo (QR y «Ver»). Cadena vacía = no abre. */
  url: string
  /** Borra el artículo: local y nube a la vez (los stores ya hacen ambas). */
  borrar: () => void
}

/** Pestañas: la cuenta y las cuatro listas. */
type Seccion = 'cuenta' | Zona

const SECCIONES: readonly Seccion[] = ['cuenta', ...ZONAS]

/** Opción de la pestaña (empieza en la lista, que es lo importante). */
const seccion = ref<Seccion>('personalizacion')

/** Orden de la lista: más reciente arriba (o por nombre). */
const orden = ref<'fecha' | 'nombre'>('fecha')

/** Contador local: se sube al borrar para repintar la lista al momento. */
const listaTick = ref(0)

/** Fecha en pantalla y timestamp para ordenar, desde el `at` ISO. */
function fechaYTs(iso: string): { fecha: string; ts: number } {
  return { fecha: fechaCorta(iso), ts: Date.parse(iso) || 0 }
}

/** Enlace de una comparativa de análisis (`?c=`) desde sus dos lados. */
function urlComparativa(a: string, b: string): string {
  const da = decodeAnalysis(a)
  const db = decodeAnalysis(b)
  if (!da || !db) return ''
  return `/analisis?c=${encodeComparison({ a: da, b: db })}`
}

/** Enlace de una pareja de experimentos (`?c=`) desde sus dos payloads. */
function urlPareja(a: string | null, b: string | null): string {
  const da = a ? decodeExperiment(a) : null
  const db = b ? decodeExperiment(b) : null
  if (!da && !db) return ''
  return `/experimentacion?c=${encodeExperimentPair({ a: da, b: db })}`
}

/**
 * Enlace de una igualación (`?m=`): el guardado vive como JSON crudo,
 * pero la URL lleva el payload empaquetado que el codec sabe abrir.
 */
function urlIgualacion(payload: string): string {
  const snap = parseMatching(payload)
  return snap ? `/igualacion?m=${encodeMatching(snap)}` : ''
}

/**
 * Listas REALES de cada pestaña (fase 6): los mismos lectores validados
 * que usan las vistas, así lo que se ve aquí es exactamente lo que hay —
 * lo que no se puede abrir no se enseña ni se cuenta.
 */
function porSeccion(z: Zona): ZonaItem[] {
  const experimento = (i: SavedExperiment): ZonaItem => ({
    id: i.id,
    nombre: i.name,
    ...fechaYTs(i.at),
    url:
      i.origin === 'personalizacion'
        ? `/personalizacion?e=${i.payload}`
        : `/experimentacion?e=${i.payload}`,
    borrar: () => {
      quitarExperimento(i.id)
      listaTick.value += 1
    },
  })

  if (z === 'personalizacion') {
    return readExperimentos()
      .filter((i) => i.origin === 'personalizacion')
      .map(experimento)
  }
  if (z === 'experimentacion') {
    const pares: ZonaItem[] = readExperimentPairs().map((i) => ({
      id: i.id,
      nombre: i.name,
      ...fechaYTs(i.at),
      url: urlPareja(i.a, i.b),
      borrar: () => {
        removeExperimentPair(i.id)
        listaTick.value += 1
      },
    }))
    return [
      ...readExperimentos()
        .filter((i) => i.origin !== 'personalizacion')
        .map(experimento),
      ...pares,
    ]
  }
  if (z === 'igualacion') {
    return readSavedMatching().map((i) => ({
      id: i.id,
      nombre: i.name,
      ...fechaYTs(i.at),
      url: urlIgualacion(i.payload),
      borrar: () => {
        removeSavedMatching(i.id)
        listaTick.value += 1
      },
    }))
  }
  const fichas: ZonaItem[] = readAnalisis().map((i) => ({
    id: i.id,
    nombre: i.name,
    ...fechaYTs(i.at),
    url: `/analisis?d=${i.payload}`,
    borrar: () => {
      quitarAnalisis(i.id)
      listaTick.value += 1
    },
  }))
  const comparativas: ZonaItem[] = readAnalisisCmp().map((i) => ({
    id: i.id,
    nombre: i.name,
    ...fechaYTs(i.at),
    url: urlComparativa(i.a ?? '', i.b ?? ''),
    borrar: () => {
      removeComparison(i.id)
      listaTick.value += 1
    },
  }))
  return [...fichas, ...comparativas]
}

/** Lista viva de la pestaña, ordenada; «Eliminar» borra de verdad. */
const zonaItems = computed<ZonaItem[]>(() => {
  void syncTick.value
  void listaTick.value
  if (seccion.value === 'cuenta') return []
  const items = porSeccion(seccion.value)
  if (orden.value === 'nombre') return items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return items.sort((a, b) => b.ts - a.ts)
})

/** QR por ítem en cache (miniatura y grande), al estilo de QrPanel. */
const qrs = ref<Record<string, string>>({})

async function pedirQr(items: readonly ZonaItem[], width: number): Promise<void> {
  const QRCode = await import('qrcode')
  for (const it of items) {
    if (!it.url) continue
    const key = `${it.id}@${width}`
    if (!qrs.value[key]) {
      const absoluto = new URL(it.url, window.location.origin).href
      qrs.value = {
        ...qrs.value,
        [key]: await QRCode.toDataURL(absoluto, { width, margin: 1 }),
      }
    }
  }
}

watch(
  [seccion, authUser, listaTick, syncTick],
  () => {
    if (authUser.value && seccion.value !== 'cuenta') void pedirQr(zonaItems.value, 96)
  },
  { immediate: true },
)

/** QR en grande para el modal. */
const qrGrande = ref<string | null>(null)

async function verQrGrande(item: ZonaItem): Promise<void> {
  if (!item.url) return
  await pedirQr([item], 320)
  qrGrande.value = qrs.value[`${item.id}@320`] ?? null
}

/* ----------------------- acciones de cada fila ----------------------- */

const router = useRouter()

/** Id de la fila cuyo enlace se acaba de copiar (para el tick de éxito). */
const compartidoId = ref('')

/** «Ver»: abre el artículo en su pantalla, con su URL de QR incluida. */
function verItem(item: ZonaItem): void {
  if (!item.url) return
  void router.push(item.url)
}

/**
 * «Compartir»: la ventana nativa del móvil o, si no la hay, copiar el
 * enlace al portapapeles y enseñar un tick dos segundos.
 */
async function compartirItem(item: ZonaItem): Promise<void> {
  if (!item.url) return
  const absoluto = new URL(item.url, window.location.origin).href
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: document.title, url: absoluto })
      return
    } catch {
      // cancelado o sin sitio donde compartir: seguimos con copiar
    }
  }
  try {
    await navigator.clipboard.writeText(absoluto)
    compartidoId.value = item.id
    window.setTimeout(() => {
      if (compartidoId.value === item.id) compartidoId.value = ''
    }, 2000)
  } catch {
    // sin permiso de portapapeles: el botón no hace nada, sin gritos
  }
}

/**
 * «PDF»: navega al informe (la misma URL que «Ver») con `imprimir=1`.
 * App.vue ve el parámetro, espera a que la vista lo pinte y dispara la
 * impresión — el informe real, no la lista de la cuenta.
 */
function imprimir(item: ZonaItem): void {
  if (!item.url) return
  const sep = item.url.includes('?') ? '&' : '?'
  void router.push(`${item.url}${sep}imprimir=1`)
}
</script>

<template>
  <section class="sl-account sl-container sl-rise">
    <div v-if="!authUser" class="sl-account__panel">
      <header class="sl-account__brand">
        <h1 class="sl-account__title">{{ t('backend.title') }}</h1>
        <p class="sl-account__sub">{{ t('backend.lead') }}</p>
        <p class="sl-account__perk">
          <FontAwesomeIcon :icon="faCheck" aria-hidden="true" />
          {{ t('backend.perkOffline') }}
        </p>
      </header>

      <!-- sin configurar: la app vive en local como hasta hoy -->
      <div v-if="!backendConfigured()" class="sl-account__card" role="status">
        <p class="sl-account__note">{{ t('backend.notConfigured') }}</p>
      </div>

      <!-- Firebase aún no ha dicho nada: sin parpadeos de login -->
      <div v-else-if="!authReady" class="sl-account__card" role="status">
        <p class="sl-account__note">{{ t('backend.loading') }}</p>
      </div>

      <!-- entrar / crear cuenta / recuperar contraseña -->
      <div v-else class="sl-account__card">
        <div class="sl-account__modes">
          <div class="sl-tablist" role="tablist" :aria-label="t('backend.title')">
            <button
              type="button"
              class="sl-tab"
              :class="{ 'is-active': modo === 'login' }"
              role="tab"
              :aria-selected="modo === 'login'"
              @click="irA('login')"
            >
              {{ t('backend.login') }}
            </button>
            <button
              type="button"
              class="sl-tab"
              :class="{ 'is-active': modo === 'signup' }"
              role="tab"
              :aria-selected="modo === 'signup'"
              @click="irA('signup')"
            >
              {{ t('backend.signup') }}
            </button>
          </div>
        </div>

        <form class="sl-account__form" @submit.prevent="enviar">
          <label class="sl-account__field">
            <span class="sl-account__label">{{ t('backend.email') }}</span>
            <input
              v-model="email"
              class="sl-account__input"
              type="email"
              autocomplete="email"
              :placeholder="t('backend.emailPh')"
              required
            />
          </label>

          <label v-if="modo !== 'reset'" class="sl-account__field">
            <span class="sl-account__label">{{ t('backend.password') }}</span>
            <span class="sl-account__control">
              <input
                v-model="password"
                class="sl-account__input sl-account__input--eye"
                :type="verPass ? 'text' : 'password'"
                :autocomplete="modo === 'signup' ? 'new-password' : 'current-password'"
                required
              />
              <button
                type="button"
                class="sl-account__eye"
                :aria-label="verPass ? t('backend.hidePass') : t('backend.showPass')"
                @click="verPass = !verPass"
              >
                <FontAwesomeIcon :icon="verPass ? faEyeSlash : faEye" aria-hidden="true" />
              </button>
            </span>
          </label>

          <p v-if="ok" class="sl-account__alert sl-account__alert--ok" role="status">{{ ok }}</p>
          <p v-if="error" class="sl-account__alert sl-account__alert--err" role="alert">
            {{ error }}
          </p>

          <button
            type="submit"
            class="sl-btn sl-btn--primary sl-account__submit"
            :disabled="ocupado"
          >
            {{
              modo === 'login'
                ? t('backend.enter')
                : modo === 'signup'
                  ? t('backend.create')
                  : t('backend.resetSend')
            }}
          </button>

          <template v-if="modo !== 'reset'">
            <div class="sl-account__divider" aria-hidden="true">
              <span>{{ t('backend.or') }}</span>
            </div>
            <button
              type="button"
              class="sl-btn sl-account__google"
              :disabled="ocupado"
              @click="google"
            >
              <FontAwesomeIcon :icon="faGoogle" aria-hidden="true" />
              {{ t('backend.google') }}
            </button>
          </template>

          <button
            v-if="modo === 'login'"
            type="button"
            class="sl-account__link"
            @click="irA('reset')"
          >
            {{ t('backend.forgot') }}
          </button>
          <button v-else type="button" class="sl-account__link" @click="irA('login')">
            {{ t('backend.back') }}
          </button>
        </form>
      </div>
    </div>

    <!-- con sesión: una columna con menú lateral (17/12/2026: en
         pantallas grandes la lista empezaba muy abajo y los datos de la
         cuenta se veían por todos lados) -->
    <template v-else>
      <h1 class="sl-account__h1">{{ t('backend.title') }}</h1>
      <div class="sl-account__tabs">
        <div class="sl-tablist" role="tablist" :aria-label="t('backend.title')">
          <button
            v-for="s in SECCIONES"
            :key="s"
            type="button"
            class="sl-tab"
            :class="{ 'is-active': seccion === s }"
            role="tab"
            :aria-selected="seccion === s"
            @click="seccion = s"
          >
            {{ s === 'cuenta' ? t('backend.title') : t(`nav.${s}`) }}
          </button>
        </div>
      </div>

      <div class="sl-account__pane">
        <!-- los datos de la cuenta viven SOLO en esta opción -->
        <div v-if="seccion === 'cuenta'" class="sl-account__card">
          <div class="sl-account__identity">
            <img
              v-if="authUser.photoURL && !fotoRota"
              class="sl-account__avatar"
              :src="authUser.photoURL"
              alt=""
              referrerpolicy="no-referrer"
              @error="fotoRota = true"
            />
            <span v-else class="sl-account__avatar sl-account__avatar--init" aria-hidden="true">
              {{ inicial }}
            </span>
            <span class="sl-account__who">
              <strong v-if="authUser.displayName" class="sl-account__name">
                {{ authUser.displayName }}
              </strong>
              <span class="sl-account__email">{{ authUser.email }}</span>
            </span>
          </div>

          <!-- último acceso y estado de la nube (la fase 4 lo pone en vivo) -->
          <dl class="sl-account__meta">
            <div class="sl-account__metaRow">
              <dt>{{ t('backend.lastAccess') }}</dt>
              <dd>{{ fechaCorta(authUser.metadata?.lastSignInTime) }}</dd>
            </div>
            <div class="sl-account__metaRow">
              <dt>{{ t('backend.dataState') }}</dt>
              <dd class="sl-account__sync">
                <span class="sl-account__syncIco" :class="syncVista.clase">
                  <FontAwesomeIcon :icon="syncVista.icon" aria-hidden="true" />
                </span>
                <span>{{ syncVista.texto }}</span>
              </dd>
            </div>
          </dl>

          <div class="sl-account__stack">
            <button
              v-if="!revelarPass"
              type="button"
              class="sl-btn sl-btn--ghost sl-account__full"
              @click="revelarPass = true"
            >
              <FontAwesomeIcon :icon="faKey" aria-hidden="true" />
              {{ tienePassword ? t('backend.changePass') : t('backend.addPass') }}
            </button>

            <div v-if="revelarPass" class="sl-account__block">
              <p class="sl-account__note">{{ t('backend.passHint') }}</p>
              <label class="sl-account__field">
                <span class="sl-account__label">{{ t('backend.newPassword') }}</span>
                <span class="sl-account__control">
                  <input
                    v-model="nuevaPass"
                    class="sl-account__input sl-account__input--eye"
                    :type="verPass ? 'text' : 'password'"
                    autocomplete="new-password"
                    :placeholder="t('backend.passPh')"
                  />
                  <button
                    type="button"
                    class="sl-account__eye"
                    :aria-label="verPass ? t('backend.hidePass') : t('backend.showPass')"
                    @click="verPass = !verPass"
                  >
                    <FontAwesomeIcon :icon="verPass ? faEyeSlash : faEye" aria-hidden="true" />
                  </button>
                </span>
              </label>
              <div class="sl-account__row">
                <button
                  type="button"
                  class="sl-btn sl-btn--primary"
                  :disabled="ocupado || nuevaPass.length < 6"
                  @click="cambiarPassword"
                >
                  {{ tienePassword ? t('backend.changePass') : t('backend.addPass') }}
                </button>
                <button type="button" class="sl-btn sl-btn--ghost" @click="cancelarPass">
                  {{ t('common.cancel') }}
                </button>
              </div>
            </div>

            <button type="button" class="sl-btn sl-btn--ghost sl-account__full" @click="salir">
              <FontAwesomeIcon :icon="faRightFromBracket" aria-hidden="true" />
              {{ t('backend.logout') }}
            </button>
          </div>

          <p v-if="ok" class="sl-account__alert sl-account__alert--ok" role="status">{{ ok }}</p>
          <p v-if="error" class="sl-account__alert sl-account__alert--err" role="alert">
            {{ error }}
          </p>
        </div>

        <!-- listados de la zona (datos reales del dispositivo y de la nube) -->
        <div v-else class="sl-account__listCard">
          <div class="sl-account__listHead">
            <p class="sl-account__zoneHint">{{ t('backend.zoneHint') }}</p>
            <!-- sin nada guardado no hay qué ordenar: los botones sobran.
                 Mismo estilo de pestañas que el resto de la app
                 (.sl-tablist / .sl-tab de lab.css, como Configuración) -->
            <div
              v-if="zonaItems.length > 0"
              class="sl-account__orden sl-tablist"
              role="group"
              :aria-label="t('backend.sortLabel')"
            >
              <button
                type="button"
                class="sl-tab"
                :class="{ 'is-active': orden === 'fecha' }"
                :aria-pressed="orden === 'fecha'"
                @click="orden = 'fecha'"
              >
                {{ t('backend.sortFecha') }}
              </button>
              <button
                type="button"
                class="sl-tab"
                :class="{ 'is-active': orden === 'nombre' }"
                :aria-pressed="orden === 'nombre'"
                @click="orden = 'nombre'"
              >
                {{ t('backend.sortNombre') }}
              </button>
            </div>
          </div>
          <ul class="sl-account__list">
            <li v-for="item in zonaItems" :key="item.id" class="sl-account__item">
              <span class="sl-account__itemName">{{ item.nombre }}</span>
              <span class="sl-account__itemDate sl-num">{{ item.fecha }}</span>
              <span class="sl-account__itemActions">
                <button
                  type="button"
                  class="sl-account__act"
                  :aria-label="t('backend.act.view')"
                  :title="t('backend.act.view')"
                  :disabled="!item.url"
                  @click="verItem(item)"
                >
                  <FontAwesomeIcon :icon="faEye" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="sl-account__act"
                  :aria-label="
                    compartidoId === item.id ? t('backend.act.copied') : t('backend.act.share')
                  "
                  :title="
                    compartidoId === item.id ? t('backend.act.copied') : t('backend.act.share')
                  "
                  :disabled="!item.url"
                  @click="compartirItem(item)"
                >
                  <FontAwesomeIcon
                    :icon="compartidoId === item.id ? faCheck : faShareNodes"
                    aria-hidden="true"
                  />
                </button>
                <button
                  v-if="item.url"
                  type="button"
                  class="sl-account__act sl-account__act--qr"
                  :aria-label="t('backend.act.qr')"
                  :title="t('backend.act.qr')"
                  @click="verQrGrande(item)"
                >
                  <img
                    v-if="qrs[`${item.id}@96`]"
                    :src="qrs[`${item.id}@96`]"
                    alt=""
                    width="36"
                    height="36"
                  />
                </button>
                <button
                  type="button"
                  class="sl-account__act"
                  :aria-label="t('backend.act.pdf')"
                  :title="t('backend.act.pdf')"
                  :disabled="!item.url"
                  @click="imprimir(item)"
                >
                  <FontAwesomeIcon :icon="faFilePdf" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="sl-account__act sl-account__act--del"
                  :aria-label="`${t('backend.act.delete')}: ${item.nombre}`"
                  :title="t('backend.act.delete')"
                  @click="item.borrar"
                >
                  <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
                </button>
              </span>
            </li>
          </ul>

          <p v-if="zonaItems.length === 0" class="sl-account__empty" role="status">
            {{ t('backend.zoneEmpty') }}
          </p>
        </div>
      </div>
    </template>

    <!-- QR en grande: al pulsar la miniatura -->
    <Teleport to="body">
      <div v-if="qrGrande" class="sl-account__overlay" @click.self="qrGrande = null">
        <div class="sl-account__qrBox" role="dialog" :aria-label="t('backend.act.qr')">
          <img :src="qrGrande" alt="" />
          <button
            type="button"
            class="sl-account__qrClose"
            :aria-label="t('common.close')"
            @click="qrGrande = null"
          >
            <FontAwesomeIcon :icon="faXmark" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
/* Vertical corta: en un portátil de ~800 px de alto la tarjeta entera
   (hasta «He olvidado la contraseña») tiene que caber sin hacer scroll
   (petición del autor, 17/12/2026: «se corta por abajo»). */
.sl-account {
  display: grid;
  justify-items: center;
  padding-block: var(--sl-space-4);
}

/* Panel centrado: la columna única de toda la pantalla */
.sl-account__panel {
  display: grid;
  gap: var(--sl-space-4);
  width: min(100%, 420px);
}

.sl-account__brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--sl-space-2);
  text-align: center;
}

.sl-account__title {
  margin: 0;
}

.sl-account__sub {
  flex: 1 0 100%;
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* «Funciona sin conexión»: el segundo punto bajo la entradilla */
.sl-account__perk {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--sl-space-2);
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-success, #2f7d4f);
}

.sl-account__card {
  display: grid;
  gap: var(--sl-space-3);
  width: 100%;
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-elv);
}

/* Entrar / Crear cuenta: la misma píldora que el resto de la app */
.sl-account__modes {
  display: flex;
  justify-content: center;
}

.sl-account__form,
.sl-account__stack {
  display: grid;
  gap: var(--sl-space-3);
  width: 100%;
}

.sl-account__field {
  display: grid;
  gap: var(--sl-space-1);
  min-width: 0;
}

.sl-account__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* El ojo de mostrar/ocultar va dentro del campo, a la derecha */
.sl-account__control {
  position: relative;
  display: block;
}

.sl-account__input {
  width: 100%;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
}

.sl-account__input--eye {
  padding-right: 46px;
}

.sl-account__eye {
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  place-items: center;
  width: 46px;
  height: 100%;
  border: 0;
  background: none;
  color: var(--sl-text-mute);
  cursor: pointer;
}

.sl-account__eye:hover {
  color: var(--sl-text);
}

.sl-account__submit,
.sl-account__google,
.sl-account__full {
  width: 100%;
  justify-content: center;
}

/* Separador «o» entre el correo y Google */
.sl-account__divider {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  color: var(--sl-text-subtle);
  font-size: var(--sl-text-sm);
}

.sl-account__divider::before,
.sl-account__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--sl-divider);
}

.sl-account__link {
  justify-self: center;
  /* objetivo táctil de44 px (auditoría UX18/12/2026: medía30 px) */
  display: inline-flex;
  align-items: center;
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 0;
  background: none;
  color: var(--sl-accent);
  font-size: var(--sl-text-sm);
  text-decoration: underline;
  cursor: pointer;
}

.sl-account__identity {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  min-width: 0;
}

.sl-account__avatar {
  width: 52px;
  height: 52px;
  flex: 0 0 auto;
  border-radius: 50%;
  object-fit: cover;
}

.sl-account__avatar--init {
  display: inline-grid;
  place-items: center;
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
}

.sl-account__who {
  display: grid;
  min-width: 0;
}

.sl-account__name {
  font-weight: var(--sl-weight-bold);
  overflow-wrap: anywhere;
}

.sl-account__email {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
  overflow-wrap: anywhere;
}

.sl-account__stack {
  gap: var(--sl-space-2);
}

/* Último acceso + estado de los datos en la nube */
.sl-account__meta {
  display: grid;
  gap: var(--sl-space-2);
  width: 100%;
  margin: 0;
  padding-top: var(--sl-space-3);
  border-top: 1px dashed var(--sl-border);
  font-size: var(--sl-text-sm);
}

.sl-account__metaRow {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sl-space-2);
}

.sl-account__metaRow dt {
  color: var(--sl-text-mute);
}

.sl-account__metaRow dd {
  margin: 0;
  text-align: right;
  overflow-wrap: anywhere;
}

/* Icono del estado de la nube: color solo en el glifo, el texto se queda
   en el color de siempre (así el estado se lee pero no grita) */
.sl-account__sync {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
}

.sl-account__syncIco {
  display: inline-flex;
  flex: none;
}

.sl-account__syncIco.is-ok {
  color: var(--sl-success);
}

.sl-account__syncIco.is-warn {
  color: var(--sl-warning);
}

.sl-account__syncIco.is-mute {
  color: var(--sl-text-mute);
}

.sl-account__block {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-3);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
}

.sl-account__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

.sl-account__note {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Avisos con caja: error en rojo, éxito en verde (nada de texto suelto) */
.sl-account__alert {
  margin: 0;
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid;
  border-radius: var(--sl-radius-sm);
  font-size: var(--sl-text-sm);
}

.sl-account__alert--err {
  border-color: var(--sl-danger);
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}

.sl-account__alert--ok {
  border-color: var(--sl-success);
  background: var(--sl-success-bg);
  color: var(--sl-success);
}

/* ===== zona privada: pestañas + una columna de ancho fijo ===== */
.sl-account__h1 {
  margin: 0 0 var(--sl-space-4);
}

/* la píldora centrada, igual que en Configuración y Aprendizaje */
.sl-account__tabs {
  display: flex;
  justify-content: center;
  width: min(100%, 960px);
  /* aire entre las pestañas y el contenido (petición del autor) */
  margin-bottom: var(--sl-space-3);
}

.sl-account__pane {
  display: grid;
  gap: var(--sl-space-4);
  align-content: start;
  width: min(100%, 960px);
  min-width: 0;
}

.sl-account__listCard {
  display: grid;
  gap: var(--sl-space-3);
}

/* pista de la lista + orden por fecha o por nombre */
.sl-account__listHead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sl-space-2);
}

/* El orden usa la píldora de pestañas de lab.css (clase .sl-tablist);
   aquí no hace falta nada más. */

.sl-account__zoneHint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-account__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-account__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-2) var(--sl-space-3);
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
}

.sl-account__itemName {
  flex: 1 1 auto;
  min-width: 0;
  font-weight: var(--sl-weight-medium);
  overflow-wrap: anywhere;
}

.sl-account__itemDate {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-subtle);
}

.sl-account__itemActions {
  display: flex;
  align-items: center;
  gap: var(--sl-space-1);
  margin-left: auto;
}

/* Los cinco iconos de la fila: mismos36 px que la papelera de SavedList */
.sl-account__act {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  color: var(--sl-text-mute);
  font-size: var(--sl-text-base);
  line-height: 1;
  cursor: pointer;
}

.sl-account__act:hover {
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
}

.sl-account__act--del:hover {
  background: var(--sl-danger-bg);
  color: var(--sl-danger);
}

.sl-account__act--qr {
  padding: 0;
  overflow: hidden;
}

.sl-account__act--qr img {
  display: block;
  width: 36px;
  height: 36px;
}

/* Modal del QR en grande (mismo patrón que el visor de fotos) */
.sl-account__overlay {
  position: fixed;
  inset: 0;
  z-index: var(--sl-z-modal, 300);
  display: grid;
  place-items: center;
  padding: var(--sl-space-4);
  background: #000000a6;
}

.sl-account__qrBox {
  position: relative;
  display: grid;
  place-items: center;
  padding: var(--sl-space-4);
  border-radius: var(--sl-radius-lg);
  background: #fff;
}

.sl-account__qrBox img {
  width: min(70vw, 320px);
  height: auto;
}

.sl-account__qrClose {
  position: absolute;
  top: 8px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #333;
  cursor: pointer;
}
</style>
