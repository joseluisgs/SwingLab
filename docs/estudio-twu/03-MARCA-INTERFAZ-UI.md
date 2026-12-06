# 🎨 Marca, idiomas, temas y experiencia visual
## Requisitos de UI/UX para *SwingLab*

> # 🚫 NO NEGOCIABLE — DISEÑO ESPETACULAR
> **Diseño moderno, animaciones y presentación de la información INCREÍBLES**
> es requisito duro de primera línea, igual que la física o los tests. No es
> «bonito si cabe»: es lo que hace que la app se sienta profesional. Nada se
> aprueba si no se ve y se siente espectacular en TODOS los dispositivos.
> Ver §6 (coreografía), `08-TESTING` §4.4 (checklist de calidad visual) y D24.

> Fuente de la identidad: **https://joseluisgs.dev** (VuePress Theme Hope, Vue 3).
> Paleta extraída literalmente de `/assets/style-CjNiKtrj.css` de esa web — la app
> debe ser un "hermano visual" de tu web personal.

---

## 1. Identidad

| Elemento | Valor |
|---|---|
| Nombre (producto/app) | **SwingLab** |
| Nombre corto (icono/manifest) | **SL** (monograma con silueta de raqueta) |
| Repo / directorio | `joseluisgs/SwingLab` (directorio local: `PersonalizaTusRaquetas`, no renombrable en caliente) |
| Idioma por defecto | **es-ES** (España) |
| Segundo idioma | **en** (US/UK) |
| Unidad por defecto | **Métrico** (g, cm, kg·cm²) con imperial opcional (oz, in, lb) |
| Tema | Claro + Oscuro, con persistencia y respeto a `prefers-color-scheme` |
| Fuente principal | **Ubuntu** (Google Fonts, pesos 300/400/500/700 + itálica) |
| Fuente mono | `Ubuntu Mono`, `consolas`, `monaco` (números y specs) |

---

## 2. Paleta de colores (exacta de joseluisgs.dev)

### 2.1 Tokens base — modo CLARO
```css
--sl-bg:          #fff;        /* fondo principal */
--sl-bg-alt:      #f6f6f7;     /* fondo alterno (paneles) */
--sl-bg-elv:      #fff;        /* elevaciones / tarjetas */
--sl-bg-soft:     #ffffffe6;   /* superficies suaves */
--sl-text:        #3c3c43;     /* texto principal */
--sl-text-mute:   #3c3c43c7;   /* texto secundario */
--sl-text-subtle: #3c3c438f;   /* texto terciario / hints */
--sl-border:      #c2c2c4;
--sl-border-hard: #b8b8ba;
--sl-divider:     #e2e2e3;
--sl-shadow:      #00000026;
--sl-control:     #8e96aa1a;   /* inputs */
--sl-control-hover:#8e96aa29;
```

### 2.2 Tokens base — modo OSCURO
```css
--sl-bg:          #1b1b1f;
--sl-bg-alt:      #161618;
--sl-bg-elv:      #202127;
--sl-bg-soft:     #1b1b1fe6;
--sl-text:        #ebebf5db;
--sl-text-mute:   #ebebf59a;
--sl-text-subtle: #ebebf560;
--sl-border:      #3c3f44;
--sl-border-hard: #45484e;
--sl-divider:     #2e2e32;
--sl-shadow:      #0000004d;
--sl-control:     #6575851f;
--sl-control-hover:#6575852e;
```

### 2.3 Acento (azul de marca)
| Token | Claro | Oscuro |
|---|---|---|
| `--sl-accent` (texto/enlaces) | `#253c8d` | `#4967cf` |
| `--sl-accent-bg` (botones) | `#304db6` | `#3252c0` |
| `--sl-accent-hover` | `#3556ca` | `#304db6` |
| `--sl-accent-soft` (fondos tintados) | `#1438b824` | `#1438b829` |
| `--sl-accent-text` (sobre acento) | `#fff` | `#fff` |
| `theme-color` (meta navegador/PWA) | **`#5c92d1`** | — |
| Título hero | `#4775ba` | `#a9c4f8` |

### 2.4 Colores semánticos (estados, alerts, deltas de specs)
| Rol | Fondo (claro) | Texto (claro) | Fondo (oscuro) | Texto (oscuro) | Uso en la app |
|---|---|---|---|---|---|
| Éxito / subida | `#30a46c` | `#18794e` | `#298459` | `#3dd68c` | Δ positivo, validación OK |
| Error / bajada | `#e0575b` | `#b8272c` | `#b62a3c` | `#f66f81` | Δ negativo, errores |
| Aviso | `#c28100` | `#915930` | `#a46a0a` | `#f9b44e` | avisos TWU (HH sin contrapeso) |
| Info | `#2fa1c5` | `#2888a7` | `#2785a3` | `#c9e8f2` | tooltips consejero |
| Neutral | `#ebebef` | `#656869` | `#32363f` | `#939499` | chips, badges |
| Púrpura | `#8e5cd9` | `#6f42c1` | `#8e5cd9` | `#c8abfa` | modo polarización/MGR-I |

> **Regla de signos (consistente en toda la app):** verde = gana o mejora X,
> rojo = pierde o reduce X. Aplicar también en los deltas animados
> (`+3.2 mm` en verde si sube balance hacia punta según convención elegida —
> decidir UNA convención y no cambiarla: usar **verde = "más de lo que pidió"**).

### 2.5 Tintes de categoría (tarjetas color0-8, de tu web)
Claro / oscuro — ideales para chips de categorías de recetas y etiquetas de componentes:

| ID | Claro | Oscuro | Asociación sugerida |
|---|---|---|---|
| color0 | `#fde5e7` | `#340509` | Peligro / no hacer |
| color1 | `#ffeee8` | `#441201` | Plomo 12 en punto (potencia) |
| color2 | `#fef5e7` | `#3e2703` | Tungsteno / cinta |
| color3 | `#eafaf1` | `#0c331c` | Overgrip / mango |
| color4 | `#e6f9ee` | `#092917` | Cuerdas |
| color5 | `#e1fcfc` | `#042929` | Antivibrador / sensación |
| color6 | `#e4f0fe` | `#021b36` | Datos / specs (azul) |
| color7 | `#f7f1fd` | `#2a0b4b` | Física avanzada (MGR/I, RW) |
| color8 | `#fdeaf5` | `#400626` | Punto dulce |

---

## 3. Sistema de temas

- Atributo `<html data-theme="light|dark">` (misma mecánica que tu web).
- Persistencia en `localStorage` clave **`sl-scheme`** con valores `light|dark|system`.
- Al arrancar: si no hay clave guardada → `matchMedia('(prefers-color-scheme: dark)')`.
- Transición de tema: `0.3s ease` en `background-color`, `color`, `border-color`
  (tu web usa `--vp-t-color:.3s ease` — replicarlo para evitar parpadeos).
- El SVG de la raqueta debe tener **variantes de color por tema** (línea del marco,
  cuerdas, zona del punto dulce, cinta de plomo).

---

## 4. Internacionalización (i18n)

### 4.1 Idiomas
- **es-ES por defecto** (`lang="es-ES"`), **en** como segundo.
- Cambio de idioma en vivo sin recarga; persistir en `localStorage` (`sl-locale`).
- Detección inicial: `navigator.language` → si no es `en*`, usar `es-ES`.
- Textos SOLO en dos archivos de claves; nada hardcodeado en componentes.
- Convención de números ES: coma decimal (`31,5`), punto de millar (`1.234`);
  US: `31.5`, `1,234`. Usar `Intl.NumberFormat`.

#### 4.1.1 Vocabulario RAE (España) — regla vinculante (D18)
Primero la **traducción**, después el anglicismo; el inglés solo si la sigla
técnica ya es universal o no existe equivalente usado en España:

| ❌ No usar (calco) | ✅ RAE / uso en España |
|---|---|
| racket, stringing, string | **raqueta**, **encordado**, **cuerda** |
| lead (tape), weight | **plomo**, **cinta de plomo** |
| sweet spot | **punto dulce** («sweet spot» solo como glosa) |
| butt, grip | **base del puño**, **empuñadura** («grip» como glosa) — ❌ *culatín* no: en el DLE es el culatín de las **metralletas** (D18) |
| hanging distance | **distancia de suspensión** (punto de suspensión del péndulo) |
| throat | **garganta** |
| head-light / head-heavy | **más equilibrada / más pesada de cabeza** («HL/HH» como sigla) |
| stringbed, tension | **lecho de cuerdas**, **tensión** |
| stiffness | **rigidez** |
| twistweight, swingweight | **TW / SW** (siglas universales, con glosa la primera vez) |
| refresh, save, cancel | **actualizar**, **guardar**, **cancelar** |

- Ortografía es-ES: tildes siempre, «solo» sin tilde, comillas «», guion -,
  «cruceta», «bandeja» → preferir **plato de bateo**.
- Registro técnico-neutro de España. En la pestaña **Física** (D19) se permite
  el término inglés entre paréntesis **solo** en la primera aparición.

### 4.4 Apartado «Física» (modo friki) — D19
- Pestaña independiente **`Física 🧪`** (menú, no en el flujo principal) con
  **7 bloques**: ① peso y balance · ② swingweight · ③ twistweight ·
  ④ MGR/I y punto dulce · ⑤ rigidez y torsión · ⑥ cuerdas, patrón y longitud ·
  ⑦ el péndulo de TWU.
- **Ficha canónica de cada fórmula** (mismo diseño en todos los bloques):

  ```
  ┌ FÓRMULA     ΔSW = m·d² / 1000          [g·cm² → kg·cm²]
  ├ QUÉ DICE    Añadir masa lejos del eje sube el SW con el CUADRADO de la distancia
  ├ CAUSA→EFECTO 10 g en la punta → +33,4 SW  ⚠ 10 g en el mango → +0,6 SW
  └ EN LA PRÁCTICA "2 g de tungsteno a 12 notan más que 10 g en la base del puño"
  ```
- **Slider vivo** bajo cada fórmula: mueve gramos/distancia → la fórmula
  recalcula en pantalla y el SVG de la raqueta reacciona al mismo tiempo.
- **Transparencia obligatoria:** las fórmulas mostradas son *literalmente* las
  funciones de `src/services/physics/*` (mismo código que Vitest valida); al
  pie, el enlace «ver test que valida esto». Cero números inventados.
- En la página de rigidez: repetir el lema **«el RA nunca cambia»** (07 §4).

### 4.2 Unidades (independientes del idioma)
- Sistema **separado** del idioma: puede jugar en español con onzas.
- Preferencia: `sl-units = metric|imperial` (defecto: **metric**).
- Alternar unidades **en vivo** y recalcular TODA la vista (nunca re-pedir datos).
- Factores: `1 oz = 28,3495 g`, `1 in = 2,54 cm`, `1 lb = 0,4536 kg`,
  `1 punto = 3,175 mm`, `1 lb·in²` (pulg²·lb de SW) → `SW kg·cm² × 0,001416` —
  **ojo:** el "swingweight" de mercado se da en `kg·cm²` SIEMPRE (TW/HEAD/Babolat);
  no confundir con `lb·in²`. Mantener kg·cm² internamente y solo formatear.
- Formato de salida doble opcional: mostrar principal + secundario en gris
  (ej. `315 g · 11,1 oz`) — útil para audiencia US.

### 4.3 Reglas de formato
| Dato | Métrico | Imperial | Decimales |
|---|---|---|---|
| Peso | `315 g` | `11,1 oz` | 0-1 |
| Balance | `32,0 cm` | `12,6 in` | 1 |
| Balance (puntos) | `4 pts HL` | igual | 0 |
| SW/TW | `315` (kg·cm²) | igual (universales) | 0-1 |
| Longitud | `68,6 cm` | `27 in` | 1 |
| Tensión | `24 kg` | `53 lb` | 0-1 |
| Tiras | `2,8 g (1 tira)` | `0,1 oz` | 1 |

---

## 5. Responsive (móvil · tablet · web)

La app es de **bolsillo** primero: se usa en el taller con una mano, en la pista
o en el escritorio. Mobile-first obligatorio.

| Breakpoint | Ancho | Comportamiento |
|---|---|---|
| xs | < 420 px | 1 columna; raqueta SVG a ancho completo; controles en **bottom sheet**; specs en tarjetas apiladas |
| sm | 420-719 px | 1 columna; chips de recetas en carrusel horizontal |
| md | 720-1023 px (tablet retrato) | 2 columnas: raqueta izquierda / panel derecho |
| lg | ≥ 1024 px (tablet landscape + desktop) | 3 zonas: raqueta animada · panel de cálculo · panel consejero |
| xl | ≥ 1440 px | centrado con `max-width` (~1160 px como tu web) |

Requisitos:
- **Touch targets ≥ 44×44 px**; sliders de plomo con agarre grande.
- Drag & drop de cinta en el SVG debe funcionar con **dedo** (no solo ratón):
  pointer events unificados (`pointerdown/move/up`).
- SVG escalable por `viewBox` — sin scroll horizontal nunca.
- Tablas de specs → tarjetas apiladas en móvil (no tablas scrollables).
- Barra de resultados fija (sticky) al hacer scroll en móvil: peso/balance/SW/TW
  siempre visibles.
- Soporte horizontal en tablet para comparar A/B (before/after lado a lado).
- Funciona sin rotar el móvil; si rota → reacomodar sin perder el estado del cálculo.

---

## 6. Animaciones y visualización (nivel espectacular)

> 🚫 **NO NEGOCIABLE (D24):** diseño moderno, animaciones y presentación de la
> información **increíbles**. Esta sección es **requisito de alcance**, no
> «mejora opcional» — sin ella la app no se aprueba.

Filosofía: **la raqueta siempre se ve reaccionar** a cada cambio. Cada número que
cambia tiene animación; cada masa que se coloca tiene animación.

### 6.1 Coreografía mínima obligatoria
| Elemento | Animación | Detalle |
|---|---|---|
| **Balance** | Balancín/avena animado | La raqueta SVG rota sobre el punto de apoyo hasta el nuevo balance con `spring` (muelle realista, ~600 ms) |
| **Peso total** | Count-up numérico | Número hace tween de valor viejo → nuevo (300 ms, ease-out) |
| **SW / TW** | Barra + número | Barra proporcional crece/reduce + count-up; destello sutil al cambiar |
| **Δ respecto a fábrica** | Chips verde/rojo | Aparecen con fade+slide al primer cambio; se recalculan en vivo |
| **Cinta de plomo** | Colocación drag | Al soltar la cinta en el SVG, se "pega" con micro-escala (1.05→1.0) + brillo |
| **Punto dulce** | "Respiración" | Elipse del sweet spot se morpha (anchura/alto) con transición suave; pulso lento idlé |
| **Masa moviéndose** | Desplazamiento | Al cambiar ubicación (12→3/9), la cinta viaja por el arco (path animado) |
| **Resultado final** | Confeti sutil / flash | Solo al aplicar una receta completa (feedback de éxito) |
| **Transiciones de panel** | Slide/fade | 0.3 s ease, misma cadencia que tu web |
| **SVG raqueta** | Idle micro-motion | Rotación ±1° en idle (solo desktop, desactivable) |

- Usar `spring` (Framer Motion / VueUse `useSpring` / GSAP) para lo físico;
  `ease` para lo UI. **Nada de linear** en lo físico.
- `@media (prefers-reduced-motion: reduce)` → desactivar idle, confeti y tweens
  largos; mantener transiciones de opacidad ≤150 ms.
- Presupuesto: 60 fps en móvil gama media; el SVG no debe superar ~150 nodos
  animados simultáneos.

### 6.2 Visualizaciones clave (las 4 pantallas estrella)
1. **Raqueta SVG interactiva** (perfil frontal): marco, cordaje, grip, zona de
   plomo, punto dulce, centro de masas, eje de SW a 10 cm — con capas visibles/ocultables.
2. **Diagrama de balance**: barra horizontal con centro de masas deslizándose +
   escala en puntos HL/HH animada.
3. **Comparador A/B**: dos raquetas gemelas (fábrica vs personalizada) o split
   vertical deslizable (slider) con las specs fantasma superpuestas.
4. **Gráfico de radar / barras**: peso, balance, SW, TW, MGR/I, punto dulce —
   antes vs después, animado al recalcular.
5. **Reloj de posiciones** (12, 10/2, 3/9, garganta, mango, base del puño): selector
   visual tipo reloj que resalta la zona y muestra ΔSW/ΔTW/Δbalance de esa zona.

---

## 7. Favicon, icono y PWA (especificación)

### 7.1 Diseño del icono
- Concepto: **cabeza de raqueta (elipse) con el punto dulce/iluminación de balance**,
  o monograma **"P"** cuyo trazo forma la silueta de una raqueta.
- Color: azul de marca `#304db6` (fondo o trazo), acento `#5c92d1`, punto dulce en
  verde `#30a46c` o blanco.
- Estilo: geometría limpia, legible a 16 px, sin degradados complejos.

### 7.2 Artefactos a generar
| Archivo | Tamaño | Uso |
|---|---|---|
| `favicon.svg` | vectorial | Navegadores modernos |
| `favicon-32x32.png` | 32 px | Estándar |
| `favicon-16x16.png` | 16 px | Fallback |
| `apple-touch-icon.png` | 180 px | iOS home screen |
| `icon-192x192.png` | 192 px | PWA Android |
| `icon-512x512.png` | 512 px | PWA splash |
| `maskable-512x512.png` | 512 px + safe zone 20% | PWA Android adaptive |
| `og-image.png` | 1200×630 | Compartir en redes |
| `manifest.webmanifest` | — | `name: "SwingLab"`, `short_name: "SL"`, `theme_color: #5c92d1`, `background_color: #1b1b1f`, `display: standalone`, `lang: es-ES` |

### 7.3 Splash screen (decisión: SÍ, pero «gratis»)
La app es una PWA con `display: standalone` → **el sistema operativo muestra un
splash automáticamente** entre el icono del home y el primer frame. Ese splash
lo **diseñamos nosotros** con los datos del manifest (sin código extra):

| Capa | Cuándo se ve | Cómo se consigue |
|---|---|---|
| **1. Splash del SO** (automático) | Al tocar el icono, ~200-500 ms | `background_color: #1b1b1f` + `theme_color: #5c92d1` + icono 512×512 centrado (el SO lo compone solo) |
| **2. Primer frame con marca** | Mientras carga el bundle | `<body>` con fondo oscuro/claro según `prefers-color-scheme` + logo SVG inline (sin espera de JS ni flash blanco) |
| **3. Intro de bienvenida** | Solo **primera visita** (~600 ms) | Logo + tagline *«la física de tu raqueta, en el bolsillo»* con la animación de resorte del balance (coreografía §6.1); se salta con `prefers-reduced-motion` y nunca bloquea interacción (se puede tocar para saltar) |

**Reglas:**
- **Nunca** un splash artificial en cargas siguientes: con service worker la
  app abre **instantánea** y una pantalla de espera repetida sería ruido.
- **Nunca** ocultar el contenido tras animaciones largas (máx. 600 ms).
- El splash **respeta el tema activo** (claro = fondo `#fff`, oscuro = `#1b1b1f`).
- Icono del splash = mismo artefacto `icon-512x512.png` (§7.2) — sin crear nada nuevo.
- Test Playwright E12 verifica la intro; E15 (offline) comprueba que el splash
  de la PWA instalada no deja pantalla en blanco.

---

## 8. Checklist de accesibilidad (mínimo)

- Contraste AA en todos los tokens de texto (los de tu web cumplen).
- Foco visible (`:focus-visible`) en azul acento.
- SVG con `role="img"` + `aria-label` descriptivo ("Raqueta, balance 32 cm...").
- Resultados numéricos también en texto (no solo en gráficos).
- Navegación por teclado del selector de reloj y del drag de cinta
  (flechas para mover, Enter para colocar).
- `prefers-reduced-motion` respetado (ver §6.1).

---

*Extraído de la web real de José Luis González (HTML + CSS bundle) el 04/12/2026.
Ver también: 01-FORMULAS.md, 02-GUIA-TRUCOS-TW.md, 04-TIRAS-PLOMO-TUNGSTENO.md.*
