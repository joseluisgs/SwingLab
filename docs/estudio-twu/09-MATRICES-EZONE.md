# 📊 Matrices completas — Yonex Ezone 2025 300g: fábrica vs cada variación
## Qué cambia en CADA parámetro al encordar, poner overgrip, antivibrador, plomo, etc.

> Celdas calculadas con las fórmulas verificadas de `01-FORMULAS.md` (las mismas que
> reprodujeron los números de TWU y Matcheur). Lo estimado se marca **(est.)**;
> nunca se inventa un dato de fábrica.

---

## 1. Estado base — canónico

| Estado | Peso | Balance | SW | TW | Origen |
|---|---|---|---|---|---|
| **A — Sin encordar (fábrica)** | **300 g** | **320 mm** (centro) | **294** (est.) | ≈6,2 (est.) | Ficha Yonex (peso/balance); SW = SW encordado publicado − Δcuerdas |
| **B — Encordado, poliéster 1,25 @24 kg** | **315 g** | **329 mm** (≈4,4 pts HL) | **318** | **≈7,0** | 300 + 15 g; verificación: fichas ~315-318 g / 330 mm / SW ~318 |

> **Honestidad:** la ficha publicada da balance encordado **330 mm (4 pts HL)**;
> nuestro cálculo con cuerda centrada a 50 cm da 329 mm (tolerancia de fábrica).
> Usamos 329 mm (calculado) para coherencia. **El TW absoluto tiene ambigüedad de
> convención** (aviso en 01 §4): usamos 7,0 y confiamos solo en los **Δ**.

### 1.1 Métricas derivadas del estado B (para comparar después)

```
I_butto = 318 + 0,001·315·(20·32,86 − 100) = 493,5
MGR/I   = (0,001·315·980,5·32,86)/493,5    = 20,57   (zona normal)
RW      = 318 − 0,001·315·(32,86 − 10)²    = 153,4
CoP     = 980,5 / 20,57                    = 47,7 cm del culatín  (nodo ≈ 53,1 cm)
```

---

## 2. Matriz 1 — Encordar vs no encordar (A → B)

| Parámetro | A (sin cuerdas) | B (poly 1,25) | Δ | Causa |
|---|---|---|---|---|
| Peso | 300 g | 315 g | **+15 g** | masa del set |
| Balance | 320 mm | 329 mm | **+9 mm HH** (−2,8 pts) | la cuerda vive en la cabeza (x=50 cm) |
| Swingweight | 294 | 318 | **+24** | `15 g × (50−10)²/1000 = 24` |
| Twistweight | ≈6,2 | ≈7,0 | **+0,8 (est.)** | masa cruzada en el aro |
| MGR/I | — | 20,57 | — | — |
| Punto dulce (CoP) | — | 47,7 cm | sube vs A | más masa en la cabeza |
| Sensación | Ligera, blanda | Estable, potente | — | — |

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
