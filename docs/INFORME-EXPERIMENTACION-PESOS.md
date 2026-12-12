# Informe: la pestaña Pesos de Experimentación

Fecha: 11/12/2026 · estado: **implementado y validado**, a la espera de tu revisión y del commit.

## 0. Tus decisiones (11/12/2026) y en qué ha quedado

| Decisión | Elección | Cómo ha quedado |
| --- | --- | --- |
| Píldoras y deslizadores | los deslizadores **se ocultan** al elegir una píldora | solo queda la masa; los deslizadores de posición y lateral vuelven con «Posición libre» y también si arrastras la bola |
| Fusión de las dos bolas | umbral de **3 cm de marco** | fusionan desde **68,2 cm**; la garganta conserva su regla (2 cm) para no dejar de emparejarse |
| Redondeos del balance | **dos decimales** | `32,00 → 32,13 cm` con `+1,3 mm` cierran; `formatBalance` acepta `decimals` (por defecto sigue en 1 para el resto de secciones) |
| Orden | **lista antes que los cuadros** | comprobado en el DOM: `posición → controles → lista → lecturas` |

---

## 1. Qué está hecho y medido en esta tanda

Todo lo de esta tabla ya está en el código y verificado midiendo en Chromium (no a ojo):

| Qué | Cómo está | Evidencia |
| --- | --- | --- |
| Alineación de los tres controles | los tres deslizadores en la **misma línea** y las tres cajas con la **misma altura** | en «3 y 9»: y = 1036 / 1036 / 1036, cajas de 111 px; en la punta: y = 1015 / 1015 / 1015, cajas de 90 px |
| Longitud de la raqueta | la posición **llega hasta el final**: 68,5 cm · Punta | antes se recortaba en 68,3 y la bola se quedaba corta |
| Las dos bolas en la punta | donde el marco no da para las dos, **fusión en una sola** sobre el eje | medido con el umbral nuevo: 68,1 → 2 bolas, **68,2 → 1 bola**, 68,5 → 1 bola |
| Feedback de las bolas | aro en **las dos** bolas al seleccionar, aro tenue al pasar el ratón, aro continuo al arrastrar | antes solo lo llevaba una y la otra no tenía ninguna marca |
| Antes/después del informe | de 4 a 7 lecturas: peso, balance, SW, TW, centro de percusión, nodo y MGR/I | commit `311fe92` |
| Atajos de nodo | cinco botones: 12 en punto, 10 y 2, 3 y 9, Garganta, Tapón del puño | probados en e2e |
| Etiqueta de estado | «Raqueta de partida: 300,0 g sin encordar» | para que el peso de la ficha no se lea como si ya estuviera montado |
| Aviso de arrastre | fuera («Arrastra los pesos…») | lo pediste tú |

Validación de esta tanda: `prettier` · `check` **218 tests** · `lint` · `typecheck` · `build` · e2e de Experimentación **6/6**.

---

## 2. Qué estaba mal (tu captura) — ya corregido en esta misma tanda

1. **Las posiciones rápidas eran texto plano**: «12 en punto 10 y 2 3 y 9 Garganta Tapón del puño» se leían como una línea de texto suelta → ahora son **píldoras con fondo, borde y radio de píldora** (44 px de alto).
2. **El orden estaba al revés**: los seis cuadros de resumen iban antes de la lista de pesos → ahora **la lista va primero**.
3. **En la punta las dos bolas se veían apretadas** hasta que el marco bajaba de 2 cm → umbral subido a **3 cm**: fusionan desde 68,2 cm.
4. **Los redondeos del balance no cuadraban** (apartado 3.6) → dos decimales.
5. **Los recuadros no tenían borde**: cuatro `var(--sl-line)` apuntaban a una variable que **no existe**, así que la declaración entera se caía y la píldora y los fieldsets salían sin línea (parte de lo de «se ve fatal»).
6. **La caja de error era azul**: usaba `--sl-danger-soft`, que tampoco existe, y el fondo caía en el azul de acento.

---

## 3. Remaquetado propuesto

### 3.1 Orden nuevo de la pestaña

1. Lienzo de la raqueta con las bolas.
2. «Raqueta de partida: 300,0 g sin encordar».
3. Bloque de **posición**: píldoras.
4. **Masa**: deslizador + campo numérico (siempre visible: es el control que más se usa).
5. Deslizadores de **posición** y **desplazamiento lateral**: solo en «Posición libre».
6. **Lista de pesos** (con su × para quitar cada uno).
7. **Seis cuadros de resumen** (peso, balance, SW, TW, centro de percusión, MGR/I).
8. Acciones: «Limpiar todo» y «Nuevo experimento».

### 3.2 Píldoras de posición

- Seis píldoras: **12 en punto · 10 y 2 · 3 y 9 · Garganta · Tapón del puño · Posición libre**.
- Aspecto de píldora con fondo, no texto suelto; la elegida, en color de acento (hoy ya se marca con `aria-pressed`, pero visualmente casi no se nota).
- Al elegir una píldora se aplica posición y lateral, y **los deslizadores de posición y lateral desaparecen**: la posición queda fijada por la píldora.
- Al elegir **Posición libre** vuelven los dos deslizadores, tal y como están ahora.
- La **masa** no se toca: sigue con su deslizador y su campo numérico, siempre a la vista.

### 3.3 La lista de pesos antes que los cuadros

Hoy: cuadros → lista. Propuesto: **lista → cuadros**. La lista ya lleva el formato «2 × 1,00 g · 51,0 cm · Cabeza · 13,3 cm» con su ×; solo cambia de sitio y se le da un trato de bloque principal (título «Pesos colocados» y contador).

### 3.4 Las bolas: cuándo se funden

Regla: dos bolas **donde el marco mide 3 cm o más** en el aro (tu decisión) y 2 cm en la garganta, donde el marco es recto y no pasa de 2,74 cm. Por debajo, una sola bola sobre el eje.

| Posición | Ancho del marco | Bolas |
| --- | --- | --- |
| 54,0 cm | 13,1 cm | 2 |
| 66,0 cm | 6,9 cm | 2 |
| 67,0 cm | 5,5 cm | 2 |
| 68,0 cm | 3,4 cm | 2 |
| 68,1 cm | 3,1 cm | 2 |
| **68,2 cm** | 2,7 cm | **1** |
| 68,5 cm | 1,3 cm | **1** |

### 3.5 Feedback visual de las bolas (hecho)

- Aro de selección en **las dos** bolas de la colocación elegida.
- Aro tenue al pasar el ratón por encima.
- Aro continuo (sin guiones) mientras se arrastra, para que se vea que va con la bola.

### 3.6 Cálculos y redondeos

Comprobados uno a uno con la captura que pasaste (300 g · 32,0 cm · SW 320,0, con 2 g en la punta):

| Lectura | Antes | Después | Delta | ¿Cuadra? |
| --- | --- | --- | --- | --- |
| Peso | 300,0 g | 302,0 g | +2,0 | sí |
| Swingweight | 320,0 | 326,8 | +6,8 | sí |
| Twistweight | 6,50 | 6,51 | +0,01 | sí |
| Centro de percusión | 50,2 cm | 50,5 cm | +3,0 mm | sí |
| MGR/I | 19,53 | 19,43 | −0,10 | sí |
| **Balance** | 32,0 cm | 32,2 cm | **+2,4 mm** | **no**: 32,0 + 2,4 mm = 32,24, que se muestra redondeado como 32,2; si el usuario resta lo que ve, 32,2 − 32,0 = 2,0 mm |

El cálculo es correcto (el delta sale de los valores sin redondear); lo que falla es la **coherencia de lo que se ve**. Dos formas de arreglarlo:

- **a)** mostrar el balance con dos decimales en los recuadros del antes y el después (32,00 → 32,24): entonces +2,4 mm cuadra siempre;
- **b)** redondear el delta a la misma precisión que los valores (+2 mm): cuadra lo que se ve, pero se pierde 0,4 mm de precisión.

---

## 4. Lo que ha quedado implementado y medido

Todo medido en Chromium sobre el build nuevo, no a ojo:

| Qué | Medida |
| --- | --- |
| Píldoras | 6 (cinco + «Posición libre»); activa con fondo de acento `rgb(37,60,141)`, texto blanco, radio 999 px, 44 px de alto; inactiva con relleno `#f6f6f7` y borde `#a3a3a8` |
| Deslizadores con píldora | **1** (solo la masa); con «Posición libre», **3** |
| Posición que fija la píldora | línea propia `51,0 cm · Cabeza` |
| Orden | `posición → controles → lista → lecturas` (lista antes que los cuadros) |
| Bolas en la punta | 68,1 cm → 2 bolas · **68,2 cm → 1 bola** · 68,5 → 1 bola |
| Feedback | aro en las dos bolas al seleccionar (opacidad 1), tenue al pasar el ratón (0,6), continuo al arrastrar |
| Balance | `32,00 → 32,13 cm` con `+1,3 mm` (antes `32,0 → 32,2` con `+1,3 mm`, que no cuadraba) |
| Bordes | los cuatro `var(--sl-line)` de la sección **no existían** y se quedaban sin borde: ya usan `--sl-border` (antes las píldoras y los recuadros salían sin línea) |
| Caja de error | usaba `--sl-danger-soft` (inexistente) y el fondo caía en el azul de acento: ahora `--sl-danger-bg` |

---

## 5. Validación

`npx prettier --write` de lo tocado → `npm run check` (**218 tests**, lint y typecheck) → `npm run build` → `npm run test:e2e` completo → medición en Chromium de alineación, orden, píldoras y bolas.

Nada de esto se commitea sin tu permiso (R-0).

---

# Segunda ronda: análisis (11/12/2026) — nada implementado

Todo lo de este apartado es **análisis y propuesta**: no se ha tocado el código
de esta ronda a la espera de tus decisiones.

## 6. La garganta: hasta dónde deben ser dobles las masas

### 6.1 El fallo que ves: el modelo está al revés del dibujo

La garganta se dibuja con dos brazos que **se abren** desde el mango hasta el
aro (path `M194 134 C260 133 316.1 108.1 359 76.5`). El modelo que usa el
código hace lo contrario: estrecha desde la mitad del mango (2,74 cm) hasta 0
en el borde de la cabeza. Resultado, medido cm a cm:

| cm | zona | marco dibujado | modelo actual | separación real | ¿caben 2 bolas? |
| --- | --- | --- | --- | --- | --- |
| 0 | tapón | 3,69 cm | 0,00 | 7,37 cm | sí |
| 10 | mango | 2,74 cm | 0,00 | 5,48 cm | sí |
| 18 | mango | 2,74 cm | 0,00 | 5,47 cm | sí |
| 19 | garganta | 1,69 cm | **2,73** | 3,37 cm | **no** |
| 21 | garganta | 1,79 cm | **2,34** | 3,58 cm | **no** |
| 23 | garganta | 2,04 cm | 1,95 | 4,07 cm | sí |
| 25 | garganta | 2,43 cm | **1,56** | 4,86 cm | sí |
| 28 | garganta | 3,30 cm | **0,97** | 6,60 cm | sí |
| 30 | garganta | 4,08 cm | **0,58** | 8,16 cm | sí |
| 33 | cabeza | 5,57 cm | **0,73** | 11,15 cm | sí |
| 36 | cabeza | 7,49 cm | 7,40 | 14,99 cm | sí |
| 67 | punta | 5,47 cm | 5,47 | 10,93 cm | sí |
| 68,2 | punta | 2,73 cm | 2,73 | 5,46 cm | sí |
| 68,5 | punta | 1,26 cm | 1,26 | 2,51 cm | **no** |

Tres consecuencias, todas verificables en pantalla:

1. **Desde ~25 cm la bola sale del marco**: a 30 cm el modelo la pone a 0,58 cm
   del eje y el brazo dibujado está a 4,08 cm → **3,5 cm de error**, la bola
   flota en el hueco de la garganta. Eso es lo que «falla».
2. **A 19–21 cm la bola se sale hacia fuera**: el modelo dice 2,73 cm y el
   brazo está a 1,69 cm.
3. **El criterio de emparejar está invertido**: `canPair` exige ≥ 2 cm de
   marco, así que **apaga** el reparto justo donde sí hay sitio (de 22,7 cm en
   adelante) y lo **enciende** donde no lo hay (de 19 a 22,7 cm).
4. De 36 cm en adelante modelo y dibujo coinciden (ahí el brazo se junta con
   el aro), por eso la cabeza y la punta se ven bien.

### 6.2 Dónde caben de verdad dos bolas (geometría del dibujo)

Con la bola dibujada a 4 cm de diámetro:

| tramo | separación | ¿cabe? |
| --- | --- | --- |
| tapón, 0 → 3,2 cm | 7,37 cm | sí |
| mango, 3,2 → 18,9 cm | 5,48 cm | sí |
| **garganta alta, 19,0 → 22,7 cm** | 3,37 → 4,00 cm | **no** (se tocarían, solape máx. 0,6 cm) |
| garganta + cabeza + punta, 22,7 → 68,2 cm | ≥ 4,07 cm | sí |
| punta, 68,2 → 68,5 cm | 2,51 cm | no |

**Tu intuición es correcta salvo en una banda de 3,7 cm**: desde el tapón hasta
18,9 cm todo cabe, y de 22,7 cm hasta la punta también. Lo único que no da
sitio es el estrecho donde los brazos salen del mango (19 → 22,7 cm), que es
justo el punto más fino de toda la raqueta.

### 6.3 Cálculo propuesto

1. Sustituir el ancho modelado por **`frameHalfAt(xCm)` leído del dibujo**:
   rectángulo del tapón (35 px), rectángulo del mango (26 px), arco de la
   esquina (r = 10), curva de los brazos (cúbica de arriba) y elipse
   (rx 169, ry 126) a partir de 36,3 cm.
2. **`canPair(x) = 2 · frameHalfAt(x) ≥ 4 cm`** — con eso la lista de zonas
   (`PAIR_ZONES`) deja de hacer falta: **mango y tapón se emparejan solos**
   (3,69 y 2,74 cm de media) y la garganta se empareja sola donde cabe.
3. **`lateralRAt = frameHalfAt`** → las bolas se pintan siempre pegadas al
   marco, en todas las zonas.
4. Física: el ΔTW pasa a `deltaTwPair` con el `r` corregido. Ojo, es un
   **cambio grande**, no un retoque: en la garganta a 30 cm el `r` pasa de
   0,58 a 4,08 cm, y en el mango de 0 a 2,74 cm (el ΔTW del mango pasa de 0 a
   un valor real).

### 6.4 Decisiones que necesito

1. **La banda de 19 → 22,7 cm** (los brazos se abren desde 3,37 hasta 4 cm):
   - **a)** una sola bola sobre el eje (recomendado: las dos se tocarían);
   - **b)** dos bolas igualmente, aceptando que se tocan (solape máximo 0,6 cm
     a 19 cm).
2. **El radio del mango**: en nuestro dibujo el mango mide 5,48 cm de ancho, así
   que dos bolas a 3 y 9 quedan a ±2,74 cm. Si prefieres el radio de un mango
   real (~1,6 cm), las dos bolas se solaparían y el mango tendría que ir a una
   sola. **Recomiendo mantener el dibujo**: la masa pinta donde está el marco.

---

## 7. Los controles: por qué se ve mal y qué propongo

### 7.1 Medido (el mismo control, dos tamaños)

| modo | nº de cajas | ancho de caja | deslizador de masa | deslizadores de posición/lateral |
| --- | --- | --- | --- | --- |
| con píldora (solo masa) | 1 | **798 px** | **668 px** | — |
| «Posición libre» | 3 | 258 px | **128 px** (el campo numérico se come 96 px) | 232 px |

- El deslizador de masa mide **668 px o 128 px según el modo**: ×5,2. Eso es
  lo de «inmenso» y «enano».
- En el mismo modo, el de masa es **casi la mitad que los otros** (128 vs 232).

Causa: `flex: 1 1 15rem` deja que la caja crezca hasta llenar la fila, y en la
masa el deslizador comparte caja con el campo numérico.

### 7.2 Quitar el deslizador de masa (tu propuesta): lo veo bien

- El rango es **0,1 – 5,0 g con paso 0,1**. En un deslizador de 668 px cada
  0,1 g son 13 px (el pulgar mide ~20 px: no se puede clavar 3,2 g) y en uno de
  128 px cada paso son 2,5 px (imposible). **El campo es más preciso que el
  deslizador en cualquier tamaño.**
- El campo ya existe y ya sirve para teclear «0,3»: no se pierde nada.
- Propuesta: **`[−] 3,0 g [+]`** con paso 0,1, mín. 0,1, máx. 5,0, botones de
  44 px (los spinnners nativos son invisibles en la mayoría de navegadores e
  inútiles en táctil), repetición al mantener pulsado, recorte al salir del
  campo y **el vacío no pone la masa a 0**.

### 7.3 Los otros dos deslizadores

- **Ancho fijo de caja** (`max-width`) para que una caja nunca se estire: así
  el deslizador de posición mide lo mismo con 1, 2 o 3 controles en la fila.
- El deslizador de posición y el de lateral ya ocupan todo el ancho de su caja
  (232 px): no tienen campo numérico que les quite sitio.

### 7.4 Maquetación propuesta

```
Posición   [12 en punto] [10 y 2] [3 y 9] [Garganta] [Tapón del puño] [Posición libre]
           51,0 cm · Cabeza                     ← solo si hay píldora elegida

Masa       [−] [3,0] g [+]   Se reparte en dos pesos de 1,50 g (3 y 9)

Posición   [————————●——————]  51,0 cm · Cabeza     ← solo en «Posición libre»
Lateral    [——●———————]      13,1 cm              ← solo en «Posición libre»

[Dejar de editar] [Quitar este peso]
```

---

## 8. Fallos de diseño que veo (con medida)

1. **El control cambia de tamaño según el modo** (668 ↔ 128 px) — apartado 7.1.
2. **El deslizador de masa es casi la mitad que los otros en la misma fila**
   (128 vs 232 px) — apartado 7.1.
3. **La fila de botones se mueve**: «Dejar de editar / Quitar / Añadir» está
   dentro de la fila de controles, así que su posición cambia cuando aparecen
   o desaparecen los dos deslizadores (1 caja → 3 cajas).
4. **Lecturas con `±0 mm`**: cuando el centro de percusión o el nodo no cambian
   se lee «46,7 cm (46,7 cm ±0 mm)»; lo limpio es «sin cambios» o no pintar el
   delta.
5. **Las leyendas no tienen la misma altura** («Masa…» se parte en dos líneas y
   «Desplazamiento lateral» en una): los deslizadores están alineados por
   abajo, pero el bloque no empieza todo a la misma altura.
6. **Con una píldora elegida queda una caja de 798 px con un solo control**
   en medio: parece una fila rota.

Nada de esto está tocado: espera tu visto bueno.
