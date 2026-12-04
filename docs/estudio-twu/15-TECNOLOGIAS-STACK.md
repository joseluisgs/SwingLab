# 🛠️ Análisis tecnológico — cómo se construye *SwingLab*
## Librerías, animaciones, CSS, persistencia, tests y despliegue

> Objetivo: stack **mínimo, moderno y verificado** que cumpla D1-D28
> (TS estricto, SVG 2D, 60 fps, D24 espectacular, solo-cliente).
> **Versiones a reconfirmar al hacer el scaffold** (`npm view <pkg> version` +
> Context7) — aquí van las orientativas de dic/2026.

---

## 1. Resumen del stack

| Capa | Elección | Versión orientativa | Por qué |
|---|---|---|---|
| Framework | **Vue 3** (Composition API, SFC) | 3.5.x (línea estable; 3.6/Vapor aún RC — **no**) | Requerido; reactivo y ligero |
| Build | **Vite** + `@vitejs/plugin-vue` | 7/8 + plugin 6+ | Estándar de facto, dev instantáneo |
| Lenguaje | **TypeScript estricto** | 5.7+ | D16: `strict`, `noUncheckedIndexedAccess` |
| Estado | **Pinia** | 3.x | ~1 kB, oficial, TS-first |
| Router | **Vue Router** (lazy routes) | 4.5+ | SPA + transiciones de vista |
| i18n | **vue-i18n** | 11.x | es-ES/en en vivo, `t()` tipado |
| CSS | **CSS moderno con tokens propios** (`--sl-*`) | nativo | Ver §3 — sin framework |
| Animación | **CSS + Vue Transition + spring propio (+ GSAP opcional)** | GSAP 3.15 (gratis desde 2025) | Ver §4 |
| Iconos | **Sprite SVG propio** (inline `<symbol>`) | — | Coherencia de marca, 0 peticiones |
| Tipografías | **Ubuntu Variable autohospedado** (`@fontsource-variable/ubuntu`) | — | Offline/PWA, sin CDN de Google |
| Persistencia | **`idb`** (IndexedDB) + `useLocalStorage` (VueUse) | `idb` 8.x | D1: sin backend |
| Utilidades | **VueUse** | 12/13 | `useDark`, `useLocalStorage`, `useMediaQuery`, `useRafFn` |
| Tests unitarios | **Vitest** + `@vitest/coverage-v8` (+ `@vue/test-utils` opcional) | 4.x | D17 |
| Tests E2E | **Playwright** | 1.5x+ | D17: 8 proyectos de dispositivo |
| Lint/format | **ESLint 9** (flat config) + **Prettier** + `vue-tsc` | — | CI bloqueante |
| PWA | **`vite-plugin-pwa`** (Workbox) | 2.x (Node ≥ 20.19) | D2 |
| Compartir | `lz-string` + hash/URLSearchParams | — | D4: enlace sin backend |
| PNG | Serialización SVG → `<canvas>` → `toBlob` | propio | D4, 0 deps |
| PDF | **Impresión del navegador** (`@media print`) — *decisión §4* | — | D4 |

**Instalación orientativa** (una vez luz verde):

```bash
pnpm create vite@latest swinglab -- --template vue-ts   # o npm (§4 abierto)
pnpm add vue-router pinia vue-i18n idb lz-string @vueuse/core @fontsource-variable/ubuntu
pnpm add -D vitest @vitest/coverage-v8 @vue/test-utils @playwright/test \
            vue-tsc eslint @eslint/js eslint-plugin-vue prettier
# GSAP solo si hace falta (dynamic import): pnpm add gsap
```

---

## 2. Núcleo y arquitectura de carpetas

```
src/
├─ main.ts                 # createApp + plugins (router, pinia, i18n, fontsource, pwa)
├─ App.vue                 # shell: layout, splash, tutorial overlay, nav
├─ router/                 # lazy routes + <Transition> por vista
├─ stores/                 # pinia: rackets.ts · settings.ts · tutorials.ts · journal.ts
├─ services/
│  ├─ physics/             # TS PURO: balance, SW, TW, MGR/I, RW, sweetSpot, rules
│  │                        #   → 100% Vitest, sin DOM (D17: cobertura ≥ 90%)
│  ├─ motion/              # TS PURO: spring.ts (masa-amortiguación) + easings → Vitest
│  ├─ storage/             # idb wrapper (schema versionado), import/export JSON
│  ├─ itf/                 # comprobador legalidad (tabla Regla 4 + Apéndice II)
│  └─ share/               # comprime config → URL / descomprime
├─ components/
│  ├─ racket/              # SVG: RacketSvg.vue, Cordaje, Zonas, PuntoDulce, Overlays
│  ├─ data/                # MetricCard, DeltaBadge (↑/= ↓), CountUp, Sparkline
│  ├─ tutorial/            # CoachMark, Spotlight, pasos
│  ├─ lab/                 # workbench (drag), palanca32cm, taller cuerdas
│  └─ ui/                  # Boton, Chip, Slider, Modal, Empty, Skeleton
├─ composables/            # useSpringNumber, useReducedMotion, useUnits, useTutorials
├─ views/                  # Home, Directo, Inverso, Consejero, Fisica, Aprendizaje,
│                           # Acerca, Advertencias, Matching, Bitacora, Ajustes
├─ locales/                # es-ES.json · en.json  (claves tipadas)
└─ styles/                 # tokens.css (design tokens) · base.css · utilities.css
```

**Reglas de arquitectura**
- `services/physics/**` y `services/motion/**` **nunca** importan Vue ni DOM
  (puros → testeables con Vitest, reutilizables en canvas/SVG).
- Componentes SVG **sin lógica de negocio**: reciben props/valores ya calculados.
- Todo string de UI pasa por i18n (`vue-tsc` + lint regla: sin literales en template).

---

## 3. CSS: tokens + CSS moderno (sin framework) — ✅ D29

> **D29 confirmado por José Luis (04/12/2026): CSS moderno con tokens propios,
> sin Tailwind ni otro framework.** Se evaluó Tailwind 4 (que ya es CSS-first)
> y se descartó: la app es física+SVG+animación, no formulario/layout — el CSS
> a medida que D24 exige se escribiría igual, pero con dos sistemas que
> mantener y una paleta duplicada (`@theme` + tokens). Un solo sistema auditable
> que espeja `03-MARCA` es lo mejor aquí.

**Por qué sin Tailwind/u framework:** la identidad es 100% bespoke (paleta
literal de `joseluisgs.dev`, D24), el grueso de la UI es SVG interactivo y los
tokens propios (`--sl-*`) ya están definidos en `03-MARCA`. Un framework
utility añade capa de abstracción sin aportar aquí.

**Qué sí usamos (todas modern-browser, D8 = últimos 2 años):**

| Recurso | Uso en SwingLab |
|---|---|
| **Custom properties** `--sl-*` | Paleta, radios, sombras, tipografía — un solo cambio en ambos temas |
| **Tema**: `[data-theme="dark"]` + `color-scheme` | D13, sin parpadeo (init inline en `index.html` antes del primer paint) |
| **`clamp()`** tipografía fluida | Escala de títulos sin breakpoints de más |
| **`:has()`** | Estados de tarjeta/input dependientes («el slider tiene el foco») |
| **Container queries** (`@container`) | Tarjetas que reaccionan a su contenedor, no al viewport |
| **`@layer`** | Orden base → tokens → componentes → utilidades |
| **`aspect-ratio`** | Gráficos SVG sin saltos de layout |
| **`font-variant-numeric: tabular-nums`** | Cifras que no bailan al animar (checklist 08 §4.4) |
| **`dvh` + `env(safe-area-inset-*)`** | Móvil sin saltos con barra del navegador |
| **`text-wrap: balance`** | Títulos elegantes |
| **`scrollbar-gutter: stable`** | Cero scroll horizontal (restricción calidad) |
| **`prefers-reduced-motion`** | Todas las animaciones con rama estática |
| **Transiciones en `transform`/`opacity`** | GPU, 60 fps (nunca animar `width/top`) |
| **`@keyframes`** | Skeletons shimmer, destello de coach mark, entrada por `--i` (stagger) |
| **`content-visibility: auto`** | Secciones lejanas (Física/Aprendizaje) pintan tarde |

**Estructura de tokens** (ejemplo real, `styles/tokens.css`):

```css
:root {
  --sl-accent: #1f6feb;         /* exacto de 03-MARCA */
  --sl-radius-lg: 14px;
  --sl-shadow-1: 0 1px 2px rgb(0 0 0 / .06), 0 8px 24px rgb(0 0 0 / .08);
  --sl-ease-out: cubic-bezier(.22, 1, .36, 1);   /* salida espectacular */
  --sl-dur-1: 120ms; --sl-dur-2: 280ms; --sl-dur-3: 600ms;
  --sl-font: "Ubuntu Variable", system-ui, sans-serif;
}
[data-theme="dark"] { color-scheme: dark; /* derivados */ }
```

---

## 4. Animaciones (D24): arquitectura en 3 capas

> **Objetivo: 60 fps en gama media + cero parpadeos + reduced-motion.**
> Todas las animaciones de datos pasan por `useSpringNumber` (rAF), nunca por
> timers de Vue.

### Capa 1 — CSS + Vue `<Transition>` (el 80%)
- **Microinteracciones**: `hover/active/focus-visible` con `transform: scale`
  + `--sl-ease-out` (120-180 ms).
- **Navegación**: `<Transition name="view" mode="out-in">` en el router-view —
  fade + desplazamiento sutil 12px.
- **Listas** (`<TransitionGroup>`): entrada escalonada con `transition-delay: calc(var(--i) * 40ms)`.
- **Skeletons**, **tooltips**, **modales** (fade + scale del centro), **delta badges**.
- **`:view-transition-name`** como mejora progresiva (Chromium) para el
  splash → home (opcional, degradación elegante).

### Capa 2 — Spring propio en TS (los datos)
`services/motion/spring.ts` — integrador **masa-amortiguación** (semi-implícito,
paso fijo) + hooks:

```ts
// services/motion/spring.ts — TS PURO, testeable en Vitest
export interface Spring { stiffness: number; damping: number; mass: number }
export const springStep = (x: number, v: number, target: number, dt: number, s: Spring)
  : { x: number; v: number } => { /* F = -k·x - c·v ; v += F/m·dt ; x += v·dt */ }

// composables/useSpringNumber.ts — rAF loop → ref animada (solo rAF mientras difiere)
export function useSpringNumber(target: MaybeRef<number>, s?: Spring): Ref<number>
```

**Uso (coreografía de datos, 03 §6):**
| Elemento | Qué anima |
|---|---|
| **Contadores** | `CountUp` = `useSpringNumber` + `Intl.NumberFormat` → «cifras que respiran» |
| **Balance** | Spring del punto fulcro deslizándose sobre la regla + arco HH/HL |
| **Punto dulce** | Spring sobre `cx/cy/rx/ry` del `<ellipse>` (morfo natural, sin librería) |
| **Deltas ↑/= ↓** | Flip de `rotateX` CSS al cambiar el signo + spring del valor |
| **Grafos/barras** | Spring de la escala + `transform: scaleY` |

- **Ventaja D17**: la física del spring se testea en Vitest (sin rAF, con `dt` fijo).
- **Reduced motion**: `useReducedMotion()` → salta al target en 1 frame.

### Capa 3 — GSAP *opcional* (coreografía compleja, dynamic import)
**GSAP 3.15+ es gratis desde abril 2025** (todos los plugins, tras la compra
por Webflow) — pero solo se carga si hace falta:

- **Coach marks (D25)**: timeline de spotlight — recorte del `clip-path`
  resaltando el elemento + burbuja con `flip` entre pasos (`gsap/Flip`).
- **Intro splash** (600 ms, primera visita): timeline de capas del logotipo.
- **Drag de la mesa de trabajo**: `gsap/Draggable` con `inertia:false` →
  alternativa: **Pointer Events propios** (recomendado, 0 deps; ver §5).

```ts
// carga diferida: solo cuando se abre un tutorial
const { gsap } = await import('gsap'); const { Flip } = await import('gsap/Flip');
```

> **Regla**: si CSS o el spring lo resuelven, no se usa GSAP. Presupuesto:
> el core de la app **sin** GSAP; GSAP solo en la ruta que lo necesita.

### Verificación (Playwright E12/E13)
- `page.emulateMedia({ reducedMotion: 'reduce' })` → sin errores, estados finales correctos.
- `expect(page).toHaveScreenshot(...)` por dispositivo (8 proyectos).
- Chequeo de 60 fps: muestreo de `requestAnimationFrame` durante una
  animación de cambio de parámetro (test E12 dedicado).

---

## 5. SVG interactivo (D6) — técnica

| Necesidad | Técnica |
|---|---|
| Coordenadas de arrastre | **Pointer Events** (`pointerdown/move/up` + `setPointerCapture`) → punto SVG vía `getScreenCTM().inverse()` (funciona con zoom/resize y touch) |
| Zonas de reloj (12, 3/9…) | `<path>` con `fill` + `pointer-events: visiblePainted`; hover con CSS |
| Arrastre de plomo | Snap a zonas con hit-test propio; feedback `transform` + sombra |
| Regla de balance | `<line>` + `<circle>` con spring en `cx` |
| Escalado responsive | `viewBox` fijo + `preserveAspectRatio="xMidYMid meet"` (1 SVG, todo dispositivo) |
| Export PNG | `XMLSerializer` → `data:image/svg+xml` → `Image` → `<canvas>` (con tema inline + fuentes embebidas) → `toBlob('image/png')` |
| Accesibilidad | `role="img"` + `aria-label` descriptivo; métricas también en HTML (`aria-live`) — **el gráfico nunca es la única vía** |

---

## 6. Persistencia y datos (D1, C1-C5)

| Qué | Dónde |
|---|---|
| Raquetas, versiones (bitácora C2), notas, diario | **IndexedDB** vía `idb` — schema versionado (`openDB('swinglab', 1, {upgrade})`), stores: `rackets`, `versions`, `journal`, `recipes` |
| Preferencias (idioma, unidades, tema, tutorials vistos) | **LocalStorage** via `useLocalStorage` (VueUse) — síncrono, para el boot |
| Export/import (C5) | `structuredClone` del dump IDB → JSON descargable; import valida con **esquema propio** (no `any`) |
| Enlace compartible (D4) | config → `lz-string.compressToEncodedURIComponent` → `location.hash` (< 2 KB) |
| Reset/fábrica | Botón en Ajustes + confirmación |

**Nota C2 (bitácora):** patrón *event sourcing* ligero — cada cambio guarda
`{id, at, patch, note}`; «deshacer» = revert del último patch; «versiones» =
snapshots al 100% de la config.

---

## 7. i18n y unidades (D9-D12, D18)

- **vue-i18n 11** en modo **Composition API** (`useI18n()`), `legacy: false`.
- Claves tipadas: `export type MessageKey = keyof typeof es` — `vue-tsc` falla si falta una.
- Separador decimal español (`,`): todo formateo por **`Intl.NumberFormat(locale)`**
  (nunca `.toFixed` colgado en la UI).
- Unidades: factores en `services/units.ts` (puro, Vitest) — métrico/imperial
  independiente del idioma (D12); `Intl.NumberFormat(locale, {style:'unit', unit})`.
- LocalStorage de `locale` + `theme` **aplicados antes del primer render**
  (script inline en `index.html` → sin flash blanco ni tema equivocado).

---

## 8. PWA (D2)

- **`vite-plugin-pwa` 2.x** con `registerType: 'autoUpdate'` + Workbox
  `generateSW` precache del shell (hash-rotado).
- **Manifest** completo: `name/short_name` (con descriptor), `theme_color`
  (azul marca), `background_color` (splash), `display: standalone`,
  iconos **maskable** 192/512 + any (generados de una fuente SVG — spec 03 §7).
- **Estrategia de 3 capas del splash** (03 §7.3): color de `theme-color` (SO) →
  primer frame ya pintado (sin white flash, boot inline) → intro 600 ms solo
  primera visita.
- Offline: precache + `navigateFallback`; IndexedDB ya da datos sin red.

---

## 9. Testing (D17, D24)

| Nivel | Herramienta | Qué | Gate |
|---|---|---|---|
| Unitario | **Vitest 4** (`environment: 'node'` puro) | `services/physics/**`, `services/motion/**`, `services/units/**`, `services/itf/**`, share, rules — **≥ 90%** `coverage` | CI |
| Unitario | Vitest + happy-dom (`@vue/test-utils`, opcional) | Contadores, delta badges | CI |
| E2E | **Playwright** — 8 proyectos (D17) | **TODO** flujo: directo, inverso, consejero, matching, bitácora, tutorial (1ª vs 2ª visita), aprendizaje, lab visual, export, i18n/unidades, ITF, C5 import/export | CI bloqueante |
| Visual | `toHaveScreenshot` (E13) | 8 dispositivos × vistas clave | CI (diff aprueba humano) |
| Animación | E12 | reduced-motion, 60 fps, sin parpadeos de tema | CI |
| Accesibilidad | `@axe-core/playwright` | Contraste, roles, foco, targets ≥ 44 px (E10) | CI |
| Rendimiento | Lighthouse CI (acción) | Perf ≥ 90, A11y ≥ 95 en deploy preview | Advertencia→bloqueo |

**Config clave:** `forbidOnly` en CI, `retries: 2`, `trace: 'on-first-retry'`,
webServer con `vite preview`.

---

## 10. Calidad de código y CI/CD

- **ESLint 9 flat**: `eslint-plugin-vue` + `typescript-eslint` (type-aware) +
  regla propia anti-literal-i18n. **Prettier**. **`vue-tsc --noEmit`** en CI.
- **Commits convencionales** (`feat:`, `fix:`, `docs:`) — D10.
- **GitHub Actions** (05-GIT-CICD): `lint → typecheck → vitest(coverage) →
  playwright(8 proyectos) → build`; Node 22 LTS; caché de deps + Playwright.
- **GitFlow reducido**: `main` (prod) / `dev` / `feature/*` + **Deploy Preview**
  en cada PR (Netlify) → checklist D24 humano + capturas E13.
- **netlify.toml**: build `pnpm build`, publish `dist`, redirect SPA → `index.html`.

---

## 11. Presupuestos de rendimiento (contrato D24)

| Métrica | Objetivo |
|---|---|
| JS total (gzip, primer load) | **≤ 180 kB** (Vue+router+pinia+i18n ≈ 60-70 kB; GSAP solo bajo demanda) |
| LCP | < 2,0 s (gama media 4G) |
| Animaciones | 60 fps estables; nada por debajo de 50 en ninguna transición |
| Peticiones de red en boot | ≤ 5 (shell precacheado; fuentes locales) |
| Lighthouse | Perf ≥ 90 · A11y ≥ 95 · Best Practices 100 |

---

## 12. Riesgos / decisiones abiertas que tocan tecnología

| Riesgo | Mitigación |
|---|---|
| Versiones del ecosistema cambian rápido (Vite 7/8, Pinia 3/4) | Fijar con `npm view` + Context7 **al hacer scaffold**; lockfile + Renovate opcional |
| Export PNG con fuentes/tema | Serializar estilos inline en el SVG + espera a `document.fonts.ready` |
| IDB en Safari/iOS (quota, borrado) | `idb` con errores capturados + C5 export siempre disponible |
| GSAP y tree-shaking | Dynamic import; bundle core sin GSAP medido en CI |
| 8 proyectos Playwright lentos | Shard por navegador; artifacts en Actions |
| Package manager (npm vs pnpm) | **§4 abierto** — condiciona los comandos de CI |

---

*Ver: 03-MARCA (tokens, splash, animaciones), 05-GIT-CICD (CI/Netlify),
06 (D1-D28), 08-TESTING (matriz E1-E13), 14 (tutoriales/laboratorios).*
