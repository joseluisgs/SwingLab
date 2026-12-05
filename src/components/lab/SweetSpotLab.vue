<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { mgrI } from '@/services/physics/polarization'
import RacquetArt from './RacquetArt.vue'
import MassDot from './MassDot.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { RACQUET, cmToX, lateralToY } from './racquet'
import { SS_LEAD_G, sweetSpotState } from './sweetspot'

/**
 * Experimento 4 — «¿se mueve el punto dulce si muevo el plomo?»
 *
 * El punto dulce **no es un punto, es una banda** entre el centro de
 * percusión y el nodo de vibración (doc 01 §7.2). Ambos salen del MGR/I:
 *
 * ```
 * MGR/I = (0,001·M·980,5·h) / I_remo    →   CoP = 980,5 / MGR/I
 * nodo  = CoP + 5,4 cm
 * ```
 *
 * Colocar 6 g más hacia la punta sube `h` y `SW`, baja el MGR/I y **empuja la
 * banda hacia la punta**. Colocarlos en 3 y 9 solo altera SW y balance (el TW
 * no entra en la fórmula), así que el efecto es menor: la banda depende del
 * reparto longitudinal, no del lateral.
 *
 * Se dibuja el ÁREA (recortada al cordaje) y una regla ampliada debajo, donde
 * el desplazamiento de ~1 cm se ve con claridad.
 */
const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()

type PresetId = 'none' | 'twelve' | 'elevenOne' | 'tenTwo' | 'threeNine'

/**
 * Posiciones del aro (doc 01 §5): x desde la base del puño, r lateral.
 *
 * E5-6: `7.7` para «10 y 2» **no era una distancia**, era el ΔSW de la tabla
 * del doc 09 — el mismo error que había en el Exp 5. Aquí se usa el valor de
 * la elipse, igual que en `AxisSlider`, para que los dos dibujos coincidan.
 *
 * E4-7: mismas posiciones y **mismo orden** que el Exp 5 — faltaba `11 y 1`.
 */
const PRESETS: Record<PresetId, { x: number; r: number }> = {
  none: { x: 0, r: 0 },
  twelve: { x: 66, r: 0 },
  elevenOne: { x: 63.5, r: 8 },
  tenTwo: { x: 61, r: 12.13 },
  threeNine: { x: 54, r: 13 },
}

const ORDER: readonly PresetId[] = ['none', 'twelve', 'elevenOne', 'tenTwo', 'threeNine']
const LABEL: Record<PresetId, string> = {
  none: 'learn.ss.none',
  twelve: 'learn.clock.twelve',
  elevenOne: 'learn.clock.elevenOne',
  tenTwo: 'learn.clock.tenTwo',
  threeNine: 'learn.clock.threeNine',
}

const preset = ref<PresetId>('none')

/** `SlTabs` emite `string`; aquí se estrecha al tipo de los presets. */
function setPreset(key: string) {
  preset.value = key as PresetId
}

const isMetric = computed(() => settings.units === 'metric')

function fmt(value: number, decimals: number): string {
  return new Intl.NumberFormat(settings.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Estado resultante: masa, balance y SW con el plomo colocado.
 *
 * **E4-1:** «sin plomo» → `leadG = 0` → exactamente la base. Antes se
 * sumaban 6 g aunque el preset fuera `none` y la lectura decía
 * «Se mueve −0,6 cm» sin haber movido nada.
 */
const state = computed(() => {
  const p = PRESETS[preset.value]
  const leadG = preset.value === 'none' ? 0 : SS_LEAD_G
  return { ...sweetSpotState(leadG, p.x), lateral: p.r }
})

const band = computed(() => state.value.band)
const ratio = computed(() => mgrI(state.value.sw, state.value.mass, state.value.balanceCm))

/** Banda de la raqueta SIN plomo, para la referencia fantasma. */
const baseBand = computed(() => sweetSpotState(0, 0).band)

/**
 * La masa, **pintada en el gráfico** (M-1): el Exp 4 era el único de los
 * cinco que no la mostraba — el 1 pone «10,0 g» y el 2 y el 3 la llevan en
 * la bola. Con «sin plomo» no hay bola.
 *
 * Como en el Exp 5: sobre el eje va una bola con el total, y en las
 * posiciones laterales van **dos, mitad en cada lado del aro**.
 */
const leadDots = computed(() => {
  if (preset.value === 'none') return []
  const p = PRESETS[preset.value]
  /** «6 g» y «3 g»: sin decimal si es entero, con uno si no. */
  const g = (v: number) => `${fmt(v, Number.isInteger(v) ? 0 : 1)} g`
  if (p.r === 0) {
    return [{ x: cmToX(p.x), y: lateralToY(p.r), label: g(SS_LEAD_G) }]
  }
  return ([1, -1] as const).map((side) => ({
    x: cmToX(p.x),
    y: lateralToY(p.r, side),
    label: g(SS_LEAD_G / 2),
  }))
})

/* --------------------------- coordenadas --------------------------- */
const bandX1 = computed(() => cmToX(band.value.fromCm))
const bandX2 = computed(() => cmToX(band.value.toCm))
const baseX1 = computed(() => cmToX(baseBand.value.fromCm))
const baseX2 = computed(() => cmToX(baseBand.value.toCm))

/* -------- regla ampliada: aquí se ve el desplazamiento de ~1 cm -------- */
const RULE_FROM = 44 // cm
const RULE_TO = 56 // cm
const RULE_W = 640 // unidades del viewBox
/** Altura del viewBox: antes era 96 y la unidad pisaba los números (−4 px). */
const RULE_H = 140
/** Respiro lateral: sin él «44» empezaba en x = −9 y «56» acababa en 649. */
const RULE_PAD = 26

function ruleX(cm: number): number {
  const usable = RULE_W - RULE_PAD * 2
  return RULE_PAD + ((cm - RULE_FROM) / (RULE_TO - RULE_FROM)) * usable
}

const ruleBand1 = computed(() => ruleX(band.value.fromCm))
const ruleBand2 = computed(() => ruleX(band.value.toCm))
const ruleBase1 = computed(() => ruleX(baseBand.value.fromCm))
const ruleBase2 = computed(() => ruleX(baseBand.value.toCm))

/** Marcas de la regla: cada 2 cm. */
const ruleTicks = computed(() => {
  const out: { x: number; label: string }[] = []
  for (let cm = RULE_FROM; cm <= RULE_TO; cm += 2) {
    out.push({ x: ruleX(cm), label: fmt(cm, 0) })
  }
  return out
})

/** Desplazamiento de la banda respecto a la base, en cm. */
const shiftCm = computed(() => band.value.fromCm - baseBand.value.fromCm)

const shiftLabel = computed(() => {
  const v = shiftCm.value
  const sign = v > 0.04 ? '+' : v < -0.04 ? '−' : '±'
  return isMetric.value
    ? `${sign}${fmt(Math.abs(v), 1)} cm`
    : `${sign}${fmt(Math.abs(v) / 2.54, 2)} in`
})

/** Longitud de la banda (siempre ≈ 5,4 cm: es CoP → nodo). */
const widthLabel = computed(() => {
  const w = band.value.toCm - band.value.fromCm
  return isMetric.value ? `${fmt(w, 1)} cm` : `${fmt(w / 2.54, 2)} in`
})

function cmLabel(cm: number): string {
  return isMetric.value ? `${fmt(cm, 1)} cm` : `${fmt(cm / 2.54, 2)} in`
}
</script>

<template>
  <div class="sl-ss">
    <SlTabs
      :model-value="preset"
      :items="
        ORDER.map((id) => ({ key: id, label: id === 'none' ? t('learn.ss.none') : t(LABEL[id]) }))
      "
      :label="t('learn.ss.label')"
      @update:model-value="setPreset"
    >
      <!-- ===================== la raqueta con el ÁREA ===================== -->
      <div class="sl-exp__stage">
        <svg
          class="sl-ss__svg"
          :viewBox="RACQUET.fullViewBox"
          fill="none"
          role="img"
          :aria-label="t('learn.exp.a4')"
        >
          <defs>
            <clipPath id="ss-bed">
              <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" rx="145" ry="117" />
            </clipPath>
          </defs>

          <RacquetArt inline :strings="true" />
          <!-- banda de referencia (sin plomo), en punta de trazo -->
          <rect
            :x="baseX1"
            :y="RACQUET.axisY - 117"
            :width="baseX2 - baseX1"
            height="234"
            class="sl-ss__ghost"
            clip-path="url(#ss-bed)"
          />

          <!-- EL ÁREA: banda de comodidad, recortada al cordaje -->
          <rect
            :x="bandX1"
            :y="RACQUET.axisY - 117"
            :width="Math.max(bandX2 - bandX1, 2)"
            height="234"
            class="sl-ss__band"
            clip-path="url(#ss-bed)"
          />
          <line
            :x1="bandX1"
            :y1="RACQUET.axisY - 117"
            :x2="bandX1"
            :y2="RACQUET.axisY + 117"
            class="sl-ss__edge"
            clip-path="url(#ss-bed)"
          />
          <line
            :x1="bandX2"
            :y1="RACQUET.axisY - 117"
            :x2="bandX2"
            :y2="RACQUET.axisY + 117"
            class="sl-ss__edge"
            clip-path="url(#ss-bed)"
          />

          <!-- la masa, con la misma bola que el Exp 2 y el 3 (M-1) -->
          <MassDot v-for="(d, i) in leadDots" :key="i" :x="d.x" :y="d.y" :label="d.label" />

          <!-- rótulos -->
          <text :x="bandX1" :y="RACQUET.axisY - 128" text-anchor="middle" class="sl-ss__tag">
            {{ t('learn.ss.cop') }}
          </text>
          <text :x="bandX2" :y="RACQUET.axisY - 128" text-anchor="middle" class="sl-ss__tag">
            {{ t('learn.ss.node') }}
          </text>
        </svg>
      </div>

      <!-- ============ regla ampliada: aquí se ve moverse la banda ============ -->
      <div class="sl-ss__rule">
        <svg
          class="sl-ss__ruleSvg"
          :viewBox="`0 0 ${RULE_W} ${RULE_H}`"
          fill="none"
          role="presentation"
        >
          <!-- fantasma de la posición base -->
          <rect
            :x="ruleBase1"
            y="14"
            :width="Math.max(ruleBase2 - ruleBase1, 2)"
            height="40"
            class="sl-ss__ruleGhost"
          />
          <!-- banda actual -->
          <rect
            :x="ruleBand1"
            y="14"
            :width="Math.max(ruleBand2 - ruleBand1, 2)"
            height="40"
            class="sl-ss__ruleBand"
          />
          <!-- suelo + marcas -->
          <line x1="0" y1="54" :x2="RULE_W" y2="54" class="sl-ss__ruleLine" />
          <g v-for="tick in ruleTicks" :key="tick.x" class="sl-ss__ruleTick">
            <line :x1="tick.x" y1="54" :x2="tick.x" y2="64" />
            <text :x="tick.x" y="84" text-anchor="middle">{{ tick.label }}</text>
          </g>
          <text :x="RULE_W / 2" y="122" text-anchor="middle" class="sl-ss__ruleUnit">
            {{ isMetric ? 'cm desde la base del puño' : 'in from the butt end' }}
          </text>
        </svg>
      </div>

      <!-- ========================= lecturas ========================= -->
      <div class="sl-readouts">
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.ss.cop') }}</span>
          <span class="sl-stat__v sl-num">{{ cmLabel(band.copCm) }}</span>
        </div>
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.ss.node') }}</span>
          <span class="sl-stat__v sl-num">{{ cmLabel(band.nodeCm) }}</span>
        </div>
        <div class="sl-stat">
          <span class="sl-stat__k">{{ t('learn.ss.width') }}</span>
          <span class="sl-stat__v sl-num">{{ widthLabel }}</span>
        </div>
        <div class="sl-stat sl-stat--hl">
          <span class="sl-stat__k">{{ t('learn.ss.shift') }}</span>
          <span class="sl-stat__v sl-num">{{ shiftLabel }}</span>
        </div>
      </div>
    </SlTabs>

    <footer class="sl-exp__foot">
      <h3>{{ t('learn.whyTitle') }}</h3>
      <p>{{ t('learn.exp.obs4', { ratio: fmt(ratio, 2), cop: cmLabel(band.copCm) }) }}</p>
    </footer>
  </div>
</template>

<style scoped>
.sl-ss {
  display: grid;
  gap: var(--sl-space-4);
}

.sl-ss__switch {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-1);
  padding: var(--sl-space-1);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  justify-self: center;
}
.sl-ss__btn {
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-4);
  border: none;
  border-radius: var(--sl-radius-pill);
  background: transparent;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-ss__btn.is-active {
  background: var(--sl-bg-elv);
  color: var(--sl-accent);
  box-shadow: var(--sl-elev-1);
}

.sl-ss__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.sl-ss__band {
  fill: var(--sl-accent);
  fill-opacity: 0.42;
  transition:
    x var(--sl-dur-slow) var(--sl-ease-out),
    width var(--sl-dur-slow) var(--sl-ease-out);
}
.sl-ss__edge {
  stroke: var(--sl-accent);
  stroke-width: 3;
}
.sl-ss__ghost {
  fill: none;
  stroke: var(--sl-art);
  stroke-width: 2;
  stroke-dasharray: 6 5;
}
.sl-ss__tag {
  fill: var(--sl-accent);
  font-family: var(--sl-font-mono);
  font-size: 15px;
  font-weight: var(--sl-weight-bold);
}

/* ---------------------- regla ampliada ---------------------- */
.sl-ss__rule {
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  padding: var(--sl-space-3) var(--sl-space-4) var(--sl-space-2);
}
.sl-ss__ruleSvg {
  width: 100%;
  height: auto;
  overflow: visible;
}
.sl-ss__ruleBand {
  fill: var(--sl-accent);
  fill-opacity: 0.55;
  transition:
    x var(--sl-dur-slow) var(--sl-ease-out),
    width var(--sl-dur-slow) var(--sl-ease-out);
}
.sl-ss__ruleGhost {
  fill: none;
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
  stroke-dasharray: 6 5;
}
.sl-ss__ruleLine {
  stroke: var(--sl-border-hard);
  stroke-width: 3;
  stroke-linecap: round;
}
.sl-ss__ruleTick line {
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
}
.sl-ss__ruleTick text {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}
.sl-ss__ruleUnit {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 15px;
}

/* ---------------------- lecturas ---------------------- */
.sl-ss__readouts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--sl-space-3);
}
.sl-ss__stat {
  display: grid;
  gap: 2px;
  justify-items: center;
  padding: var(--sl-space-3) var(--sl-space-2);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  text-align: center;
  min-width: 0;
}
.sl-ss__stat--shift {
  background: var(--sl-accent-soft);
}
.sl-ss__k {
  font-size: var(--sl-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--sl-text-subtle);
}
.sl-ss__v {
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}
.sl-ss__stat--shift .sl-ss__v {
  color: var(--sl-accent);
}

.sl-ss__note {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

@media (max-width: 640px) {
  .sl-ss__readouts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sl-ss__switch {
    justify-self: stretch;
  }
  .sl-ss__btn {
    flex: 1;
  }
}
</style>
