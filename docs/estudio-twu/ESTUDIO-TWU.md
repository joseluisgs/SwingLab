# 🎾 Estudio TWU — Personalización de Raquetas
## Análisis de las herramientas de Tennis Warehouse University con Playwright

> **Fecha:** 2026-12-04
> **Raqueta de referencia:** Yonex Ezone 100 (2025) 300 g
> **Objetivo:** entender a fondo el dominio (física, flujos, UI) antes de construir la SPA Vue 3.

---

## 📋 Resumen ejecutivo

Se han analizado con Playwright las tres herramientas clave de TWU, extrayendo su lógica de cálculo (incluido el JS/PHP de servidor), verificando las fórmulas contra los resultados reales del servidor de TWU usando una raqueta real (Yonex Ezone 2025 300 g), y capturando pantallazos de cada vista.

**Hallazgos principales:**

1. **Las fórmulas del proyecto son correctas.** El servidor de TWU confirma: `ΔSW = m·d²` (10 g en la punta → +34.3 SW exacto), balance = centro de masas ponderado, y el método del péndulo físico para medir SW.
2. **TWU calcula en servidor (PHP)** — nuestra app debe replicar esas fórmulas en cliente (son simples, O(n)).
3. **El flujo inverso genera 1-3 soluciones** de ubicación con el mismo rendimiento, preferentemente a las 2 y 10 en punto.
4. **"Partial Success"**: si no se pueden cumplir los 3 objetivos (peso, balance, SW), TWU prioriza el SW y ajusta peso/balance — patrón a replicar.
5. **Masa en el mango barely cambia el SW** pero mueve el balance fuertemente; masa en la punta hace lo contrario — la intuición del técnico confirmada numéricamente.

---

## 🤖 Agents creados (OpenCode V2)

| Agent | Archivo | Rol |
|---|---|---|
| `tennis-technician` | `.opencode/agents/tennis-technician.md` | Valida specs, predice efectos en pista, criterios de técnico ATP |
| `physics-engineer` | `.opencode/agents/physics-engineer.md` | Implementa/valida fórmulas (SW, TW, balance, punto dulce) en TS |
| `vue-architect` | `.opencode/agents/vue-architect.md` | Diseña SPA Vue 3, estado reactivo, componentes SVG |

---

## 📊 Especificaciones de la raqueta de prueba: Yonex Ezone 100 (2025) 300 g

| Parámetro | Valor (desde) | Notas |
|---|---|---|
| Peso sin encordar | **300 g** | 10.6 oz |
| Balance | **320 mm (32.0 cm)** | 4-5 puntos HL |
| Swingweight | **315 kg·cm²** | etiqueta Yonex (rango real 315-320) |
| Twistweight | **~7.0 kg·cm²** | estimado para 100 in² (TWU lo usa como opcional) |
| Longitud | **27 in (68.58 cm)** | |
| Cabeza | **100 in² (645 cm²)** | |
| Rigidez | **RA 64-68** | según fuente |
| Patrón | **16x19** | abierto |
| Peso encordado | ~315-318 g | |

---

## 🛠️ Herramienta 1 — Racquet Customization Tool (flujo inverso)

**URL:** `https://twu.tennis-warehouse.com/learning_center/customization.php`

### Qué hace
Formulario "What I Have / What I Want": length, weight, balance, swingweight → botón *CUSTOMIZE MY RACQUET!* → página de resultados con **soluciones de ubicación** (1, 2 o 3 localizaciones) dibujadas sobre un gráfico de raqueta con líneas amarillas.

### Instrucciones oficiales (capturadas)
- No incluir unidades — el programa las reconoce.
- La longitud no cambia.
- **El peso final debe ser mayor que el inicial.**
- Si no se conoce el SW, dejar en blanco → solo dirá cuánto aumenta.
- SW en blanco = solo incrementos, no valor absoluto.

### Experimento con Ezone (captura `02-customization-results-ezone.jpeg`)

**Entrada:**
| | Have | Want |
|---|---|---|
| Length | 27 in | — |
| Weight | 300 g | 310 g |
| Balance | 32 cm | 33 cm |
| Swingweight | 315 | 325 |

**Salida de TWU → "Partial Success"** ⚠️ (no pudo cumplir los 3 a la vez):

| Solución | Masa | Ubicación | Balance logrado |
|---|---|---|---|
| One Location | **10.0 g** | **16.9 in** (≈ garga/punto medio) | 32.35 cm (obj. 33) |
| Two Location | 0.2 g + 9.8 g | 27.0 in (punta) + 16.1 in | 32.31 cm (obj. 33) |

**Análisis del técnico:** al pedir SW 325 (+10) con solo +10 g, la masa debe estar lejos del eje SW (10 cm de la base del puño)… pero si está muy lejos (punta) el balance se dispara a 33+ y no cuadra. TWU resuelve poniendo la masa a ~16.9 in (compromiso) y **prioriza SW sobre balance** (nota 3: "Swingweight is the most important property").

**Notas clave de TWU (capturadas):**
1. **2 & 10 en punto:** todas las soluciones intentan colocar la masa lo más posible a las 2 y 10 en punto → "mayor combinación de potencia y estabilidad".
2. La masa en cabeza/garganta se **divide en 50/50 izquierda-derecha**.
3. Cintas < 3 in son más precisas.
4. Mucho peso junto a la base del puño → meterlo **dentro del mango** (evitar bulto).
5. Geometría variada: las líneas son orientativas, medir antes de pegar.

---

## 🛠️ Herramienta 2 — Customization Worksheet (flujo directo)

**URL:** `https://twu.tennis-warehouse.com/learning_center/customizationReverse.php`

### Qué hace
Tabla superior: specs iniciales (length, weight, balance, SW, TW con unidades). Tabla inferior: filas de masa (length location, width location, mass) → recálculo **en vivo** de las columnas RESULTS (new weight, balance, SW, TW).

### Comportamiento técnico (extraído del JS `customizationReversev2.js`)
- `window.onload` asigna `onchange = getchanges` a todos los inputs.
- `getchanges()` construye un POST a **`customizationReverse2v2.php`** (¡cálculo en servidor PHP!) y `showchanges()` pinta `#weightresults`, `#balanceresults`, `#swingweightresults`, `#twistweightresults`.
- Los campos vacíos se auto-rellenan a 0.
- Condiciones para disparar: specs completas o al menos una fila de masa válida.
- **Implementación del bug de carrera:** usa variable global `request` — múltiples cambios rápidos pisan respuestas (lo reproducimos: el DOM quedó con resultados viejos mientras el último POST traía los correctos). *Nuestra app con computeds de Vue no tendrá este problema.*

### Experimentos con Ezone (captura `03-worksheet-results-ezone.jpeg`)

**Test A — Overgrip (6 g a 5 in de la base del puño, width 0):**

| Parámetro | Antes | Después | Δ | Verificación |
|---|---|---|---|---|
| Peso | 300 g | **306 g** | +6 | ✓ trivial |
| Balance | 32.00 cm | **31.62 cm** | **−3.8 mm** | ✓ coincide con regla práctica "4-5 mm por 5-7 g" |
| Swingweight | 315.0 | **315.0** | ~0 | ✓ masa cerca del eje (d≈2.7 cm → ΔSW=0.04) |
| Twistweight | 7.0 | **7.0** | 0 | ✓ width=0 |

*Cálculo verificado a mano:* `h = (300·32 + 6·12.7)/306 = 31.62 cm` ✓

**Test B — Lead en punta (10 g a 27 in = 12 en punto, width 0):**

| Parámetro | Antes | Después | Δ | Verificación |
|---|---|---|---|---|
| Peso | 300 g | **310 g** | +10 | ✓ |
| Balance | 32.00 cm | **33.18 cm** | +11.8 mm | ✓ `h=(300·32+10·68.58)/310=33.18` |
| Swingweight | 315 | **349.3** | **+34.3** | ✓ `ΔSW=m·d²=0.01·(68.58−10)²=34.31` **¡exacto!** |
| Twistweight | 7.0 | **7.0** | 0 | ✓ width=0 (si pusiera width>0, subiría `m·r²`) |

*Respuesta cruda del servidor TWU:*
```
newweight1:310, newbalance1:33.18, newswing1:349.3, newtwist1:7.0, power:39.20, power3:3.07
```

### Instrucciones oficiales relevantes
- Si SW o TW en blanco → muestra solo **incrementos**, no valores absolutos.
- **En la cabeza la masa se parte en 50/50** entre ambos lados → escribir la masa TOTAL.
- Width location se mide **desde la línea central** de la raqueta.
- Recálculo al salir del campo o con botón.

---

## 🛠️ Herramienta 3 — Swingweight Calculator (método del péndulo)

**URL:** `https://twu.tennis-warehouse.com/learning_center/swingweight_calc.php`

### Qué hace
NO calcula SW a partir de specs: es una **medición física** (método DIY). Se cuelga la raqueta de la cuerda superior, se balancea ~15-20°, se cronometra **10 oscilaciones**. Inputs: peso, balance, distancia de suspensión, tiempo.

### Fórmula exacta (extraída del JS inline de la página)

```javascript
time = tiempo_10_oscilaciones / 10;          // período T (s)
hang_bp = |hang - balance|;                  // distancia pivote-CM (cm)
term1 = hang_bp * (T² / 40.28);              // I_péndulo/m  (g·cm²/g)
term2 = hang_bp² / 1000;                     // corrección paralela → I_CM
term3 = (balance - 10)² / 1000;              // paralelo CM → eje a 10 cm
SWT = Math.round(weight_g * (term1 - term2 + term3));  // kg·cm²
```

**Verificación con datos inventados** (318 g, bal 31.7 cm, hang 55 cm, T=0.95 s):
`SWT = round(318 · (23.3·0.9025/40.28 − 542.89/1000 + 470.89/1000)) = round(318·0.45) = 143` → **la página devolvió exactamente 143** ✓

**Interpretación física:** es el teorema de ejes paralelos en dos pasos (pivote→CM→eje SW a 10 cm). Constante 40.28 ≈ 4π²·(1000/981) (g=9.81 m/s²). Esto valida nuestra arquitectura de `PhysicsEngine`: misma matemática, ejecutada en cliente.

---

## 🧮 Fórmulas consolidadas (validadas contra TWU)

| Magnitud | Fórmula | Estado |
|---|---|---|
| Balance nuevo | `h = (M·h₀ + Σmᵢ·xᵢ) / (M + Σmᵢ)` | ✅ verificado (Tests A y B) |
| Δ Swingweight | `ΔSW = m·d²`, d = distancia al eje a 10 cm de la base del puño | ✅ verificado (+34.3 exacto) |
| Δ Twistweight | `ΔTW = m·r²`, r = distancia lateral al eje central | ✅ coherente (width 0 → 0) |
| SW absoluto (método péndulo) | `SW = round(w·(hang_bp·T²/40.28 − hang_bp²/1000 + (bal−10)²/1000))` | ✅ reproducido (143) |
| Efecto overgrip | 6 g a 5 in → balance −3.8 mm, SW ≈ 0 | ✅ coincide con literatura (4-5 mm / 5-7 g) |
| Efecto antivibrador | masa pequeña lejos del eje → +0-1 SW | ⏳ pendiente de test con TWU |
| Efecto cordaje | no altera peso/balance; cambia punto dulce y sensación | ⏳ pendiente (herramientas de cuerdas TWU) |

**Regla de oro confirmada:** 1 g a 12 en punto ≈ +3.4 SW; 1 g en el mango ≈ +0.04 SW. Relación **cuadrática** con la distancia al eje.

---

## 📐 Implicaciones para nuestra SPA (RF/RTC)

1. **RTC1 (fórmulas):** las ecuaciones del documento de requisitos son correctas; añadir la del péndulo como *modo de medición* opcional (RF1: "swingweight si se conoce").
2. **RF4 (inverso):** replicar el patrón TWU: 1-3 soluciones, priorizar SW ante conflicto ("Partial Success" con explicación clara), sesgo hacia 2 y 10 en punto, masa en cabeza 50/50.
3. **RF3 (tiempo real):** ventaja sobre TWU — computeds Vue sin AJAX ni carreras (bug de `request` global que reproducimos).
4. **RF2 (componentes):** modelar cada componente como `masa + x (base del puño) + r (lateral)`; overgrip r=0, antivibrador r≈2-3 cm, plomo ambos ejes.
5. **Unidades:** TWU autodetecta; nosotros mejor explícito por campo (menos errores), con toggles g/oz, in/cm, lb/kg.
6. **Persistencia (RTC4):** TWU no guarda nada — localStorage será ventaja diferencial.

---

## 📸 Capturas (Playwright)

| # | Archivo | Contenido |
|---|---|---|
| 1 | `capturas/01-customization-tool-input.jpeg` | Formulario "What I Have / What I Want" + instrucciones |
| 2 | `capturas/02-customization-results-ezone.jpeg` | Resultados Ezone: Partial Success, soluciones 1 y 2 ubicaciones con gráfico |
| 3 | `capturas/03-worksheet-results-ezone.jpeg` | Worksheet con specs Ezone + RESULTS (310 g / 33.18 cm / 349.3 SW / 7.0 TW) |

---

## ⏳ Pendiente (siguiente ronda)

- [ ] Analizar herramientas de **cuerdas** de TWU (punto dulce, sensación, tensión vs COR).
- [ ] Test del **antivibrador** en el Worksheet (masa con width lateral → efecto TW).
- [ ] Revisar *Do-It-Yourself Swingweight* para el modo de medición.
- [ ] Estudiar "punto dulce" en literatura TWU (hay herramienta de COR).
- [ ] Empezar scaffold de la app Vue 3 con `PhysicsEngine` + tests unitarios contra estos datos de referencia (Ezone).
