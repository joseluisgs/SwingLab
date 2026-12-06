# 19 · Punto dulce — fuentes externas y contraste con nuestro modelo

> **Para qué existe este documento.** Recopila las fuentes que faltaban para
> responder a E4-3 («¿se mueve, crece o solo se desplaza?») y deja **anotado
> dónde las fuentes sitúan el punto dulce sobre las cuerdas**, para que el
> dibujo del Exp 4 no sea una invención nuestra.
>
> Fuentes: Cross (1998) vía Tennis Lab · TennisHack (2025) · Yonex Ezone 100
> (mapa de potencia) · Sports Engineering (2026) · Cross, Univ. de Sídney.

---

## 1 · Cross (1998) — dónde lo sitúan **sobre las cuerdas**

Gráfico *«Where is the sweet spot? — According to Rod Cross (1998)»*
(*Sports Engineering*, 1, 63-78):

| Punto | Situación exacta | Nuestro modelo |
|---|---|---|
| **Vibration sweet spot** (más cómodo) | **7ª/8ª cuerda cruzada**, ligeramente por encima del centro — **2-4 cuerdas por encima** | **nodo** |
| **Centre of percussion** (menos shock para el brazo) | **≈ 5 cm por debajo del centro**, hacia la garganta | **CoP** |
| **Optimal zone** | **la zona que queda ENTRE esos dos puntos** | **la banda** |

**Conclusión: el «5 cm below centre» de Cross cuadra con nuestro `nodo = CoP +
5,4 cm`.** La separación CoP-nodo es un dato de la fuente primaria, no una
invención → **se valida la Opción A (ancho fijo 5,4 cm)**.

Además fija el signo: **el nodo va HACIA LA PUNTA** (encima del centro) y el
CoP **hacia la garganta** — igual que en nuestro dibujo.

---

## 2 · TennisHack (2025) — tres zonas y un óvalo

<https://tennis-hack.com/blog/sweet-pot-que-es-factores/>

Su imagen: **un óvalo** sobre el cordaje con **tres puntos apilados**:

1. **Nodo de vibración** — arriba (hacia la punta).
2. **Nodo de percusión** (lo llama así, pero lo describe como *centro de
   percusión*: «el punto que hace que el giro sobre el eje sea cero») — en medio.
3. **Punto de máxima potencia** — abajo (hacia la garganta).

Factores que, según él, lo mueven:

| Factor | Efecto textual |
|---|---|
| **Tensión de las cuerdas** | «El punto dulce **disminuye su amplitud al aumentar la tensión**» → bajar tensión ensancha |
| **Área de marco** | cabeza grande → punto dulce grande · cabeza pequeña → «la zona útil tiende a estar **más arriba**» |
| Peso, forma, balance | factores principales |
| Cinta de plomo | **1 in de cinta ¼″ = 0,25 g** |

**✓ Confirmación cruzada:** ese 0,25 g/in es **exactamente** el dato del
doc **09-MATRICES-EZONE** («10 pulgadas de cinta = 2,5 g»). Dos fuentes
independientes dan el mismo número.

**✗ Discrepancia:** él representa **tres** puntos, nosotros **dos**. El tercero
(*punto de máxima potencia*) **no tiene fórmula** en nuestra base → si se
dibuja, es **solo visual**, sin número, y hay que decirlo.

---

## 3 · Yonex Ezone 100 (300 g) — mapa de potencia

Medido por encima de 19 pulgadas. Eje Y = *inches from butt*, eje X =
*inches left/right of center*.

| Contorno | Área | Umbral |
|---|---|---|
| rojo | **29,3 in²** | Power > 20 % |
| azul | **16,9 in²** | Power > 30 % |
| verde | **4,8 in²** | Power > 40 % |
| negro | muy pequeña | Power > 50 % |

**Lecturas para nosotros:**

1. **Nuestra banda cae dentro del mapa.** CoP 46,7 cm → nodo 52,1 cm =
   **18,4 → 20,5 in**, y el mapa cubre **15 → 27 in (38 → 69 cm)** con las
   bandas de potencia entre ±3,5 in (±8,9 cm) de latitud. Nuestra banda está
   en el centro exacto de esa zona ✅
2. **«Ensanchar» es un UMBRAL, no una longitud.** Misma raqueta, mismo plomo:
   al bajar la exigencia de 40 % a 20 %, la zona pasa de **4,8 a 29,3 in²**.
   Por eso los jugadores dicen que «se ensancha» — no cambia el marco, cambia
   cuánto estás dispuesto a tolerar.
3. Es **simétrica respecto al eje** y se **deforma hacia arriba** a medida que
   crece (el contorno rojo llega a 25 in, el verde solo a 21) → **al crecer,
   SUBE hacia la punta**, igual que con plomo en la punta.

---

## 4 · Sports Engineering (2026) — el plomo lateral **no** ensancha

> «Contrary to prior assertions, added mass to the sides **does not meaningfully
> expand the sweet spot**. While a larger Sweet Area was measured, the locations
> of reduced Shock Ratio are **not biomechanically favorable** for impact.»

Y sobre plomo en la punta:

> «Adding mass to the top of the frame resulted in an **upward shift of the node
> line**» — con 30 g en la punta, el nodo sube ≈ 40 mm.

---

## 5 · Cross (Univ. de Sídney) — los dos puntos se mueven distinto

*Customising a tennis racket by adding weights* — tabla 1 (30 g en la punta):

| | sin masa | 30 g en la punta |
|---|---|---|
| COP | 220 mm | **213 mm** (−7) |
| Nodo | 168 mm | **130 mm** (−38) |

→ **El nodo corre ~5× más que el CoP** con plomo en la punta. Eso significa que
**la separación CoP-nodo se estiraría** con plomo en la punta… pero es el único
caso; con plomo lateral, el mismo autor dice que **no hay cambio observable**.

**Decisión adoptada (Opción A):** ancho **fijo 5,4 cm** — validado por Cross
1998 (§1). La posible estiración con plomo en la punta queda **anotada aquí**
para futura tarea, no modelada, porque exigiría extrapolar de 30 g a 6 g.

---

## 6 · Tabla de specs aportada — Yonex Ezone 100 vs Wilson Burn 100 S

| Spec | Yonex Ezone 100 (300 g) | Wilson Burn 100 S |
|---|---|---|
| Length (in) | 27,00 | 27,00 |
| Headsize (in²) | 100 | 100 |
| Weight (g) | 316 | 316 |
| Balance (cm) | 32,8 | **34,10** |
| Swingweight (kg·cm²) | 321 | 316 |
| Flex (RDC) | 70 | **75** |
| Twistweight (kg·cm²) | **15,4** | 14,43 |
| Vibration (Hz) | **156** | **142** |

**Lectura:** misma longitud, misma cabeza y **mismo peso**, y aun así **14 Hz
de diferencia** de vibración. El nodo de vibración **no** depende solo de la
masa: depende de balance, rigidez (flex) y distribución. Refuerza que el
«punto dulce» es una **zona de umbrales** (§3) y no un número universal.

Sirve además como **referencia de raqueta real**: 316 g / 32,8 cm / SW 321
frente a nuestra base de 300 g / 32,0 cm / SW 286,2.

---

## 7 · Qué implica para el Exp 4

| Decisión | Fundamento |
|---|---|
| **Banda de ancho fijo 5,4 cm** (Opción A) | Cross 1998: CoP ≈ 5 cm bajo el centro, nodo 2-4 cuerdas encima (§1) |
| **Forma de óvalo**, no rectángulo | TennisHack (§2) + el propio cordaje recorta la banda |
| **Se desplaza con el plomo** | Cross (Sídney) y nuestro modelo (§4, §5) |
| **Sube con plomo en la punta** | Cross 2026: nodo sube 40 mm con 30 g (§4) |
| **No dice «ensancha» con plomo lateral** | Sports Engineering 2026 (§4) |
| **Qué SÍ ensancha** | bajar la tensión (TennisHack §2) · cabeza grande (§2) · bajar el umbral de potencia (Yonex §3) |
| **Tercer punto (potencia máxima)** | solo visual, **sin fórmula** — si se dibuja, declararlo (§2) |

---

## 8 · TWU — «Sweet Zone Tool» (Tennis Warehouse University)

<https://twu.tennis-warehouse.com/cgi-bin/contours.cgi>
(Mapas de ejemplo: `…/images/contours/BPD.jpg` — Babolat Pure Drive — y
`…/images/contours/B1HS.jpg` — Wilson Burn 100 S.)

### 8.1 Qué mide (definición distinta a la nuestra)

> «*Sweet zones* are areas on the stringbed where the **power potential**
> exceeds a designated amount — 20, 30, 40 and 50 percent.»

**Power potential** = velocidad de rebote / velocidad de incidencia × 100
(ej. 20 mph de rebote sobre 60 mph de llegada = **30 %**).

> «The **maximum power potential location is at the balance point**, so all
> zone areas **emanate from there**.»

→ **TWU modela la definición de POTENCIA; nosotros modelamos la de COMODIDAD**
(nodo + CoP, Cross 1998). Son dos «puntos dulces» distintos: por eso sus
contornos salen del punto de equilibrio (bajo) y nuestra banda está en
46,7-52,1 cm.

### 8.2 Sus puntos de medida (rejilla real)

| Eje | Valores |
|---|---|
| **Vertical** (desde la base) | **16, 19, 21, 23, 25 in** → 40,6 · 48,3 · 53,3 · 58,4 · **63,5 cm** |
| **Horizontal** (desde el centro) | **0, ±2, ±3 in** → 0 · ±5,1 · **±7,6 cm** |

Y dos precisiones importantes:

- «The areas measured are all **above the 19-inch line** (48,3 cm); the curve
  fit lines below 19 inches are **extrapolations**.»
- «**Each zone is 10 percentage points wide**, being higher toward its middle
  and lower towards its periphery.»

### 8.3 Sus «Key Points» — los que nos afectan

1. > «*Sweet zones* are **always longer than they are wide**, because
   off-center hits **twist the racquet**, losing power in the process.»

   → **Nuestra banda es al revés**: 5,4 cm de largo × ~27 cm de ancho. TWU dice
   que la zona **se alarga en la dirección de la raqueta**, no a lo ancho.
   **Discrepancia a dejar anotada** (§9).

2. > «*Sweet zones* are also comfort zones. The larger and "sweeter" the area,
   the less the racquet is **twisting, rotating and recoiling**.»

3. > «**Most players make contact between 21 and 23 inches** up the racquet.
   That location is usually in or close to the **30 % zone**.»

   → 21-23 in = **53,3 - 58,4 cm**. Nuestra banda (46,7 → 52,1 cm =
   18,4 → 20,5 in) queda ** justo por debajo** del punto de contacto típico:
   el CoP está ~3 cm por debajo del centro de impacto habitual ✅ coherente.

4. «The larger and sweeter the area, the less the racquet is twisting» →
   **más zona = más comodidad**, que es lo que refleja la tabla de percepción
   del doc 04 (§3.3).

### 8.4 Comparativa de raquetas que trae la herramienta

| Spec | Babolat Pure Drive 2015 | Wilson Burn 100 S |
|---|---|---|
| Length (in) | 27,00 | 27,00 |
| Headsize (in²) | 98 | 100 |
| Weight (g) | 323 | 316 |
| Balance (cm) | 33,50 | 34,10 |
| Swingweight (kg·cm²) | 335 | 316 |
| Flex (RDC) | 72 | 75 |
| Twistweight (kg·cm²) | 14,2 | 14,43 |
| Vibration (Hz) | **163** | **142** |

*(Y la que aportó el autor: Yonex Ezone 100 (300 g) — 316 g / 32,8 cm / SW 321 /
flex 70 / TW 15,4 / **156 Hz**.)*

→ Otra vez: mismo peso y cabeza, **21 Hz de diferencia**. El nodo —y con él el
punto dulce— **no lo fija solo la masa**.

---

## 9 · Resumen de discrepancias abiertas (para E4-3)

| # | Discrepancia | Estado |
|---|---|---|
| 1 | **Forma**: nuestra banda es *más ancha que larga*; TWU y Yonex dicen *más larga que ancha* | ⚠️ **abierta** — pero son definiciones distintas (comodidad vs potencia) |
| 2 | **Ancho fijo 5,4 cm** (Opción A) vs *«crece y decrece»* | ✅ resuelta: **A**, validada por Cross 1998 (§1); lo que ensancha es umbral/tensión/cabeza (§2, §3) |
| 3 | **Tercer punto** de potencia máxima (TennisHack) | ⬜ pendiente de decisión: solo visual, sin fórmula |
| 4 | **Contornos de potencia 20/30/40 %** (TWU/Yonex) | ⬜ **no calculables** con nuestro modelo — solo dibujarlos si se declara que son ilustrativos |

---

## 10 · TWU — «Power Potential Tool»: la fórmula y la rejilla

<https://twu.tennis-warehouse.com/cgi-bin/comparepower.cgi>
(Herramienta hermana de la Sweet Zone Tool de §8; ambas comparten la rejilla.)

### 10.1 Las tres fórmulas de TWU (textuales)

```
impact speed  = ball speed + racquet speed
bounce speed  = power potential × impact speed
shot speed    = bounce speed + racquet speed
```

> «The bounce speed is determined by the **"local" weight, frame stiffness,
> and stringbed stiffness at the impact location**.»

**Conclusión importante:** la potencia **no tiene fórmula cerrada** — depende
del peso local, la rigidez del marco y la del cordaje **en cada punto**, y TWU
la **mide en laboratorio** (velocidades de bola). Por eso su gráfico es un
**mapa empírico**, no un cálculo. Nosotros **no podemos derivarlo**; podemos
reproducir el gráfico **a partir de sus datos medidos**.

### 10.2 La rejilla (idéntica a la Sweet Zone Tool)

| Eje | Puntos | En cm |
|---|---|---|
| **Vertical** (desde la base) | **16, 19, 21, 23, 25 in** | 40,6 · 48,3 · 53,3 · 58,4 · **63,5** |
| **Horizontal** (desde el centro) | **0, ±2, ±3 in** | 0 · ±5,1 · **±7,6** |

→ 5 × 5 = **25 puntos de medida** por raqueta.

### 10.3 Los valores medidos que trae la página

**Columna central (x = 0)** — Wilson Burn 100 S / Babolat Pure Drive 2015:

| in desde la base | cm | Power potential |
|---:|---:|---:|
| 16 | 40,6 | **54,1 %** / 52,2 % |
| 19 | 48,3 | **47,0 %** / 46,5 % |
| 21 | 53,3 | **40,7 %** / 40,9 % |
| 23 | 58,4 | **30,4 %** / 30,9 % |
| 25 | 63,5 | **17,5 %** / 17,3 % |

**A los lados (±2-3 in)** baja siempre ~25 % respecto al centro:

| in desde la base | centro | lados |
|---:|---:|---:|
| 19 | 47,0 % | **36,3 %** |
| 21 | 40,7 % | **30,4 %** |
| 23 | 30,4 % | **22,6 %** |

**Comprobación cruzada:** TWU dice *«most players make contact between 21 and
23 inches… usually in or close to the **30 % zone**»* → en 23 in mide
**30,4 %** ✅ los datos cuadran con su propia explicación.

**Lectura:** la potencia **cae al subir** (54 → 17 %) y **cae al salir del eje**
(47 → 36 %). Máximo en el **centro-bajo**, que es de donde «emanan» los
contornos (§8.1).

### 10.4 Receta para reproducir el gráfico (tarea futura **L-1**)

1. Rejilla **5 × 5** con los puntos de §10.2.
2. Valor de potencia en cada punto (los de §10.3, o medida propia).
3. Dibujar **curvas de nivel** a 20 / 30 / 40 / 50 % (interpolando entre
   puntos vecinos) → los **contornos anidados** de TWU/Yonex.
4. Los contornos **salen del centro-bajo** y **crecen hacia arriba y hacia los
   lados** — por eso «al crecer, SUBE» (§3).
5. Cuidado con el pie de página de TWU: *«areas measured are all **above the
   19-inch line**; below 19 in is **extrapolation**»* → por debajo de 48,3 cm
   no hay datos, solo ajuste.

### 10.5 Traducción a nuestro modelo

| | TWU | Nosotros |
|---|---|---|
| Qué mide | **potencia** (rebote/llegada) | **comodidad** (nodo + CoP) |
| Método | **medido** en laboratorio | **calculado** (MGR/I) |
| Rejilla | 25 puntos | 2 puntos (CoP, nodo) |
| Gráfico | contornos anidados | banda |

---

## 11 · Punto de máxima potencia (E4-9)

**Lo que decía el autor:** «estaría casi al final del óvalo, no hay que decir
que hay fórmula para eso, si no intenta buscarla».

**Búsqueda hecha.** TennisHack (§2) sitúa un *tercer* punto «debajo del nodo
de percusión» pero **no da fórmula**. En su lugar, **TWU sí lo mide**: en la
Power Potential Tool la columna central baja desde el máximo de abajo arriba:

| in desde la base | cm | potencia |
|---:|---:|---:|
| **16** | **40,6** | **54,1 %** ← máximo |
| 19 | 48,3 | 47,0 % |
| 21 | 53,3 | 40,7 % |
| 23 | 58,4 | 30,4 % |
| 25 | 63,5 | 17,5 % |

**Comprobación con lo que se intuía:** nuestro contorno del **20 %** va de
**39,4 a 63,5 cm**, y el máximo medido está en **40,6 cm** → **justo casi al
final del óvalo**, por el lado de la garganta. La intuición del autor cuadra
con los datos de TWU.

**Decisión (cerrada):** **no se dibuja.** No tenemos fórmula — solo una
medida de TWU en un punto concreto —, así que no se calcula y **no se dice
que exista una fórmula**. Si algún día se dibuja, va en **40,6 cm** con la
nota «dato medido por TWU», no «calculado por SwingLab».
