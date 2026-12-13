<script setup lang="ts">
import RacquetArt from '@/components/lab/RacquetArt.vue'

/**
 * Imagen por defecto cuando una ficha no tiene foto (las 2127 que solo
 * vienen de TWU: Racqix no tiene esas raquetas y el CDN de TWU da 404).
 *
 * Es **la misma raqueta de siempre** —`RacquetArt`, la del laboratorio y
 * del informe— con cuerda y overgrip, **girada 90° para que salga
 * vertical** y **centrada en su hueco** (el `viewBox` cubre exactamente
 * el contenido girado, así que no se recorta nada).
 *
 * El giro es sobre el origen y no sobre el punto de apoyo de la raqueta,
 * para no depender de una constante privada de `RacquetArt`:
 *
 *  · `rotate(-90)` manda (x, y) → (y, −x): la punta (x ≈ 670) pasa arriba
 *    y el mango (x ≈ 10) abajo;
 *  · después, `translate(0 680)` baja el dibujo al cuadro.
 *
 * El contenido girado ocupa x ∈ [18,5 · 281,5] (la cabeza mide 263) e
 * y ∈ [9,5 · 670,5] (la raqueta mide 661): un `viewBox` de 300 × 680 deja
 * 18,5 de aire a los lados y 9,5 arriba y abajo.
 */
const VIEWBOX = '0 0 300 680'
const GIRAR = 'translate(0 680) rotate(-90)'
</script>

<template>
  <svg
    class="sl-rqph"
    :viewBox="VIEWBOX"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <g :transform="GIRAR">
      <RacquetArt inline :strings="true" design="overgrip" />
    </g>
  </svg>
</template>

<style scoped>
/* Llena el hueco de la foto: el navegador centra el dibujo dentro del
   viewBox (xMidYMid), así que nunca se sale ni se deforma. */
.sl-rqph {
  display: block;
  width: 100%;
  height: 100%;
  color: var(--sl-text-subtle);
}
</style>
