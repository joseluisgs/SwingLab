<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import {
  backupCounts,
  createBackup,
  downloadBackup,
  parseBackup,
  restoreBackup,
  type BackupFile,
} from '@/services/backup'
import { borrarTodo } from '@/services/wipe'
import { authErrorKey } from '@/services/backend/auth'
import {
  calibrate,
  clearCalibration,
  readCalibration,
  writeCalibration,
  type CalMeasure,
  type CalRow,
  type CalTest,
  type CalWarning,
} from '@/services/calibration'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const racquets = useRacquetsStore()

const THEMES: ThemeMode[] = ['light', 'dark']

/**
 * Pestañas de la vista (petición del autor, 13/12/2026): así no queda todo
 * apilado en una sola vista — tema e idioma en «General», unidades y balance
 * en «Unidades», el catálogo en «Fuentes de datos», la calibración de la
 * máquina en «Calibración» (tarea 5, 17/12/2026) y la copia de seguridad
 * en «Copia de seguridad» (14/12/2026).
 */
type SettingsTab = 'general' | 'unidades' | 'fuentes' | 'calibracion' | 'backup'
const TABS: SettingsTab[] = ['general', 'unidades', 'fuentes', 'calibracion', 'backup']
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

/**
 * Distancia del aviso al suelo del viewport.
 *
 * Con `bottom` fijo el toast caía **encima del pie de página** cuando la
 * vista estaba bajada hasta el final: como el pie es del mismo tono claro,
 * el aviso se fundía con él y no se apreciaba nada (bug del autor,
 * 18/12/2026). Se mide lo del pie que se ve por abajo y se le suma, de
 * modo que el toast queda siempre por encima — o a su sitio normal si el
 * pie no está en pantalla.
 */
const toastBottom = ref(`var(--sl-space-6)`)

function medirToastBottom(): void {
  let visible = 0
  const pie = document.querySelector('.sl-footer')
  if (pie) {
    const r = pie.getBoundingClientRect()
    visible = Math.max(0, Math.round(window.innerHeight - r.top))
  }
  toastBottom.value = `calc(var(--sl-space-6) + ${visible}px)`
}

/** El pie puede moverse (scroll, redimensionado) mientras el aviso vive. */
function vigilarToast(): void {
  medirToastBottom()
  window.addEventListener('scroll', medirToastBottom, { passive: true })
  window.addEventListener('resize', medirToastBottom)
}

function dejarDeVigilarToast(): void {
  window.removeEventListener('scroll', medirToastBottom)
  window.removeEventListener('resize', medirToastBottom)
}

function mostrarAviso(ok: boolean, texto: string): void {
  if (avisoTimer) clearTimeout(avisoTimer)
  dejarDeVigilarToast()
  aviso.value = { ok, texto }
  vigilarToast()
  avisoTimer = setTimeout(() => {
    aviso.value = null
    dejarDeVigilarToast()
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

/* ------------------------ copia de seguridad ------------------------ */

/** Copia ya validada, esperando el permiso del autor para sobreescribir. */
const pendiente = ref<BackupFile | null>(null)

/** Descarga TODO lo de este navegador en un único JSON, con aviso. */
function descargarCopia(): void {
  void createBackup().then((b) => {
    downloadBackup(b)
    const { local, idb } = backupCounts(b)
    mostrarAviso(true, t('settings.backup.exported', { local, idb }))
  })
}

/**
 * Lee el fichero elegido y **comprueba su integridad antes de tocar nada**:
 * si no es una copia válida de SwingLab, ni se entra en el paso de permiso.
 */
async function onCopia(evt: Event): Promise<void> {
  const input = evt.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // así se puede volver a elegir el mismo fichero
  if (!file) return
  try {
    const parsed = parseBackup(await file.text())
    if (!parsed) {
      mostrarAviso(false, t('settings.backup.invalid'))
      return
    }
    const { local, idb } = backupCounts(parsed)
    if (local === 0 && idb === 0) {
      mostrarAviso(false, t('settings.backup.empty'))
      return
    }
    pendiente.value = parsed
  } catch {
    mostrarAviso(false, t('settings.backup.invalid'))
  }
}

/** Sobrescribe lo de este navegador con lo del fichero (tras el permiso). */
async function restaurar(): Promise<void> {
  if (!pendiente.value) return
  try {
    await restoreBackup(pendiente.value)
    const { local, idb } = backupCounts(pendiente.value)
    mostrarAviso(true, t('settings.backup.ok', { local, idb }))
    // el aviso se ve un momento antes de recargar: así se sabe que ha ido
    // bien (los stores ya están en memoria y recargar es la forma limpia
    // de que todo el mundo vuelva a leer lo que acaba de llegar)
    setTimeout(() => window.location.reload(), 1600)
  } catch {
    pendiente.value = null
    mostrarAviso(false, t('settings.backup.fail'))
  }
}

function cancelarRestaurar(): void {
  pendiente.value = null
}

/* ---------------------------- borrar todo ---------------------------- */

/**
 * «Borrar todo lo de este navegador»: dos pasos.
 *
 * El primer botón solo abre la confirmación; el segundo ejecuta. Si la
 * nube falla, **no se toca lo local** (nada se pierde a medias) y se
 * cuenta el motivo en el aviso. Al terminar se recarga la pantalla, para
 * que todas las listas vuelvan a leer lo que acaba de quedar vacío.
 */
const wipePaso = ref(0)
const wipeBorrando = ref(false)

async function borrarTodoAhora(): Promise<void> {
  if (wipeBorrando.value) return
  wipeBorrando.value = true
  try {
    const r = await borrarTodo()
    wipePaso.value = 0
    mostrarAviso(true, t('settings.backup.wipeOk', { local: r.local, nube: r.nube }))
    setTimeout(() => window.location.reload(), 1600)
  } catch (e) {
    wipePaso.value = 0
    mostrarAviso(false, t('settings.backup.wipeFail', { msg: t(authErrorKey(e)) }))
  } finally {
    wipeBorrando.value = false
  }
}

/** Qué hay AHORA en este navegador: para el aviso antes de pisar nada. */
const currentCounts = ref({ local: 0, idb: 0 })

async function refreshCurrentCounts(): Promise<void> {
  currentCounts.value = backupCounts(await createBackup())
}

// el catálogo solo se pide al abrir su pestaña (las vistas de cálculo ya lo
// piden ellas solas al montar)
watch(
  tab,
  (value) => {
    if (value === 'fuentes') void racquets.ensureCatalog()
    if (value === 'backup') void refreshCurrentCounts()
    if (value === 'calibracion') {
      // lo que se haya cambiado desde las vistas se refleja al entrar
      const g = readCalibration()
      calAplicar.value = g?.enabled ?? false
      calResultado.value = g?.data ? calibrate(g.data.tests) : null
    }
  },
  { immediate: true },
)

/* --------------------- calibración de la máquina ---------------------- */

/** Medida en los inputs (texto; se parsea al guardar). */
type Medida = { weightG: string; balanceCm: string; sw: string; tw: string }
const vacia = (): Medida => ({ weightG: '', balanceCm: '', sw: '', tw: '' })

const cal = reactive({
  lengthCm: '68.5',
  tieneTw: false,
  antes: vacia(),
  /** Posición de la prueba en cm; vacío = L − 1,5 (12 en punto). */
  posCm: '',
  despues: vacia(),
  control5: false,
  after5: { weightG: '', balanceCm: '', sw: '' },
  prueba39: false,
  after39: vacia(),
})

/** Tabla en pantalla: la de ahora o la de lo ya guardado. */
const calResultado = ref<{ rows: CalRow[]; warnings: CalWarning[] } | null>(null)
/** El interruptor único (el mismo que enseñan las cuatro vistas). */
const calAplicar = ref(false)
const calError = ref('')

/** Posición por defecto de la prueba: 12 en punto = L − 1,5 cm. */
const posDefecto = computed(() => {
  const L = Number(cal.lengthCm)
  return Number.isFinite(L) && L > 0 ? Math.round((L - 1.5) * 10) / 10 : 67
})

function num(s: string): number | null {
  const txt = String(s).replace(',', '.').trim()
  // vacío = sin dato (nunca 0): la posición en blanco usa su defecto
  if (!txt) return null
  const v = Number(txt)
  return Number.isFinite(v) ? v : null
}

function medida(m: Medida, conTw: boolean): CalMeasure | null {
  const weightG = num(m.weightG)
  const balanceCm = num(m.balanceCm)
  const sw = num(m.sw)
  const tw = conTw ? num(m.tw) : null
  if (!weightG || weightG <= 0 || balanceCm === null || sw === null) return null
  if (conTw && tw === null) return null
  return { weightG, balanceCm, sw, tw }
}

/** Cifra de la tabla con los decimales de su magnitud. */
function calCifra(v: number, key: CalRow['key']): string {
  const dec = key === 'weight' ? 1 : key === 'balance' ? 3 : 2
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  }).format(v)
}

/** Calcula teórico vs real, guarda y enseña la tabla. */
function guardarCalibracion(): void {
  calError.value = ''
  const antes = medida(cal.antes, cal.tieneTw)
  const despues = medida(cal.despues, cal.tieneTw)
  const L = num(cal.lengthCm)
  if (!antes || !despues || !L || L <= 0) {
    calError.value = t('settings.calibration.error')
    return
  }
  const xCm = num(cal.posCm) ?? posDefecto.value
  const tests: CalTest[] = [{ zone: 'head', massG: 10, xCm, before: antes, after: despues }]

  if (cal.control5) {
    const weightG = num(cal.after5.weightG)
    const balanceCm = num(cal.after5.balanceCm)
    const sw = num(cal.after5.sw)
    if (weightG === null || !weightG || balanceCm === null || sw === null) {
      calError.value = t('settings.calibration.error')
      return
    }
    tests.push({
      zone: 'head',
      massG: 5,
      xCm,
      before: antes,
      after: { weightG, balanceCm, sw, tw: null },
    })
  }

  if (cal.prueba39 && cal.tieneTw) {
    const after = medida(cal.after39, true)
    if (!after) {
      calError.value = t('settings.calibration.error')
      return
    }
    tests.push({ zone: 'wide', massG: 10, xCm: 53, before: antes, after })
  }

  const { factors, rows, warnings } = calibrate(tests)
  writeCalibration({
    enabled: calAplicar.value,
    data: { at: new Date().toISOString(), lengthCm: L, tests, factors, warnings },
  })
  calResultado.value = { rows, warnings }
}

/** El interruptor único: se cambia aquí y en las cuatro vistas. */
function alternarCalibracion(): void {
  const guardado = readCalibration()
  if (!guardado?.data) {
    calAplicar.value = false
    return
  }
  writeCalibration({ enabled: calAplicar.value, data: guardado.data })
}

function borrarCalibracion(): void {
  clearCalibration()
  calAplicar.value = false
  calResultado.value = null
}

// lo que ya está guardado se enseña al abrir la pestaña
const calGuardada = readCalibration()
if (calGuardada?.data) {
  calAplicar.value = calGuardada.enabled
  calResultado.value = calibrate(calGuardada.data.tests)
}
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
         botón de actualización forzada (petición del autor, 13/12/2026).
         Condición explícita (antes era el `v-else` de la cadena): así
         «Copia de seguridad» puede ir detrás sin colarse en las otras. -->
    <template v-else-if="tab === 'fuentes'">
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

    <!-- ==================== pestaña: calibración ====================
         Tarea 5 (17/12/2026): el técnico mide con SU máquina, pone una
         masa conocida y vuelve a medir; la app compara lo teórico con lo
         real y guarda la corrección (offset en gramos, factores ×) junto
         con el interruptor único que también se enseña en las cuatro
         vistas. -->
    <template v-else-if="tab === 'calibracion'">
      <p class="sl-settings__intro">{{ t('settings.calibration.hint') }}</p>

      <!-- la raqueta medida ANTES de poner nada -->
      <fieldset class="sl-field sl-field--backup">
        <legend>{{ t('settings.calibration.racquet') }}</legend>
        <label class="sl-cal__check">
          <input v-model="cal.tieneTw" type="checkbox" data-testid="cal-hasTw" />
          {{ t('settings.calibration.hasTw') }}
        </label>
        <div class="sl-cal__grid">
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.length') }}</span>
            <input
              v-model="cal.lengthCm"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="50"
              max="80"
              step="0.1"
              data-testid="cal-length"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.weight') }}</span>
            <input
              v-model="cal.antes.weightG"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              data-testid="cal-w0"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.balance') }}</span>
            <input
              v-model="cal.antes.balanceCm"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              data-testid="cal-b0"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.sw') }}</span>
            <input
              v-model="cal.antes.sw"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              data-testid="cal-sw0"
            />
          </label>
          <label v-if="cal.tieneTw" class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.tw') }}</span>
            <input
              v-model="cal.antes.tw"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              data-testid="cal-tw0"
            />
          </label>
        </div>
      </fieldset>

      <!-- la prueba: masa conocida a las 12 y las medidas de después -->
      <fieldset class="sl-field sl-field--backup">
        <legend>{{ t('settings.calibration.test12') }}</legend>
        <p class="sl-settings__hint">{{ t('settings.calibration.test12Hint') }}</p>

        <p class="sl-settings__hint">{{ t('settings.calibration.after') }}</p>
        <div class="sl-cal__grid">
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.pos') }}</span>
            <input
              v-model="cal.posCm"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              max="68.5"
              step="0.1"
              :placeholder="String(posDefecto)"
              data-testid="cal-pos"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.weight') }}</span>
            <input
              v-model="cal.despues.weightG"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              data-testid="cal-w1"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.balance') }}</span>
            <input
              v-model="cal.despues.balanceCm"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              data-testid="cal-b1"
            />
          </label>
          <label class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.sw') }}</span>
            <input
              v-model="cal.despues.sw"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              data-testid="cal-sw1"
            />
          </label>
          <label v-if="cal.tieneTw" class="sl-cal__field">
            <span class="sl-cal__label">{{ t('settings.calibration.tw') }}</span>
            <input
              v-model="cal.despues.tw"
              class="sl-cal__input sl-num"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              data-testid="cal-tw1"
            />
          </label>
        </div>

        <div class="sl-cal__ops">
          <button
            v-if="!cal.control5"
            type="button"
            class="sl-btn sl-btn--ghost"
            data-testid="cal-add5"
            @click="cal.control5 = true"
          >
            {{ t('settings.calibration.add5') }}
          </button>
          <button
            v-if="cal.tieneTw && !cal.prueba39"
            type="button"
            class="sl-btn sl-btn--ghost"
            data-testid="cal-add39"
            @click="cal.prueba39 = true"
          >
            {{ t('settings.calibration.add39') }}
          </button>
        </div>

        <!-- control de consistencia: la misma posición con 5 g -->
        <div v-if="cal.control5" class="sl-cal__extra">
          <p class="sl-settings__hint">{{ t('settings.calibration.test5') }}</p>
          <p class="sl-settings__hint">{{ t('settings.calibration.test5Hint') }}</p>
          <div class="sl-cal__grid">
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.weight') }}</span>
              <input
                v-model="cal.after5.weightG"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                data-testid="cal-w5"
              />
            </label>
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.balance') }}</span>
              <input
                v-model="cal.after5.balanceCm"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.01"
                data-testid="cal-b5"
              />
            </label>
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.sw') }}</span>
              <input
                v-model="cal.after5.sw"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                data-testid="cal-sw5"
              />
            </label>
          </div>
          <button type="button" class="sl-btn sl-btn--ghost" @click="cal.control5 = false">
            {{ t('settings.calibration.remove') }}
          </button>
        </div>

        <!-- la de 3 y 9: la única con señal para el TW -->
        <div v-if="cal.prueba39" class="sl-cal__extra">
          <p class="sl-settings__hint">{{ t('settings.calibration.test39') }}</p>
          <p class="sl-settings__hint">{{ t('settings.calibration.test39Hint') }}</p>
          <div class="sl-cal__grid">
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.weight') }}</span>
              <input
                v-model="cal.after39.weightG"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                data-testid="cal-w39"
              />
            </label>
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.balance') }}</span>
              <input
                v-model="cal.after39.balanceCm"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.01"
                data-testid="cal-b39"
              />
            </label>
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.sw') }}</span>
              <input
                v-model="cal.after39.sw"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                data-testid="cal-sw39"
              />
            </label>
            <label class="sl-cal__field">
              <span class="sl-cal__label">{{ t('settings.calibration.tw') }}</span>
              <input
                v-model="cal.after39.tw"
                class="sl-cal__input sl-num"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.01"
                data-testid="cal-tw39"
              />
            </label>
          </div>
          <button type="button" class="sl-btn sl-btn--ghost" @click="cal.prueba39 = false">
            {{ t('settings.calibration.remove') }}
          </button>
        </div>

        <p v-if="calError" class="sl-settings__error" role="alert" data-testid="cal-error">
          {{ calError }}
        </p>

        <button
          type="button"
          class="sl-btn sl-btn--primary"
          data-testid="cal-save"
          @click="guardarCalibracion"
        >
          {{ t('settings.calibration.calc') }}
        </button>
      </fieldset>

      <!-- teórico vs real, los avisos y el interruptor único -->
      <fieldset v-if="calResultado" class="sl-field sl-field--backup">
        <legend>{{ t('settings.calibration.result') }}</legend>
        <table class="sl-cal__table" data-testid="cal-table">
          <thead>
            <tr>
              <th scope="col">{{ t('settings.calibration.colMag') }}</th>
              <th scope="col">{{ t('settings.calibration.colTheory') }}</th>
              <th scope="col">{{ t('settings.calibration.colReal') }}</th>
              <th scope="col">{{ t('settings.calibration.colDiff') }}</th>
              <th scope="col">{{ t('settings.calibration.colFactor') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in calResultado.rows" :key="r.key">
              <th scope="row">{{ t(`settings.calibration.row.${r.key}`) }}</th>
              <td class="sl-num">{{ calCifra(r.theory, r.key) }}</td>
              <td class="sl-num">{{ calCifra(r.real, r.key) }}</td>
              <td class="sl-num">{{ calCifra(r.diff, r.key) }}</td>
              <td class="sl-num">
                {{ r.factor === null ? '—' : `×${calCifra(r.factor, r.key)}` }}
              </td>
            </tr>
          </tbody>
        </table>

        <ul
          v-if="calResultado.warnings.length"
          class="sl-cal__warns"
          role="status"
          data-testid="cal-warns"
        >
          <li v-for="w in calResultado.warnings" :key="w">
            {{ t(`settings.calibration.warn.${w}`) }}
          </li>
        </ul>

        <label class="sl-cal__check" data-testid="cal-apply">
          <input v-model="calAplicar" type="checkbox" @change="alternarCalibracion" />
          {{ t('settings.calibration.apply') }}
        </label>

        <button
          type="button"
          class="sl-btn sl-btn--ghost"
          data-testid="cal-delete"
          @click="borrarCalibracion"
        >
          {{ t('settings.calibration.delete') }}
        </button>
      </fieldset>
    </template>

    <!-- ==================== pestaña: copia de seguridad ====================
         Exporta TODO lo del navegador (ajustes, informes de todos los lados,
         comparativas y catálogo) y lo vuelve a importar: primero se comprueba
         la integridad del fichero y después se pide permiso para sobreescribir. -->
    <template v-else-if="tab === 'backup'">
      <p class="sl-settings__intro">{{ t('settings.backup.hint') }}</p>

      <fieldset class="sl-field sl-field--backup">
        <legend>{{ t('settings.backup.exportTitle') }}</legend>
        <p class="sl-settings__note">{{ t('settings.backup.exportHint') }}</p>
        <button
          type="button"
          class="sl-btn sl-btn--primary"
          data-testid="backup-export"
          @click="descargarCopia"
        >
          {{ t('settings.backup.export') }}
        </button>
      </fieldset>

      <fieldset class="sl-field sl-field--backup">
        <legend>{{ t('settings.backup.importTitle') }}</legend>
        <p class="sl-settings__note">{{ t('settings.backup.importHint') }}</p>
        <label class="sl-btn sl-btn--ghost sl-settings__file" data-testid="backup-pick">
          {{ t('settings.backup.pick') }}
          <input
            type="file"
            accept=".json,application/json"
            class="sl-settings__fileInput"
            @change="onCopia"
          />
        </label>

        <!-- permiso explícito antes de pisar lo que hay: DENTRO del bloque,
             así en dos columnas no sale lejos del botón que lo abre -->
        <div
          v-if="pendiente"
          class="sl-settings__confirm"
          role="alertdialog"
          aria-labelledby="backup-confirm-title"
          data-testid="backup-confirm"
        >
          <p id="backup-confirm-title" class="sl-settings__note">
            {{
              t('settings.backup.confirm', {
                date: formatDate(Date.parse(pendiente.exportedAt)),
                local: backupCounts(pendiente).local,
                idb: backupCounts(pendiente).idb,
                nowLocal: currentCounts.local,
                nowIdb: currentCounts.idb,
              })
            }}
          </p>
          <div class="sl-settings__confirmActions">
            <button
              type="button"
              class="sl-btn sl-btn--primary"
              data-testid="backup-overwrite"
              @click="restaurar"
            >
              {{ t('settings.backup.overwrite') }}
            </button>
            <button type="button" class="sl-btn sl-btn--ghost" @click="cancelarRestaurar">
              {{ t('settings.backup.cancel') }}
            </button>
          </div>
        </div>
      </fieldset>

      <!-- borrado total: dos pasos (nunca un clic que lo borre todo) -->
      <fieldset class="sl-field sl-field--backup">
        <legend>{{ t('settings.backup.wipeTitle') }}</legend>
        <p class="sl-settings__note">{{ t('settings.backup.wipeHint') }}</p>
        <button
          type="button"
          class="sl-btn sl-btn--ghost"
          data-testid="wipe-open"
          @click="wipePaso = 1"
        >
          {{ t('settings.backup.wipeTitle') }}
        </button>

        <!-- la confirmación va con SU botón: en dos columnas, si cuelga
             suelta en la otra caja y los botones se estiran (18/12/2026) -->
        <div
          v-if="wipePaso === 1"
          class="sl-settings__confirm"
          role="alertdialog"
          aria-labelledby="wipe-confirm-title"
          data-testid="wipe-confirm"
        >
          <p id="wipe-confirm-title" class="sl-settings__note">
            {{ t('settings.backup.wipeAsk') }}
          </p>
          <div class="sl-settings__confirmActions">
            <button
              type="button"
              class="sl-btn sl-btn--primary"
              data-testid="wipe-go"
              :disabled="wipeBorrando"
              @click="borrarTodoAhora"
            >
              {{ t('settings.backup.wipeGo') }}
            </button>
            <button type="button" class="sl-btn sl-btn--ghost" @click="wipePaso = 0">
              {{ t('settings.backup.wipeCancel') }}
            </button>
          </div>
        </div>
      </fieldset>
    </template>

    <!-- resultado de la actualización: fecha, hora y fichas — o el motivo
         por el que no ha pasado. Se va solo a los 6 s. -->
    <Transition name="sl-toast">
      <p
        v-if="aviso"
        class="sl-toast"
        :class="{ 'sl-toast--error': !aviso.ok }"
        :style="{ '--sl-toast-bottom': toastBottom }"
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
  align-content: start;
  gap: var(--sl-space-4);
  justify-items: start;
}

/* Copia de seguridad: el texto y el botón tienen que **respirar** (petición
   del autor, 14/12/2026: «los botones no respiran con el texto»). El reset
   global deja los márgenes a cero, así que el aire va por `gap`. */
.sl-field--backup {
  display: grid;
  /* en pantalla ancha la tarjeta se estira a la de al lado: las filas
     quedan pegadas arriba en vez de repartirse por el hueco */
  align-content: start;
  gap: var(--sl-space-3);
  justify-items: start;
  width: min(100%, 640px);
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

/* --------------------- calibración de la máquina ---------------------- */

/* Los fieldsets de Configuración son cajas con `justify-items: start`:
   la rejilla y la tabla necesitan su ancho entero. */
.sl-cal__grid,
.sl-cal__table,
.sl-cal__ops,
.sl-cal__extra,
.sl-cal__warns,
.sl-cal__check {
  width: 100%;
}

.sl-cal__grid {
  display: grid;
  /* Tres columnas iguales en TODAS las rejillas (raqueta, medidas de
     después, control y 3/9): así los campos miden lo mismo y las
     columnas cuadran entre tarjetas — la posición suelta no se estira a
     todo el ancho. En móvil, una columna. align-content: start porque en
     pantalla ancha la tarjeta se estira con su vecina y las filas no
     deben repartirse (labels pegadas a sus inputs). */
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--sl-space-3);
}

@media (min-width: 560px) {
  .sl-cal__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.sl-cal__field {
  display: grid;
  /* La etiqueta ocupa SIEMPRE dos líneas de alto (44 px) y su texto va
     pegado abajo: las inputs arrancan a la misma altura en todas las
     filas aunque una etiqueta se parta en dos — «siempre igual». */
  grid-template-rows: 2.75rem auto;
  align-content: start;
  gap: var(--sl-space-1);
  min-width: 0;
}

.sl-cal__label {
  align-self: end;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-cal__input {
  min-height: var(--sl-tap);
  width: 100%;
  padding: 0 var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
}

.sl-cal__ops {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin-top: var(--sl-space-3);
}

.sl-cal__extra {
  display: grid;
  gap: var(--sl-space-2);
  justify-items: start;
  margin-top: var(--sl-space-3);
  padding-top: var(--sl-space-3);
  border-top: 1px dashed var(--sl-border);
}

.sl-cal__table {
  border-collapse: collapse;
  font-size: var(--sl-text-sm);
}

.sl-cal__table th,
.sl-cal__table td {
  padding: var(--sl-space-1) var(--sl-space-2);
  border-bottom: 1px solid var(--sl-divider);
  text-align: right;
  white-space: nowrap;
}

.sl-cal__table th:first-child,
.sl-cal__table td:first-child {
  text-align: left;
  padding-left: 0;
  /* la magnitud se parte si hace falta: nada sale de la tarjeta */
  white-space: normal;
}

.sl-cal__table thead th {
  color: var(--sl-text-mute);
  border-bottom: 1px solid var(--sl-border);
}

.sl-cal__table tbody th {
  font-weight: var(--sl-weight-normal, 400);
}

.sl-cal__warns {
  display: grid;
  gap: var(--sl-space-1);
  margin: 0;
  padding-left: 1.2em;
  font-size: var(--sl-text-sm);
  color: var(--sl-warning, #9a6700);
}

.sl-cal__check {
  display: flex;
  align-items: flex-start;
  gap: var(--sl-space-2);
  cursor: pointer;
}

.sl-cal__check input {
  margin-top: 3px;
  flex: 0 0 auto;
}

.sl-cal__hint {
  display: block;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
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

/* Texto explicativo de la copia de seguridad (sin el azul del paso). */
.sl-settings__note {
  margin: 0;
  max-width: 68ch;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Etiqueta-botón del selector de fichero: el input va invisible pero
   enfocable, para que el teclado llegue igual que a un botón. */
.sl-settings__file {
  position: relative;
}

.sl-settings__fileInput {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

/* Permiso antes de sobreescribir: caja destacada con las dos cifras. */
.sl-settings__confirm {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border-hard);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

.sl-settings__confirmActions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
}

/* Aviso del resultado de la actualización: centrado abajo, por encima del
   pie si se ve, y se va solo. */
.sl-toast {
  position: fixed;
  left: 50%;
  bottom: var(--sl-toast-bottom, var(--sl-space-6));
  z-index: var(--sl-z-toast);
  max-width: min(92vw, 34rem);
  margin: 0;
  padding: var(--sl-space-3) var(--sl-space-5);
  border: 1px solid var(--sl-divider);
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
