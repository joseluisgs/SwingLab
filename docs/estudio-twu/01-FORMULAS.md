# 📐 Fórmulas de cálculo — Referencia completa
## (todas verificadas con datos reales de TWU y literatura)

> Base para `PhysicsEngine` de la app. Todas las fórmulas están verificadas con
> números concretos indicados. Unidades canónicas: **masa en g, distancias en cm,
> SW/TW en kg·cm²**. 1 kg·cm² = 1000 g·cm². Conversión SW: **1 punto de SW = 10 g·cm²**.

---

## 1. Conversiones básicas

| De | A | Fórmula |
|---|---|---|
| pulgadas → cm | | `cm = in × 2.54` |
| onzas → g | | `g = oz × 28.3495` |
| lb → kg | | `kg = lb × 0.4536` |
| puntos HL/HH → mm | | `mm = puntos × 3.175` (1 punto = 1/8 plg = 3.175 mm) |
| balance mm → puntos | | `puntos = (L/2 − balance_mm) / 3.175` → positivo = **HL** (head-light), negativo = HH |
| lb → kg (tensión) | | `kg = lb × 0.4536` (típico rango: 42-58 lb = 19-26 kg) |

**Ejemplo Ezone:** L = 27 in = 68.58 cm → centro = 342.9 mm. Balance encordado 330 mm →
`(342.9 − 330)/3.175 = 4.1 puntos HL` ✓ (ficha: "4 pts HL").

---

## 2. Balance (centro de masas)

```
h_nuevo = (M_base · h_base + Σ mᵢ · xᵢ) / (M_base + Σ mᵢ)
```
- `xᵢ` = distancia de cada componente al culatín (cm).
- Si `xᵢ > h` → el balance sube (hacia la punta). Si `xᵢ < h` → baja (hacia el culatín).

**Verificado (TWU Worksheet, Ezone):** 6 g overgrip a x=12.7 cm, base 300 g @ 32.00 cm:
`h = (300·32 + 6·12.7)/306 = 31.62 cm` → **−3.8 mm** ✓ (regla práctica: 1 punto ≈ 5 g en el mango).

**Regla rápida para el usuario:** cada 5 g en el mango ≈ −1 punto HL (−3.2 mm);
cada 5 g a 12 en punto ≈ +1.5 puntos HH (ver §5).

---

## 3. Swingweight (eje a 10 cm del culatín)

### 3.1 Incrementos (lo que usa la app en tiempo real)
```
ΔSW = (m/1000) · d²      [kg·cm²]
d = x − 10                [cm]  (x = posición al culatín; d = distancia AL EJE)
```
> El eje de swingweight está **a 10 cm del culatín** (donde está la mano).
> Si la masa está a 10 cm exactos → **ΔSW = 0** (¡por eso el overgrip no cambia SW!).

**Verificado (TWU):** 10 g a x=68.58 cm (punta): `d = 58.58` →
`ΔSW = 0.01 · 58.58² = 34.31` → TWU devolvió **349.3 = 315 + 34.3** ✓ **EXACTO**.

**Reglas rápidas (raqueta 27"):**
| Ubicación | x | ΔSW por gramo |
|---|---|---|
| Punta (12) | ~67 cm | **+3.1** |
| 10 y 2 | ~62 cm | **+2.6** |
| 3 y 9 | ~54 cm | **+1.9** |
| Garganta | ~40 cm | **+0.9** |
| Mango (eje) | 10 cm | **0** |
| Culatín | 5 cm | **+0.01** (≈0) |

### 3.2 SW absoluto (si solo tenemos specs)
```
I = SW + 0.001 · M · (20·h − 100)        ← momento respecto al culatín
```
Inversa (para mostrar "momento respecto al culatín", opcional). El SW ya **es** respecto al eje a 10 cm; la fórmula de TWU `I_h,weighted − 2·M·h·d₀ + M·d₀²` es equivalente (teorema de ejes paralelos en dos saltos: culatín → CM → eje SW).

### 3.3 Método del péndulo (modo "medición", de TWU swingweight_calc)
```
T = tiempo_10_oscilaciones / 10
hang_bp = |distancia_colgamiento − balance|
SW = round( M_g · ( hang_bp·T²/40.28 − hang_bp²/1000 + (h−10)²/1000 ) )
```
Constante 40.28 ≈ 4π²/g con g en cm/s². **Reproducido: entradas 318 g/31.7 cm/55 cm/9.5 s → 143, igual que TWU** ✓.

---

## 4. Twistweight (eje longitudinal)

```
ΔTW = (m/1000) · r²      [kg·cm²]
r = distancia lateral de la masa al eje central (medida "de lado", cm)
```

**Verificado (Matcheur, ejemplos reales):**
- 4 g a 3 y 9 (2 g/lado), r≈13 cm: `ΔTW = 0.004 · 13² / ... ` → 2 g por lado: `0.002·169·2 = 0.68` ✓ **+0.68**
- 4 g a 10 y 2, r≈10 cm: **+0.40** ✓
- 4 g a 12 (r=0): **+0** ✓

**TW típico:** raqueta adulta encordada = **13-16 kg·cm²** (algunas fuentes citan 6-8 para
100 in²; **hay ambigüedad de convención en la literatura** — usar SIEMPRE el valor que
introduce el usuario como base y calcular solo Δ. Para Ezone de fábrica usaremos **~7**).

>⚠️ **Decisión de diseño:** la app calcula **ΔTW** y lo suma al TW base que introduzca
> el usuario. Nunca inventamos el TW absoluto si no se conoce.

---

## 5. Matriz de efectos por posición (plomo) — FLUJO DIRECTO

Para raqueta de 27", cabeza 100 in² (geometría Ezone: punta x≈67, ancho máx r≈13):

| Zona | ΔSW/g | ΔTW/g | ΔBalance/g* | Efecto en pista |
|---|---|---|---|---|
| **12 (punta)** | +3.1 | 0 | +1.1 mm | Máxima potencia, menos maniobrabilidad, sube el punto dulce |
| **10 y 2** | +2.6 | +0.06 | +1.0 mm | **"Mejor de los dos mundos"**: SW + estabilidad. Lo que más recomienda TWU |
| **3 y 9** | +1.9 | +0.17 | +0.7 mm | Máxima estabilidad torsional (anti-torsión), el punto dulce se **ancha** |
| **Garganta** | +0.9 | ~0 | +0.3 mm | SW suave, casi invisible |
| **Mango** | ~0 | 0 | −0.7 mm | Más HL, más maniobra, sube MGR/I (sensación "bloque") |
| **Culatín** | 0 | 0 | −1.0 mm | Contrapeso: permite cargar la punta sin pasarte de HH |

\* mm de balance por gramo, base 300 g @ 32 cm. El balance en zonas de cabeza **sube**
hacia la punta (signo +), en el mango **baja** (−).

### Comparación directa 10/2 vs 12 vs 3/9 (4 g totales):
| | SW | TW | Sensación |
|---|---|---|---|
| 4 g a 12 | **+12.4** | 0 | Potencia cruda, "cabeza pesada", punto dulce sube 1 cm |
| 4 g a 10 y 2 | +10.4 | +0.24 | Compromiso potencia+estabilidad (recomendación TWU) |
| 4 g a 3 y 9 | +7.6 | **+0.68** | Estabilidad pura, punto dulce se ensancha, SW moderado |

**Por qué TWU prefiere 10 y 2** (nota #4 de sus resultados): experimentación propia de
TWU → "mayor combinación de potencia y estabilidad". Además **sube el punto dulce**
(la masa alta desplaza la banda de comodidad hacia arriba ~1 cm por 8 g).

---

## 6. Polarización — MGR/I y Recoil Weight

### 6.1 MGR/I (Magnus Grassi Ratio) — "¿llega a tiempo?"
```
I_butto = SW + 0.001 · M · (20·h − 100)
MGR/I   = (0.001 · M · 980.5 · h) / I_butto
```
(M en g, h en cm, SW en kg·cm²; 980.5 = g en cm/s²)

**Verificado con ejemplo Matcheur:** 320 g / 32.5 cm / SW 320 → `I = 496`,
`MGR/I = 0.32·980.5·32.5/496 = 20.56` ✓ **exacto**.

| Rango | Significado | Sensación |
|---|---|---|
| **< 20.5** | Polarizada (masa en extremos: punta + culatín) | "Arrastras" la raqueta por el golpe, látigo, más spin |
| **20.5 – 21.5** | Zona normal | Equilibrio |
| **> 21.5** | Despolarizada (masa hacia el centro) | "Empujas" la raqueta, bloque sólido, control |

**Efectos (verificados):** +8 g a 12 → MGR/I 20.56→**20.14** (más polarizada);
+8 g en mango → **20.60** (más despolarizada); +4 g 3/9 → 20.54 (casi igual).

### 6.2 Recoil Weight (RW) — estabilidad en el impacto
```
RW = SW − 0.001 · M · (h − 10)²
```
**Verificado:** 285 g/34 cm/SW 320 → RW ≈ 156; 320 g/31 cm/SW 320 → RW ≈ 179 ✓.
Mismo SW ≠ misma estabilidad: **a más masa y balance más HL → más RW** (menos retroceso
ante bola pesada). RW típico: **140-180**.

### 6.3 Polarization Index (alternativa simple)
```
Po = RW / M        (o RW/M con M en kg → ~0.5)
```
`Po ≈ 0` → despolarizada ideal; `Po ≈ 1` → polarizada extrema. (Tier Zero).

---

## 7. Punto dulce — modelo para la app

### 7.1 Verdad física (4 fenómenos, NO coinciden — Brody/Cross/Matcheur)
1. **Nodo de vibración** (~53 cm del culatín en 100 in²): el punto que casi no excita
   vibración del marco. Los pros apuntan aquí (Choppin, Wimbledon 3D).
2. **Centro de percusión (CoP):** donde el golpe no transmite sacudida al agarre.
   **Calculable:** `CoP_cm = 980.5 / (MGR/I)` → para MGR/I 20.56 → **47.7 cm** ✓.
3. **Punto de rebote máximo:** depende del golpe (devolución bloqueada 12 cm bajo el
   centro, drive 7 cm bajo, saque ~centro). Curva plana: acertar el centro cuesta ~2% de velocidad.
4. **Punto muerto (dead spot):** arriba, masa efectiva = masa de la bola.

**Banda de comodidad = entre nodo y CoP** ≈ ±5.5 cm alrededor del centro del cordaje.
El brazo recibe **3× más aceleración** fuera de la banda (Hennig 1992).

### 7.2 Modelo implementable (aproximación honesta)
```
CoP = 980.5 / (MGR/I)                     ← posición vertical de la banda (cm del culatín)
nodo ≈ CoP + 5.4 cm                        ← separación empírica (Matcheur: 47.7 → 53.1)
banda_comodidad = CoP … nodo               ← se dibuja como óvalo en el SVG
```

**Tamaño/anchura del "punto dulce percibido"** (modelado, no absoluto):
```
ancho  ∝ √(TW)        ← más TW → más tolerante a golpes descentrados laterales
alto   ∝ √(área_cabeza) · factor_tensión
factor_tensión = (24 kg / tensión)^0.3    ← tensión más baja → punto dulce más grande
```
| Factor | Efecto sobre el punto dulce |
|---|---|
| **TW ↑** (plomo 3/9) | Se **ancha** lateralmente (no se mueve) |
| **Plomo ↑** (12 o 10/2) | La banda **sube** ~1 cm por 8 g |
| **Tensión ↓** | Más grande y más "trampolín" (más potencia) |
| **Tensión ↑** | Más pequeño, más control |
| **Patrón abierto (16x19)** | Se percibe más grande (más pocketing) |
| **Patrón cerrado (18x20)** | Se percibe más pequeño, respuesta más uniforme |
| **Cabeza ↑** | Más grande (proporcional al área) |
| **Antivibrador** | **NO mueve ni cambia el punto dulce** (Li 2004: no reduce vibración del marco que llega al brazo; solo cambia el sonido y la vibración de las cuerdas) |
| **Marco más rígido (RA ↑)** | Frecuencia natural ↑ (180 Hz vs 100 Hz) → menos vibración al brazo en el mismo tiempo de contacto |

> **Insight para el modo consejero:** el punto dulce **no es un punto, es una banda**,
> y su **posición** importa más que su "tamaño". Si el jugador golpea alto y la banda
> está baja → subir plomo a 12/10-2. Si golpea descentrado lateral → 3/9.

---

## 8. Efecto del encordado (cuerdas)

### 8.1 Masa y posición
La cuerda es masa **en la cabeza**: `x_media ≈ 50 cm` del culatín (centro del cordaje).
```
ΔBalance = (m_cuerda/1000...) → h = (M·h + m_s·50)/(M+m_s)
ΔSW = 0.001 · m_s · (50−10)² = m_s · 1.6 por gramo   ← coincide con el empírico
      "1.66 de SW por 1 g de cuerda" (TW forum) ✓
ΔTW ≈ 0.9 por set (las cruzadas se distribuyen en ancho, r medio ~7 cm)
```

**Pesos por set (tabla por defecto para la app):**

| Tipo | Calibre | Masa set | ΔSW aprox | ΔBalance* |
|---|---|---|---|---|
| Sintética | 1.25 (17) | **13 g** | +21 | +8 mm |
| Sintética | 1.30 (16) | **14 g** | +22 | +8 mm |
| Multifilamento | 1.30 | **15-16 g** | +24 | +9 mm |
| **Poliéster** | 1.25 (17) | **17-18 g** | +29 | +10 mm |
| Poliéster | 1.30 (16) | **18 g** | +29 | +10 mm |
| Natural gut | 1.30 | **14 g** | +22 | +8 mm |
| Híbrido (poly+gut) | — | **15 g** | +24 | +9 mm |
| **Patrón 18x20** | vs 16x19 | **+1.5-3 g** extra | +3-5 SW | +1 mm |

*Con base 300 g @ 32 cm. Encordado típico: **+18 g, SW +29, balance +10 mm**.
(18 g confirmado el 04/12/2026 por la ficha TW: `318 − 300 = 18`, y por
ingeniería inversa sobre la Ezone medida — ver `09-MATRICES-EZONE.md` §1.0.)

**Verificación cruzada:** Ezone sin encordar **302,6 g / 318 mm / SW 284,5**
(medido) → con 18 g de cuerda a x = 50 → **320,6 g / 328,2 mm / SW 313,3**, y
montada completa **329,6 g / 325,2 mm / SW 316,0** (medido 320,5) →
**cuadra con las fichas publicadas de TW** ✓ (ver `09` §1.0).

### 8.2 Tensión (NO cambia masa — cambia comportamiento)
| Tensión | Potencia | Punto dulce | Control | Comodidad |
|---|---|---|---|---|
| Baja (19-21 kg) | ↑ trampolín | **↑ grande** | ↓ | ↑ |
| Media (22-24 kg) | media | media | media | media |
| Alta (25-26 kg) | ↓ | **↓ pequeño** | ↑ | ↓ |

- Poliéster suele bajarse 1-2 kg respecto al recomendado.
- La cuerda **pierde ~15% de tensión** al poco uso (gut 15%, nylon 21%, poly 41% —
  el poly pierde MUCHO más → "las cuerdas se mueren" y el punto dulce percibido cambia).
- Rigidez dinámica medida (lb para 1 plg de elongación): **gut 93, nylon 158, poly 201**.

### 8.3 Patrón de encordado
| | 16x19 (abierto) | 18x20 (cerrado) |
|---|---|---|
| Spin | ↑ (cuerdas se mueven y devuelven) | ↓ |
| Potencia | ↑ fácil | ↓ (más control) |
| Ángulo de salida | Alto | Bajo, plano |
| Punto dulce percibido | **Más grande** (más pocketing) | Más pequeño pero respuesta más uniforma |
| Masa del set | ~15-16 g | +1.5-3 g más |
| Durabilidad cuerdas | Menor | Mayor |
| Consistencia | Menor (cuerdas se mueven) | Mayor |

---

## 9. Longitud de la raqueta

- Estándar: **27 in (68.58 cm)**. Extendidas: 27.25 / 27.5 / 28 in (límite legal 29).
- El eje SW sigue a **10 cm del culatín** (la mano no se mueve): toda la longitud extra
  va del lado de la cabeza → **balance y SW suben** con la longitud.
- A misma velocidad angular, la punta de una de 27.5" va **+1.9% más rápida** que una de
  27" (`ω·L`): más alcance, más leverage en el saque, menos maniobrabilidad.
- SW≈ escala con `m·d²`: una extendida con la misma distribución gana SW "de gratis"
  (típicamente +10-15 SW entre 27 y 27.5 a igualdad de todo lo demás).
- **La app debe** permitir entrada de longitud pero NO reescalar nada automáticamente:
  el usuario da sus specs medidas; la longitud solo afecta al dibujo SVG y a los
  rangos de posición (x máximo = longitud).

---

## 10. Efecto del overgrip y antivibrador (por defecto)

### Overgrip
- Masa: **5-7 g** por unidad. Yonex Super Grap / Wet Super Grap (AC102EX): tira completa
  **6 g**, efectiva aplicada **4-5 g** (según solape). Default app: **5.5 g** (rango 4-7).
- Posición: centro del envoltorio ≈ **10 cm** del culatín (justo sobre el eje SW).
- Efecto: balance **−3 a −4 mm** (−1 punto HL), **ΔSW ≈ 0** (¡está en el eje!),
  TW 0. Sensación: más HL, más maniobrabilidad.
- 2 overgrips (Djokovic): doble efecto (~−7 mm, ~11 g).
- **Nota para la app:** quitar el grip de recambio original (−10 a −15 g) y poner cuero
  (+5-8 g netos) es OTRA palanca de balance; por defecto no lo modelamos salvo que el
  usuario lo pida.

### Antivibrador
- Masa: **2.5-4.5 g** (típico 3 g). Wilson Pro Feel 2.9, Babolat Custom Damp 3.1,
  Head Smartsorb 2.6, Gamma Shockbuster 4.2, TennisCompanion 4.5. Default: **3 g**.
- Posición: fondo del cordaje ≈ **40 cm** del culatín, r≈0 (entre las dos cuerdas centrales).
- Efecto: balance +0.7 mm, **ΔSW ≈ +2 a +3** (`0.003·30²`), **ΔTW ≈ 0**.
- **NO cambia el punto dulce ni reduce la vibración del marco que llega al brazo**
  (Li et al. 2004). Cambia el **sonido** y la vibración de las **cuerdas** (lo que el
  oído interpreta como "más suave"). La app debe decir esto claramente: es un componente
  de **sensación percibida**, no de física del punto dulce.

---

## 11. Checklist de validación de entrada (para la app)

- `0 < h ≤ L` (balance dentro de la longitud)
- `M > 0`, masas de componentes ≥ 0
- SW base ≥ 0; si se desconoce → calcular solo Δ (como hace TWU)
- TW base opcional → si falta, mostrar solo ΔTW
- Unidades explícitas por campo (mejor que autodetección de TWU)
- El peso final debe ser ≥ peso inicial (regla TWU) → advertencia, no bloqueo

---

*Fuentes: TWU (worksheet + swingweight_calc + customizer, verificados con Playwright),
Matcheur (twistweight/recoilweight/sweet-spot/MGR-I), TennCom, Tier Zero, ImpactingTennis,
thetennisindex (pesos de cuerda), padel.how (Wet Super Grap), TennisCompanion/Gamma/Wilson
(antivibradores), Brody/Cross/Hennig/Li/Choppin/Ikenaga (punto dulce).*
