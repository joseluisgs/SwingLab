<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '@/stores/settings'
import { mgrI } from '@/services/physics/polarization'
import RacquetArt from './RacquetArt.vue'
import MassDot from './MassDot.vue'
import SlTabs from '@/components/ui/SlTabs.vue'
import { RACQUET, VIEW, SVG_PER_CM, bedOf, cmToX, lateralToY } from './racquet'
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

/* ---------------- contornos anidados 30 / 40 % (E4-3, opción C) --------------- */
/**
 * Dos óvalos **anidados**, como el mapa de potencia de Yonex Ezone 100 y la
 * Sweet Zone Tool de TWU (doc 19 §3 y §8): **un óvalo que se ensancha en
 * largo y en ancho** — el mayor envuelve al menor en las dos direcciones.
 *
 * | contorno | largo (eje raqueta) | ancho (lateral) |
 * |---|---|---|
 * | > 40 % | 5,0 cm | 7,6 cm |
 * | > 30 % | 8,9 cm | 11,2 cm |
 *
 * **Esos tamaños son DATOS MEDIDOS por Yonex/TWU, no un cálculo nuestro.**
 * Lo único nuestro es que **el centro se desplaza con el plomo**: es el punto
 * medio entre el CoP y el nodo, así que al poner plomo el óvalo entero se
 * mueve hacia la punta.
 *
 * El contorno del **20 %** (24 × 18,3 cm) quedó fuera: era tan grande que
 * apenas cabía en el cordaje, no llevaba rótulo que dijera qué era y solo
 * sumaba una línea más de ruido (lo pidió el autor).
 */
const CONTOURS = [
  { pct: 30, largo: 8.9, ancho: 11.2 },
  { pct: 40, largo: 5.0, ancho: 7.6 },
] as const

/** Centro de la zona con plomo: punto medio CoP → nodo. */
const zoneCenter = computed(() => (bandX1.value + bandX2.value) / 2)
/** Centro de la zona SIN plomo, para la referencia fantasma. */
const baseCenter = computed(() => (baseX1.value + baseX2.value) / 2)

/**
 * **Aumento visual declarado (E4-8).** Los contornos son umbrales fijos
 * medidos por Yonex/TWU, así que **por física solo se desplazan**: con 6 g
 * el centro recorre 0,85 cm y el tamaño no cambia.
 *
 * Para que se vea que «crece en largo y en ancho» se escala un **25 % por
 * centímetro de desplazamiento**. **No es un cálculo** — es un aumento
 * visual, y así se dice en el pie del experimento (E4-6).
 */
const CRECIMIENTO_VISUAL = 0.25 // por cm de desplazamiento

const escala = computed(() => 1 + CRECIMIENTO_VISUAL * Math.abs(shiftCm.value))

const contours = computed(() =>
  CONTOURS.map((c) => ({
    pct: c.pct,
    cx: zoneCenter.value,
    rx: (c.largo / 2) * SVG_PER_CM * escala.value,
    ry: (c.ancho / 2) * SVG_PER_CM * escala.value,
  })),
)

/** El contorno del 40 % en su posición base: la referencia de trazo. */
const ghostContour = computed(() => ({
  cx: baseCenter.value,
  rx: (CONTOURS[1].largo / 2) * SVG_PER_CM,
  ry: (CONTOURS[1].ancho / 2) * SVG_PER_CM,
}))

/* ---------------- halo suave de la zona (A) ---------------- */
/**
 * Halo: degradado radial de acento a transparente que remarca la banda
 * CoP → nodo **sin tocar ninguna línea** — ni el marco, ni las cuerdas, ni
 * los contornos, ni la referencia fantasma. Va por detrás de todo eso y se
 * mueve con la banda. Tamaño: la banda + 2 cm de margen en largo y 6 cm en
 * ancho; sin filtros (un `filter: blur` sale caro y el degradado ya suaviza).
 */
const haloRx = computed(() => ((band.value.toCm - band.value.fromCm) / 2 + 2) * SVG_PER_CM)
const haloRy = computed(() => 6 * SVG_PER_CM)

/* ---------------- anclas de contexto (B) ---------------- */
/** Boca de la cabeza y centro del cordaje, en unidades del SVG. */
const headStartX = RACQUET.headCx - RACQUET.headRx
const bedCenterX = RACQUET.headCx

/* ---------------------- geometría dibujada (D5) ---------------------- */
/**
 * Lecho que recortan el halo y los contornos del E4. **Tiene que ser el
 * mismo que el de las cuerdas de arriba** —`RacquetArt` va con la candidata
 * overgrip, que es la que define `bedOf`—: antes aquí se clavaba `145/117`,
 * que son los valores de la técnica, y el halo se salía del cordaje.
 */
const bed = bedOf('overgrip')

/**
 * Extensión de la línea de centro: el lecho menos un pelo, para que la
 * punta no asome por el extremo de la elipse. El `clip-path` se encarga
 * igualmente, así que el margen es solo estético — pero **sale del lecho**,
 * no de un `112` escrito a mano.
 */
const centerHalf = bed.ry - 3

/** Borde superior y borde inferior de la cabeza (el aro, por su eje). */
const headTopY = RACQUET.axisY - RACQUET.headRy
const headBottomY = RACQUET.axisY + RACQUET.headRy

/** Rótulo del centro: FUERA del marco, un poco por encima del aro (E4-4). */
const centerTagY = headTopY - 9
/** Rótulos CoP y nodo: FUERA del marco y escalonados (E4-4). */
const copTagY = headBottomY + 17
const nodeTagY = headBottomY + 39

/**
 * viewBox del escenario: la cabeza + los rótulos de debajo + aire.
 * Antes era el literal `'0 0 680 340'`; el 680 es `VIEW.w` y el 340 salía
 * de contar a mano hasta dónde llegaba el rótulo más bajo.
 */
const stageViewBox = `0 0 ${VIEW.w} ${nodeTagY + 18}`

/* -------- regla: MISMA escala y mismo origen que la raqueta (E4-5) -------- */
/**
 * Ancho del viewBox: **tiene que ser el mismo que el del dibujo de arriba**
 * (`VIEW.w`) y el contenedor el mismo padding, para que un cm de la regla caiga
 * exactamente debajo de ese mismo cm de la raqueta y la franja azul de la
 * regla quede bajo la franja azul del cordaje.
 *
 * Antes la regla tenía escala propia —49 unidades/cm frente a las 9,5 del
 * dibujo— y no estaba alineada con nada.
 */
const RULE_W = VIEW.w
/** Altura del viewBox: suelo, marcas, números y pie sin pisarse (E4-5). */
const RULE_H = 140

const ruleBand1 = computed(() => cmToX(band.value.fromCm))
const ruleBand2 = computed(() => cmToX(band.value.toCm))
const ruleBase1 = computed(() => cmToX(baseBand.value.fromCm))
const ruleBase2 = computed(() => cmToX(baseBand.value.toCm))

/**
 * Marcas de la regla: **la misma escala que el dibujo**. 5 cm en métrico y
 * 2 pulgadas en imperial, para que las etiquetas sean redondas en los dos
 * sistemas — antes la regla marcaba cm incluso en imperial.
 */
const ruleTicks = computed(() => {
  const pasoCm = isMetric.value ? 5 : 5.08 // 5 cm ≈ 2 in
  const out: { x: number; label: string }[] = []
  for (let cm = 0; cm <= 68; cm += pasoCm) {
    out.push({ x: cmToX(cm), label: isMetric.value ? fmt(cm, 0) : fmt(cm / 2.54, 0) })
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
        <!-- la altura sale de los rótulos de abajo, no de un 340 contado a mano -->
        <svg
          class="sl-ss__svg"
          :viewBox="stageViewBox"
          fill="none"
          role="img"
          :aria-label="t('learn.exp.a4')"
        >
          <defs>
            <clipPath id="ss-bed">
              <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" :rx="bed.rx" :ry="bed.ry" />
            </clipPath>
            <!-- halo (A): degradado radial de acento a transparente. El
                 `stop-color` va por `style` porque `var()` no se puede usar
                 en atributos de presentación. -->
            <radialGradient id="ss-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0" style="stop-color: var(--sl-accent); stop-opacity: 0.3" />
              <stop offset="0.6" style="stop-color: var(--sl-accent); stop-opacity: 0.13" />
              <stop offset="1" style="stop-color: var(--sl-accent); stop-opacity: 0" />
            </radialGradient>
          </defs>

          <RacquetArt inline :strings="true" />

          <!-- halo suave de la zona (A): por detrás de todo, sin tocar líneas -->
          <ellipse
            :cx="zoneCenter"
            :cy="RACQUET.axisY"
            :rx="haloRx"
            :ry="haloRy"
            class="sl-ss__halo"
            clip-path="url(#ss-bed)"
          />

          <!-- centro del cordaje (C): la referencia para juzgar dónde cae la
               banda. Línea tenue punteada + rótulo fuera del marco, arriba. -->
          <line
            :x1="bedCenterX"
            :y1="RACQUET.axisY - centerHalf"
            :x2="bedCenterX"
            :y2="RACQUET.axisY + centerHalf"
            class="sl-ss__center"
            clip-path="url(#ss-bed)"
          />
          <text
            :x="bedCenterX"
            :y="centerTagY"
            text-anchor="middle"
            class="sl-ss__tag sl-ss__tag--mute"
          >
            {{ t('learn.ss.center') }}
          </text>

          <!-- Referencia: el contorno del 40 % SIN plomo, de trazo -->
          <ellipse
            :cx="ghostContour.cx"
            :cy="RACQUET.axisY"
            :rx="ghostContour.rx"
            :ry="ghostContour.ry"
            class="sl-ss__ghost"
          />

          <!-- Contornos anidados 30/40 % tipo Yonex/TWU (E4-3, opción C):
               cada uno MAYOR que el anterior en largo Y en ancho, y todo el
               conjunto se desplaza con el plomo. El del 20 % estaba fuera:
               sin rótulo era ruido. -->
          <ellipse
            v-for="c in contours"
            :key="c.pct"
            :cx="c.cx"
            :cy="RACQUET.axisY"
            :rx="c.rx"
            :ry="c.ry"
            class="sl-ss__contour"
            :class="`is-${c.pct}`"
            clip-path="url(#ss-bed)"
          />

          <!-- ○ hueco = centro de percusión · ● macizo = nodo (E4-3).
               Sustituyen a las dos líneas verticales, que no decían cuál era cuál. -->
          <circle :cx="bandX1" :cy="RACQUET.axisY" r="9" class="sl-ss__markRing" />
          <circle :cx="bandX2" :cy="RACQUET.axisY" r="9" class="sl-ss__markDot" />

          <!-- la masa, con la misma bola que el Exp 2 y el 3 (M-1) -->
          <MassDot v-for="(d, i) in leadDots" :key="i" :x="d.x" :y="d.y" :label="d.label" />

          <!-- rótulos FUERA del marco y escalonados (E4-4): antes estaban en
               y = axisY − 128, justo encima del aro, y se solapaban con él -->
          <text :x="bandX1 - 10" :y="copTagY" text-anchor="end" class="sl-ss__tag">
            {{ t('learn.ss.cop') }}
          </text>
          <text :x="bandX2 + 10" :y="nodeTagY" text-anchor="start" class="sl-ss__tag">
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
          <!-- anclas de contexto (B): boca de la cabeza y centro del cordaje,
               a la MISMA escala que el dibujo de arriba. Van primero para que
               la banda las tape a medias en vez de al revés. -->
          <line :x1="headStartX" y1="6" :x2="headStartX" y2="54" class="sl-ss__anchor" />
          <line :x1="bedCenterX" y1="6" :x2="bedCenterX" y2="54" class="sl-ss__anchor" />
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
          <!-- los mismos símbolos que en la raqueta: ○ CoP · ● nodo -->
          <circle :cx="ruleBand1" cy="54" r="5.5" class="sl-ss__markRing" />
          <circle :cx="ruleBand2" cy="54" r="5.5" class="sl-ss__markDot" />
          <!-- suelo + marcas -->
          <line x1="0" y1="54" :x2="RULE_W" y2="54" class="sl-ss__ruleLine" />
          <g v-for="tick in ruleTicks" :key="tick.x" class="sl-ss__ruleTick">
            <line :x1="tick.x" y1="54" :x2="tick.x" y2="64" />
            <text :x="tick.x" y="84" text-anchor="middle">{{ tick.label }}</text>
          </g>
          <!-- rótulos de las anclas, escalonados para no pisarse -->
          <text :x="headStartX" y="104" text-anchor="middle" class="sl-ss__anchorTag">
            {{ t('learn.ss.headStart') }}
          </text>
          <text :x="bedCenterX" y="104" text-anchor="middle" class="sl-ss__anchorTag">
            {{ t('learn.ss.center') }}
          </text>
          <text :x="RULE_W / 2" y="126" text-anchor="middle" class="sl-ss__ruleUnit">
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
      <p>{{ t('learn.exp.feel4') }}</p>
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

/* Contornos anidados 30/40 % tipo Yonex/TWU (E4-3, opción C).
   Los tamaños son DATOS MEDIDOS por Yonex/TWU (doc 19 §3 y §8); lo nuestro
   es que el centro se desplaza con el plomo. Cada contorno es MAYOR que el
   anterior en largo Y en ancho — eso es lo que pedía el autor. */
.sl-ss__contour {
  fill: none;
  stroke-width: 3;
  transition: cx var(--sl-dur-slow) var(--sl-ease-out);
}
/* Externo: umbral más bajo. */
.sl-ss__contour.is-30 {
  stroke: var(--sl-art);
}
/* Interno: el umbral más exigente (40 %), en acento y más grueso. */
.sl-ss__contour.is-40 {
  stroke: var(--sl-accent);
  stroke-width: 4;
}
/* Los dos extremos de la banda: ○ hueco en el CoP, ● macizo en el nodo.
   Sustituyen a las dos líneas verticales, que no decían cuál era cuál. */
.sl-ss__markRing {
  fill: none;
  stroke: var(--sl-accent);
  stroke-width: 3;
}
.sl-ss__markDot {
  fill: var(--sl-accent);
}
.sl-ss__ghost {
  fill: none;
  stroke: var(--sl-art);
  stroke-width: 2;
  stroke-dasharray: 6 5;
}
/* Halo suave de la zona (A): degradado radial de acento. Por detrás de los
   contornos y de la referencia; no toca el marco ni las cuerdas. */
.sl-ss__halo {
  fill: url(#ss-halo);
  transition: cx var(--sl-dur-slow) var(--sl-ease-out);
}
/* Centro del cordaje (C): referencia tenue para juzgar dónde cae la banda. */
.sl-ss__center {
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
  stroke-dasharray: 7 7;
}
/* Rótulos FUERA del marco, azules y pequeños (E4-4). Los 12 px son la
   tercera excepción declarada de G-7 (junto al ángulo y a las bolas). */
.sl-ss__tag {
  fill: var(--sl-accent);
  font-family: var(--sl-font-mono);
  font-size: 12px;
  font-weight: var(--sl-weight-bold);
}
/* El rótulo del centro va tenue: es referencia, no lectura. Misma excepción
   de 12 px que los demás rótulos de este dibujo (G-7). */
.sl-ss__tag--mute {
  fill: var(--sl-text-subtle);
  font-weight: var(--sl-weight-medium);
}

/* ---------------------- regla (misma escala que el dibujo) ---------------- */
.sl-ss__rule {
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  /* Mismo padding que .sl-exp__stage: sin esto los dos SVG se renderizan con
     distinto ancho y la regla deja de estar alineada con la raqueta (E4-5). */
  padding: var(--sl-space-3);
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

/* ------------- anclas de contexto de la regla (B) ------------- */
/* Línea punteada de ancla: boca de la cabeza y centro del cordaje. */
.sl-ss__anchor {
  stroke: var(--sl-text-subtle);
  stroke-width: 2;
  stroke-dasharray: 5 6;
}
/* Rótulos de ancla: 12 px, misma excepción G-7 que los rótulos CoP/Nodo. */
.sl-ss__anchorTag {
  fill: var(--sl-text-subtle);
  font-family: var(--sl-font-mono);
  font-size: 12px;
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
