# 🧲 Cinta de plomo y tungsteno — mercado, densidades y guía de "tamaño"
## Datos reales para guiar al usuario sobre CUÁNTA cinta necesita y de CUÁNTO

> Fuentes: TW / TW Europe, TennisOne, Gamma Sports, RacquetPoint, Pickleball Effect,
> RPMPB, thetennisindex, tennisgearguide. Todos los números verificados con nuestras
> fórmulas (01-FORMULAS.md) donde fue posible.

---

## 1. Densidades de materiales (base física)

| Material | Densidad | Relación | Nota |
|---|---|---|---|
| **Plomo (Pb)** | **11,34 g/cm³** | 1,00× | Estándar histórico del tenis |
| **Tungsteno (W)** | **19,25 g/cm³** | **1,70×** | Alternativa libre de plomo |
| Cinta adhesiva genérica | — | — | El adhesivo/soporte añade ~10-15% de masa real |

**Implicación práctica:** para el MISMO gramo, el tungsteno ocupa **~59% de la
longitud** que el plomo → cinta más discreta, menos probable que se note al roce
o golpear el suelo. Misma longitud → **+70% de masa** con tungsteno.

---

## 2. Tabla de mercado: anchos y masa por longitud

### 2.1 Cinta de PLIMO
| Ancho | Masa/inch | Masa/cm | Masa/25 cm | Fuentes |
|---|---|---|---|---|
| **1/2" (12,7 mm)** — estándar | **0,50 g/in** | 0,197 g/cm | 4,9 g | TW Europe ("1 inch = 1/2 gram"), TennisOne |
| **1/4" (6,35 mm)** — fina | **0,25 g/in** | 0,098 g/cm | 2,4 g | Gamma Sports (0.25 g/in), thetennisindex (~1 g / 4 in) |

- Rollo continuo autoadhesivo (Gamma: 36 yardas = 32,9 m).
- TW Europe receta: *"4 tiras de 2,5 g cada una → 5 pulgadas de cinta 1/2""* ✓
  (2,5 g = 5 in × 0,5 g/in ✓ coherente).

### 2.2 Cinta de TUNGSTENO
| Producto | Ancho | Masa/inch | Masa/cm | Presentación |
|---|---|---|---|---|
| **TW Tungsten Tape** (Tennis Warehouse) | ~1/4" (típico) | **0,35 g/in** (2,8 g / 8 in) | 0,138 g/cm | Tiras pre-cortadas de **8 in (20,3 cm) = 2,8 g** |
| RacquetPoint Tungsten Roll | 1/2" (12,7 mm) | **1,00 g/in** | 0,394 g/cm | Rollo de 60 in (152 cm) = 60 g |
| Pickleball Effect / genéricos | 1/2" | **1,00 g/in** | 0,394 g/cm | Rollos 60-80 in |

- Nota: el tungsteno comercial "1 g/in" (1/2") es **2× el plomo 1/2"** — coherente
  con la densidad (1,7×) más el mayor espesor del laminado.
- **1 tira TW = 2,8 g** es la unidad natural de las recetas (ver 02-GUIA-TRUCOS-TW).

### 2.3 Resumen para la app (valores por defecto del catálogo)
```
PL100 = { material: plomo,   ancho: 12.7mm, gPorCm: 0.197, gPorIn: 0.50 }
PL050 = { material: plomo,   ancho: 6.35mm, gPorCm: 0.098, gPorIn: 0.25 }
WT050 = { material: tungsteno, ancho: 12.7mm, gPorCm: 0.394, gPorIn: 1.00 }
WTSTR = { material: tungsteno, ancho: ~6mm,  gPorCm: 0.138, gPorIn: 0.35, unidad: "tira 8in = 2.8g" }
```

---

## 3. 🎯 Guía de "tamaño": ¿cuánta cinta necesito?

### 3.1 Paso 1 — El usuario elige QUÉ objetivo (mapa objetivo → zona)
| Objetivo del usuario | Zona (reloj) | Qué gana | Coste |
|---|---|---|---|
| Más potencia / subir punto dulce | **12 (punta)** | SW máximo, punto dulce sube ~1 cm | Menos maniobrabilidad |
| Equilibrio potencia+estabilidad ⭐ | **10 y 2** | SW + algo de TW | — (lo que más recomienda TWU) |
| Anti-torsión / bola pesada | **3 y 9** | TW máximo, punto dulce se **ancha** | Menos "látigo" |
| Peso sin cambiar balance | **Garganta** | Masa, SW ligero | — |
| Más maniobrable (HL) | **Mango / base del puño** | −balance, más fácil de mover | Menos estabilidad |
| Polarizar (látigo, spin) | **Punta + base del puño** | MGR/I baja | Sensación extrema si exagera |

### 3.2 Paso 2 — Conversión objetivo → gramos → longitud de cinta

**Fórmulas (raqueta 27", según 01-FORMULAS §5):**
```
m_necesario(g) = ΔSW_objetivo / (ΔSW por gramo en la zona)
longitud_cm   = m / gPorCm        (según material y ancho elegidos)
longitud_in   = m / gPorIn
```

**Tabla rápida — ¿cuánta cinta para +X de SW? (en la PUNTA, 12 en punto):**

| SW objetivo | Gramos necesarios | Plomo 1/2" | Plomo 1/4" | Tungsteno 1 g/in | Tiras TW (2,8 g) |
|---|---|---|---|---|---|
| +3 | ~1,0 g | 2 in / 5 cm | 4 in / 10 cm | 1 in / 2,5 cm | 0,36 tira |
| +5 | ~1,6 g | 3,2 in / 8 cm | 6,4 in / 16 cm | 1,6 in / 4 cm | 0,6 tira |
| +7 | ~2,3 g | 4,6 in / 12 cm | 9,2 in / 23 cm | 2,3 in / 6 cm | 0,8 tira |
| +10 | ~3,2 g | 6,4 in / 16 cm | 12,8 in / 32 cm | 3,2 in / 8 cm | **1,15 tiras** |
| +15 | ~4,8 g | 9,6 in / 24 cm | 19,2 in / 48 cm | 4,8 in / 12 cm | 1,7 tiras |

**En 3 y 9 (para TW — 2 g/lado):**

| ΔTW objetivo | Gramos totales | Reparto | Plomo 1/2" | Tungsteno |
|---|---|---|---|---|
| +0,3 | 1,8 g | 0,9 g/lado | 3,6 in totales | 1,8 in |
| +0,5 | 3,0 g | 1,5 g/lado | 6 in totales | 3 in |
| +0,7 | 4,2 g | 2,1 g/lado | 8,4 in totales | 4,2 in |
| +1,0 | 6,0 g | 3,0 g/lado | 12 in totales | 6 in |

> Nota: en 3/9, `ΔTW = m·r²` con r≈13 cm → 1 g/lado ≈ +0,34 TW; y en punta
> `ΔSW = m·d²` con d≈56 cm → 1 g ≈ +3,1 SW. Todo verificado en 01-FORMULAS.

### 3.3 Paso 3 — Regla del "tamaño sensible" (cuándo PARAR)
Umbral de percepción (TennCom / TW, verificado en 02-GUIA §3.4):

| Masa añadida | Percepción | Recomendación para el usuario |
|---|---|---|
| **1 g** | Notable solo para él/ella | Probar esto PRIMERO |
| **3 g** | Evidente para casi todos | Cambio "de verdad" — recomendado |
| **6 g** | Lo nota TODO el mundo | Máximo sensato en una sola sesión |
| **> 8 g** | Drástico | ⚠️ Aviso: "estás cambiando de raqueta, no de ajuste" |

**Límites duros de la app (avisos, no bloqueos):**
- Cinta seguida en la punta: **máx 3 in** (regla TW) → si pide más, sugerir partir
  en dos trozos simétricos.
- Simetría obligatoria en 10/2 y 3/9 (avisar si 10 ≠ 2).
- Raqueta ya HH + plomo en punta → **advertencia TW** ("necesitas contrapeso en mango").
- **El SW no se puede reducir** después (regla TW) → avisar antes de aplicar.

### 3.4 Paso 4 — Selector de material (recomendación al usuario)
| Situación | Recomendación |
|---|---|
| Primera vez / probar poco a poco | **Plomo 1/2"** — barato, se corta fácil, 0,5 g/in |
| Ajuste fino (< 1 g por zona) | **Plomo 1/4"** — 0,25 g/in, más control de corte |
| Máximo efecto con mínima longitud / look discreto | **Tungsteno 1 g/in** — 2× plomo por pulgada |
| Recetas rápidas (tipo TW) | **Tiras TW de 2,8 g** — unidad natural |
| Preocupación por plomo (toxicidad) | Tungsteno (libre de plomo) — argumento de venta |

**Kit recomendado a sugerir en la app:** 1 rollo plomo 1/2" + 1 rollo tungsteno
1 g/in + cinta doble cara (reutilizar) — cubre cualquier receta del catálogo.

---

## 4. Verificación cruzada con recetas TW (02-GUIA)

| Receta TW | Masa | Cinta real según tabla | ΔSW calculado | TW publica | ¿Cuadra? |
|---|---|---|---|---|---|
| A: potencia (12) | 2,8 g | 5,6 in de plomo 1/2" | +8,8…+9,3 | +10 | ✓ |
| B: estabilidad (10/2) | 2,8 g | 5,6 in repartidos (1,4 in × 4) | +7,6 | +7-8 | ✓✓ |
| C: punto dulce (3/9) | 5,6 g | 11,2 in repartidos (5,6 in × 2) | +10,8 | +10-12 | ✓✓ |
| D: SW ligero (punta) | 1,7 g | 3,4 in | +5,3 | +5-7 | ✓ |

---

## 5. Datos de texto para la app (tooltips / consejero)

- **"¿Cuánta cinta me compro?"** → "Para empezar, 1 tira de tungsteno (2,8 g) o
  5 pulgadas de plomo 1/2" (2,5 g) es el cambio clásico: se nota sin asustar."
- **"¿Plomo o tungsteno?"** → "El tungsteno pesa 1,7× más por centímetro: hace lo
  mismo en la mitad de longitud. Es más discreto y no lleva plomo. El plomo es más
  barato y más fácil de cortar."
- **"¿Y si me paso?"** → "El plomo se puede quitar (reversible), pero el swingweight
  que ganes en punta ya no baja: solo puedes compensarlo con masa en el mango."
- **"¿Dónde lo pego?"** → "Siempre en el INTERIOR del aro, pegado a los grommets.
  Nunca debajo del protector de golpes (eso obligaría a cortar las cuerdas)."
- Unidad narrativa: el usuario piensa en **pulgadas y tiras**, la app calcula en
  gramos — mostrar AMBOS siempre ("3,2 g ≈ 6,4 in de plomo 1/2"").

---

*Ver también: 01-FORMULAS.md (§5 matriz de efectos), 02-GUIA-TRUCOS-TW.md (recetas),*
*03-MARCA-INTERFAZ-UI.md (UI).*
