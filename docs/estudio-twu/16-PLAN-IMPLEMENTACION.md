# 📋 Plan de implementación — de lo más fácil a lo más difícil

> **Objetivo:** empezar SIEMPRE por lo más directo, para tener cosas funcionando
> y validadas (Playwright + Vitest) antes de encarar lo complejo.
> Fuente: `06-REQUISITOS-DECISIONES.md` §2 (MVP + C1-C5 + iteración 2 + D25-D28).
> Actualizado: 04/12/2026.
>
> 👉 **La respuesta corta está en §8: las vistas del menú, de fácil a difícil.**

---

## 0. Leyenda

| Marca | Significado |
|---|---|
| ✅ | Hecho y verificado (CI verde) |
| ⭐ | Fácil — TS/CSS puro, sin dependencias nuevas, sin SVG |
| ⭐⭐ | Medio — toca el SVG, el store o la UI en varios sitios |
| ⭐⭐⭐ | Difícil — algoritmo, inversa o interacción compleja |
| ⭐⭐⭐⭐ | Muy difícil — APIs de dispositivo, overlays o UX novedosa |

**Criterio de orden:** primero lo que **desbloquea** lo demás (motor → SVG →
flujos), y dentro de cada nivel lo que se puede **probar y enseñar** el mismo día.

---

## 1. ✅ Ya hecho (no tocar, solo mantener en verde)

| # | Pieza | Estado |
|---|---|---|
| 1 | **Motor físico** `services/physics/` — balance, ΔSW, ΔTW, MGR/I, RW, punto dulce | ✅ 40 tests Vitest |
| 2 | **Shell**: router lazy, cabecera, burger+cajón, pie, 404 | ✅ |
| 3 | **i18n es/en** + **temas** claro/oscuro + **unidades** (base) | ✅ |
| 4 | **Tokens `--sl-*`** con la paleta real de joseluisgs.dev | ✅ |
| 5 | **Sección Física** — 13 fórmulas KaTeX, 2 columnas, sin scroll, impresión | ✅ |
| 6 | **Acerca de** (avatar local, bio, enlaces, redes) · **Ajustes** | ✅ |
| 7 | **CI**: lint · format · typecheck · vitest · build | ✅ |
| 8 | **Playwright 8 dispositivos** + E1/E7/E8/E9/E10/Física | ✅ 85 passed |
| 9 | **GitFlow** (feature → dev → main con tag) + agente `git-flow` | ✅ |

---

## 2. ⭐ FÁCIL — empezar aquí (1-2 h cada uno, sin dependencias)

| # | Feature | Fuente | Qué hay que hacer | Por qué es fácil |
|---|---|---|---|---|
| **F1** | **Advertencias (D21)** | `10` §2 | Vista con el texto bilingüe ya escrito + aviso modal de **primera visita** (1 sola vez) | El contenido ya está redactado; solo HTML + `localStorage` |
| **F2** | **Comprobador ITF (C4)** | `06` C4 | Tabla de constantes (≤73,7 cm · ≤31,7 cm · ≤39,4×29,2 cm) + 3 comparaciones + veredicto legal | Lógica pura → **Vitest** de primeras |
| **F3** | **Export / import JSON (C5)** | `06` C5 | `JSON.stringify` → `Blob` → descarga; lectura con `<input type=file>` + validación de esquema | Sin dependencias; ya existe `services/storage/local.ts` |
| **F4** | **Unidades imperiales en vivo** | `03` §4.2 | Factor desde `units.ts` + `Intl.NumberFormat` en cada número mostrado | Los factores ya están testados |
| **F5** | **Estados vacío / carga / error** | `08` §4.4 | Diseñarlos de verdad (no son huecos grises) | Solo CSS + Vue, sube el listón de D24 barato |
| **F6** | **PWA: manifest + iconos** | `05` | Rasterizar `public/favicon.svg` a 16/32/180/192/512 + maskable, `vite-plugin-pwa`, theme-color | Script Node + config |
| **F7** | **Enlace compartible** | `15` | `lz-string` (ya instalado) → config en el hash de la URL | 1 dependencia ya presente |
| **F8** | **Glosario interactivo** | `02` | Tooltip/`<abbr>` con la definición al tocar cada término | Contenido en los docs |

---

## 3. ⭐⭐ MEDIO — el corazón visual (medio día cada uno)

| # | Feature | Fuente | Dependencia | Nota |
|---|---|---|---|---|
| **M1** | **SVG de la raqueta con capas** | `06` §2.3 | — | **Es el desbloqueador**: marco, cordaje, zonas de reloj, punto dulce, centro de masas, eje SW |
| **M2** | **Flujo directo** | `06` §2.4 | M1 | Specs base (Ezone 300 g) + componentes → **Δ en vivo** |
| **M3** | **Export PNG** | `06` §2.7 | M1 | Serializar el SVG → `canvas` → PNG |
| **M4** | **Ciclo de encordado (C3)** | `06` C3 | F2 (poca) | Fecha + horas → tensión efectiva: poly −41 %, nylon −21 %, gut −15 % |
| **M5** | **Aprendizaje (D26)** | `14` §2 + §2.1 | — | Fichas por parámetro; **el texto ya está escrito**, incluidas las 4 observaciones de Cross |
| **M6** | **Tutoriales: aviso de primera visita** | `D25` | F1 | El modal simple; el coach-mark va en T4 |
| **M7** | **Ficha imprimible** | `06` §2.3 | M2 | Generalizar el `@media print` que ya tiene Física |

---

## 4. ⭐⭐⭐ DIFÍCIL — algoritmo e inversa

| # | Feature | Fuente | Por qué es difícil |
|---|---|---|---|
| **D1** | **Flujo inverso** | `06` §2.5 | Inversa del motor: resolver para varias incógnitas, rangos y **múltiples soluciones** ordenadas |
| **D2** | **Consejero por reglas** | `06` §2.6 + `02` §4.2 | Mapeo síntoma → receta con pros/contras; evitar recomendaciones contradictorias |
| **D3** | **Matching de set (C1)** | `06` C1 | Referencia = la más pesada, masa solo se añade; igualar peso→balance→SW con tolerancias ±1 g / ±1-2 mm / ±3-5 SW + tabla de desviaciones + receta |
| **D4** | **Bitácora con deshacer (C2)** | `06` C2 | Versiones A/B/C, undo/redo, notas por sesión, persistencia |
| **D5** | **Laboratorio visual (D27)** | `14` §3 | Palanca, mesa de trabajo (drag), taller del punto dulce: **arrastrar en el SVG** con `pointer` y Δ animado |

---

## 5. ⭐⭐⭐⭐ MUY DIFÍCIL — al final, con lo demás ya verde

| # | Feature | Fuente | Por qué |
|---|---|---|---|
| **V1** | **Tutoriales coach-mark (D25)** | `14` §1 | Spotlight por sección, pasos, persistencia, foco, 8 dispositivos |
| **V2** | **Péndulo con el móvil** | `D28` | `DeviceMotion` + permisos + calibración + ruido real |
| **V3** | **Simulador de golpe descentrado** | `06` §2.3 | Modelo Cross & Lindsey 2019 (rebote 0,4 centro → 0,1-0,2 borde) |
| **V4** | **Perfil del jugador** | `06` §2.3 | Sesgar el consejero por nivel/brazo/estilo sin perder trazabilidad |
| **V5** | **Las 10 ideas (D28)** | `14` §4 | Traductor de sensaciones, duelo A/B ciego, ruta del novato, QR del setup… |

---

## 6. Orden de ejecución recomendado

```
FASE A — cierre del MVP (todo ⭐, días 1-3)
  F1 Advertencias → F2 ITF → F3 JSON → F4 unidades → F5 estados → F6 PWA → F7 enlace → F8 glosario

FASE B — el corazón (⭐⭐, días 4-7)
  M1 SVG raqueta  →  M2 flujo directo  →  M3 export PNG
                  ↘ M5 Aprendizaje (paralelo, el texto ya existe)
  M4 encordado · M6 primera visita · M7 impresión

FASE C — inteligencia (⭐⭐⭐, días 8-12)
  D1 inverso → D2 consejero → D3 matching → D4 bitácora → D5 laboratorio visual

FASE D — remate (⭐⭐⭐⭐, solo con A-D verdes)
  V1 coach-mark → V2-V5 iteración 2 / frikis
```

> **Regla:** cada elemento se cierra con su **Vitest** (si es lógica) y su
> **test E2E en los 8 dispositivos** antes de pasar al siguiente. Nada avanza
> con CI rojo.

---

## 7. Fuera de alcance (recordatorio, `06` §2.4)

Catálogo amplio de raquetas · chat IA · más idiomas · cuentas/nube ·
notificaciones push de servidor.

---

## 7.1 ⏳ Pendientes del autor (08/12/2026)

Apuntado tal cual lo pidió el autor. **Menú y tarjetas ya fusionados** en esta
sesión (una sola entrada «Personalización» con pestañas directa/inversa; la
ruta `/inversa` redirige conservando `?d=`). Lo que queda:

| # | Pendiente | Detalle |
|---|---|---|
| **P1** | **Fusión real de los flujos** | ~~Menú y tarjetas ya fusionados~~ ✅ (entrada única «Personalización» con pestañas directa/inversa; `/inversa` redirige conservando `?d=`). Falta unir el flujo directo (specs → componentes → Δ) y el inverso (objetivo → receta de masas/posiciones) en una sola máquina de estado compartida: mismos datos de entrada, dos salidas. |
| **P2** | **Sección «Experimentación»** | ~~Hecho 08/12/2026: vista con dos pestañas — **pesos** (el usuario elige masa y posición con un slider, añade todos los pesos que quiera y ve el informe de la raqueta resultante en vivo) y **consejos** (se le pregunta qué desea y se le dan recetas con su efecto y su cuidado), con entrada en el menú justo detrás de Análisis y tarjeta propia en el home.~~ ✅ |
| **P3** | ~~Conceptos de Análisis~~ | ~~Decidir los 12 conceptos.~~ **Resuelto 08/12/2026**: el autor aprobó la lista 2 completa — A Δ por componente, B ΔBalance por gramo y zona, C reparto aro↔mango, D **momento sobre el asa (I_butto)** como lectura junto al MGR/I del que nace, E veredicto frente a la banda típica y F sensación cualitativa — todo implementado en `ModelInsights.vue` + lecturas del informe. Quedan **sin implementar** por falta de modelo: plow through / velocidad de salida, power potential (COR) e hitting weight (doc 20 §6/§7). |
| **P4** | **Balance parametrizable** | ~~Resuelto 08/12/2026~~ ✅. Configuración gana el modo **Balance**: `distancia` / `puntos` / `ambos` (por defecto **ambos** → «32,0 cm · 7,2 pts HL»). Se aplica a todas las vistas (informe, diagrama, laboratorios) **y a la entrada de datos** (el formulario escribe en cm o en puntos según el modo; la validación sigue en mm internamente y los mensajes de rango se traducen a la unidad de entrada). **Convención TWU** (fuente: `twu.tennis-warehouse.com/learning_center/wtbalswt.php` y `theperfectracket.com`): 1 punto = 1/8 de pulgada (3,175 mm) respecto al **centro geométrico** (L/2), con sufijo **HL/HH explícito según el signo** — nunca se fuerza todo a HL ni todo a HH, porque hay raquetas head-heavy de verdad. |

---

## 8. 🎯 Las vistas del MENÚ — de más fácil a más difícil (por dónde empezar)

Son las 10 opciones del menú + Inicio. **4 ya están hechas**; este es el orden
en que construiría las 7 que faltan, de lo más directo a lo más duro.

| # | Vista del menú | Estado | Dificultad | Qué necesita | Por qué este puesto |
|---|---|---|---|---|---|
| **1** | **Advertencias** | 🕓 placeholder | ⭐ **Fácil** | El texto ES/EN **ya está redactado** en `10` §2 | Es maquetar una página de texto + el aviso de primera visita. Nada de física ni de estado |
| **2** | **Aprendizaje** | 🕓 placeholder | ⭐ **Fácil / ⭐⭐** | Las fichas **ya están escritas** en `14` §2 y §2.1 (incluidas las 4 observaciones de Cross) | Contenido listo; solo maquetar y añadir los sliders pequeños |
| **3** | **Flujo directo** | 🕓 placeholder | ⭐⭐ **Medio** | **Prerequisito: el SVG de la raqueta** (no es una vista del menú, es pieza compartida) + specs base 300 g | El resto de vistas dependen del SVG; aquí se empieza a *ver* la física |
| **4** | **Bitácora** | 🕓 placeholder | ⭐⭐ **Medio** | Store con versiones A/B/C + deshacer/rehacer + notas | Lógica de estado pura → se puede cubrir con **Vitest** sin tocar UI |
| **5** | **Consejero** | 🕓 placeholder | ⭐⭐⭐ **Difícil** | Tabla síntoma → receta de `02` §4.2 con pros/contras (`11`) | Muchas reglas y hay que evitar recomendaciones contradictorias |
| **6** | **Matching de set** | 🕓 placeholder | ⭐⭐⭐ **Difícil** | Algoritmo C1: referencia = la más pesada, masa solo se añade, igualar peso→balance→SW con tolerancias ±1 g / ±1-2 mm / ±3-5 SW | Requiere reparto iterativo + tabla de desviaciones + receta |
| **7** | **Flujo inverso** | 🕓 placeholder | ⭐⭐⭐⭐ **Muy difícil** | Inversa del motor: resolver para varias incógnitas y devolver **múltiples soluciones** ordenadas | La matemática más dura de toda la app |

### ✅ Ya construidas (4 de 11)

| Vista | Qué tiene |
|---|---|
| **Inicio** | hero, tarjetas, footer, i18n, temas |
| **Física** | 13 fórmulas KaTeX, 2 columnas, sin scroll, impresión |
| **Ajustes** | tema, idioma, unidades |
| **Acerca de** | avatar local, bio, enlaces, redes, créditos |

> **Conclusión:** empezar por **Advertencias** y **Aprendizaje** — son las dos
> únicas que se pueden cerrar en una tarde **sin tocar la física ni el SVG**,
> y las dos que más valor dan a un novato. Después, **SVG → Flujo directo**.
