<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCheck,
  faEye,
  faEyeSlash,
  faFilePdf,
  faKey,
  faRightFromBracket,
  faShareNodes,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { faGoogle } from '@fortawesome/free-brands-svg-icons'
import { useSettingsStore } from '@/stores/settings'
import { syncEstado } from '@/services/backend/sync'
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

/** Texto del estado remoto según la fase de sincronización. */
const syncTexto = computed(() => {
  const s = syncEstado.value
  if (s.estado === 'actualizado') return t('backend.syncOk', { when: fechaCorta(s.momento) })
  if (s.estado === 'pendiente') return t('backend.syncPending')
  return t('backend.syncNone')
})

/* -------------- zona privada: maqueta con datos mock (fase 6) -------------- */
type Zona = 'personalizacion' | 'igualacion' | 'analisis' | 'experimentacion'

const ZONAS: readonly Zona[] = ['personalizacion', 'igualacion', 'analisis', 'experimentacion']

/** Ítem guardado de mentira: solo maqueta; la fase 6 lo sustituye. */
type MockItem = { id: string; nombre: string; fecha: string; ts: number; url: string }

const MOCK: Record<Zona, MockItem[]> = {
  personalizacion: [
    {
      id: 'p1',
      nombre: 'Ezone 100 · plomo en la punta',
      fecha: '17 dic 2026, 18:42',
      ts: Date.UTC(2026, 11, 17, 18, 42),
      url: '/personalizacion?d=p1',
    },
    {
      id: 'p2',
      nombre: 'Pure Drive · receta de la Inversa',
      fecha: '16 dic 2026, 21:05',
      ts: Date.UTC(2026, 11, 16, 21, 5),
      url: '/personalizacion?d=p2',
    },
  ],
  igualacion: [
    {
      id: 'i1',
      nombre: 'Set del sábado',
      fecha: '17 dic 2026, 12:10',
      ts: Date.UTC(2026, 11, 17, 12, 10),
      url: '/igualacion?m=i1',
    },
    {
      id: 'i2',
      nombre: 'Set Pro · dos Ezone',
      fecha: '14 dic 2026, 09:30',
      ts: Date.UTC(2026, 11, 14, 9, 30),
      url: '/igualacion?m=i2',
    },
  ],
  analisis: [
    {
      id: 'a1',
      nombre: 'Mi Ezone 100 (2025)',
      fecha: '17 dic 2026, 19:00',
      ts: Date.UTC(2026, 11, 17, 19, 0),
      url: '/analisis?c=a1',
    },
    {
      id: 'a2',
      nombre: 'Comparativa: Ezone vs Pure Drive',
      fecha: '15 dic 2026, 17:44',
      ts: Date.UTC(2026, 11, 15, 17, 44),
      url: '/analisis?c=a2',
    },
    {
      id: 'a3',
      nombre: 'Ficha de la VCORE 98',
      fecha: '12 dic 2026, 11:20',
      ts: Date.UTC(2026, 11, 12, 11, 20),
      url: '/analisis?c=a3',
    },
  ],
  experimentacion: [
    {
      id: 'e1',
      nombre: 'Pesos en 9 y 3 sobre la Ezone',
      fecha: '16 dic 2026, 20:15',
      ts: Date.UTC(2026, 11, 16, 20, 15),
      url: '/experimentacion?c=e1',
    },
    {
      id: 'e2',
      nombre: 'Comparativa A/B · Ezone vs VCORE',
      fecha: '13 dic 2026, 18:00',
      ts: Date.UTC(2026, 11, 13, 18, 0),
      url: '/experimentacion?c=e2',
    },
  ],
}

/** Pestañas: la cuenta y las cuatro listas. */
type Seccion = 'cuenta' | Zona

const SECCIONES: readonly Seccion[] = ['cuenta', ...ZONAS]

/** Opción de la pestaña (empieza en la lista, que es lo importante). */
const seccion = ref<Seccion>('personalizacion')

/** Orden de la lista: más reciente arriba (o por nombre). */
const orden = ref<'fecha' | 'nombre'>('fecha')

/** Fila eliminada en esta visita; se vacía al cambiar de pestaña. */
const eliminados = ref<Set<string>>(new Set())

watch(seccion, () => {
  eliminados.value = new Set()
})

/** Lista viva de la pestaña, ordenada; «Eliminar» quita la fila. */
const zonaItems = computed<MockItem[]>(() => {
  if (seccion.value === 'cuenta') return []
  const items = MOCK[seccion.value].filter((i) => !eliminados.value.has(i.id))
  if (orden.value === 'nombre') return items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return items.sort((a, b) => b.ts - a.ts)
})

/** QR por ítem en cache (miniatura y grande), al estilo de QrPanel. */
const qrs = ref<Record<string, string>>({})

async function pedirQr(items: readonly MockItem[], width: number): Promise<void> {
  const QRCode = await import('qrcode')
  for (const it of items) {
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
  [seccion, authUser],
  () => {
    if (authUser.value && seccion.value !== 'cuenta') void pedirQr(zonaItems.value, 96)
  },
  { immediate: true },
)

/** QR en grande para el modal. */
const qrGrande = ref<string | null>(null)

async function verQrGrande(item: MockItem): Promise<void> {
  await pedirQr([item], 320)
  qrGrande.value = qrs.value[`${item.id}@320`] ?? null
}

function eliminarMock(id: string): void {
  eliminados.value = new Set(eliminados.value).add(id)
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
              <dd class="sl-num">{{ fechaCorta(authUser.metadata?.lastSignInTime) }}</dd>
            </div>
            <div class="sl-account__metaRow">
              <dt>{{ t('backend.dataState') }}</dt>
              <dd>{{ syncTexto }}</dd>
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

        <!-- listados de la zona (maqueta con datos mock, fase 6) -->
        <div v-else class="sl-account__listCard">
          <div class="sl-account__listHead">
            <p class="sl-account__zoneHint">{{ t('backend.zoneHint') }}</p>
            <div class="sl-account__orden" role="group" :aria-label="t('backend.sortLabel')">
              <button
                type="button"
                class="sl-btn"
                :class="orden === 'fecha' ? 'sl-btn--primary' : 'sl-btn--ghost'"
                @click="orden = 'fecha'"
              >
                {{ t('backend.sortFecha') }}
              </button>
              <button
                type="button"
                class="sl-btn"
                :class="orden === 'nombre' ? 'sl-btn--primary' : 'sl-btn--ghost'"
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
                >
                  <FontAwesomeIcon :icon="faEye" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="sl-account__act"
                  :aria-label="t('backend.act.share')"
                  :title="t('backend.act.share')"
                >
                  <FontAwesomeIcon :icon="faShareNodes" aria-hidden="true" />
                </button>
                <button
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
                >
                  <FontAwesomeIcon :icon="faFilePdf" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="sl-account__act sl-account__act--del"
                  :aria-label="`${t('backend.act.delete')}: ${item.nombre}`"
                  :title="t('backend.act.delete')"
                  @click="eliminarMock(item.id)"
                >
                  <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
                </button>
              </span>
            </li>
          </ul>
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
  padding: var(--sl-space-1);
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

.sl-account__orden {
  display: flex;
  gap: var(--sl-space-2);
}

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
