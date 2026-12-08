# 17 · Informe de pulido del Laboratorio (5 experimentos)

> **Estado: EN REVISIÓN.** No se toca código hasta el visto bueno del autor,
> bloque por bloque.
>
> **Cómo iterar:** cada tarea tiene un ID (`G-1`, `E2-3`…). Al terminar se marca
> `✅` y se añade una línea *Verificación* con lo que se midió (Playwright o
> script). Si un bloque se reabre, se reabre su ID sin tocar los demás.

---

## 0 · Lista maestra de tareas

| ID | Bloque | Tarea | Pri. | Estado |
|---|---|---|---|---|
| G-1 | Global SVG | Color sólido (alfa = 1) en la raqueta: eliminar costuras por solape | 🔴 alta | ✅ |
| G-2 | Global SVG | Un único token para el trazo técnico (`--sl-art`, claro/oscuro) | 🟡 media | ✅ |
| G-3 | Global | **Unificar estilo y pie de los 5 experimentos** → resuelto en G-3a/b/c/d | 🔴 alta | ✅ |
| G-4 | Global | **Bolas de masa del Exp 2 y 3**: mismo **tamaño** y misma **tipografía**, que el número **quepa** dentro y **animación** correcta. *Resuelto: `MassDot.vue` compartido — r **19**, Mono **15/700**, bola y número en el **mismo `<g>`** (imposible despegarse), `transform` 0,26 s en las dos. Causa del «texto gris»: la bola viaja **dentro** de `RacquetArt`, que pone `stroke="currentColor"`, y la letra blanca heredaba un reborde gris de 1 px → `stroke: none`* | 🔴 alta | ✅ |
| G-5 | Global | **Etiqueta «Posición de la masa: X · zona» idéntica en Exp 2 y 3**. El Exp 3 la mostraba **al revés** y sin rótulo («garganta · 32,0 cm»). *Verificado con Playwright: las dos dan `Posición de la masa: 32,0 cm · garganta`* | 🔴 alta | ✅ |
| G-6 | Global | **Un solo fondo de escena**: `.sl-exp__stage` en `lab.css`. Antes el Exp 1 iba sin escena, el 2 y el 4 en gris y el 3 y el 5 en blanco **dentro** de un bloque gris (doble fondo). *Verificado: las 5 escenas con el mismo `rgba(142,150,170,.1)` y las 4 raíces transparentes con `padding: 0`* | 🔴 alta | ✅ |
| G-7 | Global | **Tipografía SVG única**: había 4 tamaños (13/14/15/22), 2 pesos y 2 familias. *Resuelto: regla en `lab.css` (Mono **15 px** para todo) + `sl-lab__caption` y `sl-lab__tick` a 15 px + `sl-ss__ruleUnit` 13 → 15. **Excepción declarada:** `.sl-tilt__angle` (22 px). Verificado: 17 textos → **1 familia** y **2 tamaños** (`cumple: true`)* | 🔴 alta | ✅ |
| **M-1** | Global | **La masa pintada en el gráfico en los 5**: el 1 pone «10,0 g», el 2 y el 3 la llevan en la bola… **el Exp 4 no la mostraba**. *Resuelto: `leadDot` + la misma `MassDot` (r 19) en su SVG. Verificado: «sin plomo» → sin bola · «9 y 3» → `6 g` en (526,6 · 273,4) · «12» → `6 g` en el eje. De paso corregido `tenTwo.r` 7,7 → **12,13** (mismo error E5-6)* | 🔴 alta | ✅ |
| E1-1 | Exp 1 | Centrar **todos** los conmutadores de tabs (Exp 1, 4 y 5) | 🟢 baja | ✅ |
| E1-2 | Exp 1 | «CÓMO» → «cómo» (es) · «HOW» → «how» (en) | 🟢 baja | ✅ |
| E1-3 | Exp 1 | Quitar «· idéntico» de la leyenda y la marca «punta» del eje | 🟢 baja | ✅ |
| E1-4 | Exp 1 | Eliminar el «puente» `tableTitle`/`tableText` del Exp 3 (sobraba) | 🟢 baja | ✅ |
| E1-5 | Exp 1 | El texto del reparto B decía «mitad y mitad» pero muestra **4,6 / 5,4** — corregida la prosa (el cálculo era el correcto: único que da 320,0 mm **y** 301,7 kg·cm²) | 🟡 media | ✅ |
| E2-1 | Exp 2 | Zonas del slider derivadas de la geometría real | 🔴 alta | ✅ |
| E2-2 | Exp 2 | Bola más grande (r 14 → 19) — *hecho en G-4* | 🟡 media | ✅ |
| E2-3 | Exp 2 | Número **sincronizado** con la bola (mismo `<g>` con `transform`) — *hecho en G-4* | 🔴 alta | ✅ |
| E2-4 | Exp 2 | Masa 1 g → 5 g + recalibrar `TILT_GAIN` | 🟡 media | ⬜ |
| E3-1 | Exp 3 | **BUG: ΔBalance ×100** (`*1000` → `*10`). *Resuelto: `balanceDeltaMm()` en `racquet.ts` + 5 tests. Verificado con Playwright: `0,00` a 32 cm, `+0,73` a 54, `-0,73` a 10* | 🔴 alta | ✅ |
| E3-2 | Exp 3 | Misma tipografía que Exp 2 — *hecho en G-4: las dos `r 19` / Mono 15 px / 700* | 🟡 media | ✅ |
| E3-3 | Exp 3 | Zonas del slider (mismo arreglo que E2-1) | 🔴 alta | ✅ |
| E3-4 | Exp 3 | Decidir «por gramo» vs «5 gramos» (§7) | 🟡 media | ⬜ |
| E4-1 | Exp 4 | **BUG: masa 306 g con «sin plomo»** → COP desplazado 0,6 cm. *Resuelto: lógica extraída a `sweetspot.ts → sweetSpotState()` con las helpers ya testeadas + 5 tests. Verificado: CoP `46,7` · Nodo `52,1` · **`±0,0 cm`*** | 🔴 alta | ✅ |
| E4-2 | Exp 4 | Usar D3 (overgrip), no `design="linea"`. *Hecho: el Exp 4 era el único que forzaba D2 — ahora las 5 raquetas son D3* | 🔴 alta | ✅ |
| E4-3 | Exp 4 | Representación del punto dulce: **contornos anidados 20/30/40 %** tipo Yonex/TWU (opción C), con ○ CoP y ● nodo. *Hecho: `CONTOURS` en `SweetSpotLab` — 24×18,3 · 8,9×11,2 · 5×7,6 cm, tamaños medidos de Yonex/TWU (doc 19 §3, §8); el centro se desplaza con el plomo (`cx 483 → 491`). Verificado: `enOrdenDeTamano: true`* | 🔴 alta | ✅ |
| E4-4 | Exp 4 | Etiquetas fuera de la raqueta, escalonadas, sin solape. *Hecho: viewBox 300 → 340 (la cabeza acaba en y=283); CoP a la izquierda con `anchor=end` y Nodo a la derecha con `anchor=start`, a distinta altura; 12 px en azul. Verificado: y 289 y 311, ambas > 283* | 🔴 alta | ✅ |
| E4-5 | Exp 4 | Regla inferior: rango, fantasma visible y distancias correctas. *Hecho: **misma escala que el dibujo** (`RULE_W` 640 → 680 y marcas con `cmToX`) + mismo padding de contenedor → los dos SVG se renderizan a 744 px y la banda cae en la misma x; ticks cada 5 cm (métrico) y 2 in (imperial). Antes iba a 49 unidades/cm y el dibujo a 9,5* | 🔴 alta | ✅ |
| E4-6 | Exp 4 | Informe sobre si el plomo **ensancha** o solo desplaza. *Cerrado en **doc 19 §4-§5**: lateral **no** ensancha (Sports Engineering 2026), en la punta **sí** un poco (Cross), y lo que de verdad ensancha es **bajar la tensión** y **cabeza grande**. El autor decidió **no meterlo en el texto de la app** («no quiero frases de ensancha») → la respuesta vive solo en el documento* | 🟡 media | ✅ |
| E4-7 | Exp 4 | Mismo tratamiento de tabs y misma posición «11 y 1» que el Exp 5. *Hecho: `sin plomo · 12 · 11 y 1 · 10 y 2 · 9 y 3`, `misma_orden: true` con el Exp 5* | 🟡 media | ✅ |
| E5-1 | Exp 5 | Raqueta completa en horizontal (hoy solo la cabeza). *Hecho: `viewBox` completo + `variant="full"`; escena de **768 px**, la misma que el Exp 3* | 🔴 alta | ✅ |
| E5-2 | Exp 5 | Texto legible (estaba al 37,6 % sobre el cordaje). *Hecho: el rótulo sale del SVG a una línea HTML* | 🔴 alta | ✅ |
| E5-3 | Exp 5 | **Botones → tabs de verdad** (`role="tablist"` / `role="tab"` / `aria-selected`). *Hecho con `SlTabs` en G-3d* | 🔴 alta | ✅ |
| E5-4 | Exp 5 | **Set completo de posiciones**: `12 · 11 y 1 · 10 y 2 · 9 y 3` | 🔴 alta | ✅ |
| E5-5 | Exp 5 | **Orden de mayor a menor**: `12 · 11 y 1 · 10 y 2 · 9 y 3` | 🟡 media | ✅ |
| E5-6 | Exp 5 | Derivar **(x, r)** de «11 y 1» y resolver la discrepancia **doc vs geometría**. *Hecho: los marcadores salen de `(x, r)` con `cmToX`/`lateralToY`. Aviso: el `r=7,7` de «10 y 2» **no era una distancia** — era el ΔSW de la tabla del doc 09 §5; ahora vale `12,13`* | 🔴 alta | ✅ |
| Q-1 | §7 | Selector de masa 1 / 5 / 10 g en **todos** los experimentos | 🟡 media | ⬜ |
| Q-2 | §7 | Decidir masa en imperial (recomendación: gramos siempre) | 🟡 media | ⬜ |
| Q-3 | §7 | Círculo y lectura con **misma letra y estilo** | 🟡 media | ⬜ |
| G-3a | Global | **Pie unificado**: una sola clase `.sl-exp__foot` con `border-top` + h3 + párrafos. Antes había 4 clases distintas (`sl-lab__why`, `sl-tilt__note`, `sl-ss__note`, `sl-exp__extra`) | 🔴 alta | ✅ |
| G-3b | Global | **Un solo h3 de conclusión** en los 5 («¿Por qué ocurre?»). El Exp 1 tenía 3 h3 → sus bloques fundidos en párrafos | 🔴 alta | ✅ |
| G-3c | Global | **Lecturas unificadas**: antes 3 / 3 / 2 / 4 / 2 columnas → `repeat(auto-fit, minmax(140px, 1fr))` con `.sl-readouts` / `.sl-stat` compartidas | 🔴 alta | ✅ |
| G-3d | Global | **Los 3 grupos de botones → tabs ARIA** (`SlTabs.vue`: tablist/tab/panel + flechas) | 🟡 media | ✅ |
| N-1 | Global | **Posiciones iniciales neutras**: Exp 2 y 3 arrancan en **32,0 cm (punto de equilibrio · garganta)**; Exp 4 y 5 en **«sin plomo»** (lecturas `0,00` y sin bola); Exp 1 ya arrancaba neutro. *Verificado con Playwright: etiquetas `32,0 cm · garganta`, pestaña `sin plomo` en el 4 y en el 5 (`iguales: true`), y ninguna etiqueta dice «3 y 9»* | 🔴 alta | ✅ |
| ~~**L-1**~~ | Laboratorio | **Gráfico de contornos tipo TWU**. *❌ **DESCARTADA por el autor** (06/12/2026): «sobra, no te la he pedido» y, sobre todo, porque en los textos se citaba a TWU — ahora prohibido por **R-12**. La receta y los datos quedan en **doc 19 §10** por si algún día se quiere* | — | ❌ |
| **A-10** | Aprendizaje | **Nuevo punto 10: tamaño y forma de la cabeza y el punto dulce**. *Hecho: ficha 10 «Tamaño y forma de la cabeza» — cabeza grande → punto dulce grande, Yonex lo agranda con la forma isométrica y bajar la tensión lo ensancha* | 🔴 alta | ✅ |
| **F-1** | Física | **Auditoría de fórmulas**. *Hecho: doc 20 §7 lista las 5 familias que no tenemos (power potential, shot speed, racquet contribution, hittingweight, plow-through) y se añade la que sí tenemos y faltaba: **ΔBalance por gramo**, con su fórmula y su verificación* | 🔴 alta | ✅ |
| **E5-7** | Exp 5 | **Pestaña «sin plomo»**, igual que el Exp 4. *Hecho: `sin plomo · 12 · 11 y 1 · 10 y 2 · 9 y 3`, `mismo_set: true` con el Exp 4; con «sin plomo» → lecturas `0,00 / 0,00` y sin bola* | 🔴 alta | ✅ |
| **T-1** | Textos | **Quitar las posiciones** de los textos. *Hecho: `obs4` empieza por «Mueve el plomo:» y `q4` ya no lista posiciones* | 🟡 media | ✅ |
| **P-1** | Aprendizaje · Propiedades | **Número de tarjetas = múltiplo de las columnas**. *Hecho: 9 → **12 fichas** (múltiplo de 2) con **Plow Through**, **Tamaño de la cabeza** (la 10.ª) y **Velocidad de salida**; las medidas van al sistema activo (58-61 cm en métrico)* | 🔴 alta | ✅ |
| **P-2** | Aprendizaje · Propiedades | **Fusión «Complementos» + ficha «Rigidez (RA)»** (autor, 08/12/2026). *Hecho: **Overgrip** y **Antivibrador** se fusionan en una sola ficha **«Complementos»** (los dos son accesorios montados sobre la raqueta) y el hueco lo ocupa **Rigidez (RA)** — dato que faltaba y que el usuario sí puede consultar en TW. Siguen siendo **12 fichas** (múltiplo de 3 de la rejilla). La ficha de RA evita el anglicismo «dwell» y el «timing»: habla de «la bola se queda más tiempo en las cuerdas» y «el momento del golpe».* | 🔴 alta | ✅ |
| **F-2** | Física | **La misma regla de columnas**. *Hecho: 13 → **14 tarjetas**, `columnas: 2`, `multiplo_ok: true`* | 🔴 alta | ✅ |
| **E4-8** | Exp 4 | **Que se VEA que crece**. *Hecho: `CRECIMIENTO_VISUAL = 0,25` por cm de desplazamiento → sin plomo `rx 24 / ry 36` → con «12» `rx 28 / ry 43` (`crece: true`), recortado al cordaje y **declarado en el pie** (R-0: es un aumento visual, no un cálculo)* | 🔴 alta | ✅ |
| **E4-9** | Exp 4 | **Punto de máxima potencia**: casi al final del óvalo, sin fórmula. *Cerrado en **doc 19 §11**: NO se dibuja. TWU mide el máximo en **16 in = 40,6 cm (54,1 %)**, justo casi al final del contorno del 20 % (39,4 → 63,5 cm) — la intuición del autor cuadra con los datos* | 🟡 media | ✅ |

---

## 1 · Global — colores y estilos del SVG

### 1.1 Qué dijiste
> «Se ven algunos trozos solapados, por ejemplo la garganta con el puño y la
> cabeza, eso es porque son colores muy claros. Quizá hay que dar un color más
> sólido para que parezca más continuo y no se vea.»

### 1.2 Qué medí

| Elemento | Valor real |
|---|---|
| `--sl-text-subtle` (oscuro) | `#ebebf560` → `rgba(235,235,245, **0,376**)` |
| `--sl-text-subtle` (claro) | `#3c3c438f` → `rgba(60,60,67, **0,56**)` |
| `--sl-text-mute` (oscuro) | `#ebebf59a` → alfa **0,604** |
| `--sl-text` (oscuro) | `#ebebf5db` → alfa **0,859** |
| Stroke real de la raqueta | `rgba(235,235,245,0.376)` |

**Ningún token de texto es opaco.** Todos llevan alfa.

### 1.3 Causa raíz
La raqueta se dibuja con `stroke="currentColor"` y el contenedor pone
`color: var(--sl-text-subtle)` → trazo al **37,6 % de alfa**.

Donde dos trazos se solapan (garganta↔puño, garganta↔cabeza), la alfa se
compone:

```
α_resultante = 1 − (1 − 0,376)² = 0,611
```

Es decir, **en las costuras el trazo pasa del 38 % al 61 %** → aparece una
mancha más clara justo en la unión. No es un problema de geometría: es
transparencia acumulándose.

### 1.4 Propuesta
1. Nuevo token **opaco** para dibujo técnico: `--sl-art` (alfa = 1).
   - Oscuro: gris azulado medio, p. ej. `#8b95a8`
   - Claro: `#5c6675`
   - Valor exacto a afinar **mirando la pantalla**, no a ojo en el CSS.
2. Aplicarlo en los 4 contenedores de SVG (`BalanceSlider`, `AxisSlider`,
   `SweetSpotLab`, `TwinRacquets`) sustituyendo `--sl-text-subtle`.
3. Verificar que al solaparse dos trazos el color no cambia.

### 1.5 Criterio de aceptación
- Playwright: `getComputedStyle(svg).color` → **sin alfa** (formato `rgb(r,g,b)`).
- Captura de la garganta ampliada: color idéntico en la unión que en el trazo suelto.

---

## 2 · Experimento 1 — Mismo peso, SW distinto

### 2.1 Qué dijiste
> «Los tabs están a la izquierda, centralos. Y no pongas "COMO" en mayúscula.
> Todo lo demás perfecto.»

### 2.2 Qué medí

| Comprobación | Resultado |
|---|---|
| `justify-self` del conmutador | **`start`** ← causa de que esté a la izquierda |
| Texto `learn.exp.a1` (es) | «…depende de **CÓMO** se reparte la masa…» |
| Texto `learn.exp.a1` (en) | «…it depends on **HOW** the mass is spread…» |

### 2.3 Causa
- `.sl-lab__switch { justify-self: start }` → cambiar a `center`.
- La mayúscula está **escrita así en el JSON**, no es `text-transform`.

### 2.4 Tareas
- **E1-1** → `justify-self: center`
- **E1-2** → `CÓMO`→`cómo` en `es-ES.json`; `HOW`→`how` en `en.json`

### 2.5 Criterio de aceptación
- El grupo de tabs centrado en su columna (Playwright: `justifySelf === 'center'`).
- Búsqueda de `CÓMO` / `HOW` en mayúscula dentro de `learn.exp.a1` → 0 resultados.

---

## 3 · Experimento 2 — El plomo recorre la raqueta

### 3.1 Qué dijiste
> «No has medido la raqueta bien: no puede poner "garganta" cuando está en
> "mango" o similar. Debes ajustar bien las proporciones… o, más fácil, en el
> slider no pongas garganta, mango o posiciones, porque ya se ve gráficamente.
> El "1 g" no se ve casi con la bola: haz la bola más grande. Hay problemas de
> animación y seguimiento del número en la bola. En vez de 1 g pon 5.»

### 3.2 Qué medí — las zonas están mal

Límites reales, derivados de la geometría (`SVG_PER_CM = 651 / 68,58 = 9,4926`):

| Zona | SVG | cm desde la base |
|---|---|---|
| Fin del tope (tapón) | 44 | **3,16** |
| Fin del mango | 216 | **21,28** |
| Empieza la cabeza | 345 | **34,87** |
| Punta | 665 | **68,58** |
| Punto más ancho (3 y 9) | 505 | **51,73** |

Y lo que dice el código hoy (`BalanceSlider.zoneKey`):

| x (cm) | Zona que muestra | Zona real | ¿Bien? |
|---|---|---|---|
| 15 | garganta | **mango** | ❌ |
| 40 | garganta | **cabeza** | ❌ |
| 54 | 3 y 9 | cabeza (a 51,73 está lo ancho) | ⚠️ |

Y en `AxisSlider.ZONES` (toma la última con `z.x <= xCm`):

| x (cm) | Muestra | Real | ¿Bien? |
|---|---|---|---|
| 30 | mango | **garganta** | ❌ |
| 45 | garganta | **cabeza** | ❌ |
| 65 | 10 y 2 | **cabeza / punta** | ❌ |

**Causa:** los umbrales están escritos a mano (12, 44, 60 / 5, 10, 40, 54, 62)
y no salen de la geometría. Además «3 y 9» y «10 y 2» son posiciones
**laterales** (reloj del aro), no zonas longitudinales: en un slider que recorre
la longitud no deberían aparecer.

### 3.3 Opciones (para que elijas)

| | Opción A — arreglar umbrales | Opción B — quitar la etiqueta |
|---|---|---|
| Qué | Derivar de `RACQUET.*` (fuente única) y usar solo `tope · mango · garganta · cabeza · punta` | No mostrar nombre de zona; solo el valor `54,0 cm` |
| Pros | Educativo, cuadra siempre | Cero riesgo de desajuste; tú mismo lo sugieres |
| Contras | Hay que mantenerlo si cambia la geometría | Pierdes la referencia verbal |

**Mi recomendación: B**, con la posición marcada visualmente en la propia
raqueta (ya se ve). Si quieres A, los umbrales salen de una única función
`zoneAt(cm)` calculada desde `RACQUET`, así nunca se desincroniza.

### 3.4 Bola y número

| Medida | Hoy | Problema |
|---|---|---|
| Radio de la bola | `r=14` → **28 px** | pequeña |
| Texto dentro | **13 px** | y con estilo distinto al de Exp 3 (14 px) |
| Transición del círculo | `cx 0,52s cubic-bezier(0.22,1,0,36,1)` | ✅ anima |
| Transición del texto | **ninguna** (`all 0s`) | ❌ **el número salta de golpe** |

**Causa raíz del fallo de animación:** el círculo recorre `cx` en 0,52 s y el
`<text>` cambia de posición **instantáneamente**. Durante 0,52 s el número está
fuera de la bola.

**Propuesta (la robusta):** meter círculo **y** texto en un **único `<g>`** con
`transform: translate(x, y)` y animar solo ese `transform`. Así es
imposible que se desincronicen (van en el mismo nodo), y vale en todos los
navegadores (animar el atributo `x` del `<text>` no está tan soportado).

También: radio `14 → 19`, texto `13 → 14 px`.

### 3.5 Masa 1 g → 5 g
Con **1 g** el balance se mueve muy poco:

| x | ΔBalance (mm) | Inclinación con `TILT_GAIN = 10/3,5` |
|---|---|---|
| 2 (base) | −1,00 | −2,9° |
| 54 (inicio) | +0,73 | **+2,1°** (lo que ves hoy) |
| 67,5 (punta) | +1,18 | +3,4° |

**Nunca llega a ±10°** → el balanceo apenas se nota.

Con **5 g**:

| x | ΔBalance (mm) |
|---|---|
| 2 | −4,92 |
| 54 | +3,66 |
| 67,5 | +5,82 |

Aquí sí se usa todo el rango… **pero hay que recalibrar `TILT_GAIN`**: con el
gain actual (2,857) se satura en ±10° casi desde x=40 y pierdes gradación.
Gain nuevo ≈ `10 / 5,82 = 1,72`.

> ⚠️ **E2-4 no se puede hacer solo cambiando la constante:** hay que cambiar
> `MASS_G` **y** `TILT_GAIN` juntos.

### 3.6 Criterio de aceptación
- Playwright: arrastrar el slider a 15 cm y a 40 cm → la etiqueta de zona
  coincide con la geometría (o no hay etiqueta, según opción elegida).
- Durante la transición, el centro del texto y el centro del círculo difieren
  en **< 1 px** (muestreo a mitad de animación).
- `MASS_G === 5` y el ángulo recorre casi todo el rango ±10° sin saturarse.

---

## 4 · Experimento 3 — Norte ↔ Sur

### 4.1 Qué dijiste
> «El punto azul es pequeño respecto a la tipografía. De hecho, Exp 2 y Exp 3
> deben tener la misma tipografía. Y no coinciden las partes de la raqueta con
> el slider. Analiza si es mejor por gramo o 5 gramos.»

### 4.2 🔴 BUG — el ΔBalance está mal ×100

```
AxisSlider.vue:60
const balPerGram = computed(() => ((xCm.value - H_CM) * 1000) / (300 + 1))
```

Medido en pantalla: **`+73,09 mm`**.

Cálculo real de añadir **1 g** en x=54 cm a una raqueta de 300 g con h=32 cm:

```
h' = (300·32 + 1·54) / 301 = 9654 / 301 = 32,0731 cm
Δ  = 0,0731 cm = 0,731 mm
```

**Correcto: `+0,73 mm`.** Estoy mostrando **100 veces más**.

- **Causa:** conversión cm→mm es **×10**, y puse **×1000**.
- El código anterior (`(x − h) / 30`) **era correcto**:
  `10/301 = 0,0332 ≈ 1/30 = 0,0333`. Yo lo «arreglé» y lo rompí.
- **Es un error mío, introducido en este cambio.** Ninguna prueba lo cubre
  (el E2E solo comprueba que el SW del Exp 1 varía > 8).

**✅ RESUELTO (E3-1):** la fórmula vive ahora en `racquet.ts → balanceDeltaMm()`
(`10·m·(x − h)/(M + m)`), usada por `AxisSlider`. **5 tests** en
`racquet.spec.ts` fijan el número (0 en el equilibrio, `+0,73` a 54 cm,
`-0,73` a 10 cm, < 2 mm en la punta) para que no vuelva a romperse.
Verificado en pantalla: `0,00` / `+0,73` / `-0,73`.

### 4.3 Tipografía Exp 2 vs Exp 3

| Elemento | Exp 2 | Exp 3 | ¿Igual? |
|---|---|---|---|
| Etiqueta | Ubuntu 14 px / 400 | Ubuntu 14 px / 400 | ✅ |
| Valor | Ubuntu Mono 18 px / 700 | Ubuntu Mono 18 px / 700 | ✅ |
| Clave | Ubuntu 12 px / 400 | Ubuntu 12 px / 400 | ✅ |
| **Texto de la bola** | **13 px** | **14 px** | ❌ |
| **Radio de la bola** | **14 (28 px)** | **15 (30 px)** | ❌ |

Así que la tipografía ya coincide **excepto en la bola**. Unifico ambas a
**r = 19, texto 14 px** (ver E2-2) y de paso Q-3 (círculo y lectura con el
mismo estilo).

### 4.4 Zonas
Mismo fallo que Exp 2 → **E3-3** (mismo arreglo).

### 4.5 «Por gramo» vs «5 gramos» → ver §7

### 4.6 Criterio de aceptación
- `balPerGram` en x=54 → **`+0,73`** con unidad `mm` (test unitario nuevo).
- Radio y tamaño de texto de la bola **idénticos** a los de Exp 2
  (Playwright: misma `r` y misma `fontSize`).

---

## 5 · Experimento 5 — Este ↔ Oeste

### 5.1 Qué dijiste
> «Usa nuestra raqueta en horizontal y muéstralo bien. Las letras en las
> cuerdas no se ven bien: analiza.»

### 5.2 Qué medí

| Comprobación | Resultado |
|---|---|
| `viewBox` | `340 12 330 276` → **recorta y muestra solo la cabeza** |
| `variant` | `head` |
| Texto | `12 · r = 0,0 cm` en `y=155` (**dentro** del cordaje) |
| Color del texto | `rgba(235,235,245, 0.376)` = `--sl-text-subtle` |

**Dos problemas:**

1. **No se ve la raqueta**, solo un óvalo suelto → el usuario no percibe que es
   nuestra raqueta horizontal. Los `MARKS` usan coordenadas absolutas del espacio
   `680×300`, así que **cambiar a `variant="full"` no rompe nada**: siguen cayendo
   en su sitio.
2. **El texto es ilegible**: al 37,6 % de alfa **encima de una rejilla de
   líneas**. El contraste efectivo es pésimo.

### 5.3 Propuesta
- `variant="full"`, `viewBox` completo → raqueta entera en horizontal.
- Quitar `max-width: 340px` de `.sl-axislab__stage--head`.
- Mover el texto **fuera** de la raqueta (debajo, en el hueco del `viewBox`) y
  subir el alfa a ~0,9 con `--sl-text`, o ponerle fondo tipo píldora.
  Nunca texto fino directamente sobre el cordaje.

### 5.4 Criterio de aceptación
- Playwright: el `viewBox` del SVG del Exp 5 es `0 0 680 300`.
- El texto no se solapa con ninguna `<path>` del cordaje (bbox disjuntos).
- Contraste del texto ≥ 4,5:1 sobre su fondo.

---

## 6 · Experimento 4 — Punto dulce (el que pediste analizar a fondo)

### 6.1 Qué dijiste
> «Este es un desastre: los puntos dulces están abajo de la raqueta y deberían
> estar arriba, más arriba, en las posiciones reales. Además es un área
> rectangular, no una franja, ni un óvalo dentro del óvalo. Analiza y busca en
> internet cómo representar los puntos dulces y hazlos en la distancia. Y no
> solo suba el punto dulce: ¿lo ensancha o no? Eso debes analizarlo y presentar
> informe. No has usado la raqueta indicada. También la regla inferior está mal:
> calcula bien las distancias y que se vea.»

### 6.2 Qué medí

| Comprobación | Resultado |
|---|---|
| Variante usada | **`design="linea"`** → ❌ **D2, no la D3 indicada** |
| Banda | `x=451,6  w=51,3  y=33  h=234` |
| Clip | `url(#ss-bed)` existe ✅ |
| Etiquetas | «Centro de percusión» **y** «Nodo» **ambas en `y=22`**, ancladas al centro |
| Solape de etiquetas | «Centro de percusión» ≈ 387–517 px · «Nodo» ≈ 480–525 px → **se pisan entre 480–517** |
| Lecturas con «sin plomo» | `46,1 · 51,5 · 5,4 · **−0,6**` |

#### 🔴 BUG E4-1: «sin plomo» no es la base

```js
const mass = BASE_MASS + ADDED_G   // ← siempre 306, también con preset 'none'
const balanceCm = p.x === 0 ? BASE_BAL_CM : …   // ← 32
const sw        = p.x === 0 ? BASE_SW      : …   // ← 286,2
```

Con «sin plomo» el estado es **incoherente**: masa 306 g pero balance y SW sin
cambiar (como si 6 g aparecieran sin hacer nada).

| | masa | COP | Nodo |
|---|---|---|---|
| Base (`baseBand`) | 300 | **46,7** | **52,1** |
| «sin plomo» (`band`) | **306** | **46,1** | **51,5** |

Por eso sale **«Se mueve −0,6 cm» con ninguna masa puesta**, y por eso la banda
y el fantasma de la regla **no coinciden cuando deberían ser idénticos**.
Eso es parte de «la regla inferior está mal».

**Corrección:** `mass = p.x === 0 ? BASE_MASS : BASE_MASS + ADDED_G`.

**✅ RESUELTO (E4-1):** la lógica vive ahora en `lab/sweetspot.ts →
sweetSpotState(leadG, xCm)` y va **entera** por helpers ya testeadas
(`computeBalanceCm`, `totalMassG`, `deltaSw`), así que no se puede volver a
montar un estado a mano. **5 tests** en `sweetspot.spec.ts` fijan: sin plomo →
300 g / 32,0 / 286,2 y banda idéntica a la de referencia; con 6 g → 306 g /
32,4314 / 297,816. Verificado en pantalla: `46,7 · 52,1 · 5,4 · ±0,0 cm`.

#### Por qué parece un rectángulo

El clip **sí funciona**, pero la banda va de `x=451,6` a `x=503`, y el centro
del cordaje está en `x=505`. O sea, la banda cae justo en la zona **más plana**
del óvalo: el recorrido vertical del clip varía solo ~8 px de arriba abajo.
Visualmente: rectángulo.

### 6.3 📚 Qué se encuentra en la literatura (búsqueda hecha)

| Fuente | Cómo representan el punto dulce |
|---|---|
| **The Tennis Index** (fig. 1) | **Marca rellena** = nodo de vibración · **marca anillada** = centro de percusión · **banda pálida** = zona de mayor rebote |
| **Visual Math (E10)** | Línea dorada = COP · línea verde discontinua = nodo · banda = región del cordaje |
| **Matcheur** | Zona de comodidad **entre** COP y nodo, ≈ **5,5 cm** de ancho; 4 marcadores sobre el cordaje |
| **Cross (Sydney)** | Nodo a ≈ **15 cm de la punta**; COP a ≈ **5 cm del centro del cordaje** hacia la garganta |
| **COMSOL** | Los nodos salen de los modos de flexión; el fundamental tiene 2 nodos (uno en el mango) |

**Conclusión del estándar:** no es «un rectángulo». Es **una banda pálida de
COP a nodo + dos marcadores distintos** (anillo en el COP, punto relleno en el
nodo), con las etiquetas **fuera** del dibujo.

#### ¿Ensancha o solo desplaza? (tu pregunta)

**En nuestro modelo actual: solo desplaza, nunca ensancha.** Y es
**aritméticamente inevitable**:

```js
// polarization.ts
node = cop + NODE_OFFSET_FROM_COP_CM     // constante 5,4
anchura = node − cop = 5,4 cm  →  SIEMPRE
```

El ancho es una **constante**: no puede cambiar con ningún plomo. Por eso la
lectura «Anchura» fija en 5,4 cm no aporta información.

**Pero en la realidad sí hay dos efectos distintos:**

| Dónde el plomo | Efecto real (Matcheur) | ¿Lo modelamos? |
|---|---|---|
| A las **12** (punta) | **Desplaza** la zona ≈ +1 cm hacia la punta | ✅ sí (vía MGR/I) |
| A las **3 y 9** | **No la desplaza**, pero la **ensancha en el otro eje** (lateral), subiendo el TW | ❌ **no** |

O sea: el ensanchamiento que documenta la literatura es **lateral (E-O)**, no
longitudinal. Nuestro dibujo es un corte **longitudinal** (N-S), así que ese
ensanchamiento **no puede representarse ahí** sin pasar a un modelo 2-D sobre
el cordaje usando el TW.

**Tres opciones:**

1. **Decirlo con honestidad** (mínimo esfuerzo): cambiar la lectura «Anchura»
   por una nota — *«en este corte el ancho es fijo (5,4 cm); el plomo en 3 y 9
   ensancha la zona en el otro eje»*. Coherente con el doc 01 §7.2.
2. **2-D sobre el cordaje**: dibujar la zona como un óvalo cuyo **eje
   transversal** crece con el TW. Es lo que hace Matcheur. Coste alto.
3. **Dejarlo como está** y no hablar de ancho. ❌ no recomiendo: la lectura
   engaña.

**Mi recomendación: 1 ahora, 2 como mejora futura.**

### 6.4 Representación propuesta (§6.2 + §6.3)

Sobre la raqueta D3:

1. **Banda pálida** de COP a nodo, recortada al cordaje, con `fill-opacity`
   **~0,25** (hoy 0,42 → bloque sólido).
2. **Dos líneas de borde** verticales, una en el COP y otra en el nodo.
3. **Marcadores**: ○ anillado en el COP · ● relleno en el nodo (estándar de
   The Tennis Index).
4. **Etiquetas fuera de la raqueta**, escalonadas en `y` distintas y con línea
   guía, para que no se pisen (hoy ambas en `y=22` y se solapan 37 px).
5. **Regla inferior**:
   - rango recalculado a partir de los valores reales (no fijo 44–56),
   - fantasma **visible** (hoy queda tapado por la banda),
   - distancias con `cmToX`/`ruleX` de la misma fuente que la raqueta.

### 6.5 Criterio de aceptación
- `RacquetArt design` por defecto (sin `design="linea"`).
- Con «sin plomo»: `band.fromCm === baseBand.fromCm` → lectura **«±0,0 cm»**.
- BBox de las dos etiquetas **disjuntos** (Playwright).
- `fill-opacity` de la banda ≤ 0,30.
- La regla muestra el mismo COP/nodo que las lecturas (mismo origen de datos).

---

## 7 · Pregunta abierta — masa selectable e imperiales

### 7.1 Tu pregunta
> «¿Por qué no dejar que el usuario ponga las gramos en todos los
> experimentos, por ejemplo 1, 5 y 10? ¿De la misma manera con las medidas
> imperiales? Y debes asegurarte de que el círculo y la medida se rendericen
> con la misma letra y estilo.»

### 7.2 Estado actual (inconsistente)

| Experimento | Masa hoy |
|---|---|
| Exp 1 | **10 g** fijo (2 presets) |
| Exp 2 | **1 g** fijo |
| Exp 3 | implícita **1 g** («por gramo») |
| Exp 4 | **6 g** fijo |
| Exp 5 | implícita **1 g** («por gramo») |

**Cinco valores distintos.** Eso solo ya justifica tu propuesta.

### 7.3 ¿1, 5 y 10 g?

Sí, y encaja con la práctica real:

| Carga | Efecto típico (TWU) |
|---|---|
| **1 g** | apenas perceptible |
| **5 g** | notable, el rango habitual de una tira de plomo |
| **10 g** | evidente; lo que ya usa el Exp 1 |

Además, en el Exp 2 con 5 g el balanceo se ve de verdad (§3.5).

**Coste:** selector común + que cada experimento deje de tener su constante
fija. Bajo si se hace un único composable `useMass()`.

### 7.4 ¿Masa en imperial?

**Recomendación: no convertir la masa; mantener gramos en los dos sistemas.**

- El plomo para raquetas se vende y se cita **siempre en gramos** (TWU, TW,
  fabricantes) también en EE. UU.
- La conversión da cifras inútiles: `1 g = 0,035 oz` · `5 g = 0,18 oz` ·
  `10 g = 0,35 oz`.
- El resto **ya** se convierte bien: balance mm↔in, y el SW se queda en
  `kg·cm²` en ambos idiomas (así lo usa TWU).

**Si aun así lo quieres**, la salida honrada es doble etiqueta:
`5 g (0,18 oz)` solo en modo imperial, sin sustituir el gramo.

### 7.5 Círculo y lectura con la misma letra y estilo

Hoy: ambos usan `Ubuntu Mono 700`, pero tamaños distintos (bola 13/14 px vs
lectura 18 px) y el radio varía entre experimentos (14 / 15).

**Propuesta:** una sola clase reutilizable `.sl-readout` + `.sl-marker-text`
con tokens fijos, de modo que **círculo y lectura salen del mismo sitio** y
cambiar el estilo cambia en los 5 experimentos a la vez.

### 7.6 Criterio de aceptación
- Todos los experimentos exponen la misma masa por defecto y el mismo selector.
- Playwright: `fontSize` y `fontFamily` del texto de la bola **iguales** en
  Exp 2 y Exp 3.
- Si hay imperial: la masa muestra gramos siempre y oz como adicional.

---

## 8 · Bugs confirmados (resumen rápido)

| ID | Qué | Gravedad |
|---|---|---|
| **E3-1** | ~~`balPerGram` usa `*1000` en vez de `*10`~~ → **✅ resuelto** (`balanceDeltaMm()` + 5 tests) | ✅ |
| **E4-1** | ~~Masa 306 g con «sin plomo» → COP mal y «Se mueve −0,6» sin mover nada~~ → **✅ resuelto** (`sweetspot.ts` + 5 tests) | ✅ |
| **E4-2** | Exp 4 usa `design="linea"` (D2) en vez de D3 | 🔴 |
| **E2-3** | Número sin transición → se desincroniza de la bola 0,52 s | 🔴 |
| **E2-1/E3-3** | Zonas del slider no cuadran con la geometría | 🔴 |
| **G-1** | Trazo al 37,6 % de alfa → costuras visibles | 🔴 |
| **E5-1/2** | Exp 5 sin raqueta completa y texto ilegible | 🔴 |

---

## 9 · Orden de iteración propuesto

Trabajo **bloque a bloque**, con tu OK entre bloques:

1. **G-1 + G-2** — colores (afecta a todo lo demás; hacerlo primero).
2. **E1-1 + E1-2** — los dos arreglos del Exp 1 (rápidos).
3. **E3-1** — el bug del ΔBalance (rápido + test).
4. **E2-… completo** — zonas, bola, número, masa 5 g.
5. **E3-… completo** — alineado con Exp 2.
6. **E4-… completo** — el más grande: D3, banda, marcadores, etiquetas, regla.
7. **E5-… completo** — raqueta completa + texto legible.
8. **Q-1/Q-2/Q-3** — selector de masa y estilo unificado (al final, transversal).

---

## Registro de iteración

| Fecha | Bloque | Cambio | Verificación | Estado |
|---|---|---|---|---|
| — | — | *(se rellena al entregar cada bloque)* | | |
