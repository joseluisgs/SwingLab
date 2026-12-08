# 🌀 Rigidez (RA) y Torsión — estudios, web y cómo cambian con encordado/plomo
## Análisis para el modo consejero de *SwingLab*

> Fuentes: Tennis Unified Library (*Torsional Rigidity of Racket Frames and Energy
> Return*), Talk Tennis/TW (*Lead tape & Stiffness*, con Greg Raven, Bottle Rocket,
> travlerajm, Midlife Crisis), **Rod Cross (2001) "Customizing a tennis racket by
> adding weights", Sports Engineering 4(1) 1-14**, PLOS ONE (Zhao 2025, string
> tension), TennisRacketsEU, Racketpedia, tennisracquets.com.

---

## 1. Hallazgo central: hay DOS rigideces, y el RA solo mide UNA

| Rigidez | Símbolo | Qué mide | ¿La cambia el usuario? |
|---|---|---|---|
| **Rigidez de flexión** | **RA** (RDC, 3 puntos) | Cuánto se curva el marco hacia atrás al golpear | **NO.** Es propiedad del laminado: nunca cambia con plomo, cuerdas ni grip |
| **Rigidez torsional** | **G·J** (módulo cizallamiento × momento polar) | Cuánto se **retuerce** el aro alrededor del eje longitudinal | **NO cambia el GJ material**, pero SÍ cambia la **resistencia efectiva** (ver §4) |

> *"A frame can be soft in bending (low RA, arm-friendly flex) yet very stiff in
> torsion (stable, precise), or vice versa. The industry rating captures only one
> dimension of a two-dimensional stiffness space."* — Tennis Unified Library.

**Implicación para la app:** el RA es un **dato de ficha, constante** (la Ezone 2025
300g: RA ~64-68, medio-rígida). NO debe recalcularse jamás. Lo que SÍ cambia es la
**rigidez dinámica** (§3) y la **estabilidad torsional** (§4).

> **Nota del autor (08/12/2026):** «nunca cambia» es *desde casa*: un profesional
> experto (el autor cita el caso de **Colomina**) puede rebajarlo con retrabajo del
> laminado. Además, aunque el RA estático sea el mismo, **encordado y plomo cambian
> la rigidez que se siente** al golpear (rigidez dinámica percibida, §1.2). La app lo
> dice así en la ficha de Aprendizaje para no afirmar cosas falsas.

### 1.1 Rangos de RA (para tooltips)
| RA | Clasificación | Sensación | Perfil |
|---|---|---|---|
| < 60 | Blando | Control, dwell largo, brazo amable | Jugador de toque, codo sensible |
| 60-66 | Medio | Equilibrio | Player's frame (Ezone 300 ≈ 64-68) |
| 66-70 | Rígido | Potencia fácil, feedback duro | Tweener |
| > 70 | Muy rígido | Explosivo, exigente con el timing | Avanzados, brazo fuerte |

### 1.2 Por qué dos rigideces (física, del artículo Tennis Unified)
- Flexión y torsión dependen de cosas **distintas** del laminado:
  - plies **0°** (a lo largo del marco) → rigidez de **flexión**;
  - plies **±45°** (envolviendo el aro) → columna vertebral **torsional**
    (la cizalla se convierte en tracción/compresión en las fibras ±45°);
  - geometría de sección: sección rectangular/"box beam" > sección redonda fina
    para el mismo peso.
- Frecuencia torsional típica de marcos modernos: **150-400 Hz** (¡fuera de la
  resonancia del tejido del brazo, ~30-80 Hz! → por eso unos marcos duelen y otros
  no con el MISMO RA).
- **Fatiga:** los microcraqueos del epoxi acumulados por temporadas de topspin
  hacen perder **primero** la rigidez torsional y después la de flexión → una
  raqueta de 2 años "deambula" en topspin pesado antes de notarse "blanda".
  *(Recomendación: repetir protocolo de mis-hits cada 6-12 meses; retirar a los
  18-24 meses de uso intenso.)*

---

## 2. Rigidez DINÁMICA — el concepto que TWU/servicio técnico debe explicar

Debate clásico de Talk Tennis (2007) que resume el estado del arte. Consenso
entre los físicos del hilo:

> **"There is NO change in stiffness [RA], but a change in how much the racket
> will bend."** — Bottle Rocket.

Es decir: **el RA estático no cambia, pero SÍ cambia cuánto se flexiona el marco
EN EL IMPACTO real** — la "rigidez dinámica" (o *hitting weight*). Dos mecanismos:

1. **Masa que "gana" la colisión:** a más masa/inercia (SW), más momento lineal,
   el marco empuja la bola en vez de retroceder → **menos flexión por golpe**.
   *(Analogía del hilo: el mismo palo flexible con un peso de 10 lb en la punta
   apenas se flexiona contra la bola.)*
2. **Geometría CM–punto de golpe:** si el plomo en la cabeza acerca el centro de
   masas al punto dulce, para la misma rotación del marco alrededor del CM, el
   desplazamiento lateral es menor → actúa "más rígido".

### 2.1 Rigidez dinámica por ZONA de plomo (reglas para el consejero)
Basado en travlerajm citando a **Rod Cross (2001)** — los nodos de vibración se
desplazan con el peso:

| Zona del plomo | Efecto en la rigidez dinámica percibida | Mecanismo |
|---|---|---|
| **Base del puño (butt)** | **Más flexible** (se siente más blando) | Acerca el nodo del mango → aumenta la distancia entre nodos → el marco se flexiona más. *Efecto notable: BAJA la potencia percibida aunque suba la masa efectiva* |
| **Mitad del mango** | Más rígido | Contrario al anterior |
| **Garganta** | **Más rígido** | Nodo del aro baja → acorta distancia entre nodos |
| **Aro inferior / 3-9** | **Más rígido** | Nodo del aro baja + sube el hitting weight |
| **10 y 2** | **Más rígido dinámicamente** (menciones múltiples en el hilo) | Más masa en el aro alto + hitting weight |
| **Punta (12)** | Rígido, pero **más templado** que 3/9 o garganta | El nodo del aro **sube** → aumenta la distancia entre nodos → compensa parte del endurecimiento |

> ⚠️ **Sutileza clave para el consejero (travlerajm):** *"Adding lead tape at 10
> and 2 will increase the dynamic stiffness... However, this won't make it less
> elbow friendly. Rather, it will decrease shock to your arm because it will cause
> the ball and stringbed to absorb more of the shock."*
> → El plomo en la cabeza **no hace el marco menos amable por rigidez**: reduce el
> golpe al brazo porque **más masa gana la colisión**. Y el plomo en la base del puño
> **sí** ablanda la sensación (y baja potencia).

**Debate sin resolver (mostrar con honestidad en la app):**
- Greg Raven (RW/USRSA): el RA es estático, la masa "no se siente" como rigidez;
  todo es efecto de masa e inercia, no existe un "número" nuevo que medir.
- travlerajm/Bottle Rocket/Midlife: sí existe una respuesta dinámica medible
  (desviación de la punta con pelotas disparadas) y cambia con la posición del peso.
- **Postura de la app:** usar **RA constante** + **índice cualitativo de rigidez
  dinámica** (bajo/medio/alto con dirección ↑↓ por zona), nunca un número falso.

---

## 3. Estabilidad TORSIONAL efectiva — la que SÍ mejora el usuario

Fórmula práctica del artículo Tennis Unified:

```
Estabilidad percibida ∝ I_transversal + k_torsional − choque en la mano
```

- **`I_transversal`** = momento de inercia transversal → **masa a 3 y 9**.
  Es el **término que el usuario puede comprar** con cinta: *"the cheapest legal
  intervention in all of tennis"*.
- **`k_torsional`** = rigidez torsional del laminado (GJ) → **NO cambiable**.
- A más rigidez torsional efectiva: menos rotación del aro en 4 ms de impacto,
  menos error direccional, **el punto dulce se comporta más grande en el perímetro**
  (gear effect mitigado: no se mueve el punto dulce, se **ancha** la zona útil).

### 3.1 Efecto de la masa en la torsión (verificado en 01-FORMULAS §4)
`ΔTW = m·r²` — el plomo a 3/9 sube el TW (resistencia al giro **por inercia**);
la **rigidez material** del aro (GJ) queda intacta. Los dos mecanismos suman en
pista pero son físicamente distintos: la app debe decir *"más TW"* y no *"marco más
rígido"*.

### 3.2 Interacción cuerda–marco (re-ajuste del 10-15%)
*"Changing string type can effectively re-tune the frame's on-court torsional
behavior by 10-15%"* (Tennis Unified Library):
- Cuerda **poliéster rígida a tensión alta** → concentra la carga en el aro → el
  marco necesita MÁS torsional rigidity para la misma estabilidad → **exige más del
  marco** (y traslade el shock a la muñeca si el marco es rígido).
- Cuerda **blanda (multi/gut) a tensión baja** → las cuerdas absorben la primera
  deformación → **aligera la carga del marco** → se siente más estable y más suave.

---

## 4. Tabla maestra: QUÉ cambia y QUÉ NO (para el consejero)

| Acción | RA estático | Rigidez dinámica percibida | Estabilidad torsional | Notas |
|---|---|---|---|---|
| **Plomo 12 (punta)** | **NO cambia** | ↑ (templado: nodo sube) | ↑ ligero (r=0, TW≈0; giro del aro se frena por inercia del aro) | Más SW, punto dulce sube |
| **Plomo 10/2** | NO | **↑↑** | ↑↑ | "Más rígido" + estabilidad |
| **Plomo 3/9** | NO | ↑ | **↑↑ (máximo)** | El rey de la anti-torsión |
| **Plomo garganta** | NO | ↑ (nodo baja) | ↑ ligero | Peso casi "neutro" |
| **Plomo mango** | NO | ↑ ligeramente | ≈ 0 | |
| **Plomo en la base del puño** | NO | **↓ (más blando)** | ≈ 0 | ⚠️ única zona que **ablanda** y **resta potencia** |
| **Encordar (cualquiera)** | NO | ↑ (más masa total+SW, CM hacia la cabeza) | ↑ (cuerdas cruzadas dan ancho) | +15-18 g, SW +25 |
| **Subir tensión** | NO | **↑ del lecho de cuerdas** (SBS), pero le carga MÁS el marco | ↑ del sistema lecho | Punto dulce ↓, potencia ↓ |
| **Bajar tensión** | NO | ↓ del lecho, el marco flexiona **menos** (las cuerdas absorben) | sistema más blando | Punto dulce ↑, potencia ↑ |
| **Cuerda más blanda (gut/multi)** | NO | ↓ sistema | ↑ (aligera el marco) | Brazo amable |
| **Cuerda más rígida (poly)** | NO | ↑ sistema | carga ↑ en el marco | Exige buen brazo |
| **Patrón 18x20 vs 16x19** | NO | ligeramente ↑ (más cuerdas = más masa+rigidez del lecho) | ↑ (más cruzadas) | Punto dulce percibido ↓ |
| **Overgrip / antivibrador** | NO | ≈ 0 | ≈ 0 | Antivibrador: solo sonido (Li 2004) |
| **Grip de cuero vs sintético** | NO | ≈ 0 (masa cerca del eje) | ≈ 0 | −1 punto HL |
| **Envejecimiento (fatiga)** | **↓ a largo plazo** | — | **↓ primero** | Microcraqueos del epoxi |

---

## 5. Cómo cambia la rigidez al ENCORDAR (estudios)

### 5.1 ¿Cuánto baja el RA al MEDIR una raqueta encordada vs. sin encordar?
*(pregunta de José Luis — respuesta verificada con fuentes)*

La ficha publicada de un fabricante/TW es **sin encordar** (unstrung). Al
encordar y **volver a medir con el RDC**, la lectura **baja 1-3 puntos RA**
(típicamente ~3):

| Estado | Lectura RA (ejemplo) | Fuente |
|---|---|---|
| Sin encordar (fábrica) | **68** | escala de fabricante/TW |
| Encordado (misma raqueta) | **65-66** | Tennisnerd («stringing drops ~3 pts»), The Perfect Racket («drops 1-3 pts») |

- **No es que el marco se ablande**: es un artefacto de **medición** — la
  tensión de las cuerdas predistorciona el aro y el aparato de 3 puntos lee
  un marco ligeramente más blando. El laminado no cambia.
- **Regla para la app:** si el usuario introduce un RA, preguntar/etiquetar
  «¿medido encordado o sin encordar?» y **normalizar a sin encordar**
  (restar 0 si es sin encordar; sumar ~3 si viene de una medida encordada).
  Mostrar el aviso en el tooltip.
- **Otras variaciones de medición:**
  | Acción | Δ RA medido | Nota |
  |---|---|---|
  | Encordar (vs. sin encordar) | **−1 a −3** | artefacto del RDC |
  | Cambiar tensión (estando encordado) | ≈ 0 en el marco | cambia el lecho (SBS), no el laminado |
  | Plomo / overgrip / antivibrador | **0** | consenso Talk Tennis (Greg Raven et al.) |
  | Envejecimiento (2-6 años de uso) | **−1 a −5** (est.) | el marco se ablanda; la **torsión pierde primero** (microcraqueos del epoxi) |
  | Golpes fuertes repetidos / fatiga | −1 a −3 (est.) | pérdida progresiva de módulo |

### 5.2 Efecto de la cuerda en el sistema

- **La tensión NO cambia el RA del marco** — cambia la rigidez del **lecho de
  cuerdas (SBS)**, que es otro resorte en serie con el marco en el impacto
  (PLOS ONE, Zhao 2025: *"Varied string tension can alter the stiffness of the
  racket materials [system response], leading to different deformations"*).
- Efectos prácticos (consenso TWU/comunidad):
  | Tensión | Lecho | Marco ve... | Punto dulce | Potencia | Brazo |
  |---|---|---|---|---|---|
  | Baja (19-21 kg) | blando, más deformación | **menos carga** → flexiona menos | más grande | más (trampolín) | más amable |
  | Media (22-24 kg) | medio | medio | medio | media | media |
  | Alta (25-26 kg) | rígido | **más carga** → flexiona más | más pequeño | menos | más duro |
- Pérdida de tensión con el uso (del estudio de cuerdas): gut ~15%, nylon ~21%,
  **poly ~41%** → el poly "muere" y el sistema se ablanda mucho → la rigidez
  dinámica del conjunto **baja** con el uso.
- Rigidez dinámica de la cuerda (lb por pulgada de elongación): gut 93, nylon 158,
  poly 201 (la cuerda es MUcho más importante que el marco para el brazo).

---

## 6. Modelo para la app (reglas deterministas, nivel ATP)

### 6.1 Constantes (ficha, NO se recalculan)
- `RA` del marco (entrada del usuario o catálogo) → tooltip con rangos §1.1.
- `material`, `patrón`, `longitud` → constantes.

### 6.2 Índice de rigidez dinámica (cualitativo, explicable)
```
indice_dinamico = base(RA) + Σ efectos_zona(plomo) + efecto(cuerda/tensión)
```
Con reglas direccionales de §2.1 y §4 (↑/↓/≈), mostrado como:
**"Sensación en el impacto: más blanda ← → más rígida"** con el motivo anotado
(ej. *"ganas rigidez dinámica porque hay más masa en el aro; pero el RA del marco
no cambia"*).

### 6.3 Estabilidad torsional (cuantitativa — ya la tenemos)
- `ΔTW` (fórmula §3.1) + bonus cualitativo por patrón de cuerdas (18x20 > 16x19)
  y por tipo de cuerda (10-15% de re-ajuste, §3.2).

### 6.4 Textos del consejero (ejemplos listos)
- *"Tu RA de 66 no ha cambiado (no cambia nunca): lo que haces con el plomo es
  cambiar cuánto se flexiona EN el impacto y cuánto se retuerce."*
- *"Plomo a 3/9: es la forma más barata del mundo de ganar estabilidad torsional.
  No toca la rigidez del marco; añade inercia transversal."*
- *"Ojo con el plomo en la base del puño: es la ÚNICA zona que ablanda la sensación y
  resta potencia (mueve el nodo de vibración y aleja el CM del punto dulce)."*
- *"Si pones poliéster a 26 kg en un marco de RA 70, le estás exigiendo todo el
  trabajo al marco: considera bajar 1-2 kg o una cuerda más blanda."*
- *"El antivibrador no cambia rigidez ni punto dulce: cambia el sonido."*

### 6.5 Límites de honestidad (nunca inventar)
- No mostrar "RA resultante" → **no existe**.
- No calcular GJ → no medible por el usuario.
- El efecto de nodos (Rod Cross) es **cualitativo direccional**, no un número.
- La rigidez dinámica se presenta como **índice/termómetro**, no como kg.

---

## 7. Resumen de fuentes para citar en la app/docs

1. **Rod Cross (2001)** — *Customizing a tennis racket by adding weights*,
   Sports Engineering 4(1) 1-14. (Nodos de vibración ↔ posición del peso.)
2. **Tennis Unified Library** — *Torsional Rigidity of Racket Frames and Energy
   Return* (GJ, ±45° layup, frecuencias, tabla RA por perfil, ecuación de
   estabilidad, fatiga).
3. **Talk Tennis/TW (2007)** — hilo *Lead tape & Stiffness*: consenso
   "RA no cambia / flexión dinámica sí", efectos por zona (Greg Raven, Bottle
   Rocket, travlerajm, Midlife Crisis).
4. **PLOS ONE (Zhao et al. 2025)** — efecto de la tensión de cuerda en la
   deformación dinámica del sistema marco-lecho.
5. **Li et al. (2004)** — antivibradores: no reducen la vibración del marco que
   llega al brazo (ya citado en 01-FORMULAS §10).

*Ver también: 01-FORMULAS.md (ΔTW, punto dulce), 02-GUIA-TRUCOS-TW.md (recetas),
06-REQUISITOS-DECISIONES.md (motor de reglas).*
