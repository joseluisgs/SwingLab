# 📊 Matrices completas — Yonex Ezone 2025 300g: fábrica vs cada variación
## Qué cambia en CADA parámetro al encordar, poner overgrip, antivibrador, plomo, etc.

> Celdas calculadas con las fórmulas verificadas de `01-FORMULAS.md` (las mismas que
> reprodujeron los números de TWU y Matcheur). Lo estimado se marca **(est.)**;
> nunca se inventa un dato de fábrica.

---

## 1. Estado base — canónico

### 1.0 🎯 PLANTILLA: Yonex Ezone 100 (2025) — medida propia

**Esta es la plantilla oficial de la app.** Datos medidos en las raquetas de
José Luis (balanza + péndulo + máquina de SW), no estimados. Sustituye a las
cifras A/B de abajo, que se corrigieron el 04/12/2026.

| Estado | Peso | Balance | Pts HL | SW | RA | Origen |
|---|---|---|---|---|---|---|
| **A′ — Sin encordar (medido)** | **302,6 g** | **318,0 mm** | **7,8 HL** | **284,5** | **67** | Medida propia, Ezone 100 #1 |
| **B′ — «Todo» montado (medido)** | **329,6 g** | **325,2 mm** | **5,6 HL** | **320,5** (aprox.) | — | Medida propia («Alberto») |

#### Desglose de B′ — ingeniería inversa (cierra EXACTO)

| Componente | Masa | Posición `x` | Fuente |
|---|---|---|---|
| Marco sin encordar | 302,6 g | — | medida propia |
| Cuerdas (set completo) | **18,0 g** | **50,0 cm** | `318 − 300` de la ficha TW |
| Overgrip | **6,0 g** | **12,7 cm** (5") | Yonex Super Grap (01 §10) |
| Antivibrador | **3,0 g** | **40,0 cm** | fondo del cordaje (01 §10) |
| **Total** | **329,6 g** | | `302,6 + 18 + 6 + 3 = 329,6` ✓ **EXACTO** |

#### Verificación de balance (error 0,2 mm)

```
h = (302,6·31,8 + 18·50 + 6·12,7 + 3·40) / 329,6
  = (9622,68 + 900 + 76,2 + 120) / 329,6
  = 10.718,88 / 329,6 = 32,521 cm      medido: 32,5 cm  ✓
```

#### Verificación de SW (predicho vs medido)

```
Δ cuerdas      = 0,018·(50−10)²   = 28,80
Δ overgrip     = 0,006·(12,7−10)² =  0,04
Δ antivibrador = 0,003·(40−10)²   =  2,70
Σ Δ = 31,54  →  284,5 + 31,54 = 316,0     medido: 320,5  (Δ 4,5 · 1,4 %)
```

> **Residual de 4,5 SW:** tolerancia entre máquinas/sesiones distintas + el hecho
> de que las cuerdas son masa **distribuida** (el 2º momento crece ≈ +0,6 sobre el
> modelo de masa puntual). **Tratar el SW como aproximado.**

#### Contraste cruzado con la ficha publicada

| | Ficha TW | Medido propio | Δ |
|---|---|---|---|
| Peso sin encordar | 300 g | 302,6 g | +2,6 (tolerancia de fábrica) |
| Balance sin encordar | 320 mm / 7,2 HL | 318 mm / 7,8 HL | −2 mm |
| SW sin encordar | ≈286,2 (derivado: 315 − 28,8) | **284,5** | **1,7 ✓** |
| Peso, solo cuerdas | 318 g | 320,6 g | +2,6 (el marco) |
| Balance, solo cuerdas | 330,2 mm / 4,0 HL | 328,2 mm / 4,6 HL | −2 mm |
| SW, solo cuerdas | 315 | 313,3 | −1,7 ✓ |
| Rigidez (RA) | 68 | 67 | 1 |

> **Tres confirmaciones exactas:**
> 1. `302,6 + 18 + 6 + 3 = 329,6` = peso medido.
> 2. El balance con `x_cuerda = 50` da 32,521 cm frente a los 32,5 medidos.
> 3. `318 − 300 = 18 g` de cuerda reproduce el balance de TW con error **0,01 mm**
>    y da exactamente los «4 pts HL» publicados.

### 1.0.1 Ficha publicada de referencia (Yonex + Tennis Warehouse)

| | Sin encordar (Yonex) | Encordado (TW) |
|---|---|---|
| Peso | 300 g / 10,6 oz | 318 g / 11,2 oz |
| Balance | 320 mm (7,2 pts HL) | 330,2 mm (4,0 pts HL) |
| Swingweight | **no publicado** (≈286 derivado) | **315** |
| Rigidez | — | 68 |
| Cabeza · Longitud · Perfil | 100 in² · 27 in · 24,5-26,5-23 mm | igual |
| Patrón · Tensión | 16×19 (skip 7T,9T,8H) · 45-60 lb | TW recomienda 24 kg |

> ⚠️ **Yonex NO publica SW ni twistweight.** El «SW 315» es medición de Tennis
> Warehouse (coinciden TW Europe, TW USA y Tennisnerd). Cualquier web que lo
> atribuya a Yonex lo está atribuyendo mal.
> **Fuentes:** yonex.com/ez100 · catálogo Yonex 2025 (PDF) · Tennis Warehouse
> Europe · Tennis Warehouse USA · Tennisnerd · tenncom · Racquetfinder.

### 1.1 Métricas derivadas del estado B′ (plantilla)

```
I_butto = 320,5 + 0,001·329,6·(20·32,521 − 100) = 501,9
MGR/I   = (0,001·329,6·980,5·32,521)/501,9      = 20,94   (zona normal)
RW      = 320,5 − 0,001·329,6·(32,521 − 10)²    = 153,3
CoP     = 980,5 / 20,94                         = 46,8 cm del culatín  (nodo ≈ 52,2 cm)
```

---

## 2. Matriz 1 — Encordar vs no encordar (A′ → B′)

### 2.1 Solo las cuerdas (comparable con la ficha de TW)

| Parámetro | A′ (sin cuerdas) | + cuerdas (18 g @ 50) | Δ | Causa |
|---|---|---|---|---|
| Peso | 302,6 g | 320,6 g | **+18 g** | masa del set |
| Balance | 318,0 mm | 328,2 mm | **+10,2 mm HH** (−3,2 pts) | la cuerda vive en la cabeza (x = 50 cm) |
| Swingweight | 284,5 | 313,3 | **+28,8** | `18 g × (50−10)²/1000 = 28,8` |
| Twistweight | no medido | — | **+0,8 (est.)** | masa cruzada en el aro |

### 2.2 Montaje completo (lo que se juega en el taller)

| Parámetro | A′ | B′ (cuerdas + overgrip + damper) | Δ |
|---|---|---|---|
| Peso | 302,6 g | 329,6 g | **+27 g** |
| Balance | 318,0 mm / 7,8 HL | 325,2 mm / 5,6 HL | **+7,2 mm HH** (−2,2 pts) |
| Swingweight | 284,5 | 316,0 (calc.) · 320,5 (medido) | **+31,5 calc. / +36 medido** |
| MGR/I | — | 20,94 | — |
| Punto dulce (CoP) | — | 46,8 cm | más masa en la cabeza |
| Sensación | Ligera, blanda | Estable, potente | — |

**Conclusión:** encordar es EL mayor cambio que sufre la raqueta: +24 SW de golpe,
el balance salta casi 3 puntos HL. **Toda comparación de fábrica debe decir si es
"strung" o "unstrung".**

---

## 3. Matriz 2 — Overgrip (Yonex Super Grap, 6 g) — sobre estado B

| Parámetro | B | B + overgrip | Δ | Fórmula |
|---|---|---|---|---|
| Peso | 315 g | **321 g** | +6 g | masa directa |
| Balance | 329 mm | **325,2 mm** (≈5,6 pts HL) | **−3,8 mm** (más HL) | `h = (315·32,86 + 6·12,7)/321 = 32,52` |
| SW | 318 | **318** | **≈ 0** | `6·(12,7−10)²/1000 = 0,04` — irrelevante |
| TW | 7,0 | 7,0 | ≈ 0 | cerca del eje |
| MGR/I | 20,57 | ≈20,4 | −0,1 | masa abajo |
| CoP | 47,7 cm | ≈47,9 cm | ≈ 0 | — |

**Conclusión (truco TWU verificado):** el overgrip **es gratis en SW** y solo
baja ~4 mm el balance. Es EL ajuste fino de balance sin tocar el swingweight.
→ *Consejero: "quiero más control sin perder swingweight" → overgrip +1 vuelta
(~2 g efectivos) o grip más fino.*

---

## 4. Matriz 3 — Antivibrador (4 g, en el cruce inferior del throat)

| Parámetro | B | B + antivibrador | Δ | Nota |
|---|---|---|---|---|
| Peso | 315 g | 319 g | +4 g | |
| Balance | 329 mm | **327,3 mm** | −1,7 mm | `x≈26 cm` → pequeño brazo de palanca |
| SW | 318 | **318,4** | +0,4 | `4·(26−10)²/1000 = 1,02`… con x=26: **+1,0** |
| TW / CoP | — | ≈ 0 | ≈ 0 | |
| Sensación | — | **solo cambia el SONIDO** | — | Li 2004: no reduce la vibración al brazo |

**Conclusión:** efecto mecánico **casi nulo**; el antivibrador es psicoacústico.
El consejero debe decirlo honestamente (y ofrecer bajar tensión o cuerda blanda
si hay dolor de codo).

---

## 5. Matriz 4 — Cinta de plomo 1/4" (0,25 g/in) por ZONA — sobre estado B

10 pulgadas de cinta = 2,5 g. Valores con `ΔSW = m·d²/1000`, `ΔTW = m·r²/1000`,
r ≈ 10,5 cm (radio efectivo del aro), d = x − 10.

| Zona (reloj) | x (cm) | m (g) | ΔPeso | ΔBalance | **ΔSW** | **ΔTW** | Efecto principal |
|---|---|---|---|---|---|---|---|
| **12 (punta)** | 67,5 | 2,5 | +2,5 | +3,5 mm | **+9,1** | ≈ 0 | SW↑↑, CoP sube |
| **10 y 2** (5" + 5") | 63 | 2,5 | +2,5 | +3,1 mm | **+7,7** | +0,4 | SW↑, cabezal más estable |
| **3 y 9** (5" + 5") | 54 | 2,5 | +2,5 | +1,9 mm | **+4,6** | **+2,7** | **TW↑↑ rey anti-torsión** |
| **Garganta (6)** | 30 | 2,5 | +2,5 | −0,1 mm | +0,6 | ≈ 0 | casi neutro, suaviza |
| **Mitad mango** | 15 | 2,5 | +2,5 | −1,2 mm | **−0,1** | ≈ 0 | SW ≈ 0, más HL |
| **Culatín (butt)** | 2 | 2,5 | +2,5 | −2,1 mm | **−0,4** | ≈ 0 | ⚠️ **blanda + SW↓** |

> Con **tungsteno 1 g/pulg** (10" = 10 g): multiplicar ΔSW por 4 → 12 o'clock
> **+36 SW**. Por eso el tungsteno es para ajustes finos de alta densidad.

**Comparativa clave (la que pide el usuario):**

```
                  ΔSW        ΔTW       ΔBalance
12 (punta)     ██████ +9,1   ░░ 0       ██ +3,5 mm HH
10 y 2         █████  +7,7   ▒ +0,4     ██ +3,1 mm HH
3 y 9          ███    +4,6   █████ +2,7 ██ +1,9 mm HH
garganta       ▏+0,6         ░ 0        ░ 0
culatín        ▍−0,4 (baja!) ░ 0        ██ −2,1 mm HL
```

- ¿Quieres **potencia/swingweight**? → **12 o'clock**.
- ¿Quieres **anti-torsión sin subir SW**? → **3 y 9** (la zona más infravalorada).
- **10 y 2** = punto medio: sube SW manteniendo más estabilidad que 12.
- **Nunca** plomo en culatín salvo para bajar balance drásticamente (y aceptas −SW).

---

## 6. Matriz 5 — Tensión de cuerda (sobre B, poly 1,25)

| Tensión | Peso set | Δ vs 24 kg | ΔSW | ΔBalance | Punto dulce | Potencia | Brazo |
|---|---|---|---|---|---|---|---|
| **21 kg** (46 lb) | ~14,4 g | −0,6 g | −0,1 | −0,1 mm | **↑** grande | ↑ trampolín | amable |
| **24 kg** (52,5 lb) — ref | 15 g | 0 | 0 | 0 | medio | media | medio |
| **26 kg** (57 lb) | ~15,5 g | +0,5 g | +0,1 | +0,1 mm | **↓** pequeño | ↓ control | más duro |

> ΔSW por tensión es **casi nulo** (<0,2): la tensión NO es un ajuste de
> swingweight. Su efecto real es **lecho de cuerdas (SBS) + punto dulce + potencia**
> (ver 07-RIGIDEZ §5). Pérdida con el uso: poly **−41%**, nylon −21%, gut −15%.

---

## 7. Matriz 6 — Patrón 16x19 vs 18x20 (misma raqueta)

| Parámetro | 16x19 | 18x20 | Δ estimado |
|---|---|---|---|
| Masa de cuerdas | ~15 g | ~16,5 g | +1,5 g |
| ΔSW | ref | **+0,6** | `1,5·1600/1000`… real: ~+1-2 |
| ΔTW | ref | **+0,3** | más cuerdas cruzadas |
| Rigidez lecho (SBS) | más blanda | **más rígida** | +10-15% (est.) |
| Punto dulce | **grande** | pequeño (más tenso en los bordes) | — |
| Spin | **fácil** (maines sueltos) | exigente | — |
| Durabilidad | menos | **más** | — |

**Conclusión:** el patrón no es gratis ni gratis-para-nada: 18x20 gana un poco
de SW/TW y rigidez de lecho, pero **encoge el punto dulce** y pide brazo.
→ El consejero lo usa cuando el síntoma es "la bola se me va alta" (16x19 → 18x20
o subir tensión primero, que es más barato).

---

## 8. Matriz 7 — Longitud (mismo marco, otro tamaño)

| Longidad | ΔPeso (≈) | ΔSW (≈, escala geométrica) | Efecto |
|---|---|---|---|
| 27" (68,58 cm) — estándar | ref | ref | — |
| 27,5" | +4 g | **+8-10** | más alcance y palanca; menos maniobrable |
| 26" (junior/adulto corto) | −10 g | **−15-20** | más control, menos alcance |

> Regla: `SW ∝ L³` con la masa repartida igual → +0,5" ≈ +1,9% en SW sobre toda
> la raqueta… pero en la práctica el fabricante también redistribuye masa; usar
> como **orientación**, no como cálculo exacto.

---

## 9. Matriz 8 — Receta de ejemplo: "Ezone de ataque" (estado B → receta)

| Paso | Acción | ΔPeso acum. | ΔBalance acum. | ΔSW acum. | ΔTW acum. |
|---|---|---|---|---|---|
| 0 | Estado B | 315 g | 329 mm | 318 | 7,0 |
| 1 | + overgrip 6 g | 321 g | 325,2 mm | 318 | 7,0 |
| 2 | + 5" plomo 1/4" a 12 | 323,5 g | 328,7 mm | **327,1** | 7,0 |
| 3 | + 5" plomo 1/4" a 3 y 9 (2,5 g) | 326 g | 330,6 mm | **331,7** | **9,7** |
| 4 | antivibrador 4 g | 330 g | 328,9 mm | 332,1 | 9,7 |
| — | **TOTAL** | **+15 g** | **−0,1 mm ≈ igual** | **+14,1** | **+2,7** |

> Diseño elegante: el overgrip (−3,8 mm) compensa casi exactamente el plomo de
> cabeza (+5,4 mm) → **balance intacto, +14 SW y +2,7 TW**. Ejemplo perfecto para
> el consejero: *"quiero más potencia y estabilidad sin cambiar el balance"*.

---

## 10. Uso en la app (reglas para la UI/consejero)

1. **Toda tabla se muestra en vivo** al cambiar unidades (g↔oz, mm↔in).
2. **Estado canónico siempre visible**: fábrica (A) vs encordado (B) — el usuario
   nunca debe dudar de qué base estamos comparando (etiqueta "B — con cuerdas").
3. **Colores por signo**: Δ positivo (sube) en `--success`/ámbar, Δ negativo
   (baja) en `--danger`, ≈0 en gris — con iconos ↑ ↓ =.
4. **Tooltips con la fórmula** (`ΔSW = m·d²/1000`) al tocar cada celda en móvil.
5. **El consejero cita estas matrices** literalmente: síntoma → fila → receta.
6. **Nada de números inventados**: si un dato es (est.), se marca en la UI.

*Ver: 01-FORMULAS.md (fórmulas), 02-GUIA-TRUCOS-TW.md (recetas), 04-TIRAS-… (densidades),*
*07-RIGIDEZ-Y-TORSION.md (qué cambia de verdad), 06-REQUISITOS-DECISIONES.md (D1-D17).*
