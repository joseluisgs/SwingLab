# 21 · consejos de personalización: de dónde salen (11/12/2026)

Investigación para la pestaña **«Consejos»** de Experimentación: el autor
pidió **al menos 8 consejos** buscados en la web de tenis, presentados como
acordeón con la mini raqueta y su gráfico.

> **R-12**: esto es el único sitio donde se citan fuentes de terceros
> (junto a «Créditos y fuentes»). En la app **no hay ni una cita**: los
> textos de `experiment.tips.*` están escritos en nuestras palabras y solo
> recogen el criterio y las magnitudes de aquí abajo.

## fuentes consultadas

| fuente | qué se miró |
| --- | --- |
| Tennis Warehouse — guías de personalización (weight & balance, customize your racquet) | efecto de cada posición, cantidades de partida, ejemplos medidos (3 g a las 12 → +10 SW; 6 g a 3 y 9 → +10…12 SW) |
| USTA / TENNIS Magazine — «How and why should players apply lead tape» | el reloj como analogía, las cinco zonas (3-9, 2-10, 12, garganta, puño) y para qué sirve cada una |
| The Tennis Index — compendium de cinta de plomo | cifras por gramo y por posición (+3,2 a las 12 · +2,4 a 10-2 · +1,7 a 3-9 · +0,5 en garganta · +0,06 en el puño) y la regla de «empezar con poco» |
| Tennis Tension Lab — «12 o'clock or 3 and 9?» | 4 g repartidos: +13 SW en la punta frente a +6,4 en 3 y 9; «empezar por la queja» |
| TennCom — niveles de personalización | TW bajo para el jugador de efecto, TW alto para el plano |

## qué se usa en la app

- **las posiciones** (12, 10 y 2, 3 y 9, garganta, puño) → `CLOCK` de
  `services/experiment/recipes.ts`, que sale de la **geometría de nuestro
  dibujo** (aro desde 33 cm, ancho máximo en 51, punta en 67), no de una
  tabla ajena;
- **el efecto** de cada consejo → **calculado con nuestro motor**
  (`tipDeltas` en `services/experiment/tips.ts`): `deltaSw`, `deltaTwPair` y
  `computeBalanceCm` sobre la raqueta de referencia 300 g · 32,0 cm; la app
  pinta ΔSW, ΔTW y Δbalance, no cifras copiadas;
- **los textos** (`experiment.tips.*`, es/en) → nuestros, redactados con el
  criterio de las fuentes: qué busca cada posición y qué se paga a cambio.

## los diez consejos

| id | posición | masa | para qué |
| --- | --- | --- | --- |
| `side` | 3 y 9 | 4 g | twistweight / estabilidad lateral |
| `upper` | 10 y 2 | 4 g | potencia con menos SW y punto dulce más alto |
| `tip` | 12 | 3 g | el gramo que más SW sube (≈ +9,7) |
| `throat` | garganta | 5 g | masa sin mover el balance |
| `butt` | base del puño | 5 g | devolver el balance a la mano |
| `grip` | mango | 7 g | masa en la mano (puño de cuero, undergrip) |
| `small` | 12 | 2 g | método: empezar con poco y dar dos sesiones |
| `match` | garganta | 3 g | emparejar dos marcos |
| `gentle` | 3 y 9 | 2 g | estabilidad barata en SW |
| `hoop` | 12 + 10 y 2 | 2 g + 3 g | potencia repartida por todo el aro superior |
