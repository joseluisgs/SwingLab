<script setup lang="ts">
import { computed, useId } from 'vue'
import { HEAD_VIEW_BOX, RACQUET, bedOf } from './racquet'

/**
 * Raqueta SwingLab — 3 candidatas, misma geometría (D4 · Técnica base):
 *
 *  · `overgrip` (D3, por defecto) → **la definitiva**: contorno de D2 con las
 *    anillas de overgrip de D4. Cabeza 11 px, brazos 11, mango 9,
 *    cuerda 2,4 px al 50 % de opacidad (más fina y clara, como el icono).
 *  · `linea`    (D2)             → igual pero SIN anillas.
 *  · `tecnica`  (D4)             → marco DOBLE fino (3 px) y trazos de 6-7 px
 *    que dejan más hueco a los marcadores de masa.
 *
 * Va inline (no como `<img>`) para que:
 *  · se recoloree con `currentColor` y los tokens de la app,
 *  · se pueda girar desde el padre (`rotate` grados),
 *  · admita dos capas de encima:
 *      slot por defecto → gira CON la raqueta (la masa va pegada),
 *      slot `fixed`      → se queda quieta (fulcro, suelo, leyendas).
 *
 * `inline` cambia la raíz a `<g>` para incrustar la raqueta dentro de otro
 * SVG (la escena del balanceo); ahí el viewBox lo pone el padre.
 *
 * Los `id` de los `clipPath` se unifican por instancia: la vista monta varios
 * SVG a la vez y sin esto se pisarían entre ellos.
 */
const props = withDefaults(
  defineProps<{
    /** `full` = raqueta entera · `head` = solo la cabeza (eje E-O). */
    variant?: 'full' | 'head'
    /** Dibuja el cordaje. */
    strings?: boolean
    /** viewBox propio; si no, el de la variante. */
    viewBox?: string
    /** Inclinación en grados sobre el punto de apoyo (positivo = punta abajo). */
    rotate?: number
    /** Raíz `<g>` en vez de `<svg>` (para anidar en otro SVG). */
    inline?: boolean
    /** Candidata: D3 overgrip (defecto) · D2 línea · D4 técnica. */
    design?: 'overgrip' | 'linea' | 'tecnica'
  }>(),
  {
    variant: 'full',
    strings: true,
    viewBox: undefined,
    rotate: 0,
    inline: false,
    design: 'overgrip',
  },
)

const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '') || '0'
const stringsId = `str-${raw}`
const tapeId = `tape-${raw}`

const box = computed(
  () => props.viewBox ?? (props.variant === 'head' ? HEAD_VIEW_BOX : RACQUET.fullViewBox),
)
const showAll = computed(() => props.variant === 'full')

/* --- grosor de trazo por candidata --- */
/** D4 es la única con marco doble. */
const isTec = computed(() => props.design === 'tecnica')
/** D3 y D4 llevan anillas de overgrip; D2 no. */
const hasTape = computed(() => props.design !== 'linea')
/** Grosor de las anillas: 3,2 en D3 (la definitiva), 3 en D4. */
const tapeStroke = computed(() => (props.design === 'overgrip' ? 3.2 : 3))

/** D2 y D3 comparten trazo contundente; D4 va fino. */
const headStroke = computed(() => (isTec.value ? 3 : 11))
const armStroke = computed(() => (isTec.value ? 7 : 11))
const gripStroke = computed(() => (isTec.value ? 6 : 9))
/**
 * Cuerdas finas y claras — la misma dinámica que el icono (2,4 al 50 %):
 * el marco manda y el cordaje no estorba la lectura de los marcadores de
 * masa en los experimentos. D4 sigue yendo un punto más fino.
 */
const stringStroke = computed(() => (isTec.value ? 2 : 2.4))
/**
 * Lecho de cuerdas: **la misma elipse que recorta `SweetSpotLab`** (`bedOf`).
 * Antes cada archivo clavaba sus propios `142/115` o `145/117` y podían
 * desviarse sin que nadie lo notara.
 */
const bed = computed(() => bedOf(props.design))

/**
 * Punto de apoyo: el balance de fábrica (32 cm), sobre el brazo inferior de
 * la garganta — ahí es donde la raqueta descansa en un fulcro.
 */
const PIVOT_X = RACQUET.buttX + 32 * ((RACQUET.tipX - RACQUET.buttX) / RACQUET.lengthCm)
const PIVOT_Y = 196

/** Rotación en modo raíz `<svg>` (va por atributo, sin animación). */
const transform = computed(() =>
  props.rotate ? `rotate(${props.rotate} ${PIVOT_X} ${PIVOT_Y})` : undefined,
)

const root = computed(() => (props.inline ? 'g' : 'svg'))

/**
 * Rotación en modo `inline` por **CSS** y no por el atributo `transform`:
 * solo así se anima en todos los navegadores (Safari no transiciona el
 * atributo) y así la bola de masa, que viaja dentro del grupo, se mueve a la
 * par con la raqueta (G-4: animación correcta).
 *
 * Si no hay `rotate` no se toca nada, para no interferir con el `transform`
 * que `TwinRacquets` pasa por atributo.
 */
const inlineStyle = computed(() =>
  props.rotate
    ? {
        transform: `rotate(${props.rotate}deg)`,
        transformOrigin: `${PIVOT_X}px ${PIVOT_Y}px`,
        transformBox: 'view-box' as const,
      }
    : {},
)

const rootAttrs = computed(() =>
  props.inline
    ? {
        fill: 'none',
        stroke: 'currentColor',
        class: 'sl-racquet--inline',
        style: inlineStyle.value,
      }
    : {
        class: 'sl-racquet',
        viewBox: box.value,
        fill: 'none',
        stroke: 'currentColor',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': 'true',
      },
)
</script>

<template>
  <component :is="root" v-bind="rootAttrs">
    <defs>
      <clipPath :id="stringsId">
        <ellipse :cx="RACQUET.headCx" :cy="RACQUET.axisY" :rx="bed.rx" :ry="bed.ry" />
      </clipPath>
      <clipPath :id="tapeId">
        <rect x="44" y="124" width="172" height="52" rx="10" />
      </clipPath>
      <slot name="defs" />
    </defs>

    <!-- ============ gira con la raqueta ============ -->
    <g :transform="inline ? undefined : transform">
      <!-- cabeza: marco doble (D4) o marco simple (D2) -->
      <ellipse
        :cx="RACQUET.headCx"
        :cy="RACQUET.axisY"
        :rx="RACQUET.headRx"
        :ry="RACQUET.headRy"
        :stroke-width="headStroke"
      />
      <ellipse
        v-if="isTec"
        :cx="RACQUET.headCx"
        :cy="RACQUET.axisY"
        :rx="RACQUET.headRx - 13"
        :ry="RACQUET.headRy - 13"
        stroke-width="3"
      />

      <!-- cordaje: fino y al 50 % (mismo criterio que las tiras del overgrip) -->
      <g
        v-if="strings"
        :clip-path="`url(#${stringsId})`"
        :stroke-width="stringStroke"
        stroke-opacity=".5"
      >
        <path
          d="M351 46H659M351 64H659M351 82H659M351 100H659M351 118H659M351 136H659M351 154H659M351 172H659M351 190H659M351 208H659M351 226H659M351 244H659"
        />
        <path
          d="M363 23V277M385 23V277M407 23V277M429 23V277M451 23V277M473 23V277M495 23V277M517 23V277M539 23V277M561 23V277M583 23V277M605 23V277M627 23V277"
        />
      </g>

      <!-- solo la raqueta entera lleva garganta y mango -->
      <template v-if="showAll">
        <path
          d="M216 134C279.6 133 333.66 106.31 375 72.47"
          :stroke-width="armStroke"
          stroke-linecap="round"
        />
        <path
          d="M216 166C279.6 167 333.66 193.69 375 227.53"
          :stroke-width="armStroke"
          stroke-linecap="round"
        />
        <path
          d="M30 115H44V124H206A10 10 0 0 1 216 134V166A10 10 0 0 1 206 176H44V185H28A14 14 0 0 1 14 171V129A14 14 0 0 1 28 115Z"
          :stroke-width="gripStroke"
          stroke-linejoin="round"
        />
        <g
          v-if="hasTape"
          :clip-path="`url(#${tapeId})`"
          :stroke-width="tapeStroke"
          stroke-opacity=".6"
        >
          <path d="M76 124L52 176M104 124L80 176M132 124L108 176M160 124L136 176M188 124L164 176" />
        </g>
      </template>

      <!-- capa pegada a la raqueta: la masa viaja con ella -->
      <slot />
    </g>

    <!-- capa fija: fulcro, suelo, leyendas -->
    <slot name="fixed" />
  </component>
</template>

<style scoped>
.sl-racquet {
  display: block;
  width: 100%;
  height: auto;
  color: inherit;
}

/* Mismo tiempo y curva que la bola de masa (G-4): si no, la raqueta se mueve
   de golpe y la bola se desliza por separado durante 260 ms. */
.sl-racquet--inline {
  transition: transform var(--sl-dur-base) var(--sl-ease-out);
}
</style>
