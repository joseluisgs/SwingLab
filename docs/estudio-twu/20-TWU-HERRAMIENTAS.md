# 20 · TWU — Las 6 herramientas de Tennis Warehouse University

> **Para qué existe.** El autor pidió poder reproducir en el laboratorio los
> gráficos de TWU. Este documento recoge **las 6 herramientas**, sus fórmulas
> oficiales y sus conclusiones, para que el día que se monte el gráfico
> (tarea **L-1**) no haya que volver a leerlas.
>
> Complementa al doc **19 · Punto dulce — fuentes** (ahí está el detalle de
> Cross 1998, TennisHack, Yonex y Sports Engineering 2026).

---

## Índice

| # | Herramienta | URL | Qué responde |
|---|---|---|---|
| 1 | **Sweet Zone** | `contours.cgi` | ¿Dónde está la zona dulce y de qué tamaño? |
| 2 | **Power Potential** | `comparepower.cgi` | ¿Cuánta potencia “innata” tiene cada punto? |
| 3 | **Shot Speed** | `comparespeed.cgi` | ¿Dónde sale la bola más rápida? |
| 4 | **Racquet Contribution** | `racquetcontribution.cgi` | ¿Cuánto aporta la raqueta al golpe? |
| 5 | **Hittingweight** | `hittingwtrac.cgi` | ¿Cuánta masa “efectiva” recibe la bola? |
| 6 | **Plow-Through** | `plowthrough.cgi` | ¿Cuánta velocidad le queda a la raqueta? |

Las 5 últimas se enlazan entre sí (*See Also*) y comparten **la misma rejilla
de medida**: vertical **16, 19, 21, 23, 25 in** · horizontal **0, ±2, ±3 in**.

---

## 1 · Sweet Zone (`contours.cgi`) → doc 19 §8

Zonas donde la potencia supera un umbral (20/30/40/50 %).
**Siempre más largas que anchas** · el contacto típico está en **21-23 in**,
cerca del **zona del 30 %** · los contornos **emanan del punto de equilibrio**.

---

## 2 · Power Potential (`comparepower.cgi`) → doc 19 §10

```
impact speed  = ball speed + racquet speed
bounce speed  = power potential × impact speed
shot speed    = bounce speed + racquet speed
```

Depende del **peso local, la rigidez del marco y la del cordaje en cada
punto** → **se mide**, no se calcula. Datos medidos (columna central):

| in | cm | potencia |
|---:|---:|---:|
| 16 | 40,6 | **54,1 %** |
| 19 | 48,3 | **47,0 %** |
| 21 | 53,3 | **40,7 %** |
| 23 | 58,4 | **30,4 %** |
| 25 | 63,5 | **17,5 %** |

Y a los lados cae ~25 % respecto al centro (47 → 36,3 · 40,7 → 30,4 ·
30,4 → 22,6).

---

## 3 · Shot Speed (`comparespeed.cgi`)

**Hipótesis:** ambas raquetas a la misma velocidad de swing; bola y raqueta
paralelas al suelo y choque perpendicular al cordaje.

### Key Points

- La **posición de máxima velocidad** depende de la relación entre la bola y
  la raqueta:
  - relación **rápida** (raqueta veloz) → el punto **sube hacia la punta**.
  - relación **lenta** → el punto **baja hacia la garganta**.
- **Saque: máximo en 23-24 in** · **volea de puño: 16-17 in** ·
  **revés/derecha: 20-22 in** (el medio).
- **La velocidad cae mucho hacia los lados** en todos los golpes.

### Explicación — los dos ingredientes

1. **Power potential** (potencia innata): *«Points near the racquet's **center
   of mass** (the balance point, near the throat) have **greater** power
   potential than those near the tip — there is more “stuff” there to do the
   rebounding.»*
2. **Racquet speed**: de la base a la punta **aumenta** — cada punto describe
   un círculo distinto; la punta recorre más distancia lineal en el mismo
   tiempo → **va más rápido**.

> **«The Tradeoff»**: *hits near the tip* → **más velocidad, menos “cosa”**;
> *hits near the throat* → **más “cosa”, menos velocidad**.

→ Eso explica por qué el punto de máxima velocidad **no** es el punto más
potente: **son dos campos superpuestos** (velocidad × potencia).

---

## 4 · Racquet Contribution (`racquetcontribution.cgi`)

**Definición:** porcentaje de la velocidad del golpe que aporta la potencia
innata de la raqueta.

```
Power potential          = rebound speed / impact speed
Impact speed             = incident ball speed + impact location speed
Bounce speed             = power potential × impact speed
Shot speed               = impact location speed + location bounce speed
Racquet contribution     = location bounce speed / shot speed
```

### Key Points

- El *power potential* es **constante**; lo que varía es su **contribución**
  con la velocidad del swing y la de la bola.
- **A mayor relación bola/velocidad-del-punto → mayor contribución** de la
  raqueta.
- **Volea > golpe de fondo > saque**.
- **Disminuye de la garganta hacia la punta y hacia los bordes**.
- **Los golpeadores lentos sacan más partido de su raqueta** que los rápidos.
- *«Changes in swing speed, ball speed, and location make **bigger differences**
  in racquet contribution than changes in racquet.»*
- *«Power potential is determined primarily by **mass and mass distribution**.»*

---

## 5 · Hittingweight (`hittingwtrac.cgi`) ← **el que nos falta en F-1**

**Definición:** la **masa efectiva (en gramos)** que choca con la bola.

### Key Points

- **Máximo en el punto de equilibrio**, donde la masa efectiva **iguala el
  peso total** de la raqueta.
- **Disminuye al alejarse del equilibrio en cualquier dirección**.
- **Mínimo en los puntos más anchos de la raqueta y cerca de la punta**.
- *«**Hittingweight is the single most important contributor** to the inherent
  power of the racquet.»*
- **Regla de octava (rule of thumb):**

  | Sitio | Hittingweight |
  |---|---|
  | cerca de la **punta** | ≈ **1/3** del peso real |
  | **centro del cordaje** | ≈ **la mitad** |
  | **punto de equilibrio** | **el peso completo** |

### Analogía de las bolas de billar

La bola de tenis (57 g) choca con una «bola de billar» del peso efectivo de
ese punto. Si en la punta el hittingweight fuera igual al de la bola, con
raqueta quieta **la bola pararía y la raqueta saldría disparada**.

### Por qué se “aligera” el punto

Al golpear, la raqueta **retrocede y rota** en torno a dos ejes que pasan por
el punto de equilibrio. Cuanto más lejos estés del equilibrio, **más rápido
gira** → el punto se comporta **más ligero** (acelera más).

- **Más SW** → menos rotación sobre el eje transversal.
- **Más TW** → menos torsión sobre el eje longitudinal.
- **El hittingweight se deriva del SW y del TW** → es la forma más intuitiva
  de leerlos juntos.

---

## 6 · Plow-Through (`plowthrough.cgi`)

**Definición:** porcentaje de la velocidad de la raqueta en el punto de
impacto que **le queda justo después** del choque.

### Key Points

- **Menor número** → más velocidad perdida → **mayor desaceleración** durante
  los **5 ms** del impacto (más sacudida).
- **Mayor número** → la raqueta **«atraviesa»** la bola sin frenar tanto.
- **Número negativo** → ese punto acaba yendo **hacia atrás** un instante
  (por torsión/rebote/rotación), no solo más lento.
- **Más peso** → sube el plow-through y baja la velocidad perdida (**menos
  shock**).
- **Más velocidad de swing** → sube el plow-through **pero también** sube la
  velocidad perdida (**más shock**).
- **Disminuye de la garganta hacia la punta y hacia los bordes.**
- *«Quantifies what your **arm** might be feeling during impact.»*

### El bloque completo de fórmulas de TWU (uno de los sitios donde están todas juntas)

```
Power potential          = 100 × (rebound speed / impact speed)
Impact speed             = incident ball speed + impact location speed
Bounce speed             = power potential × impact speed
Shot speed               = impact location speed + location bounce speed
Racquet contribution     = 100 × (location bounce speed / shot speed)
Plow-through             = 100 × (post-collision location speed / incident location speed)
```

**Método:** conservación del momento, usando como masa de la raqueta el
**hittingweight** del punto, y asumiendo que el jugador **no acelera** la
raqueta durante los 5 ms del impacto.

---

## 7 · Qué implica para nuestro código (tarea **F-1**)

| Fórmula de TWU | ¿La tenemos en `src/services/physics/`? |
|---|---|
| Power potential (rebote/llegada) | ❌ **no** |
| Shot speed / bounce speed | ❌ **no** |
| Racquet contribution | ❌ **no** |
| **Hittingweight** (masa efectiva, derivada de SW y TW) | ❌ **no** |
| **Plow-through** (conservación del momento) | ❌ **no** |
| ΔSW, ΔTW, balance, MGR/I, RW, péndulo, CoP, nodo | ✅ sí |

→ **5 familias de fórmulas nuevas** disponibles si algún día se quiere un
experimento de potencia. Ninguna es urgente: todas dependen de **medidas**
(velocidad de bola) o de parámetros que aún no modelamos (rigidez del marco,
tensión del cordaje).

**Sí hay una que conviene añadir y es barata:**
`hittingweight ≈ 1/3 (punta) · 1/2 (centro) · 1 (equilibrio)` — es una regla
de tres proporciones sobre **masa, SW y TW**, que ya tenemos calculados.
