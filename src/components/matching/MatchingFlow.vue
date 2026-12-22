<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCheck,
  faCircleNotch,
  faCopy,
  faPen,
  faPlus,
  faTrash,
  faWeightHanging,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import RacquetSearch from '@/components/ui/RacquetSearch.vue'
import RacquetPhoto from '@/components/ui/RacquetPhoto.vue'
import RacquetArt from '@/components/lab/RacquetArt.vue'
import MassDot from '@/components/lab/MassDot.vue'
import QrPanel from '@/components/analysis/QrPanel.vue'
import SavedList from '@/components/analysis/SavedList.vue'
import { RACQUET, cmToX, lateralToY, SVG_PER_CM } from '@/components/lab/racquet'
import { isPaired, lateralRAt } from '@/services/experiment/compute'
import { useSettingsStore } from '@/stores/settings'
import { useRacquetsStore } from '@/stores/racquets'
import {
  afterOf,
  applyPins,
  isHoopZone,
  MATCH_ZONES,
  neckCmOf,
  pinAddition,
  solveMatching,
  studySw,
  zoneOfCm,
} from '@/services/matching/matching'
import type {
  LotRacquet,
  MatchZone,
  MatchingAddition,
  MatchingOptions,
  MatchingPin,
  MatchingPlan,
  MatchingResult,
  MatchingTarget,
  RacquetPlan,
} from '@/services/matching/matching'
import {
  defaultConfig,
  readMatching,
  saveNamedMatching,
  writeMatching,
} from '@/services/matching/matchingStore'
import type {
  MatchingEdits,
  MatchingSaved,
  SavedConfig,
  SavedRacquet,
} from '@/services/matching/matchingStore'
import { decodeMatching, matchingPayloadFromSearch, matchingUrl } from '@/services/matching/codec'
import { busquedaProfunda, type DeepResult } from '@/services/matching/deep'
import { racquetRefOf, type RacquetEntry, type RacquetRef } from '@/services/racqix'

/**
 * Matching de set — la pantalla de `/igualacion` (fase B, doc 23 §7).
 *
 * El motor es `solveMatching` (fase A); aquí solo se pinta y se le pasa la
 * configuración del usuario:
 *
 *  1 · **lote** — «Añadir raqueta» con el buscador o a mano, fila con
 *      marca·modelo y peso/balance/SW (+TW en pro), check de exclusión que
 *      recalcula al vuelo y «restaurar todas»;
 *  2 · **objetivo** — tres modos (`auto` por defecto · referencia · manual),
 *      tolerancias escritas a mano, paso de gramos y modo pro;
 *  3 · **techos** — cuatro topes configurables; el motor avisa al superarlos;
 *  4 · **resultado** — ley de mínimos (W*), cuello de botella, avisos y hasta
 *      tres planes con lo que añade y lo que queda en cada raqueta.
 *
 * El lote y la configuración se guardan en `swinglab.matching.last` (copia
 * de seguridad incluida) — FR-1.5.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
const catalog = useRacquetsStore()

onMounted(() => {
  // Catálogo de raquetas (perezoso: se descarga una vez y queda en IndexedDB).
  // Sin esto el buscador no encuentra nada: `search` lee del catálogo cargado.
  void catalog.ensureCatalog()

  // Un enlace/QR de igualación (`?m=`) manda sobre el estado guardado.
  const payload = matchingPayloadFromSearch(window.location.search)
  if (payload !== null) {
    const snap = decodeMatching(payload)
    if (snap) {
      applySnapshot(snap)
      shareError.value = false
    } else {
      shareError.value = true
    }
    // La URL se limpia al abrirla: una recarga no debe volver a montar el
    // informe viejo (mismo criterio que en Análisis). El estado ya está en
    // pantalla y lo recoge `swinglab.matching.last`.
    window.history.replaceState(null, '', window.location.pathname)
  }
})

/** Número con los decimales pedidos y el separador del idioma activo. */
function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Unidad de SW y TW: la misma en todo lo que se pinta en la pantalla. */
const UNIT_ST = ' kg·cm²'

/** Los dos modos de reparto: solo objetivo · con plan (T1, unificados). */
const MODES = ['none', 'live'] as const
/** Las cuatro zonas de adhesión, para los interruptores de zona vetada. */
const ZONES: readonly MatchZone['id'][] = ['handle', 'throat', 'wide', 'shoulder', 'head']
/** Los dos modos de igualación: exacta · dentro de la tolerancia. */
const IGUALACION: readonly SavedConfig['igualacion'][] = ['exacta', 'tolerancia']
/** Los tres modos de objetivo (doc 23 §2, FR-3). */
const TARGET_MODES = ['auto', 'reference', 'manual'] as const

/* ------------------------------- estado ------------------------------- */

const saved: MatchingSaved | null = readMatching()

const racquets = ref<SavedRacquet[]>(saved?.racquets ?? [])

const cfg = reactive<SavedConfig>(saved?.config ?? defaultConfig())

/**
 * Ficha en edición: la rellena el buscador con la de serie y el técnico la
 * corrige con lo medido en su máquina (o la deja como está). Es el mismo
 * panel para añadir y para corregir una del lote.
 */
const ficha = reactive({
  name: '',
  weightG: '',
  balanceCm: '',
  sw: '',
  tw: '',
})

/** Ficha del catálogo elegida: de ahí salen las medidas de serie. */
const picked = ref<RacquetEntry | null>(null)
/** Si se está corrigiendo una raqueta ya en el lote, su id. */
const editingId = ref('')
/** Aviso puntual del formulario: la ficha no trae balance o swingweight. */
const hint = ref('')

let seq = racquets.value.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, '')) || 0), 0)

/* ------------------------------ persistencia --------------------------- */

watch(
  [racquets, cfg],
  () => {
    writeMatching({
      at: new Date().toISOString(),
      racquets: [...racquets.value],
      config: { ...cfg },
    })
  },
  { deep: true },
)

/* --------------------------------- lote -------------------------------- */

const included = computed(() => racquets.value.filter((r) => !r.excluded))

/** El lote incluido con su masa fija ya aplicada: lo que usa el motor. */
function lotOf(): LotRacquet[] {
  return included.value.map((r) =>
    applyPins(
      { id: r.id, weightG: r.weightG, balanceCm: r.balanceCm, sw: r.sw as number, tw: r.tw },
      r.pins ?? [],
    ),
  )
}

/** El SW es obligatorio para calcular (doc 23 §3): sin él no hay lote. */
const ready = computed(() => included.value.every((r) => r.sw !== undefined))

const nameOf = (r: SavedRacquet): string =>
  r.name || r.ref?.name || (r.ref ? `${r.ref.brand} ${r.ref.model}` : '')

/** Redondea a lo que admite el formulario (cm con un decimal). */
function cm(value: number): string {
  return String(Math.round(value * 10) / 10)
}

/** El buscador rellena la ficha con la de serie: luego se corrige a mano. */
function onPick(entry: RacquetEntry): void {
  picked.value = entry
  editingId.value = ''
  ficha.name = racquetRefOf(entry).name ?? `${entry.brand} ${entry.model}`
  ficha.weightG = String(entry.weightG)
  ficha.balanceCm = entry.balanceMm !== null ? cm(entry.balanceMm / 10) : ''
  ficha.sw = entry.swingweight !== null ? String(entry.swingweight) : ''
  ficha.tw = ''
  hint.value = entry.balanceMm === null ? 'needBalance' : entry.swingweight === null ? 'needSw' : ''
}

/** Carga una raqueta del lote en el panel para corregirla. */
function startEdit(r: SavedRacquet): void {
  picked.value = null
  editingId.value = r.id
  ficha.name = nameOf(r)
  ficha.weightG = String(r.weightG)
  ficha.balanceCm = cm(r.balanceCm)
  ficha.sw = r.sw !== undefined ? String(r.sw) : ''
  ficha.tw = r.tw !== undefined ? String(r.tw) : ''
  hint.value = r.sw === undefined ? 'needSw' : ''
}

function resetFicha(): void {
  picked.value = null
  editingId.value = ''
  ficha.name = ''
  ficha.weightG = ''
  ficha.balanceCm = ''
  ficha.sw = ''
  ficha.tw = ''
  hint.value = ''
}

/** Guarda la ficha: añade una nueva o corrige la que está en el lote. */
/**
 * Lee un campo numérico del formulario. `input[type=number]` llega como
 * número (Vue lo convierte) y a veces como texto con coma decimal: aquí se
 * acepta todo y se normaliza a punto.
 */
function fieldValue(value: string | number | null | undefined): string {
  return String(value ?? '')
    .trim()
    .replace(',', '.')
}

function saveFicha(): void {
  const name = String(ficha.name ?? '').trim()
  const weightG = Number(fieldValue(ficha.weightG))
  const balanceCm = Number(fieldValue(ficha.balanceCm))
  const sw = Number(fieldValue(ficha.sw))
  const twRaw = fieldValue(ficha.tw)
  const tw = twRaw === '' ? undefined : Number(twRaw)
  const bad =
    !name ||
    !Number.isFinite(weightG) ||
    !Number.isFinite(balanceCm) ||
    !Number.isFinite(sw) ||
    (tw !== undefined && !Number.isFinite(tw))
  if (bad) {
    // Aviso en el propio panel: antes el botón no hacía nada y sin explicación.
    hint.value = 'check'
    return
  }
  if (editingId.value) {
    const target = racquets.value.find((r) => r.id === editingId.value)
    if (target) {
      target.name = name
      target.weightG = weightG
      target.balanceCm = balanceCm
      target.sw = sw
      target.tw = tw
    }
  } else {
    racquets.value.push({
      id: `r${++seq}`,
      name,
      ref: picked.value ? racquetRefOf(picked.value) : undefined,
      weightG,
      balanceCm,
      sw,
      tw,
      excluded: false,
    })
  }
  resetFicha()
}

/** Check de exclusión (FR-2): recálculo instantáneo al cambiarlo. */
function toggle(r: SavedRacquet, ev: Event): void {
  const box = ev.target as HTMLInputElement | null
  r.excluded = box ? !box.checked : !r.excluded
}

/** Medidas de serie de la ficha elegida (solo lectura: es el catálogo). */
const serie = computed<{ label: string; value: string }[]>(() => {
  const e = picked.value
  if (!e) return []
  const out: { label: string; value: string }[] = []
  const push = (label: string, value: string | number | null | undefined): void => {
    if (value !== null && value !== undefined && value !== '') {
      out.push({ label: t(label), value: String(value) })
    }
  }
  push('sections.igualacion.flow.measures.ra', e.ra)
  push('sections.igualacion.flow.measures.pattern', e.stringPattern)
  push('sections.igualacion.flow.measures.head', e.headSizeIn2 ? `${e.headSizeIn2} in²` : null)
  push('sections.igualacion.flow.measures.length', e.twu?.lengthIn ? `${e.twu.lengthIn} in` : null)
  push(
    'sections.igualacion.flow.measures.beam',
    e.twu?.beamProfileMm ? e.twu.beamProfileMm.join(' / ') : null,
  )
  push('sections.igualacion.flow.measures.composition', e.twu?.composition)
  return out
})

/** Foto que enseña el panel: la del catálogo si se eligió una ficha. */
const photoRef = computed<RacquetRef | null>(() =>
  picked.value ? racquetRefOf(picked.value) : null,
)

/** Estado del panel de ficha, en una línea. */
const fichaState = computed<string>(() => {
  if (editingId.value) return t('sections.igualacion.flow.lot.editing')
  if (picked.value) return t('sections.igualacion.flow.lot.fromSearch')
  return t('sections.igualacion.flow.lot.manualTitle')
})

function removeRacquet(r: SavedRacquet): void {
  racquets.value = racquets.value.filter((x) => x.id !== r.id)
  if (cfg.referenceId === r.id) cfg.referenceId = ''
}

/**
 * Copiar una raqueta del lote: el técnico repite la configuración y corrige
 * solo el valor puntual (peso, balance, SW…). La copia se abre ya en el
 * editor, que es para lo que la pide.
 */
function duplicate(r: SavedRacquet): void {
  const copy: SavedRacquet = {
    ...r,
    id: `r${++seq}`,
    name: `${nameOf(r)} (copia)`,
    excluded: false,
  }
  racquets.value.push(copy)
  startEdit(copy)
}

/* ------------------------------ masa fija ------------------------------ */

/** Raqueta con el formulario de masa fija abierto, y sus valores. */
const pinFormId = ref('')
const pinDraft = reactive({ massG: '', where: 'throat', xCm: '25', all: false })
const pinHint = ref('')

/** Posición en cm de una zona del catálogo. */
function zoneX(id: MatchZone['id']): number {
  return MATCH_ZONES.find((z) => z.id === id)?.xCm ?? 0
}

/** Abre o cierra el formulario de masa fija de esa raqueta (T4a). */
function togglePinForm(r: SavedRacquet): void {
  if (pinFormId.value === r.id) {
    pinFormId.value = ''
    return
  }
  pinFormId.value = r.id
  pinDraft.massG = ''
  pinDraft.where = 'throat'
  pinDraft.xCm = String(zoneX('throat'))
  pinDraft.all = false
  pinHint.value = ''
}

/** Guarda la masa fija: ya cuenta en el estado base y veta su zona. */
function savePin(r: SavedRacquet): void {
  const massG = Number(fieldValue(pinDraft.massG))
  const xCm =
    pinDraft.where === 'libre'
      ? Number(fieldValue(pinDraft.xCm))
      : zoneX(pinDraft.where as MatchZone['id'])
  if (!Number.isFinite(massG) || massG <= 0 || !Number.isFinite(xCm) || xCm <= 0) {
    pinHint.value = 'pinCheck'
    return
  }
  const pin: MatchingPin = { massG, xCm }
  // «1 g en la punta a todas» (encordador, audio 3): si está marcado, la
  // misma masa fija se pone en todas las raquetas del lote (E2).
  const destinos = pinDraft.all ? racquets.value : [r]
  for (const dest of destinos) dest.pins = [...(dest.pins ?? []), pin]
  pinFormId.value = ''
  pinDraft.all = false
  pinHint.value = ''
}

function removePin(r: SavedRacquet, index: number): void {
  r.pins = (r.pins ?? []).filter((_, i) => i !== index)
}

/** Piezas de la masa fija de una raqueta, para pintarlas con el resto. */
function pinsOf(racquetId: string): MatchingAddition[] {
  const r = racquetOf(racquetId)
  return (r?.pins ?? []).map(pinAddition)
}

/** Cuántas piezas de esa raqueta están fijas (para marcarlas en la lista). */
function pinCount(racquetId: string): number {
  return racquetOf(racquetId)?.pins?.length ?? 0
}

function restoreAll(): void {
  for (const r of racquets.value) r.excluded = false
}

function clearAll(): void {
  racquets.value = []
  cfg.referenceId = ''
  // Vaciar el lote es empezar de cero: se suelta el informe cargado para
  // que guardar cree una entrada nueva y no pise el anterior.
  savedId.value = ''
  savedName.value = ''
}

/* -------------------------- objetivo y tolerancias --------------------- */

/** Vetar o liberar una zona del reparto (interruptor por set, T2). */
function toggleZone(id: MatchZone['id']): void {
  const i = cfg.bannedZones.indexOf(id)
  if (i >= 0) cfg.bannedZones.splice(i, 1)
  else cfg.bannedZones.push(id)
}

const target = computed<MatchingTarget | undefined>(() => {
  if (cfg.targetMode === 'manual') {
    const out: MatchingTarget = {}
    if (cfg.manualBalanceCm !== null) out.balanceCm = cfg.manualBalanceCm
    if (cfg.manualSw !== null) out.sw = cfg.manualSw
    if (cfg.pro && cfg.manualTw !== null) out.tw = cfg.manualTw
    return Object.keys(out).length ? out : undefined
  }
  if (cfg.targetMode === 'reference') {
    const ref = racquets.value.find((r) => r.id === cfg.referenceId && !r.excluded)
    if (!ref) return undefined
    const out: MatchingTarget = { balanceCm: ref.balanceCm }
    if (ref.sw !== undefined) out.sw = ref.sw
    if (cfg.pro && ref.tw !== undefined) out.tw = ref.tw
    return out
  }
  return undefined
})

/**
 * Tope: 0, vacío o no numérico = **sin techo**. Antes un0 escrito a mano
 * seguía contando como techo y el aviso se quedaba marcado.
 */
function techo(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

const options = computed<MatchingOptions>(() => {
  const limits: MatchingOptions['limits'] = {}
  const w = techo(cfg.limitWeightG)
  const b = techo(cfg.limitBalanceCm)
  const s = techo(cfg.limitSw)
  const tw = techo(cfg.limitTw)
  if (w !== undefined) limits.weightG = w
  if (b !== undefined) limits.balanceCm = b
  if (s !== undefined) limits.sw = s
  if (cfg.pro && tw !== undefined) limits.tw = tw
  return {
    target: target.value,
    tolerance: {
      weightG: cfg.tolWeightG,
      balanceCm: cfg.tolBalanceMm / 10,
      sw: cfg.tolSw,
      tw: cfg.tolTw,
    },
    limits,
    pro: cfg.pro,
    stepG: cfg.stepG,
    reparto: cfg.mode,
    bannedZones: cfg.bannedZones,
    igualacion: cfg.igualacion,
  }
})

/* ------------------------------- resultado ------------------------------ */

const result = computed<MatchingResult | null>(() => {
  if (!racquets.value.length || !included.value.length || !ready.value) return null
  // la masa fija ya está en el estado base de cada raqueta (T4b): lo que
  // el técnico ha decidido cuenta como punto de partida
  return solveMatching(lotOf(), options.value)
})

const nameById = computed(() => new Map(racquets.value.map((r) => [r.id, nameOf(r)])))

const racquetOf = (id: string): SavedRacquet | undefined => racquets.value.find((r) => r.id === id)

/* ------------------------- búsqueda profunda (F4) ---------------------- */

/**
 * El botón opcional que enumera el espacio completo de repartos (F4):
 * solo corre cuando lo pide el técnico, porque es el cálculo pesado de la
 * pantalla. Mientras corre se pinta el spinner con su mensaje (puede
 * tardar unos segundos); ante cualquier cambio del motor el resultado se
 * descarta, porque deja de ser válido para los datos nuevos.
 */
const deepBusy = ref(false)
const deepResult = ref<DeepResult | null>(null)

watch(result, () => {
  deepResult.value = null
})

/** Diferencia mínima para hablar de mejora (evita el ruido del redondeo). */
const deepMejora = computed<boolean>(() => {
  const d = deepResult.value
  const motor = result.value
  if (!d?.plan || d.weightTargetG === null || !motor?.feasible) return false
  return d.weightTargetG < motor.weightTargetG - 1e-6
})

/**
 * Frase principal del resultado: mejora, certificado o búsqueda parcial.
 * Siempre con los números de la comprobación, nunca en caliente.
 */
const deepTexto = computed<string | null>(() => {
  const d = deepResult.value
  const motor = result.value
  if (!d || !motor) return null
  const base = 'sections.igualacion.flow.deep'
  if (d.plan && d.weightTargetG !== null) {
    return deepMejora.value
      ? t(`${base}.better`, { w: fmt(d.weightTargetG, 1), motor: fmt(motor.weightTargetG, 1) })
      : t(`${base}.same`, { w: fmt(d.weightTargetG, 1) })
  }
  if (d.completo) {
    return t(`${base}.certified`, {
      pesos: String(d.pesos),
      estados: String(d.estados),
      ms: String(d.ms),
    })
  }
  if (d.pesos === 0) return t(`${base}.noPlan`)
  return t(`${base}.partial`, {
    pesos: String(d.pesos),
    estados: String(d.estados),
    ms: String(d.ms),
  })
})

/** Segunda línea: solo cuando hay plan pero la búsqueda no cerró. */
const deepNota = computed<string | null>(() => {
  const d = deepResult.value
  if (!d || d.completo || !d.plan) return null
  return t('sections.igualacion.flow.deep.partial', {
    pesos: String(d.pesos),
    estados: String(d.estados),
    ms: String(d.ms),
  })
})

async function buscarProfunda(): Promise<void> {
  const motor = result.value
  if (!motor || !motor.feasible || deepBusy.value) return
  deepBusy.value = true
  // la búsqueda es síncrona y bloquea el hilo: se deja pintar el spinner
  await new Promise((resolve) => setTimeout(resolve, 40))
  try {
    deepResult.value = busquedaProfunda(lotOf(), options.value, motor)
  } finally {
    deepBusy.value = false
  }
}

/* --------------------------- retoque del plan (T8) -------------------- */

/**
 * Piezas del motor (sin las fijas) que el técnico ha retocado, por plan y
 * raqueta. Se guardan en el snapshot (T8): al recargar o abrir un enlace
 * vuelven como se dejaron. Solo ante un cambio real del motor (lote o
 * ajustes nuevos) se vacían, porque lo retocado ya no es un reparto
 * válido para ese nuevo resultado.
 */
const edits = ref<MatchingEdits>(
  // los retoques guardados se montan con el lote (el watch del motor solo
  // se vacía ante un cambio real del usuario)
  saved?.edits ?? {},
)
/** Plan que se está retocando ahora (su id; vacío = ninguno). */
const editPlanId = ref('')
/** Retoques que acaban de llegar de un snapshot: se montan al calcular. */
const pendientes = ref<MatchingEdits | undefined>(undefined)

/** Un cambio del motor (lote, objetivo, tolerancias…) deja el retoque viejo. */
watch(result, () => {
  if (pendientes.value) {
    // viene de un guardado o de un enlace: se respeta lo que trae
    edits.value = pendientes.value
    pendientes.value = undefined
    return
  }
  edits.value = {}
  editPlanId.value = ''
})

/** Piezas retocadas de esa raqueta en ese plan (vacío = lo propuso el motor). */
function editedOf(planId: string, racquetId: string): MatchingAddition[] | undefined {
  return edits.value[planId]?.[racquetId]
}

/** Índice dentro de las piezas del motor: en pantalla van tras las fijas. */
function motorIndex(rp: RacquetPlan, k: number): number {
  return k - pinCount(rp.racquetId)
}

/**
 * Planes con la masa fija delante, y con el retoque encima si hay: las
 * piezas que ya ha decidido el técnico se listan y se pintan con las
 * demás, los totales las cuentan, y un «después» retocado se vuelve a
 * calcular con `afterOf` (las MISMAS fórmulas del motor).
 */
const plans = computed<MatchingPlan[]>(() => {
  const lot = new Map(lotOf().map((r) => [r.id, r]))
  const armar = (p: MatchingPlan): MatchingPlan => {
    let total = 0
    let pieces = 0
    let hoop = 0
    const perRacquet = p.perRacquet.map((rp) => {
      const fijas = pinsOf(rp.racquetId)
      const tocado = editedOf(p.id, rp.racquetId)
      const motor = tocado ?? rp.additions
      const all = [...fijas, ...motor]
      const base = lot.get(rp.racquetId)
      const after = tocado && base ? afterOf(base, all) : rp.after
      total += all.reduce((s, a) => s + a.massG, 0)
      pieces += all.length
      hoop += all.filter((a) => isHoopZone(a.zone)).length
      return { ...rp, additions: all, after }
    })
    return {
      ...p,
      totalAddedG: total,
      pieces,
      hoopPieces: hoop,
      neckCm: neckCmOf(perRacquet.flatMap((rp) => rp.additions)),
      perRacquet,
    }
  }
  const out = (result.value?.plans ?? []).map(armar)
  // F4: la búsqueda profunda entra como un plan más y se ordena JUNTO con
  // los demás: el selector de orden también la incluye
  const profundo = deepResult.value?.plan
  if (profundo) out.push(armar(profundo))
  // T5: el orden de presentación; la letra A/B/C sale de la posición
  const maxPieza = (p: MatchingPlan): number =>
    Math.max(0, ...p.perRacquet.flatMap((rp) => rp.additions.map((a) => a.massG)))
  if (cfg.planOrder === 'polar') {
    out.sort((a, b) => b.neckCm - a.neckCm)
  } else if (cfg.planOrder === 'even') {
    out.sort((a, b) => maxPieza(a) - maxPieza(b) || a.pieces - b.pieces)
  } else {
    out.sort(
      (a, b) => a.pieces - b.pieces || a.hoopPieces - b.hoopPieces || maxPieza(a) - maxPieza(b),
    )
  }
  return out
})

/** Letra del plan (A/B/C) según su posición entre los del motor. */
function planLetter(i: number): string {
  const antes = plans.value.slice(0, i).filter((p) => p.id !== 'plan-deep').length
  return String.fromCharCode(65 + antes)
}

/**
 * Tendencia de un plan según su lejanía al cuello respecto a los demás
 * (T5): ya traducida; vacío si todos van parejos.
 */
function tendency(plan: MatchingPlan): string {
  const ns = plans.value.map((p) => p.neckCm)
  const max = Math.max(...ns)
  const min = Math.min(...ns)
  const k = 'sections.igualacion.flow.plan.'
  if (max - min < 0.05) return ''
  if (plan.neckCm === max) return t(k + 'tendPolar')
  if (plan.neckCm === min) return t(k + 'tendThroat')
  return t(k + 'tendMid')
}

/** Copia lo que propone el motor (sin las fijas) para retocarlo encima. */
function copiaMotor(plan: MatchingPlan): Record<string, MatchingAddition[]> {
  const copia: Record<string, MatchingAddition[]> = {}
  for (const rp of plan.perRacquet) {
    copia[rp.racquetId] = rp.additions.slice(pinCount(rp.racquetId)).map((a) => ({ ...a }))
  }
  return copia
}

/** Abre o cierra el retoque de un plan; al abrir, copia sus piezas. */
function toggleEdit(plan: MatchingPlan): void {
  if (editPlanId.value === plan.id) {
    editPlanId.value = ''
    return
  }
  editPlanId.value = plan.id
  if (edits.value[plan.id]) return
  edits.value = { ...edits.value, [plan.id]: copiaMotor(plan) }
}

/**
 * Deshacer del retoque (lo pedí el 17/12/2026): se vuelve a lo
 * que propuso el motor. Se copia desde el plan CRUDO del motor (el de la
 * pantalla ya lleva los retoques encima), y sin las fijas delante: las
 * copias de edición solo contienen las piezas del motor.
 */
function resetEdit(plan: MatchingPlan): void {
  const motor = result.value?.plans.find((p) => p.id === plan.id)
  if (!motor) return
  const copia: Record<string, MatchingAddition[]> = {}
  for (const rp of motor.perRacquet) {
    copia[rp.racquetId] = rp.additions.map((a) => ({ ...a }))
  }
  edits.value = { ...edits.value, [plan.id]: copia }
}

/** Masa para el campo: redondeada al paso, sin restos de coma flotante. */
function massInput(value: number): string {
  const paso = cfg.stepG > 0 ? cfg.stepG : 0.1
  const dec = paso >= 1 ? 0 : paso >= 0.1 ? 1 : 2
  return (Math.round(value / paso) * paso).toFixed(dec)
}

/** Posición para el campo: un decimal, como el resto de la pantalla. */
function cmInput(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1)
}

/**
 * Mueve una pieza a una posición (campo o arrastre): la zona sale sola
 * de la posición (mismo criterio que el motor) y el lateral lo da
 * `lateralRAt`, igual que en la masa fija.
 */
function placePieceCm(plan: MatchingPlan, rp: RacquetPlan, k: number, v: number): void {
  const pieza = editedOf(plan.id, rp.racquetId)?.[motorIndex(rp, k)]
  if (!pieza) return
  const x = Math.min(68.5, Math.max(0, Math.round(v * 10) / 10))
  pieza.xCm = x
  pieza.zone = zoneOfCm(x)
  pieza.rCm = lateralRAt(x)
}

/** Posición libre en cm desde la base del mango, desde el campo. */
function setPieceCm(plan: MatchingPlan, rp: RacquetPlan, k: number, ev: Event): void {
  const el = ev.target as HTMLInputElement
  const pieza = editedOf(plan.id, rp.racquetId)?.[motorIndex(rp, k)]
  if (!pieza) return
  const v = Number(el.value)
  if (!Number.isFinite(v) || v < 0 || v > 68.5) {
    el.value = cmInput(pieza.xCm)
    return
  }
  placePieceCm(plan, rp, k, v)
  el.value = cmInput(pieza.xCm)
}

/* ---------------------- arrastre en el esquema (T8) ------------------- */

type BallDrag = { plan: MatchingPlan; rp: RacquetPlan; ks: number[] } | null
const ballDrag = ref<BallDrag>(null)

/** Índice de pieza a partir del id de la bola (`3-9` → pieza 3). */
function ballPiece(id: string): number {
  return Number(id.slice(0, id.indexOf('-')))
}

/** Clave de posición de una pieza: misma zona y mismo sitio (a 0,1 cm). */
function clavePos(a: MatchingAddition): string {
  return `${a.zone}@${Math.round(a.xCm * 10)}`
}

/** Índices de TODAS las piezas que ocupan la misma posición que la k. */
function grupoDe(rp: RacquetPlan, k: number): number[] {
  const a = rp.additions[k]
  if (!a) return []
  const clave = clavePos(a)
  return rp.additions.reduce<number[]>((acc, b, i) => {
    if (clavePos(b) === clave) acc.push(i)
    return acc
  }, [])
}

/**
 * Mueve una posición entera (todas las piezas que hay en ella) a unos cm:
 * lo que se arrastra o se teclea es el sitio, no una bola suelta, para que
 * dos piezas en el mismo sitio sigan juntas al moverlo.
 */
function moverPiezasCm(plan: MatchingPlan, rp: RacquetPlan, ks: number[], v: number): void {
  const arr = editedOf(plan.id, rp.racquetId)
  if (!arr) return
  // las piezas fijas no se tocan (van en otro array); el resto, juntas
  const piezas = ks
    .map((k) => arr[motorIndex(rp, k)])
    .filter((p): p is MatchingAddition => p !== undefined)
  if (!piezas.length) return
  const base = piezas[0]
  if (!base) return
  const x = Math.min(68.5, Math.max(0, Math.round(v * 10) / 10))
  const delta = x - base.xCm
  for (const p of piezas) {
    const nx = Math.min(68.5, Math.max(0, Math.round((p.xCm + delta) * 10) / 10))
    p.xCm = nx
    p.zone = zoneOfCm(nx)
    p.rCm = lateralRAt(nx)
  }
}

/** ¿Se puede mover esta bola? Solo en el plan que se está retocando. */
function ballMovable(plan: MatchingPlan, rp: RacquetPlan, k: number): boolean {
  if (editPlanId.value !== plan.id) return false
  const fijas = pinCount(rp.racquetId)
  return grupoDe(rp, k).some((i) => i >= fijas)
}

/** ¿Se está arrastrando esta bola ahora mismo? */
function ballOn(id: string): boolean {
  return ballDrag.value?.ks.includes(ballPiece(id)) ?? false
}

/** Coordenada x del puntero en cm desde la base del puño (un decimal). */
function ballCm(evt: PointerEvent): number | null {
  const svg = (evt.currentTarget as SVGElement).ownerSVGElement
  const ctm = svg?.getScreenCTM()
  if (!svg || !ctm) return null
  const p = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse())
  return (p.x - RACQUET.buttX) / SVG_PER_CM
}

function startBallDrag(evt: PointerEvent, plan: MatchingPlan, rp: RacquetPlan, id: string): void {
  const k = ballPiece(id)
  if (!ballMovable(plan, rp, k)) return
  evt.preventDefault()
  try {
    ;(evt.currentTarget as Element).setPointerCapture?.(evt.pointerId)
  } catch {
    // puntero no capturable (p. ej. eventos sintéticos): se arrastra igual
  }
  ballDrag.value = { plan, rp, ks: grupoDe(rp, k) }
}

function moveBallDrag(evt: PointerEvent): void {
  const d = ballDrag.value
  if (!d) return
  const cm = ballCm(evt)
  if (cm === null || !Number.isFinite(cm)) return
  moverPiezasCm(d.plan, d.rp, d.ks, cm)
}

function endBallDrag(evt: PointerEvent): void {
  if (!ballDrag.value) return
  try {
    ;(evt.currentTarget as Element).releasePointerCapture?.(evt.pointerId)
  } catch {
    // sin captura que soltar
  }
  ballDrag.value = null
}

/** Teclado: mueve la pieza 0,1 cm (1 cm con mayúsculas) sin ratón. */
function ballKey(evt: KeyboardEvent, plan: MatchingPlan, rp: RacquetPlan, id: string): void {
  if (evt.key !== 'ArrowLeft' && evt.key !== 'ArrowRight') return
  const k = ballPiece(id)
  if (!ballMovable(plan, rp, k)) return
  evt.preventDefault()
  const pieza = editedOf(plan.id, rp.racquetId)?.[motorIndex(rp, k)]
  if (!pieza) return
  const paso = evt.shiftKey ? 1 : 0.1
  moverPiezasCm(plan, rp, grupoDe(rp, k), pieza.xCm + (evt.key === 'ArrowRight' ? paso : -paso))
}

/** Masa de una pieza: al paso del formulario; un 0 o basura no la cambia. */
function setPieceMass(plan: MatchingPlan, rp: RacquetPlan, k: number, ev: Event): void {
  const el = ev.target as HTMLInputElement
  const pieza = editedOf(plan.id, rp.racquetId)?.[motorIndex(rp, k)]
  if (!pieza) return
  const paso = cfg.stepG > 0 ? cfg.stepG : 0.1
  const v = Number(el.value)
  if (!Number.isFinite(v) || v <= 0) {
    el.value = String(pieza.massG) // se vuelve a pintar lo que había
    return
  }
  const masa = Math.round(Math.max(paso, v) / paso) * paso
  pieza.massG = Math.round(masa * 1000) / 1000 // sin restos de coma flotante
  el.value = String(pieza.massG) // el paso redondeado, visible en el campo
}

/** Mueve una pieza a otra zona: con la posición y el lateral de esa zona. */
function movePiece(plan: MatchingPlan, rp: RacquetPlan, k: number, zoneId: MatchZone['id']): void {
  const pieza = editedOf(plan.id, rp.racquetId)?.[motorIndex(rp, k)]
  const z = MATCH_ZONES.find((x) => x.id === zoneId)
  if (!pieza || !z) return
  pieza.zone = z.id
  pieza.xCm = z.xCm
  pieza.rCm = lateralRAt(z.xCm)
}

/** Quita una pieza retocada. */
function removePiece(plan: MatchingPlan, rp: RacquetPlan, k: number): void {
  const arr = editedOf(plan.id, rp.racquetId)
  const i = motorIndex(rp, k)
  if (arr && i >= 0) arr.splice(i, 1)
}

/** Añade una pieza: en la primera zona sin vetar, con la masa de la primera. */
function addPiece(plan: MatchingPlan, rp: RacquetPlan): void {
  const arr = editedOf(plan.id, rp.racquetId)
  if (!arr) return
  const z = MATCH_ZONES.find((x) => !cfg.bannedZones.includes(x.id)) ?? MATCH_ZONES[0]
  if (!z) return
  const paso = cfg.stepG > 0 ? cfg.stepG : 0.1
  arr.push({
    zone: z.id,
    xCm: z.xCm,
    rCm: lateralRAt(z.xCm),
    massG: arr[0]?.massG ?? paso,
  })
}

/**
 * Techos que el retoque ha hecho saltar: se dicen mientras se edita, con
 * los mismos mensajes que los avisos del motor (nada queda sin decir).
 */
function editWarnings(plan: MatchingPlan): string[] {
  if (editPlanId.value !== plan.id) return []
  const out: string[] = []
  const aviso = (lim: number | undefined, value: number, code: string, racquetId: string): void => {
    if (lim === undefined) return
    out.push(
      t(`sections.igualacion.flow.warn.${code}`, {
        racquet: nameById.value.get(racquetId) ?? racquetId,
        value: fmt(value, 1),
        limit: fmt(lim, 1),
      }),
    )
  }
  const w = techo(cfg.limitWeightG)
  const b = techo(cfg.limitBalanceCm)
  const s = techo(cfg.limitSw)
  const tw = cfg.pro ? techo(cfg.limitTw) : undefined
  for (const rp of plan.perRacquet) {
    if (w !== undefined && rp.after.weightG > w)
      aviso(w, rp.after.weightG, 'limit.weight', rp.racquetId)
    if (b !== undefined && rp.after.balanceCm > b)
      aviso(b, rp.after.balanceCm, 'limit.balance', rp.racquetId)
    if (s !== undefined && rp.after.sw > s) aviso(s, rp.after.sw, 'limit.sw', rp.racquetId)
    if (tw !== undefined && (rp.after.tw ?? 0) > tw)
      aviso(tw, rp.after.tw ?? 0, 'limit.tw', rp.racquetId)
  }
  return out
}

/** Tolerancia de balance o de SW puesta a 0: no hay red de seguridad. */
const sinRed = computed(() => cfg.tolBalanceMm === 0 || cfg.tolSw === 0)

/** «el balance», «el swingweight» o «el balance y el swingweight». */
const camposCero = computed<string>(() => {
  const b = cfg.tolBalanceMm === 0
  const s = cfg.tolSw === 0
  if (b && s) return t('sections.igualacion.flow.tol.both')
  if (b) return t('sections.igualacion.flow.tol.balanceName')
  return t('sections.igualacion.flow.tol.swName')
})

const reasonKey = computed(() => {
  const reason = result.value?.reason
  const map = {
    empty: 'sections.igualacion.flow.reason.empty',
    'missing-tw': 'sections.igualacion.flow.reason.missingTw',
    'no-target': 'sections.igualacion.flow.reason.noTarget',
    snap: 'sections.igualacion.flow.reason.snap',
    banned: 'sections.igualacion.flow.reason.banned',
  } as const
  const key = reason ? (map[reason] ?? map['no-target']) : map['no-target']
  // Sin red de seguridad se dice qué campo relajar, en vez de un consejo
  // que no toca la causa («revisa el modo» o «prueba con otro paso»).
  if (sinRed.value && (reason === undefined || reason === 'no-target')) {
    return 'sections.igualacion.flow.reason.noTargetZero'
  }
  if (sinRed.value && reason === 'snap') {
    return 'sections.igualacion.flow.reason.snapZero'
  }
  return key
})

/**
 * Explicación con números del fallo (F2): qué rango puede alcanzar la
 * raqueta en el eje que se queda fuera y qué pide la caja — el motor da
 * los números, aquí se traducen y se pintan.
 */
const motivoTexto = computed(() => {
  const m = result.value?.motivo
  if (!m) return ''
  const dec = m.eje === 'balance' ? 2 : 1
  const corto = m.eje === 'balance' ? 'balanceShort' : m.eje === 'sw' ? 'swShort' : 'twShort'
  return t('sections.igualacion.flow.reason.motivo', {
    racquet: nameById.value.get(m.racquetId) ?? m.racquetId,
    eje: t(`sections.igualacion.flow.lot.${corto}`),
    a: fmt(m.alcanzable[0], dec),
    b: fmt(m.alcanzable[1], dec),
    c: fmt(m.pedido[0], dec),
    d: fmt(m.pedido[1], dec),
  })
})

/**
 * El remedio con números (F3): si la masa se dispara, cuánto bajaría
 * quitando la zona vetada o volviendo al objetivo automático — el motor
 * ya hizo el sondeo, aquí solo se traduce.
 */
const sugerenciaTexto = computed(() => {
  const s = result.value?.sugerencia
  if (!s) return ''
  const comunes = {
    racquet: nameById.value.get(s.racquetId) ?? s.racquetId,
    sin: fmt(s.mejorG, 1),
    con: fmt(s.actualG, 1),
  }
  if (s.tipo === 'veto') {
    return t('sections.igualacion.flow.warn.suggestVeto', {
      ...comunes,
      zonas: (s.zonas ?? []).map((z) => t(zoneKey(z))).join(' y '),
    })
  }
  return t('sections.igualacion.flow.warn.suggestAuto', comunes)
})

const zoneKey = (zone: string): string => `sections.igualacion.flow.zone.${zone}`

const metricKey = (metric: string): string => `sections.igualacion.flow.metric.${metric}`

/* ------------------------- desviación del objetivo ---------------------- */

type Delta = {
  label: string
  value: string
  ok: boolean
  /** Cuánto sobra antes de salir de la caja (C.2). */
  sobra: number
  /** Unidad del eje, sin el espacio inicial (para la holgura). */
  unidad: string
}

/**
 * Desviación de lo que acaba cada raqueta respecto al objetivo (C4b): el
 * peso contra el común y las demás métricas contra su tolerancia, para que
 * se vea de un vistazo si coincide o solo está dentro de la caja.
 *
 * Cada plan se mide contra SU objetivo: el del motor para los suyos y el
 * de la búsqueda profunda para el suyo, que se para en otro punto de los
 * ejes — así ningún plan sale pintado contra el número de otro.
 */
function deltasOf(plan: MatchingPlan, rp: RacquetPlan): Delta[] {
  const res = result.value
  if (!res) return []
  const profundo = plan.id === 'plan-deep' ? deepResult.value : null
  const target = profundo ? profundo.target : res.target
  const pesoComun = profundo ? profundo.weightTargetG : res.weightTargetG
  if (!target || pesoComun === null) return []
  const out: Delta[] = []
  const push = (
    label: string,
    got: number | undefined,
    want: number | undefined,
    tol: number,
    unit: string,
  ): void => {
    if (got === undefined || want === undefined) return
    const d = got - want
    const sign = d > 0.049 ? '+' : d < -0.049 ? '−' : '±'
    // margen que queda antes de salir de la caja (C.2): la tolerancia es
    // «entre raquetas», contra el objetivo vale la mitad
    const sobra = tol / 2 - Math.abs(d)
    out.push({
      label,
      value: `${sign}${fmt(Math.abs(d), 1)}${unit}`,
      ok: sobra >= -1e-9,
      sobra,
      unidad: unit.trim(),
    })
  }
  // La caja REAL contra la que el motor acepta el plan (`inBox`): en
  // «Exacta» manda su caja fina salvo que la tuya sea más estrecha, y en
  // «Dentro de tolerancia», la tuya entera. Antes los chips pintaban solo
  // contra la tolerancia tecleada y un plan aceptado salía con aspa
  // (21/12/2026). `push` divide entre dos por la regla «entre raquetas».
  const fina = cfg.igualacion !== 'tolerancia'
  const tolBal = fina ? Math.max(0.2, cfg.tolBalanceMm / 10) : cfg.tolBalanceMm / 10
  const tolSwChip = fina ? Math.max(1, cfg.tolSw) : cfg.tolSw
  const tolTwChip = fina ? Math.max(1, cfg.tolTw) : cfg.tolTw
  push(
    t('sections.igualacion.flow.lot.weightShort'),
    rp.after.weightG,
    pesoComun,
    // la misma regla que el motor: el peso común admite ±paso/2 aunque
    // el usuario pida 0 (los dos acaban en el mismo múltiplo; `push`
    // divide entre dos por la regla «entre raquetas») — antes, con 0,
    // un plan perfecto salía con aspa (21/12/2026)
    Math.max(cfg.tolWeightG, cfg.stepG),
    ' g',
  )
  push(
    t('sections.igualacion.flow.lot.balanceShort'),
    rp.after.balanceCm,
    target.balanceCm,
    tolBal,
    ' cm',
  )
  push(t('sections.igualacion.flow.lot.swShort'), rp.after.sw, target.sw, tolSwChip, UNIT_ST)
  if (cfg.pro) {
    push(t('sections.igualacion.flow.lot.twShort'), rp.after.tw, target.tw, tolTwChip, UNIT_ST)
  }
  return out
}

/**
 * Holgura del plan (C.2, 21/12/2026): cuánto falta en el eje más
 * apretado para salirse de la caja que pidió el técnico — el «te quedan
 * 0,03 cm de balance» del especialista. Si el margen ya es negativo no
 * se dice nada: eso lo cuenta el chip con su aspa.
 */
function holguraOf(plan: MatchingPlan, rp: RacquetPlan): string {
  const ds = deltasOf(plan, rp)
  if (ds.length === 0) return ''
  let peor = ds[0] as Delta
  for (const d of ds) if (d.sobra < peor.sobra) peor = d
  if (peor.sobra < -1e-9) return ''
  // el balance se lee en mm (como el campo de tolerancia del técnico);
  // en cm, un margen de 0,04 mm saldría «0,00» y pareciera cero
  const enMm = peor.unidad === 'cm'
  const magnitud = enMm ? peor.sobra * 10 : peor.sobra
  const unidad = enMm ? 'mm' : peor.unidad
  const dec = magnitud < 0.1 ? 2 : 1
  return t('sections.igualacion.flow.plan.holgura', {
    valor: `${fmt(magnitud, dec)} ${unidad}`.trim(),
    eje: peor.label,
  })
}

/* ------------------- estudio: dos parámetros (E1) ---------------------- */

const estudio = reactive({ weightG: '', balanceCm: '' })

/**
 * Los dos campos arrancan con el **peso y el balance más bajos del lote**
 * (el punto de partida más exigente). Solo se rellenan si están vacíos:
 * lo que el técnico haya escrito a mano no se toca.
 */
watch(
  included,
  () => {
    if (!included.value.length) return
    const w = Math.min(...included.value.map((r) => r.weightG))
    const b = Math.min(...included.value.map((r) => r.balanceCm))
    if (fieldValue(estudio.weightG) === '') estudio.weightG = String(w)
    if (fieldValue(estudio.balanceCm) === '') estudio.balanceCm = String(b)
  },
  { immediate: true },
)

/**
 * Respuesta del estudio: con el peso y el balance fijados, el SW mínimo que
 * tiene que alcanzar el lote. `vacio` mientras no haya los dos números y
 * `no` cuando alguna raqueta no llega (no puede quitar masa o no hay dónde
 * cuadrar el balance).
 */
const estudioRes = computed<{
  estado: 'vacio' | 'peso' | 'no' | 'ok'
  sw: number | null
  tw: number | null
  minPeso: number | null
}>(() => {
  const w = Number(fieldValue(estudio.weightG))
  const b = Number(fieldValue(estudio.balanceCm))
  if (!included.value.length || !Number.isFinite(w) || w <= 0 || !Number.isFinite(b)) {
    return { estado: 'vacio', sw: null, tw: null, minPeso: null }
  }
  const res = studySw(lotOf(), w, b, cfg.bannedZones, cfg.pro)
  if (res.sw !== null) {
    return { estado: 'ok', sw: res.sw, tw: res.tw, minPeso: res.minWeightG }
  }
  // el motivo más frecuente: hay raquetas más pesadas que el peso pedido
  if (res.minWeightG !== null && w < res.minWeightG - 1e-9) {
    return { estado: 'peso', sw: null, tw: null, minPeso: res.minWeightG }
  }
  return { estado: 'no', sw: null, tw: null, minPeso: res.minWeightG }
})

/* -------------------------- guardar y compartir ------------------------- */

/** Contador para refrescar la lista de guardados al salvar (T9). */
const savedTick = ref(0)
/** Id y nombre del informe de igualación cargado (vacío si ninguno). */
const savedId = ref('')
const savedName = ref('')
/** El enlace `?m=` que se abrió no decodifica: se dice en pantalla. */
const shareError = ref(false)

/** Snapshot completo de lo que hay en pantalla (lote, config y retoques). */
function snapshotOf(): MatchingSaved {
  return {
    at: new Date().toISOString(),
    racquets: [...racquets.value],
    config: { ...cfg },
    ...(Object.keys(edits.value).length ? { edits: edits.value } : {}),
  }
}

/** URL del QR y de «Copiar enlace»: se recalcula al tocar cualquier cosa. */
const shareUrl = computed(() => matchingUrl(snapshotOf(), window.location.origin))

/**
 * «Guardar como»: el nombre escrito, o el del guardado cargado, o el por
 * defecto. El id (de la fila de «actualizar» o del cargado) hace que se
 * **reemplace en el sitio**: ni duplicados al sincronizar ni entrada nueva
 * por actualizar (patrón unificado, 18/12/2026).
 */
function saveMatching(name: string, id?: string): void {
  const clean =
    name.trim() ||
    savedName.value ||
    t('sections.igualacion.flow.save.defaultName', { n: String(racquets.value.length) })
  const next = saveNamedMatching(clean, snapshotOf(), (id ?? savedId.value) || undefined)
  const hecho = next[0]
  savedId.value = hecho?.id ?? ''
  savedName.value = hecho?.name ?? ''
  savedTick.value += 1
}

/** La lista dice qué informe se cargó: su nombre va al campo. */
function onLoaded(meta: { id: string; name: string }): void {
  savedId.value = meta.id
  savedName.value = meta.name
}

/**
 * Monta un snapshot en la pantalla (lista guardada o enlace `?m=`).
 *
 * `seq` se reajusta para que los ids nuevos no pisen a los cargados, y el
 * estudio se vacía: sus dos campos se vuelven a llenar con el peso y el
 * balance más bajos DEL LOTE NUEVO (el watch de relleno solo pinta en
 * campos vacíos).
 */
function applySnapshot(snap: MatchingSaved): void {
  // los retoques viajan en el snapshot: se cargan DESPUÉS de montar el
  // lote, porque al cambiar este el watch del motor los vaciaría
  pendientes.value = snap.edits ?? {}
  racquets.value = [...snap.racquets]
  Object.assign(cfg, defaultConfig(), snap.config)
  seq = racquets.value.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, '')) || 0), 0)
  editingId.value = ''
  hint.value = ''
  pinFormId.value = ''
  estudio.weightG = ''
  estudio.balanceCm = ''
}

/* ------------------------------- resumen ------------------------------- */

type Stat = { min: number; max: number; n: number }

function statOf(get: (r: SavedRacquet) => number | undefined): Stat | null {
  const values = included.value
    .map(get)
    .filter((v): v is number => v !== undefined && Number.isFinite(v))
  if (!values.length) return null
  return { min: Math.min(...values), max: Math.max(...values), n: values.length }
}

const resumen = computed(() => ({
  n: included.value.length,
  weight: statOf((r) => r.weightG),
  balance: statOf((r) => r.balanceCm),
  sw: statOf((r) => r.sw),
  tw: statOf((r) => r.tw),
}))

/** «300,0 – 355,0 g» con el separador del idioma; «—» si no hay dato. */
function range(stat: Stat | null, unit: string): string {
  if (!stat) return '—'
  return `${fmt(stat.min, 1)} – ${fmt(stat.max, 1)}${unit}`
}

type SpreadItem = { label: string; value: string; ok: boolean; tol: string }

/**
 * Dispersión de cada métrica (máximo − mínimo) con su veredicto dentro de
 * la tolerancia activa y el margen que se ha fijado: se pinta en chips,
 * que es lo que más pesa en el resumen del set.
 */
const spread = computed<SpreadItem[]>(() => {
  const out: SpreadItem[] = []
  const push = (stat: Stat | null, label: string, unit: string, tol: number): void => {
    if (!stat) return
    const span = stat.max - stat.min
    out.push({
      label,
      value: `${fmt(span, 1)}${unit}`,
      ok: span <= tol,
      tol: `±${fmt(tol, 1)}${unit}`,
    })
  }
  push(resumen.value.weight, t('sections.igualacion.flow.lot.weightShort'), ' g', cfg.tolWeightG)
  push(
    resumen.value.balance,
    t('sections.igualacion.flow.lot.balanceShort'),
    ' cm',
    cfg.tolBalanceMm / 10,
  )
  push(resumen.value.sw, t('sections.igualacion.flow.lot.swShort'), UNIT_ST, cfg.tolSw)
  push(resumen.value.tw, t('sections.igualacion.flow.lot.twShort'), UNIT_ST, cfg.tolTw)
  return out
})

/* -------------------------------- dibujo -------------------------------- */

/** Gramos con los decimales mínimos que se leen bien (0,3 · 0,15 · 2,5). */
function gramos(v: number): string {
  const dec = Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2
  return `+${fmt(v, dec)} g`
}

type Bola = { id: string; x: number; y: number; label: string; tone: 'a' | 'c'; cm: number }

/**
 * Bolas a pintar en el dibujo de una raqueta: una por POSICIÓN, con la
 * masa de todas las piezas que hay ahí sumada — si el plan reparte 10 g en
 * el mango en dos piezas, el dibujo pinta 10 g en el mango, no dos bolas
 * de 5 la una encima de la otra. Misma regla del laboratorio
 * (`isPaired`), para que lo que se vea sea lo que hay que montar en el
 * banco:
 *
 *  · posición que admite pareja → **dos** bolas simétricas con la mitad
 *    de la masa de la posición cada una (así no se mueve el tw);
 *  · el resto → **una** bola con toda la masa sobre el eje largo.
 *
 * Las posiciones que son solo del técnico (fijas) salen en verde.
 */
function ballsOf(rp: MatchingPlan['perRacquet'][number]): Bola[] {
  const fijas = pinCount(rp.racquetId)
  // masa total por posición: misma zona Y mismo sitio (a 0,1 cm), que es
  // lo que hay que montar de una sentada en el banco
  const grupos = new Map<string, { masa: number; ks: number[] }>()
  rp.additions.forEach((a, k) => {
    const clave = clavePos(a)
    const cur = grupos.get(clave)
    if (cur) {
      cur.masa += a.massG
      cur.ks.push(k)
    } else {
      grupos.set(clave, { masa: a.massG, ks: [k] })
    }
  })
  const out: Bola[] = []
  for (const { masa, ks } of grupos.values()) {
    const k0 = ks[0]
    if (k0 === undefined) continue
    const a = rp.additions[k0]
    if (!a) continue
    const tone: 'a' | 'c' = ks.every((i) => i < fijas) ? 'c' : 'a'
    if (isPaired(a)) {
      const half = masa / 2
      out.push({
        id: `${k0}-3`,
        x: cmToX(a.xCm),
        y: lateralToY(a.rCm, 1),
        label: gramos(half),
        tone,
        cm: a.xCm,
      })
      out.push({
        id: `${k0}-9`,
        x: cmToX(a.xCm),
        y: lateralToY(a.rCm, -1),
        label: gramos(half),
        tone,
        cm: a.xCm,
      })
    } else {
      out.push({
        id: `${k0}-e`,
        x: cmToX(a.xCm),
        y: RACQUET.axisY,
        label: gramos(masa),
        tone,
        cm: a.xCm,
      })
    }
  }
  return out
}

/**
 * Filas de la lista de masas: una por POSICIÓN con la masa sumada (mango
 * y mango → una fila de 7,6 g), lo mismo que en el dibujo. En modo
 * edición la lista es por pieza, porque ahí se retoca cada una.
 */
function addsDe(rp: RacquetPlan): { a: MatchingAddition; massG: number; pinned: boolean }[] {
  const fijas = pinCount(rp.racquetId)
  const grupos = new Map<string, { masa: number; ks: number[] }>()
  rp.additions.forEach((a, k) => {
    const clave = clavePos(a)
    const cur = grupos.get(clave)
    if (cur) {
      cur.masa += a.massG
      cur.ks.push(k)
    } else {
      grupos.set(clave, { masa: a.massG, ks: [k] })
    }
  })
  const out: { a: MatchingAddition; massG: number; pinned: boolean }[] = []
  for (const { masa, ks } of grupos.values()) {
    const k0 = ks[0]
    if (k0 === undefined) continue
    const a = rp.additions[k0]
    if (!a) continue
    out.push({ a, massG: masa, pinned: ks.every((i) => i < fijas) })
  }
  return out
}
</script>

<template>
  <section class="sl-mch">
    <!-- fase 1 · estudio (E3): primero qué se tiene y qué se quiere -->
    <header class="sl-mch__phase">
      <span class="sl-mch__phaseTag">{{ t('sections.igualacion.flow.phase.studyTag') }}</span>
      <div class="sl-mch__phaseText">
        <h2 class="sl-mch__phaseTitle">
          {{ t('sections.igualacion.flow.phase.study') }}
        </h2>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.phase.studyLead') }}</p>
      </div>
    </header>

    <!-- 1 · el lote: la ficha entra por el buscador y se corrige a mano -->
    <div class="sl-mch__card">
      <div class="sl-mch__head">
        <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.lot.title') }}</h3>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.lot.lead') }}</p>
      </div>

      <div class="sl-mch__add">
        <div class="sl-mch__addSearch">
          <RacquetSearch id-suffix="matching" @select="onPick" />
        </div>

        <form class="sl-mch__form" novalidate @submit.prevent="saveFicha">
          <div class="sl-mch__fichaHead">
            <RacquetPhoto class="sl-mch__photo" :entry="photoRef" only />
            <p class="sl-mch__small">{{ fichaState }}</p>
          </div>

          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.name') }}</span>
            <input v-model="ficha.name" class="sl-mch__input" type="text" required />
          </label>

          <div class="sl-mch__row4">
            <label class="sl-mch__field">
              <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.weight') }}</span>
              <input
                v-model="ficha.weightG"
                class="sl-mch__input"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                required
              />
            </label>
            <label class="sl-mch__field">
              <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.balance') }}</span>
              <input
                v-model="ficha.balanceCm"
                class="sl-mch__input"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                required
              />
            </label>
            <label class="sl-mch__field">
              <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.sw') }}</span>
              <input
                v-model="ficha.sw"
                class="sl-mch__input"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
                required
              />
            </label>
            <label class="sl-mch__field">
              <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.tw') }}</span>
              <input
                v-model="ficha.tw"
                class="sl-mch__input"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.1"
              />
            </label>
          </div>

          <dl v-if="serie.length" class="sl-mch__serie">
            <div v-for="m in serie" :key="m.label" class="sl-mch__spec">
              <dt>{{ m.label }}</dt>
              <dd class="sl-mch__num">{{ m.value }}</dd>
            </div>
          </dl>

          <p v-if="hint" class="sl-mch__hint">{{ t(`sections.igualacion.flow.lot.${hint}`) }}</p>

          <div class="sl-mch__actions">
            <button class="sl-mch__btn" type="submit">
              {{
                editingId
                  ? t('sections.igualacion.flow.lot.save')
                  : t('sections.igualacion.flow.lot.add')
              }}
            </button>
            <button
              v-if="editingId || picked"
              class="sl-mch__btn sl-mch__btn--ghost"
              type="button"
              @click="resetFicha"
            >
              {{ t('sections.igualacion.flow.lot.cancel') }}
            </button>
          </div>
        </form>
      </div>

      <p v-if="!racquets.length" class="sl-mch__empty">
        {{ t('sections.igualacion.flow.lot.empty') }}
      </p>

      <ul v-else class="sl-mch__list">
        <li
          v-for="r in racquets"
          :key="r.id"
          class="sl-mch__row"
          :class="{ 'sl-mch__row--out': r.excluded }"
        >
          <RacquetPhoto class="sl-mch__rowPhoto" :entry="r.ref ?? null" only />

          <div class="sl-mch__rowId">
            <label class="sl-mch__check">
              <input type="checkbox" :checked="!r.excluded" @change="toggle(r, $event)" />
              <span class="sl-mch__name">{{ nameOf(r) }}</span>
            </label>
          </div>

          <dl class="sl-mch__specs">
            <div class="sl-mch__spec">
              <dt>{{ t('sections.igualacion.flow.lot.weightShort') }}</dt>
              <dd class="sl-mch__num">{{ fmt(r.weightG, 1) }} g</dd>
            </div>
            <div class="sl-mch__spec">
              <dt>{{ t('sections.igualacion.flow.lot.balanceShort') }}</dt>
              <dd class="sl-mch__num">{{ fmt(r.balanceCm, 1) }} cm</dd>
            </div>
            <div class="sl-mch__spec">
              <dt>{{ t('sections.igualacion.flow.lot.swShort') }}</dt>
              <dd class="sl-mch__num">
                {{ r.sw !== undefined ? `${fmt(r.sw, 1)}${UNIT_ST}` : '—' }}
              </dd>
            </div>
            <div class="sl-mch__spec">
              <dt>{{ t('sections.igualacion.flow.lot.twShort') }}</dt>
              <dd class="sl-mch__num">
                {{ r.tw !== undefined ? `${fmt(r.tw, 1)}${UNIT_ST}` : '—' }}
              </dd>
            </div>
          </dl>

          <div class="sl-mch__rowBtns">
            <button
              class="sl-mch__icon"
              type="button"
              :title="t('sections.igualacion.flow.lot.copy')"
              :aria-label="t('sections.igualacion.flow.lot.copy')"
              @click="duplicate(r)"
            >
              <FontAwesomeIcon :icon="faCopy" aria-hidden="true" />
            </button>
            <button
              class="sl-mch__icon"
              type="button"
              :title="t('sections.igualacion.flow.lot.edit')"
              :aria-label="t('sections.igualacion.flow.lot.edit')"
              @click="startEdit(r)"
            >
              <FontAwesomeIcon :icon="faPen" aria-hidden="true" />
            </button>
            <button
              class="sl-mch__icon"
              :class="{ 'sl-mch__icon--on': pinFormId === r.id }"
              type="button"
              :title="t('sections.igualacion.flow.lot.pinTip')"
              :aria-label="t('sections.igualacion.flow.lot.pin')"
              @click="togglePinForm(r)"
            >
              <FontAwesomeIcon :icon="faWeightHanging" aria-hidden="true" />
            </button>
            <button
              class="sl-mch__icon sl-mch__icon--danger"
              type="button"
              :title="t('sections.igualacion.flow.lot.remove')"
              :aria-label="t('sections.igualacion.flow.lot.remove')"
              @click="removeRacquet(r)"
            >
              <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
            </button>
          </div>

          <!-- masa fija ya puesta en esta raqueta -->
          <ul v-if="r.pins && r.pins.length" class="sl-mch__pins">
            <li v-for="(p, i) in r.pins" :key="i" class="sl-mch__chip sl-mch__chip--pin">
              <span class="sl-mch__chipLabel">{{ t('sections.igualacion.flow.lot.pinned') }}</span>
              <strong class="sl-mch__num">+{{ fmt(p.massG, 1) }} g</strong>
              <span class="sl-mch__num">{{ fmt(p.xCm, 1) }} cm</span>
              <button
                class="sl-mch__chipDel"
                type="button"
                :aria-label="t('sections.igualacion.flow.lot.pinRemove')"
                @click="removePin(r, i)"
              >
                ×
              </button>
            </li>
          </ul>

          <!-- alta de masa fija -->
          <div v-if="pinFormId === r.id" class="sl-mch__pinForm">
            <div class="sl-mch__pinRow">
              <label class="sl-mch__field">
                <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.pinMass') }}</span>
                <input
                  v-model="pinDraft.massG"
                  class="sl-mch__input"
                  type="number"
                  inputmode="decimal"
                  min="0"
                  step="0.1"
                  :placeholder="t('sections.igualacion.flow.lot.pinMassPh')"
                />
              </label>
              <label class="sl-mch__field">
                <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.pinPos') }}</span>
                <select v-model="pinDraft.where" class="sl-mch__input">
                  <option v-for="z in ZONES" :key="z" :value="z">{{ t(zoneKey(z)) }}</option>
                  <option value="libre">{{ t('sections.igualacion.flow.lot.pinFree') }}</option>
                </select>
              </label>
              <label v-if="pinDraft.where === 'libre'" class="sl-mch__field">
                <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.pinCm') }}</span>
                <input
                  v-model="pinDraft.xCm"
                  class="sl-mch__input"
                  type="number"
                  inputmode="decimal"
                  min="0"
                  max="68.5"
                  step="0.1"
                />
              </label>
              <div class="sl-mch__pinActions">
                <button
                  class="sl-mch__icon sl-mch__icon--ok"
                  type="button"
                  :title="t('sections.igualacion.flow.lot.pinSave')"
                  :aria-label="t('sections.igualacion.flow.lot.pinSave')"
                  @click="savePin(r)"
                >
                  <FontAwesomeIcon :icon="faCheck" aria-hidden="true" />
                </button>
                <button
                  class="sl-mch__icon"
                  type="button"
                  :title="t('sections.igualacion.flow.lot.cancel')"
                  :aria-label="t('sections.igualacion.flow.lot.cancel')"
                  @click="pinFormId = ''"
                >
                  <FontAwesomeIcon :icon="faXmark" aria-hidden="true" />
                </button>
              </div>
            </div>

            <label class="sl-mch__check sl-mch__pinAll">
              <input v-model="pinDraft.all" type="checkbox" />
              <span>{{ t('sections.igualacion.flow.lot.pinAll') }}</span>
            </label>

            <p v-if="pinHint" class="sl-mch__hint">
              {{ t(`sections.igualacion.flow.lot.${pinHint}`) }}
            </p>
          </div>
        </li>
      </ul>

      <div v-if="racquets.length" class="sl-mch__actions">
        <button
          class="sl-mch__btn sl-mch__btn--ghost"
          type="button"
          :title="t('sections.igualacion.flow.lot.restoreTip')"
          @click="restoreAll"
        >
          {{ t('sections.igualacion.flow.lot.restore') }}
        </button>
        <button
          class="sl-mch__btn sl-mch__btn--ghost"
          type="button"
          :title="t('sections.igualacion.flow.lot.clearTip')"
          @click="clearAll"
        >
          {{ t('sections.igualacion.flow.lot.clear') }}
        </button>
      </div>
    </div>

    <!-- resumen del set -->
    <div class="sl-mch__card">
      <div class="sl-mch__head">
        <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.summary.title') }}</h3>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.summary.lead') }}</p>
      </div>

      <div class="sl-mch__summary">
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.summary.n') }}</span>
          <strong class="sl-mch__big">{{ resumen.n }}</strong>
        </div>
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.summary.wStar') }}</span>
          <strong class="sl-mch__big">
            <template v-if="result && result.feasible"
              >{{ fmt(result.weightTargetG, 1) }} g</template
            >
            <template v-else>—</template>
          </strong>
        </div>
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.weightShort') }}</span>
          <strong class="sl-mch__big">{{ range(resumen.weight, ' g') }}</strong>
        </div>
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.balanceShort') }}</span>
          <strong class="sl-mch__big">{{ range(resumen.balance, ' cm') }}</strong>
        </div>
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.swShort') }}</span>
          <strong class="sl-mch__big">{{ range(resumen.sw, UNIT_ST) }}</strong>
        </div>
        <div class="sl-mch__stat">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.twShort') }}</span>
          <strong class="sl-mch__big">{{ range(resumen.tw, UNIT_ST) }}</strong>
        </div>
      </div>

      <div v-if="spread.length" class="sl-mch__spread">
        <p class="sl-mch__label">{{ t('sections.igualacion.flow.summary.spread') }}</p>
        <ul class="sl-mch__spreadList">
          <li
            v-for="s in spread"
            :key="s.label"
            class="sl-mch__chip"
            :class="s.ok ? 'sl-mch__chip--ok' : 'sl-mch__chip--off'"
          >
            <span class="sl-mch__chipLabel">{{ s.label }}</span>
            <strong class="sl-mch__num">{{ s.value }}</strong>
            <strong class="sl-mch__num sl-mch__tol">({{ s.tol }})</strong>
          </li>
        </ul>
      </div>
      <p v-else class="sl-mch__small">
        {{ t('sections.igualacion.flow.summary.needLot') }}
      </p>
    </div>

    <!-- 2 · objetivo y tolerancias -->
    <div class="sl-mch__card">
      <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.target.title') }}</h3>

      <div class="sl-mch__block">
        <p class="sl-mch__label">{{ t('sections.igualacion.flow.target.mode') }}</p>
        <div class="sl-mch__seg" role="group">
          <button
            v-for="m in MODES"
            :key="m"
            class="sl-mch__segBtn"
            :class="{ 'sl-mch__segBtn--on': cfg.mode === m }"
            type="button"
            :aria-pressed="cfg.mode === m"
            :title="t(`sections.igualacion.flow.tip.mode.${m}`)"
            @click="cfg.mode = m"
          >
            {{ t(`sections.igualacion.flow.mode.${m}`) }}
          </button>
        </div>
        <p class="sl-mch__small">{{ t(`sections.igualacion.flow.tip.mode.${cfg.mode}`) }}</p>
      </div>

      <div class="sl-mch__block">
        <p class="sl-mch__label">{{ t('sections.igualacion.flow.target.type') }}</p>
        <div class="sl-mch__seg" role="group">
          <button
            v-for="m in TARGET_MODES"
            :key="m"
            class="sl-mch__segBtn"
            :class="{ 'sl-mch__segBtn--on': cfg.targetMode === m }"
            type="button"
            :aria-pressed="cfg.targetMode === m"
            :title="t(`sections.igualacion.flow.tip.target.${m}`)"
            @click="cfg.targetMode = m"
          >
            {{ t(`sections.igualacion.flow.t${m}`) }}
          </button>
        </div>
        <p class="sl-mch__small">
          {{ t(`sections.igualacion.flow.tip.target.${cfg.targetMode}`) }}
        </p>

        <label v-if="cfg.targetMode === 'reference'" class="sl-mch__field">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.target.ref') }}</span>
          <select v-model="cfg.referenceId" class="sl-mch__input">
            <option value="">{{ t('sections.igualacion.flow.target.pick') }}</option>
            <option v-for="r in included" :key="r.id" :value="r.id">{{ nameOf(r) }}</option>
          </select>
        </label>

        <div v-if="cfg.targetMode === 'manual'" class="sl-mch__grid">
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.balance') }}</span>
            <input
              v-model.number="cfg.manualBalanceCm"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              placeholder="—"
            />
          </label>
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.sw') }}</span>
            <input
              v-model.number="cfg.manualSw"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              placeholder="—"
            />
          </label>
          <label v-if="cfg.pro" class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.tw') }}</span>
            <input
              v-model.number="cfg.manualTw"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              placeholder="—"
            />
          </label>
        </div>
      </div>

      <div class="sl-mch__block">
        <p class="sl-mch__label">{{ t('sections.igualacion.flow.tol.title') }}</p>

        <div class="sl-mch__grid">
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.tol.weight') }}</span>
            <input
              v-model.number="cfg.tolWeightG"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              max="20"
              step="0.5"
              :title="t('sections.igualacion.flow.tip.tol.weight')"
            />
          </label>
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.tol.balance') }}</span>
            <input
              v-model.number="cfg.tolBalanceMm"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              max="50"
              step="1"
              :title="t('sections.igualacion.flow.tip.tol.balance')"
            />
          </label>
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.tol.sw') }}</span>
            <input
              v-model.number="cfg.tolSw"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              max="50"
              step="0.5"
              :title="t('sections.igualacion.flow.tip.tol.sw')"
            />
          </label>
          <label v-if="cfg.pro" class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.tol.tw') }}</span>
            <input
              v-model.number="cfg.tolTw"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              max="50"
              step="0.5"
              :title="t('sections.igualacion.flow.tip.tol.tw')"
            />
          </label>
        </div>

        <!-- sin red de seguridad: tolerancias a0 (T3) -->
        <p v-if="sinRed" class="sl-mch__hint">
          {{ t('sections.igualacion.flow.tol.noNet', { campos: camposCero }) }}
        </p>

        <label class="sl-mch__field sl-mch__field--wide">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.step') }}</span>
          <input
            v-model.number="cfg.stepG"
            class="sl-mch__input"
            type="number"
            inputmode="decimal"
            min="0"
            max="5"
            step="0.1"
            :title="t('sections.igualacion.flow.tip.step')"
          />
        </label>

        <label
          class="sl-mch__check sl-mch__check--pro"
          :title="t('sections.igualacion.flow.tip.pro')"
        >
          <input v-model="cfg.pro" type="checkbox" />
          <span>{{ t('sections.igualacion.flow.pro') }}</span>
        </label>
      </div>

      <!-- igualación: exacta o dentro de la tolerancia (C4) -->
      <div class="sl-mch__block">
        <p class="sl-mch__label">{{ t('sections.igualacion.flow.equal.title') }}</p>
        <div class="sl-mch__seg" role="group">
          <button
            v-for="m in IGUALACION"
            :key="m"
            class="sl-mch__segBtn"
            :class="{ 'sl-mch__segBtn--on': cfg.igualacion === m }"
            type="button"
            :aria-pressed="cfg.igualacion === m"
            :title="t(`sections.igualacion.flow.tip.equal.${m}`)"
            @click="cfg.igualacion = m"
          >
            {{ t(`sections.igualacion.flow.equal.${m}`) }}
          </button>
        </div>
        <p class="sl-mch__small">{{ t(`sections.igualacion.flow.tip.equal.${cfg.igualacion}`) }}</p>
      </div>

      <!-- estudio: dos parámetros (E1) -->
      <div class="sl-mch__block sl-mch__block--sep">
        <p class="sl-mch__small sl-mch__small--strong">
          {{ t('sections.igualacion.flow.study.title') }}
        </p>
        <p class="sl-mch__small sl-mch__studyLead">
          {{ t('sections.igualacion.flow.study.lead') }}
        </p>
        <div class="sl-mch__row4">
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.weight') }}</span>
            <input
              v-model="estudio.weightG"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              step="1"
              :placeholder="t('sections.igualacion.flow.study.phWeight')"
            />
          </label>
          <label class="sl-mch__field">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.lot.balance') }}</span>
            <input
              v-model="estudio.balanceCm"
              class="sl-mch__input"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.1"
              :placeholder="t('sections.igualacion.flow.study.phBalance')"
            />
          </label>
        </div>
        <p v-if="estudioRes.estado === 'vacio'" class="sl-mch__small">
          {{ t('sections.igualacion.flow.study.need') }}
        </p>
        <p v-else-if="estudioRes.estado === 'peso'" class="sl-mch__hint">
          {{
            t('sections.igualacion.flow.study.tooLight', {
              min: fmt(estudioRes.minPeso ?? 0, 1),
            })
          }}
        </p>
        <p v-else-if="estudioRes.estado === 'no'" class="sl-mch__hint">
          {{ t('sections.igualacion.flow.study.no') }}
        </p>
        <p v-else class="sl-mch__studyOut">
          <span class="sl-mch__studyTag">{{ t('sections.igualacion.flow.study.solution') }}</span>
          <strong class="sl-mch__studyValue">
            {{
              estudioRes.tw !== null
                ? t('sections.igualacion.flow.study.okPro', {
                    sw: fmt(estudioRes.sw ?? 0, 1),
                    tw: fmt(estudioRes.tw, 1),
                  })
                : t('sections.igualacion.flow.study.ok', {
                    sw: fmt(estudioRes.sw ?? 0, 1),
                  })
            }}
          </strong>
          <span v-if="cfg.pro && estudioRes.tw === null" class="sl-mch__small">
            {{ t('sections.igualacion.flow.study.noTw') }}
          </span>
        </p>
      </div>
    </div>

    <!-- 3 · techos -->
    <div class="sl-mch__card">
      <div class="sl-mch__head">
        <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.limits.title') }}</h3>
        <p class="sl-mch__small sl-mch__small--strong">
          {{ t('sections.igualacion.flow.limits.sub') }}
        </p>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.limits.lead') }}</p>
      </div>
      <div class="sl-mch__grid">
        <label class="sl-mch__field">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.limits.weight') }}</span>
          <input
            v-model.number="cfg.limitWeightG"
            class="sl-mch__input"
            type="number"
            inputmode="decimal"
            min="0"
            step="1"
            placeholder="—"
            :title="t('sections.igualacion.flow.tip.limit.weight')"
            @change="cfg.limitWeightG = techo(cfg.limitWeightG) ?? null"
          />
        </label>
        <label class="sl-mch__field">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.limits.balance') }}</span>
          <input
            v-model.number="cfg.limitBalanceCm"
            class="sl-mch__input"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.1"
            placeholder="—"
            :title="t('sections.igualacion.flow.tip.limit.balance')"
            @change="cfg.limitBalanceCm = techo(cfg.limitBalanceCm) ?? null"
          />
        </label>
        <label class="sl-mch__field">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.limits.sw') }}</span>
          <input
            v-model.number="cfg.limitSw"
            class="sl-mch__input"
            type="number"
            inputmode="decimal"
            min="0"
            step="1"
            placeholder="—"
            :title="t('sections.igualacion.flow.tip.limit.sw')"
            @change="cfg.limitSw = techo(cfg.limitSw) ?? null"
          />
        </label>
        <label class="sl-mch__field">
          <span class="sl-mch__label">{{ t('sections.igualacion.flow.limits.tw') }}</span>
          <input
            v-model.number="cfg.limitTw"
            class="sl-mch__input"
            type="number"
            inputmode="decimal"
            min="0"
            step="1"
            placeholder="—"
            :title="t('sections.igualacion.flow.tip.limit.tw')"
            @change="cfg.limitTw = techo(cfg.limitTw) ?? null"
          />
        </label>
      </div>
    </div>

    <!-- fase 2 · modificación (E3): dónde va cada gramo -->
    <header class="sl-mch__phase">
      <span class="sl-mch__phaseTag">{{ t('sections.igualacion.flow.phase.editTag') }}</span>
      <div class="sl-mch__phaseText">
        <h2 class="sl-mch__phaseTitle">{{ t('sections.igualacion.flow.phase.edit') }}</h2>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.phase.editLead') }}</p>
      </div>
    </header>

    <!-- zonas vetadas: dónde NO va masa (T2) -->
    <div class="sl-mch__card">
      <div class="sl-mch__head">
        <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.zones.title') }}</h3>
        <p class="sl-mch__small">{{ t('sections.igualacion.flow.zones.lead') }}</p>
      </div>
      <div class="sl-mch__seg" role="group">
        <button
          v-for="z in ZONES"
          :key="z"
          class="sl-mch__segBtn"
          :class="{ 'sl-mch__segBtn--on': cfg.bannedZones.includes(z) }"
          type="button"
          :aria-pressed="cfg.bannedZones.includes(z)"
          :title="t('sections.igualacion.flow.zones.tip', { zone: t(zoneKey(z)) })"
          @click="toggleZone(z)"
        >
          {{ t(zoneKey(z)) }}
        </button>
      </div>
    </div>

    <!-- 4 · resultado -->
    <div class="sl-mch__card">
      <h3 class="sl-mch__h3">{{ t('sections.igualacion.flow.result.title') }}</h3>

      <p v-if="!racquets.length" class="sl-mch__empty">
        {{ t('sections.igualacion.flow.result.needLot') }}
      </p>
      <p v-else-if="!ready" class="sl-mch__empty">
        {{ t('sections.igualacion.flow.result.needSw') }}
      </p>
      <p v-else-if="!result" class="sl-mch__empty">
        {{ t('sections.igualacion.flow.result.needIncluded') }}
      </p>

      <template v-else-if="!result.feasible">
        <p class="sl-mch__empty">{{ t(reasonKey, { campos: camposCero }) }}</p>
        <p v-if="motivoTexto" class="sl-mch__small">{{ motivoTexto }}</p>
      </template>

      <template v-else>
        <div class="sl-mch__summary">
          <div class="sl-mch__stat">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.result.wStar') }}</span>
            <strong class="sl-mch__big">{{ fmt(result.weightTargetG, 1) }} g</strong>
          </div>
          <div class="sl-mch__stat">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.result.target') }}</span>
            <strong class="sl-mch__big">
              <template v-if="result.target.balanceCm !== undefined"
                >{{ fmt(result.target.balanceCm, 1) }} cm</template
              >
              <template
                v-if="result.target.balanceCm !== undefined && result.target.sw !== undefined"
              >
                ·
              </template>
              <template v-if="result.target.sw !== undefined"
                >sw {{ fmt(result.target.sw, 1) }}{{ UNIT_ST }}</template
              >
              <template v-if="cfg.pro && result.target.tw !== undefined">
                · tw {{ fmt(result.target.tw, 1) }}{{ UNIT_ST }}</template
              >
            </strong>
          </div>
          <div
            v-if="result.bottleneck"
            class="sl-mch__stat"
            :title="t('sections.igualacion.flow.result.bottleneckTip')"
          >
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.result.bottleneck') }}</span>
            <strong class="sl-mch__big">
              {{ nameById.get(result.bottleneck.racquetId) ?? result.bottleneck.racquetId }}
            </strong>
            <span class="sl-mch__small">
              {{
                t('sections.igualacion.flow.result.bottleneckBy', {
                  metric: t(metricKey(result.bottleneck.metric)),
                })
              }}
            </span>
          </div>
        </div>

        <ul v-if="result.warnings.length" class="sl-mch__warns">
          <li v-for="(w, i) in result.warnings" :key="i">
            <template v-if="w.code === 'missing-tw'">
              {{ t('sections.igualacion.flow.warn.missingTw') }}
            </template>
            <template v-else>
              {{
                t(`sections.igualacion.flow.warn.${w.code}`, {
                  racquet: w.racquetId ? (nameById.get(w.racquetId) ?? w.racquetId) : '',
                  value: w.value !== undefined ? fmt(w.value, 1) : '',
                  limit: w.limit !== undefined ? fmt(w.limit, 1) : '',
                })
              }}
            </template>
          </li>
          <li v-if="sugerenciaTexto">{{ sugerenciaTexto }}</li>
        </ul>

        <!-- Búsqueda profunda (F4): opcional, solo corre si la pide el técnico -->
        <div class="sl-mch__deep">
          <button
            type="button"
            class="sl-btn sl-btn--ghost"
            data-testid="deep-search"
            :disabled="deepBusy"
            :title="t('sections.igualacion.flow.deep.runTip')"
            @click="buscarProfunda"
          >
            <FontAwesomeIcon v-if="deepBusy" :icon="faCircleNotch" spin />
            {{
              deepBusy
                ? t('sections.igualacion.flow.deep.running')
                : t('sections.igualacion.flow.deep.run')
            }}
          </button>
          <p v-if="deepBusy" class="sl-mch__small" role="status">
            {{ t('sections.igualacion.flow.deep.hint') }}
          </p>
        </div>
        <p class="sl-mch__note">{{ t('sections.igualacion.flow.deep.note') }}</p>

        <div v-if="deepResult && deepTexto" class="sl-mch__deepOut" data-testid="deep-output">
          <p class="sl-mch__label">{{ t('sections.igualacion.flow.deep.resultLabel') }}</p>
          <p class="sl-mch__small" role="status">{{ deepTexto }}</p>
          <p v-if="deepNota" class="sl-mch__small">{{ deepNota }}</p>
        </div>

        <!-- M1 · solo objetivo: cuánto le falta a cada una -->
        <div v-if="cfg.mode === 'none'" class="sl-mch__block">
          <p class="sl-mch__label">{{ t('sections.igualacion.flow.result.needs') }}</p>
          <ul class="sl-mch__needs">
            <li v-for="need in result.needs" :key="need.racquetId">
              <span class="sl-mch__name">{{ nameById.get(need.racquetId) ?? need.racquetId }}</span>
              <strong class="sl-mch__num">+{{ fmt(need.addedG, 1) }} g</strong>
            </li>
          </ul>
          <p class="sl-mch__small">
            {{ t('sections.igualacion.flow.result.onlyTargetNote') }}
          </p>
        </div>

        <!-- Planes · hasta 3 alternativas -->
        <!-- T5: cómo se presentan los planes (el orden cambia la letra) -->
        <div v-if="plans.length" class="sl-mch__order">
          <label class="sl-mch__field sl-mch__field--wide">
            <span class="sl-mch__label">{{ t('sections.igualacion.flow.plan.order') }}</span>
            <select v-model="cfg.planOrder" class="sl-mch__input">
              <option value="polar">{{ t('sections.igualacion.flow.plan.orderPolar') }}</option>
              <option value="pieces">{{ t('sections.igualacion.flow.plan.orderPieces') }}</option>
              <option value="even">{{ t('sections.igualacion.flow.plan.orderEven') }}</option>
            </select>
          </label>
        </div>

        <div v-if="plans.length" class="sl-mch__plans">
          <details v-for="(plan, i) in plans" :key="plan.id" class="sl-mch__plan" open>
            <summary class="sl-mch__planHead">
              <h4 class="sl-mch__planTitle">
                {{
                  plan.id === 'plan-deep'
                    ? t('sections.igualacion.flow.deep.planTitle')
                    : t('sections.igualacion.flow.plan.title', { n: planLetter(i) })
                }}
              </h4>
              <p class="sl-mch__small" :title="t('sections.igualacion.flow.plan.summaryTip')">
                {{ t('sections.igualacion.flow.plan.total', { g: fmt(plan.totalAddedG, 1) }) }}
                · {{ t('sections.igualacion.flow.plan.pieces', { n: plan.pieces }) }} ·
                {{ t('sections.igualacion.flow.plan.hoop', { n: plan.hoopPieces }) }} ·
                {{ t('sections.igualacion.flow.plan.neck', { cm: fmt(plan.neckCm, 1) })
                }}<template v-if="tendency(plan)"> · {{ tendency(plan) }}</template>
              </p>
            </summary>

            <div class="sl-mch__planBody">
              <!-- retoque a mano (T8): el botón, lo que no se guarda y los
                   techos que el retoque haya hecho saltar -->
              <div class="sl-mch__planTools">
                <button
                  type="button"
                  class="sl-btn"
                  :class="editPlanId === plan.id ? 'sl-btn--primary' : 'sl-btn--ghost'"
                  @click="toggleEdit(plan)"
                >
                  {{
                    t(
                      editPlanId === plan.id
                        ? 'sections.igualacion.flow.plan.editDone'
                        : 'sections.igualacion.flow.plan.edit',
                    )
                  }}
                </button>
                <button
                  v-if="editPlanId === plan.id"
                  type="button"
                  class="sl-btn sl-btn--ghost"
                  data-testid="plan-reset"
                  @click="resetEdit(plan)"
                >
                  {{ t('sections.igualacion.flow.plan.resetEdit') }}
                </button>
              </div>
              <ul v-if="editWarnings(plan).length" class="sl-mch__warns">
                <li v-for="w in editWarnings(plan)" :key="w" role="alert">{{ w }}</li>
              </ul>

              <div v-for="rp in plan.perRacquet" :key="rp.racquetId" class="sl-mch__rp">
                <p class="sl-mch__name">{{ nameById.get(rp.racquetId) ?? rp.racquetId }}</p>

                <div class="sl-mch__tableWrap">
                  <table class="sl-mch__table">
                    <thead>
                      <tr>
                        <th></th>
                        <th>{{ t('sections.igualacion.flow.lot.weight') }}</th>
                        <th>{{ t('sections.igualacion.flow.lot.balance') }}</th>
                        <th>{{ t('sections.igualacion.flow.lot.sw') }}</th>
                        <th v-if="cfg.pro">{{ t('sections.igualacion.flow.lot.tw') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr class="sl-mch__tr--before">
                        <th>{{ t('sections.igualacion.flow.plan.before') }}</th>
                        <td class="sl-mch__num">
                          {{ fmt(racquetOf(rp.racquetId)?.weightG ?? 0, 1) }}
                        </td>
                        <td class="sl-mch__num">
                          {{ fmt(racquetOf(rp.racquetId)?.balanceCm ?? 0, 1) }}
                        </td>
                        <td class="sl-mch__num">{{ fmt(racquetOf(rp.racquetId)?.sw ?? 0, 1) }}</td>
                        <td v-if="cfg.pro" class="sl-mch__num">
                          {{ fmt(racquetOf(rp.racquetId)?.tw ?? 0, 1) }}
                        </td>
                      </tr>
                      <tr class="sl-mch__tr--after">
                        <th>{{ t('sections.igualacion.flow.plan.after') }}</th>
                        <td class="sl-mch__num">{{ fmt(rp.after.weightG, 1) }}</td>
                        <td class="sl-mch__num">{{ fmt(rp.after.balanceCm, 1) }}</td>
                        <td class="sl-mch__num">{{ fmt(rp.after.sw, 1) }}</td>
                        <td v-if="cfg.pro" class="sl-mch__num">{{ fmt(rp.after.tw ?? 0, 1) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- desviación de cada métrica frente al objetivo (C4b) -->
                <div class="sl-mch__deltas">
                  <p class="sl-mch__label">
                    {{ t('sections.igualacion.flow.plan.vsTarget') }}
                  </p>
                  <ul class="sl-mch__deltasList">
                    <li
                      v-for="d in deltasOf(plan, rp)"
                      :key="d.label"
                      class="sl-mch__chip"
                      :class="d.ok ? 'sl-mch__chip--ok' : 'sl-mch__chip--off'"
                      :title="
                        d.ok
                          ? t('sections.igualacion.flow.plan.deltaOk')
                          : t('sections.igualacion.flow.plan.deltaOff')
                      "
                    >
                      <span class="sl-mch__chipLabel">{{ d.label }}</span>
                      <strong class="sl-mch__num">{{ d.value }}</strong>
                      <span aria-hidden="true">{{ d.ok ? '✓' : '✕' }}</span>
                    </li>
                  </ul>
                  <p v-if="holguraOf(plan, rp)" class="sl-mch__small">
                    {{ holguraOf(plan, rp) }}
                  </p>
                </div>

                <ul class="sl-mch__adds">
                  <!-- una fila por POSICIÓN, con la masa sumada: lo que
                       hay que montar de una sentada en el banco -->
                  <template v-if="editPlanId !== plan.id">
                    <li v-for="(g, gi) in addsDe(rp)" :key="`${g.a.zone}-${gi}`">
                      <span>{{ t(zoneKey(g.a.zone)) }}</span>
                      <strong class="sl-mch__num">+{{ fmt(g.massG, 1) }} g</strong>
                      <span v-if="g.pinned" class="sl-mch__pinTag">
                        {{ t('sections.igualacion.flow.lot.pinned') }}
                      </span>
                      <span class="sl-mch__small">
                        <template v-if="isPaired(g.a)">
                          {{ t('sections.igualacion.flow.plan.pair', { r: fmt(g.a.rCm, 1) }) }}
                        </template>
                        <template v-else>{{ t('sections.igualacion.flow.plan.axis') }}</template>
                      </span>
                    </li>
                  </template>

                  <!-- en edición, pieza a pieza: cada una tiene su campo -->
                  <template v-else>
                    <li
                      v-for="(a, k) in rp.additions"
                      :key="k"
                      :class="
                        editPlanId === plan.id && k >= pinCount(rp.racquetId)
                          ? 'sl-mch__pieceEdit'
                          : ''
                      "
                    >
                      <!-- masa fija: intocable aquí, ya tiene su editor en el lote -->
                      <template v-if="k < pinCount(rp.racquetId)">
                        <span>{{ t(zoneKey(a.zone)) }}</span>
                        <strong class="sl-mch__num">+{{ fmt(a.massG, 1) }} g</strong>
                        <span class="sl-mch__pinTag">
                          {{ t('sections.igualacion.flow.lot.pinned') }}
                        </span>
                        <span class="sl-mch__small">
                          <template v-if="isPaired(a)">
                            {{ t('sections.igualacion.flow.plan.pair', { r: fmt(a.rCm, 1) }) }}
                          </template>
                          <template v-else>{{ t('sections.igualacion.flow.plan.axis') }}</template>
                        </span>
                      </template>

                      <!-- retocable (T8): mismo dibujo que la masa fija —
                         campo con etiqueta, posición (con libre en cm) y
                         la papelera al final -->
                      <template v-else>
                        <label class="sl-mch__field">
                          <span class="sl-mch__label">
                            {{ t('sections.igualacion.flow.lot.pinMass') }}
                          </span>
                          <input
                            class="sl-mch__input"
                            type="number"
                            inputmode="decimal"
                            :min="cfg.stepG"
                            :step="cfg.stepG"
                            :value="massInput(a.massG)"
                            @change="setPieceMass(plan, rp, k, $event)"
                          />
                        </label>
                        <label class="sl-mch__field">
                          <span class="sl-mch__label">
                            {{ t('sections.igualacion.flow.lot.pinPos') }}
                          </span>
                          <select
                            class="sl-mch__input"
                            :value="a.zone"
                            @change="
                              movePiece(
                                plan,
                                rp,
                                k,
                                ($event.target as HTMLSelectElement).value as MatchZone['id'],
                              )
                            "
                          >
                            <option
                              v-for="z in MATCH_ZONES"
                              :key="z.id"
                              :value="z.id"
                              :disabled="cfg.bannedZones.includes(z.id)"
                              :title="
                                cfg.bannedZones.includes(z.id)
                                  ? t('sections.igualacion.flow.plan.zoneVetoed')
                                  : ''
                              "
                            >
                              {{ t(zoneKey(z.id)) }}
                            </option>
                          </select>
                        </label>
                        <label class="sl-mch__field">
                          <span class="sl-mch__label">
                            {{ t('sections.igualacion.flow.plan.posCm') }}
                          </span>
                          <input
                            class="sl-mch__input"
                            type="number"
                            inputmode="decimal"
                            min="0"
                            max="68.5"
                            step="0.1"
                            :value="cmInput(a.xCm)"
                            @change="setPieceCm(plan, rp, k, $event)"
                          />
                        </label>
                        <button
                          type="button"
                          class="sl-mch__icon"
                          :aria-label="t('sections.igualacion.flow.plan.delPiece')"
                          :title="t('sections.igualacion.flow.plan.delPiece')"
                          @click="removePiece(plan, rp, k)"
                        >
                          <FontAwesomeIcon :icon="faTrash" aria-hidden="true" />
                        </button>
                      </template>
                    </li>
                  </template>

                  <li v-if="editPlanId === plan.id" class="sl-mch__addRow">
                    <button type="button" class="sl-btn sl-btn--ghost" @click="addPiece(plan, rp)">
                      <FontAwesomeIcon :icon="faPlus" aria-hidden="true" />
                      {{ t('sections.igualacion.flow.plan.addPiece') }}
                    </button>
                  </li>
                </ul>

                <!-- esquema de ESTA raqueta dentro del plan -->
                <details class="sl-mch__acc">
                  <summary class="sl-mch__accSum">
                    {{ t('sections.igualacion.flow.plan.drawing') }}
                  </summary>
                  <div class="sl-mch__draw">
                    <p v-if="editPlanId === plan.id" class="sl-mch__small">
                      {{ t('sections.igualacion.flow.plan.dragHint') }}
                    </p>
                    <svg
                      class="sl-mch__svg"
                      :viewBox="RACQUET.fullViewBox"
                      fill="none"
                      role="img"
                      :aria-label="t('sections.igualacion.flow.plan.drawingAria')"
                    >
                      <RacquetArt inline :strings="true" />
                      <g
                        v-for="b in ballsOf(rp)"
                        :key="b.id"
                        class="sl-mch__ball"
                        :class="{
                          'sl-mch__ball--on': ballOn(b.id),
                          'sl-mch__ball--grab': ballMovable(plan, rp, ballPiece(b.id)),
                        }"
                        :tabindex="ballMovable(plan, rp, ballPiece(b.id)) ? 0 : -1"
                        :aria-label="`${b.label} · ${fmt(b.cm, 1)} cm`"
                        @pointerdown.prevent="startBallDrag($event, plan, rp, b.id)"
                        @pointermove="moveBallDrag($event)"
                        @pointerup="endBallDrag($event)"
                        @pointercancel="endBallDrag($event)"
                        @keydown="ballKey($event, plan, rp, b.id)"
                      >
                        <MassDot
                          :x="b.x"
                          :y="b.y"
                          :label="b.label"
                          :tone="b.tone"
                          :active="ballOn(b.id)"
                        />
                      </g>
                    </svg>
                  </div>
                </details>
              </div>
            </div>
          </details>
        </div>
      </template>
    </div>

    <!-- 5 · guardar y compartir (T9): enlace y QR sin pintar la URL, y la
         lista de guardados — siempre visible, que es por si se vacía el
         lote y quieres recuperar uno -->
    <div class="sl-mch__card">
      <p v-if="shareError" class="sl-mch__hint" role="alert">
        {{ t('sections.igualacion.flow.save.badLink') }}
      </p>

      <h3 v-if="!racquets.length" class="sl-mch__h3">
        {{ t('sections.igualacion.flow.save.title') }}
      </h3>
      <QrPanel
        v-else
        :url="shareUrl"
        :name-initial="savedName"
        title-key="sections.igualacion.flow.save.title"
        hint-key="sections.igualacion.flow.save.hint"
        name-key="sections.igualacion.flow.save.name"
        file-name-base="swinglab-igualacion"
        @save="saveMatching"
      />

      <p v-if="!racquets.length" class="sl-mch__empty">
        {{ t('sections.igualacion.flow.save.needLot') }}
      </p>

      <SavedList
        :key="savedTick"
        kind="matching"
        title-key="sections.igualacion.flow.save.list"
        empty-key="sections.igualacion.flow.save.empty"
        @load-matching="applySnapshot"
        @loaded="onLoaded"
        @update="saveMatching"
      />
    </div>
  </section>
</template>

<style scoped>
.sl-mch {
  display: grid;
  /* Pista de mín 0: sin esto la columna `auto` se floja al min-content del
     buscador (272 px) y a 320 px la caja se desborda (E11). */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-5);
}

.sl-mch__head {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-mch__h3 {
  margin: 0;
  font-size: var(--sl-text-md, 1rem);
}

.sl-mch__small {
  margin: 0;
  max-width: 68ch;
  /* secundario: por debajo del cuerpo (16) y de los títulos (16/18) */
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Nota de la búsqueda profunda: se lee sin acercarse, pero sigue siendo
   texto secundario — nunca por encima del cuerpo ni de un título. */
.sl-mch__note {
  margin: 0;
  max-width: 68ch;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-mch__card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-3);
  align-content: start;
  padding: var(--sl-space-4);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-alt);
}

/* Cabecera de fase (E3): separa el estudio de la modificación sin
   tarjeta, para que no se confunda con un paso más. */
.sl-mch__phase {
  display: flex;
  align-items: flex-start;
  gap: var(--sl-space-3);
  margin-top: var(--sl-space-3);
  padding: var(--sl-space-3) var(--sl-space-4);
  border-left: 3px solid var(--sl-accent);
  background: var(--sl-bg-alt);
  border-radius: 0 var(--sl-radius-md) var(--sl-radius-md) 0;
}

.sl-mch__phaseTag {
  flex: 0 0 auto;
  padding: 2px var(--sl-space-2);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-accent);
  color: var(--sl-bg);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
}

.sl-mch__phaseText {
  display: grid;
  gap: 2px;
}

.sl-mch__phaseTitle {
  margin: 0;
  font-size: var(--sl-text-lg);
}

.sl-mch__empty {
  margin: 0;
  padding: var(--sl-space-4);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text-mute);
}

.sl-mch__add {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sl-space-4);
}

.sl-mch__addSearch {
  min-width: 0;
}

.sl-mch__form {
  display: grid;
  gap: var(--sl-space-3);
  align-content: start;
}

/* Cabecera del panel de ficha: foto + quién es y en qué estado está. */
.sl-mch__fichaHead {
  display: flex;
  align-items: center;
  gap: var(--sl-space-3);
  min-width: 0;
}

.sl-mch__photo {
  flex: 0 0 auto;
  width: 3.5rem;
}

/* Medidas de serie de la ficha elegida (catálogo, solo lectura). */
.sl-mch__serie {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3) var(--sl-space-4);
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-mch__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  gap: var(--sl-space-3);
  /* Las etiquetas pueden ocupar una o dos líneas: con la caja de la
     etiqueta igualada y el campo pegado al pie, todas las cajas de texto
     de la fila quedan a la misma altura. */
  align-items: end;
}

.sl-mch__grid .sl-mch__label {
  line-height: 1.4;
  min-height: calc(2 * 1.4em);
}

/* Fila de medidas: peso · balance · SW · TW, dos a dos en móvil y las
   cuatro juntas cuando hay sitio. */
.sl-mch__row4 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-3);
}

@media (min-width: 640px) {
  .sl-mch__row4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.sl-mch__field {
  display: grid;
  gap: var(--sl-space-1);
  min-width: 0;
}

.sl-mch__field--wide {
  max-width: 12rem;
}

.sl-mch__label {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* Etiquetas de bloque (Tolerancias, Igualación, Modo de igualación…):
   en negrita y un punto más de cuerpo — con el mismo estilo que las de
   campo se perdían entre los inputs (21/12/2026). Las etiquetas de
   campo (span) siguen como estaban. */
p.sl-mch__label {
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
}

/* Respuesta del estudio: centrada, con el dato en color de acento y en
   negrita — sin recuadro, que el bloque azul quedaba como un pegote. */
.sl-mch__studyOut {
  display: grid;
  gap: 2px;
  margin: 0;
  text-align: center;
}

.sl-mch__studyTag {
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-mch__studyValue {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
}

/* El texto de entrada ocupa todo el ancho de la tarjeta: con el tope de
   68ch se partía en dos líneas y parecía una columna. */
.sl-mch__studyLead {
  max-width: none;
}

/* Los dos textos que pedí en seminegrita: mismo tamaño que el
   resto de párrafos de la pantalla (16 px) y peso medio. */
.sl-mch__small--strong {
  font-weight: var(--sl-weight-medium);
}

/* Respiración extra encima del bloque de zonas: separa los topes numéricos
   de la condición espacial. */
.sl-mch__block--sep {
  margin-top: var(--sl-space-5);
}

.sl-mch__input {
  width: 100%;
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-control);
  color: var(--sl-text);
  font: inherit;
}

.sl-mch__input:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 1px;
}

.sl-mch__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
}

.sl-mch__hint {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-warning, #b26a00);
}

.sl-mch__btn {
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-4);
  border: 1px solid var(--sl-accent);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent);
  color: var(--sl-on-accent, #fff);
  font: inherit;
  font-weight: var(--sl-weight-bold);
  cursor: pointer;
}

.sl-mch__btn--ghost {
  background: transparent;
  color: var(--sl-text);
  border-color: var(--sl-border);
}

.sl-mch__btn:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 2px;
}

.sl-mch__list {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mch__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--sl-space-3);
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

/* Con sitio de sobra, las specs y los botones pasan a su columna. */
@media (min-width: 720px) {
  .sl-mch__row {
    grid-template-columns: auto minmax(9rem, 1fr) auto auto;
  }
}

.sl-mch__rowPhoto {
  width: 3rem;
}

.sl-mch__rowId {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.sl-mch__rowId .sl-mch__small {
  margin: 0;
}

.sl-mch__rowBtns {
  display: flex;
  gap: var(--sl-space-2);
  grid-column: 1 / -1;
  justify-content: flex-end;
}

@media (min-width: 720px) {
  .sl-mch__rowBtns {
    grid-column: auto;
  }
}

.sl-mch__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--sl-tap);
  min-height: var(--sl-tap);
  padding: 0;
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text);
  font: inherit;
  cursor: pointer;
}

.sl-mch__icon--danger {
  color: var(--sl-danger, #b3261e);
  border-color: currentColor;
}

.sl-mch__icon:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 2px;
}

.sl-mch__row--out {
  opacity: 0.55;
}

.sl-mch__check {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
  min-width: 0;
  flex: 1 1 14rem;
}

.sl-mch__check--pro {
  flex: 0 0 auto;
}

.sl-mch__name {
  font-weight: var(--sl-weight-bold);
  overflow-wrap: anywhere;
}

/* Masa fija (T4a): píldoras de lo ya puesto y su formulario de alta. */
.sl-mch__pins {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mch__chip--pin {
  padding-right: var(--sl-space-1);
}

.sl-mch__chipDel {
  min-width: 1.75rem;
  min-height: 1.75rem;
  border: 0;
  background: transparent;
  color: var(--sl-text-mute);
  font: inherit;
  font-size: var(--sl-text-md, 1rem);
  line-height: 1;
  cursor: pointer;
}

.sl-mch__chipDel:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 1px;
}

/* Masa fija: una fila de campos con los iconos al final y, debajo, el
   «en todas las raquetas» (E2). */
.sl-mch__pinForm {
  grid-column: 1 / -1;
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-3);
  border: 1px dashed var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-mch__pinRow {
  display: flex;
  flex-wrap: nowrap;
  align-items: flex-end;
  gap: var(--sl-space-3);
}

.sl-mch__pinRow .sl-mch__field {
  flex: 1 1 8rem;
  min-width: 0;
}

.sl-mch__pinActions {
  display: flex;
  gap: var(--sl-space-2);
  flex: 0 0 auto;
}

/* El «en todas» va a su línea, a la izquierda. */
.sl-mch__pinAll {
  justify-self: start;
}

.sl-mch__icon--ok {
  border-color: var(--sl-success);
  color: var(--sl-success);
}

.sl-mch__icon--on {
  border-color: var(--sl-accent);
  color: var(--sl-accent);
}

.sl-mch__pinTag {
  padding: 1px var(--sl-space-2);
  border: 1px solid var(--sl-accent);
  border-radius: var(--sl-radius-pill);
  color: var(--sl-accent);
  font-size: var(--sl-text-xs);
  white-space: nowrap;
}

.sl-mch__specs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-4);
  margin: 0;
}

.sl-mch__spec {
  display: grid;
  gap: 2px;
}

.sl-mch__spec dt {
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
}

.sl-mch__spec dd {
  margin: 0;
  font-weight: var(--sl-weight-bold);
}

.sl-mch__num {
  font-variant-numeric: tabular-nums;
  font-weight: var(--sl-weight-bold);
}

.sl-mch__block {
  display: grid;
  gap: var(--sl-space-3);
}

.sl-mch__seg {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
}

.sl-mch__segBtn {
  min-height: var(--sl-tap);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-bg);
  color: var(--sl-text);
  font: inherit;
  cursor: pointer;
}

.sl-mch__segBtn--on {
  border-color: var(--sl-accent);
  background: var(--sl-accent);
  color: var(--sl-on-accent, #fff);
  font-weight: var(--sl-weight-bold);
}

.sl-mch__summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: var(--sl-space-3);
}

.sl-mch__stat {
  display: grid;
  gap: var(--sl-space-1);
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-mch__big {
  font-size: var(--sl-text-md, 1rem);
  overflow-wrap: anywhere;
}

/* Dispersión: el bloque que más pesa del resumen, con su veredicto. */
.sl-mch__spread {
  display: grid;
  gap: var(--sl-space-2);
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-left: 4px solid var(--sl-accent);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

/* El título del bloque va en negrita: es lo que hay que mirar. */
.sl-mch__spread > .sl-mch__label {
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}

.sl-mch__spreadList {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mch__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--sl-space-2);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
}

/* Todo el chip en negrita: es el dato que hay que mirar. */
.sl-mch__chipLabel {
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}

.sl-mch__tol {
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text-mute);
}

.sl-mch__chip--ok {
  border-color: var(--sl-success);
}

.sl-mch__chip--ok .sl-mch__num {
  color: var(--sl-success);
}

.sl-mch__chip--off {
  border-color: var(--sl-warning);
  background: transparent;
}

.sl-mch__chip--off .sl-mch__num {
  color: var(--sl-warning);
}

.sl-mch__warns {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-warning, #b26a00);
  border-radius: var(--sl-radius-md);
  background: var(--sl-warning-bg, transparent);
  color: var(--sl-text);
  list-style: none;
  font-size: var(--sl-text-sm);
}

.sl-mch__needs {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mch__needs li {
  display: flex;
  justify-content: space-between;
  gap: var(--sl-space-3);
  padding: var(--sl-space-2) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
}

/* Búsqueda profunda (F4): botón opcional y su respuesta */
.sl-mch__deep {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-3);
}

.sl-mch__deepOut {
  display: grid;
  gap: var(--sl-space-2);
  margin: 0;
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  color: var(--sl-text);
  font-size: var(--sl-text-sm);
}

/* T5: el combo de presentación, pegado a los planes; ancho para que se
   lea entera la opción más larga. */
.sl-mch__order {
  margin-top: var(--sl-space-2);
}

.sl-mch__order .sl-mch__field--wide {
  max-width: 22rem;
}

.sl-mch__plans {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-mch__plan {
  padding: var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
}

/* La cabecera es el `summary`: se pulsa para abrir o cerrar la
   alternativa entera (A y B, cada una por su lado). */
.sl-mch__planHead {
  display: grid;
  gap: var(--sl-space-1);
  position: relative;
  padding-right: 1.5rem;
  cursor: pointer;
  list-style: none;
}

.sl-mch__planHead::-webkit-details-marker {
  display: none;
}

/* Caret: hacia abajo si está abierta, hacia la derecha si está cerrada. */
.sl-mch__planHead::after {
  content: '';
  position: absolute;
  top: 0.45em;
  right: 0.15em;
  width: 0.5em;
  height: 0.5em;
  border-right: 2px solid var(--sl-text-mute);
  border-bottom: 2px solid var(--sl-text-mute);
  transform: rotate(45deg);
}

.sl-mch__plan:not([open]) > .sl-mch__planHead::after {
  transform: rotate(-45deg);
}

.sl-mch__planHead:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 2px;
}

.sl-mch__planBody {
  display: grid;
  gap: var(--sl-space-3);
  margin-top: var(--sl-space-3);
}

/* Retoque del plan (T8): el botón; la fila de piezas usa el mismo
   dibujo que la masa fija (campos con etiqueta + icono). */
.sl-mch__planTools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sl-space-2);
}

/* Pieza retocable: tres campos iguales y la papelera al final, todo en
   la misma línea de base (rejilla: las columnas cuadran entre filas). */
.sl-mch__adds li.sl-mch__pieceEdit {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  align-items: end;
  gap: var(--sl-space-3);
  width: 100%;
  padding: var(--sl-space-2) var(--sl-space-3);
  border-radius: var(--sl-radius-md);
}

.sl-mch__pieceEdit .sl-mch__field {
  min-width: 0;
}

.sl-mch__pieceEdit .sl-mch__label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sl-mch__pieceEdit .sl-mch__icon {
  margin-bottom: 6px;
}

/* «Añadir pieza»: sin píldora, pegada a la izquierda. */
.sl-mch__adds li.sl-mch__addRow {
  padding: 0;
  border: 0;
}

.sl-mch__planTitle {
  margin: 0;
  font-size: var(--sl-text-md, 1rem);
}

.sl-mch__rp {
  display: grid;
  gap: var(--sl-space-2);
  padding-top: var(--sl-space-2);
  border-top: 1px dashed var(--sl-border);
}

.sl-mch__tableWrap {
  overflow-x: auto;
}

.sl-mch__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--sl-text-sm);
}

.sl-mch__table th,
.sl-mch__table td {
  padding: var(--sl-space-1) var(--sl-space-2);
  text-align: right;
  border-bottom: 1px solid var(--sl-border);
}

.sl-mch__table thead th {
  color: var(--sl-text-mute);
  font-weight: var(--sl-weight-regular, 400);
}

.sl-mch__table tbody th {
  text-align: left;
  color: var(--sl-text-mute);
  font-weight: var(--sl-weight-regular, 400);
}

/* Antes en azul y después en naranja: el mismo par de colores que las
   bolas del esquema (acento / after). Peso medio: ni negrita ni normal. */
.sl-mch__table tbody .sl-mch__tr--before td {
  color: var(--sl-accent);
  font-weight: var(--sl-weight-medium);
}

.sl-mch__table tbody .sl-mch__tr--after td {
  color: var(--sl-after);
  font-weight: var(--sl-weight-medium);
}

/* Desviación frente al objetivo: el Δ de cada métrica con su veredicto. */
.sl-mch__deltas {
  display: grid;
  gap: var(--sl-space-2);
}

.sl-mch__deltasList {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-mch__adds {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--sl-text-sm);
}

.sl-mch__adds li {
  display: flex;
  align-items: baseline;
  gap: var(--sl-space-2);
  padding: var(--sl-space-1) var(--sl-space-2);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-pill);
}

/* Dibujo del plan: acordeón, para no llenar la pantalla de bolas. */
.sl-mch__acc {
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg);
}

.sl-mch__accSum {
  display: flex;
  align-items: center;
  min-height: var(--sl-tap);
  padding: var(--sl-space-3);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-bold);
  cursor: pointer;
}

.sl-mch__accSum:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: -2px;
}

.sl-mch__draw {
  display: grid;
  gap: var(--sl-space-2);
  padding: 0 var(--sl-space-3) var(--sl-space-3);
}

.sl-mch__draw p {
  margin: 0;
}

.sl-mch__svg {
  width: 100%;
  height: auto;
  max-width: 36rem;
  color: var(--sl-text);
}

/* Bola del esquema: arrastrable mientras se retoca el plan (T8). */
.sl-mch__ball {
  touch-action: none;
}

.sl-mch__ball--grab {
  cursor: grab;
}

.sl-mch__ball--on {
  cursor: grabbing;
}

.sl-mch__ball:focus-visible {
  outline: 2px solid var(--sl-accent);
  outline-offset: 2px;
}

/* --------------------------- impresión (T8) ---------------------------
   El PDF de /igualacion sale de `window.print()` (mismo flujo que el
   informe de Análisis): A4, tema claro y los esquemas abiertos solos
   (los abre el `beforeprint` global de App.vue). */
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  /* tema claro fijo: en papel no manda el tema oscuro */
  .sl-mch {
    --sl-text: #111;
    --sl-text-mute: #444;
    --sl-bg: #fff;
    --sl-bg-alt: #fff;
    --sl-bg-elv: #fff;
    --sl-bg-soft: #f2f2f2;
    --sl-border: #999;
    --sl-accent: #253c8d;
    gap: 8px;
    color: var(--sl-text);
    background: var(--sl-bg);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* no van al papel: controles y edición; los valores siguen en sus campos */
  .sl-mch button,
  .sl-mch input:not([type='number']),
  .sl-mch__seg,
  .sl-mch__check,
  .sl-mch__pinForm,
  .sl-mch__form {
    display: none !important;
  }

  .sl-mch__card,
  .sl-mch__plan,
  .sl-mch__rp,
  .sl-mch__draw {
    break-inside: avoid;
  }

  .sl-mch__card {
    border: 1px solid var(--sl-border);
  }
}
</style>
