# 🎓 Tutoriales, sección de aprendizaje y laboratorio visual
## Requisitos de pedagogía para *SwingLab* (D25-D27 + 10 ideas)

> Objetivo: que un **novato** entienda la app sin salir de ella, y que un
> **profesional** no se sienta estorbado. Tres niveles de profundidad:
> **juega** (visual, sin números) → **aprende** (qué significa cada parámetro) →
> **domina** (fórmulas y recetas, doc 01/02).

---

## 1. D25 — Tutoriales por sección (ocultos por defecto)

Cada sección principal (Balance, SW/TW, Punto dulce, Encordado, Consejero,
etc.) tiene un **tutorial breve** (3-6 pasos, con resaltado animado sobre la
propia interfaz — *coach marks*, no un PDF aparte).

**Reglas de visibilidad (clave):**
- **Primera visita** a la sección → se muestra automáticamente **una sola vez**.
- Después: **nunca** se muestra solo; un botón **«¿Cómo funciona?»** (icono
  `?` en la cabecera de cada sección) lo relanza cuando el usuario lo pida.
- Estado en **LocalStorage**: `tutorials.visto.<seccion> = true` + botón
  «Repetir tutorial» en Ajustes (y «Mostrar todos de nuevo»).
- Opción global en Ajustes: **«Tutoriales: automáticos / solo a petición»**
  (para quien odie que algo se abra solo).
- **Nunca** tapa el contenido de forma bloqueante: se puede cerrar en cualquier
  paso (✕), y el progreso de pasos se guarda por sección.
- Bilingüe (es-ES/en) como todo lo demás; respeta `prefers-reduced-motion`
  (si está activo, los coach marks aparecen sin animación de destello).

> Técnico: coach marks con capa `pointer-events: none` salvo el resalte;
> Playwright E2E verifica que: (a) primera visita → tutorial visible,
> (b) segunda visita → oculto, (c) botón `?` → visible de nuevo.

---

## 2. D26 — Sección «Aprendizaje» (para novatos)

Sección nueva (pestaña o ruta) con una **ficha por parámetro**. Contenido
obligatorio por ficha:

| Campo | Ejemplo (balance) |
|---|---|
| **¿Qué es?** | Punto donde la raqueta está en equilibrio al apoyarla sobre un borde |
| **¿Cómo se mide?** | cm desde la base del puño (apoyo en el borde / péndulo) |
| **Unidad y rango típico** | 31-34 cm · 32 cm ≈ equilibrada |
| **¿Qué pasa si lo SUBO?** | ↑ más pesada en la cabeza → más inercia, más potencia, más esfuerzo |
| **¿Qué pasa si lo BAJO?** | ↓ más maniobrable, mejor en volea, menos potencia libre |
| **¿Qué lo cambia en mi raqueta?** | Plomo en la base del puño/balanceador, grip largo, cuerdas más pesadas |
| **Síntoma típico** | «Me pesa al revés» → bajar el balance… |
| **Advertencia** | SW irreversible al subir de cierto umbral (07/10) |
| **Ver también** | Enlace a la sección, a la fórmula (01) y a la receta (02) |

- Fichas **interactivas**: cada «¿qué pasa si lo subo?» incluye un **mini
  slider** que mueve el valor y muestra el delta animado (puente al §3).
- Buscador + **glosario** (los términos ya están en `02`, doc 02 §glosario).
- **Ruta de aprendizaje** ordenada para novatos: 7 fichas (peso → balance →
  SW → TW → punto dulce → encordado → plomo), con progreso guardado
  («4/7 completadas») — gamificación ligera, sin cuentas.
- Nivel **avanzado** desplegable en cada ficha: la fórmula (enlace a 01) para
  quien quiera el porqué exacto.

---

### 2.1 Observaciones clave para el novato — Cross (2001) · ✅ visto bueno 04/12/2026

> Fuente: R. Cross, *«Customising a tennis racket by adding weights»*,
> Sports Engineering 4(2), 2001. Lectura completa del PDF el 04/12/2026.
> Fórmulas complementarias en `01-FORMULAS.md` §12.

**Idea central (la que hay que grabar):**

> **Peso, balance y swingweight son el *resumen*, no la *descripción*.**
> Son tres promedios de masa: dicen **cuánto** pesa y **dónde está el centro**,
> pero **no dónde está repartida** la masa a lo largo de la raqueta.

#### A) Mismo peso + mismo balance, SW distinto (¿por qué?)

Porque `M·h` es un momento de **1er orden** y `Ih` es de **2º orden**: dos
distribuciones distintas pueden dar el mismo `M` y el mismo `h` y distinta `Ih`.

| Reparto de los 30 g | M | h | SW (`Ih`) |
|---|---|---|---|
| Todo en el **punto de equilibrio** | idéntico | idéntico | **mínimo** (casi no sube) |
| **Mitad en la punta + mitad en la base del puño (Brody)** | idéntico | idéntico | **máximo** |

> **Brody (2000)** consiguió variar `Ih` **hasta un 10 %** manteniendo `M`, `L` y
> `h` **exactamente constantes**. Es la prueba física de lo que llamamos
> **polarización**: con la misma báscula y el mismo centrador, dos raquetas
> «iguales» pueden tener SW muy distinto.
>
> *Matiz honesto (Cross):* para una raqueta normal `M, L, h` **sí** bastan para
> estimar `Ih` con error **< 2 %** — la distribución solo se nota cuando la
> manipulas a propósito. Por eso los tres números «casi» lo determinan, pero no
> del todo.

#### B) Mismo peso + mismo balance + mismo SW, tacto distinto (¿por qué?)

Ahí ya no valen los tres números: importa el **reparto en los dos ejes**.

| Reparto | Eje | Qué cambia de verdad | Cómo se nota |
|---|---|---|---|
| **Norte ↔ Sur** (punta ↔ base del puño) | polarización · MGR/I · RW · posición del CoP | dónde queda la banda del punto dulce y si «arrastras» o «empujas» | látigo vs bloque, esfuerzo en el saque |
| **Este ↔ Oeste** (3/9 ↔ 12) | **twistweight** | si la cabeza se tuerce con un golpe descentrado | estabilidad en la bandeja y en la devolución |

**Conclusión para el novato:** dos raquetas con las mismas tres cifras se sienten
distintas porque el jugador no percibe promedios, percibe **cómo responde la
raqueta cuando el golpe no va al centro**.

#### C) Las 4 observaciones de Cross que hay que enseñar

1. **`Mh` (1er orden) ≠ `Ih` (2º orden).** Por eso hay SW distintos con mismo
   peso y balance: ver (A). Es el argumento central de la ficha «SW».
2. **Encordar *baja* la frecuencia de vibración ~8,5 %** (148 Hz → 141 Hz con
   grommets → **129 Hz** encordado en el Topspin 660). Contraintuitivo: la
   tensión de la cuerda **reduce la rigidez transversal** del marco, no la
   aumenta; solo ~2 % del descuento se explica por la masa de la cuerda.
3. **Peso en 3 y 9 no cambia la frecuencia, el nodo ni el COP** (medido: 129 Hz
   y nodo a 168 mm **idénticos** con 15 g en 3 y 9). Está colocado **sobre el
   nodo**. Su única función es subir el **momento polar** (twistweight) →
   estabilidad a impacto descentrado.
4. **Las cuatro excepciones de oro** (conclusiones del paper) — reglas de oro
   para la sección:
   - una masa **en el punto de equilibrio** → **no** mueve el equilibrio;
   - una masa **en el centro de percusión** → **no** mueve el COP;
   - una masa **en un nodo de vibración** → **no** mueve el nodo ni la frecuencia;
   - una masa **en el asa** → **no** cambia el SW de ese punto.

> **Úsalo así:** cada una es un *mini-taller* — el novato coloca la masa donde
> Cross dice que «no pasa nada» y comprueba que efectivamente no pasa nada.
> Aprender por refutación es mucho más rápido que leer una tabla.

#### D) Propuestas visuales para Aprendizaje — ✅ aprobadas

| # | Pieza | Qué enseña | Tecnología |
|---|---|---|---|
| 1 | **Dos raquetas gemelas** lado a lado, *idénticas* en peso/balance/SW, con deslizador de reparto N-S | el SW oscila ±10 % con las tres cifras de cabecera **intactas** → Cross/Brody en vivo | SVG + `transform` con `requestAnimationFrame` |
| 2 | **Reloj de posiciones** (12 · 10/2 · 3/9 · garganta · mango · base del puño) con Δ en vivo al arrastrar | qué cambia y en cuánto en cada zona | SVG + puntero (`pointer`), ya previsto en `03` §265 |
| 3 | **Banda del punto dulce animada** subiendo/bajando según el plomo a 12 | el punto dulce es una **banda**, no un punto | SVG + `transitionend` |
| 4 | **Impacto descentrado** animado: la cabeza se tuerce | por qué el plomo en 3/9 estabiliza (twistweight) | SVG + integración simple en `requestAnimationFrame` |
| 5 | Gráfico **`Ih` vs `h`** (Cross, Fig. 4) con la banda de ±2 % | se ve de golpe que `M,L,h` *casi* pero *no del todo* determinan el SW | SVG + línea `polyline` |

**Prioridad:** la pieza **1** es la que responde directamente a la duda del
novato y es la que abriría la sección; la **5** es la que da el «ah, ya veo»
al que pregunta por qué dos SW distintos. Las 2-4 complementan la ruta.

---

## 3. D27 — Laboratorio visual («jugar» sin meter valores)

Algunas cosas se entienden **moviéndolas**, no leyéndolas. Cada concepto
difícil tiene un **taller visual** donde el usuario arrastra/mueve y ve el
efecto al instante, sin formulario:

### 3.1 «¿Por qué 32 cm es equilibrado?» — el laboratorio de la palanca
- Silueta de raqueta sobre un **fulcro** animado; el usuario **arrastra el
  punto de apoyo** a lo largo del marco.
- Al acercarse a 32 cm: la raqueta se **plana** y aparece «equilibrada»;
  a 31 cm se voltea hacia la cabeza (más inercia al girar), a 34 cm hacia el
  base del puño (más maniobra).
- **Por qué**: el balance es el punto donde los **torques se anulan**
  (τ = masa × distancia respecto al fulcro, Στ = 0). Mover el apoyo cambia los
  brazos de palanca de la masa de cabeza y de mango → se ve la balanza
  inclinarse. 32 cm es «el punto medio útil» de las raquetas modernas: casi
  todo el peso está en la cabeza, así que ese punto compensa…
- Mostrar las **dos fuerzas** (peso de cabeza ⇄ peso de mango) como flechas
  cuyo tamaño crece con el brazo de palanca — el torque se *ve*.

### 3.2 Mesa de trabajo (workbench): mover peso visualmente
- Arrastrar **bloques de plomo** desde una bandeja y soltarlos en la silueta
  (12, 10-2, 3-9, garganta, base del puño, asa). Ver en vivo:
  - el **punto de balance deslizándose** sobre una regla animada,
  - el **SW/TW contando** con animación de números,
  - el **punto dulce morfeando** de posición/tamaño,
  - los iconos **↑/= ↓** de cada métrica.
- Sin campo numérico: gramos = tamaño del bloque (chico/mediano/grande con
  su peso real al soltar). Botón «ver valor» para quien quiera el número.

### 3.3 Taller del punto dulce
- **Arrastrar el punto de impacto** típico del usuario sobre el cordaje → ver
  cómo responde (error direccional, rebote, vibración) y dónde está el punto
  dulce real. Puente natural al simulador de impacto descentrado (auditoría
  §2.3).

### 3.4 Taller de cuerdas y tensión
- Dos **deslizadores grandes** (cuerda: nylon/poly/gut · tensión 20-30 kg) y
  una **pelota rebotando** contra el cordaje: sube tensión → la pelota sale
  más rápida y con menos fondo (control); baja → rebota más (potencia);
  cambia a poly → pierde tensión con el tiempo (la pelota «se va» de forma
  animada). Sensación antes que fórmula.

### 3.5 Asa y peso en el mango
- **Insertar/quitar sleeves o alza** y ver cómo el punto de balance se mueve
  milímetro a milímetro mientras el usuario desliza el «dedo» por el mango.

> Todos los talleres: **solo cliente, SVG animado, 60 fps**, funcionan con
> `prefers-reduced-motion` (equivalente estático), y cada uno tiene un enlace
> «esto tiene fórmula → 01» y «esto es receta → 02».

---

## 4. 10 ideas novedosas (complementarias, mirada de profesional)

> «La app de tus sueños»: esto es lo que yo usaría en el banco de trabajo.

| # | Idea | Qué hace | Por qué mola |
|---|---|---|---|
| **I1** | **Mesa de trabajo** (§3.2) | Arrastrar peso sobre la raqueta y ver SW/balance/punto dulce moverse | Es *el* taller; aprendes el «porqué» de cada gramo jugando |
| **I2** | **Traductor de sensaciones** | Delta numérico → frase de pistón: «al servicio notarás más inercia, al revés más retardo» | Conecta el número con lo que se siente — el novato entiende y el pro confirma |
| **I3** | **Duelo A/B ciego** | Dos setups idénticos salvo un cambio; el usuario elige «A» o «B» a ciegas y la app revela qué había | Educación del gusto + datos para afinar el consejero (sin cuentas, local) |
| **I4** | **Diario de sensaciones** | Tras cada sesión: rating (⭐1-5) + nota rápida + qué cambiaste → gráfico de «satisfacción vs. parámetros» | Cierra el ciclo *setup → sensación → aprendizaje* (bitácora de la auditoría, con datos de la vida real) |
| **I5** | **Ruta del novato** | 7 retos guiados («hoy prueba +2 g en 12 y siente la diferencia») con checklist y progreso | Gamificación sin cuentas; enseña por experimento controlado |
| **I6** | **Tu raqueta vs. el circuito** | Rangos típicos de la alta competición (peso/balance/SW/TW) como bandas en cada gráfico; «estás aquí» | Contexto: un valor suelto no significa nada, la banda sí (datos publicados, siempre citados) |
| **I7** | **Simulador de golpe descentrado** (auditoría §2.3) | Arrastra el impacto → error direccional y rebote animados (Cross & Lindsey) | El gráfico «wow» que explica el punto dulce mejor que mil palabras |
| **I8** | **Péndulo con el móvil** | Cronómetro del péndulo asistido: el jugador hace swing con el móvil y la app **mide** SW real | Puente entre orientativo y profesional — «mi app mide de verdad» |
| **I9** | **Qué me pasa si… (modo hipótesis)** | Frase libre con chips: «si pongo +3 g en 12…» → predicción animada con Δ y sensación | Curiosidad del novato satisfecha en 2 segundos, con el porqué detrás |
| **I10** | **Ficha de entrega / QR del setup** | PDF + QR del estado actual para pegar en el estuche o compartir con el técnico | El trabajo sale de la app y llega al banco de trabajo (y es viralidad) |

---

## 5. Prioridad propuesta

```
MVP (iteración 1):  D25 tutoriales por sección · D26 fichas de parámetro
                    (sin ruta de aprendizaje aún) · I1 mesa de trabajo
                    (como presentación de la calculadora) · I2 traductor
Iteración 2:        ruta del novato (I5) · I3 duelo A/B · I4 diario
                    · talleres §3.3-3.5 · I9 hipótesis
Frikis:             I8 péndulo con móvil · I6 bandas del circuito
                    · I7 simulador descentrado · I10 QR/ficha
```

---

## 6. Verificación (cómo se prueba)

- **Playwright**: primera visita muestra tutorial; segunda no; botón `?`
  repite; Ajustes resetea. Sliders de las fichas cambian el delta visible.
- **Playwright**: la mesa de trabajo arrastra un bloque y el SW animado
  cambia (lector de números accesibles con `aria-live`).
- **Playwright E13**: capturas de cada taller en los 8 dispositivos
  (regresión visual del «espectacular» D24).
- **Vitest**: la lógica de «traductor de sensaciones» y «deterministic rules»
  del consejero es TS puro → cobertura ≥ 90%.

*Ver: 06 (D25-D27), 03 §6 (animaciones), 08 §4.4 (checklist D24),
12-AUDIT-PROFESIONAL (matching, bitácora, ITF).*
