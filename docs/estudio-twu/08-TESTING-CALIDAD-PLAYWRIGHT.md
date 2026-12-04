# 🧪 Estrategia de testing y calidad profesional
## Vitest (unidad) + Playwright (E2E total) en *SwingLab*

> Regla del proyecto (orden de José Luis, 04/12/2026):
> **1) Todo en TypeScript estricto. 2) Vitest para los servicios TS puros y duros.
> 3) Playwright se prueba TODO E2E, en TODOS los dispositivos, SIEMPRE.
> 4) 🚫 Diseño espectacular, animaciones e información increíbles: NO NEGOCIABLE
> (D24) — se verifica en cada PR y bloquea el merge.**
> APIs verificadas con Context7 (Playwright `/microsoft/playwright`, Vitest `/vitest-dev/vitest`).

---

## 1. Pirámide de testing (y por qué así)

```
        ╱  Playwright E2E  ╲         ← TODO el flujo de usuario, en todos los
       ╱  (3 navegadores ×  ╲          viewports. Es la puerta de calidad FINAL.
      ╱   + dispositivos)    ╲
     ╱────────────────────────╲
    ╱  Tests de componentes    ╲      ← OPCIONAL pero bienvenido (Vue Test Utils
   ╱   (Vitest + @vue/test-    ╲       + happy-dom). Solo para componentes con
  ╱     utils)                   ╲      lógica propia (reloj de zonas, sliders).
 ╱────────────────────────────────╲
╱   Tests UNITARIOS — Vitest          ╲  ← NÚCLEO. Servicios TS puros y duros:
╱    PhysicsEngine, i18n, unidades,    ╲    cero DOM, 100% lógica, casos reales
╱     consejero (reglas), export        ╲   de la Ezone. Cobertura ≥ 90%.
```

**Filosofía:** la lógica de cálculo vive en **servicios TS puros** (sin `window`,
sin Vue, sin efectos) → se testean **duros con Vitest**. La UI es una cáscara
fina → se valida **E2E con Playwright**, que es lo que el usuario realmente ve.

---

## 2. TypeScript estricto — no JS (decisión D16)

```jsonc
// tsconfig.json (obligatorio, revisado en PR)
{
  "compilerOptions": {
    "strict": true,                  // todo
    "noUncheckedIndexedAccess": true, // arrays/records → T | undefined
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": false,      // sin enums de runtime si se puede preferir uniones
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src", "tests", "*.config.ts"]
}
```

- **Regla:** `npm run typecheck` (`vue-tsc --noEmit` + `tsc` para tests) en CI, **bloqueante**.
- Cero `any` explícito sin justificación en comentario `// eslint-disable ... reason`.
- Los servicios de física exponen **tipos de dominio** (`SpecsRaqueta`, `Componente`,
  `ResultadoCalculo`) — esos tipos son la fuente de verdad compartida con la UI.

---

## 3. Vitest — tests UNITARIOS de los servicios TS puros y duros

### 3.1 Alcance (lo que SE testea aquí — "duro")
| Módulo (`src/services/…`) | Qué se verifica |
|---|---|
| `physics/balance.ts` | `h = (M·h₀ + Σmᵢxᵢ)/(M+Σmᵢ)` — edge cases: masa 0, x=0, x=L |
| `physics/swingweight.ts` | `ΔSW = m·d²` con d=x−10; caso TWU exacto (10 g @68,58 → +34,31); método péndulo (318 g/31,7/55/9,5 → 143) |
| `physics/twistweight.ts` | `ΔTW = m·r²`; verificación Matcheur (4 g 3/9 → +0,68; 4 g 12 → 0) |
| `physics/mgr-i.ts` | MGR/I, RW, `I_butto` — ejemplo Matcheur 320 g/32,5/SW 320 → 20,56 exacto |
| `physics/sweetspot.ts` | CoP = 980,5/MGR/I; banda nodo↔CoP; factores de tensión/TW |
| `physics/strings.ts` | Masa de set por tipo/calibre, ΔSW/ΔBalance del encordado |
| `physics/rigidity.ts` | Índice dinámico cualitativo (§7-RIGIDEZ) — **direcciones**, no números falsos |
| `units/conversion.ts` | oz↔g, in↔cm, puntos↔mm, lb↔kg, formato ES/US (`Intl`) |
| `i18n/…` | claves completas es/en, **cero claves huérfanas ni sin traducir** |
| `advisor/rules.ts` | árbol síntoma→receta (tablas 02-GUIA §4.2), con explicación en español |
| `export/…` | codificación de URL compartible (round-trip), estructura del PDF/PNG |
| `catalog/ezone.ts` | specs fábrica Ezone 2025 y su validación de rangos |

### 3.2 Casos de aceptación OBLIGATORIOS (del estudio, no inventados)
```ts
// tests/physics/swingweight.spec.ts  — datos reales verificados en TWU con Playwright
it('reproduce el ΔSW del Worksheet de TWU (10 g a 68,58 cm)', () => {
  expect(deltaSw({ m: 10, x: 68.58 })).toBeCloseTo(34.31, 1); // TWU: 349.3 − 315
});
it('reproduce el método del péndulo de TWU (→ 143)', () => {
  expect(swingweightPendulo({ M: 318, h: 31.7, hang: 55, T: 9.5 })).toBe(143);
});
// balance: TWU Worksheet 6 g overgrip @12,7 cm → 31,62 cm
it('el overgrip baja el balance 3,8 mm', () => {
  expect(balanceNuevo(300, 32.0, [{ m: 6, x: 12.7 }])).toBeCloseTo(31.62, 2);
});
```
> **Cada fórmula de `01-FORMULAS.md` tiene SU test con el número real citado.**
> Si un test falla, la app está mintiendo — se bloquea el PR.

### 3.3 Configuración verificada (Context7)
```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.spec.ts'], environment: 'node' } },
      { test: { name: 'component', include: ['tests/component/**/*.spec.ts'], environment: 'happy-dom',
                setupFiles: ['tests/component/setup.ts'] } },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/services/**', 'src/domain/**'],   // el corazón TS puro
      thresholds: {
        statements: 90, functions: 90, branches: 85, lines: 90,
        'src/services/physics/**': { statements: 97, functions: 97, perFile: true }, // física: casi al 100
      },
    },
  },
});
```
- `test.projects` (NO `test.workspace`, obsoleto — verificado en docs actuales).
- Umbral **perFile** en `physics/**` → cada fórmula cubierta individualmente.

### 3.4 Tests de componentes (opcional, bienvenido)
- Solo componentes con lógica: `ClockZonePicker` (reloj), `UnitToggle`,
  `TapeDragLayer`, `ResultsPanel`.
- `@vue/test-utils` + `happy-dom`; **sin** testear estética aquí (eso es E2E).

---

## 4. Playwright — TODO E2E, en TODOS los dispositivos (la puerta de calidad)

### 4.1 Matriz de dispositivos (obligatoria en CI)
| Proyecto Playwright | Descriptor (verificado) | Qué valida |
|---|---|---|
| `chromium-desktop` | `devices['Desktop Chrome']` | Flujo completo escritorio 1440×900 |
| `firefox-desktop` | `devices['Desktop Firefox']` | Cross-browser desktop |
| `webkit-desktop` | `devices['Desktop Safari']` | Safari/macOS |
| `mobile-safari` | `devices['iPhone 13']` | **iOS real** (viewport, DPR 3, touch) |
| `mobile-chrome` | `devices['Pixel 5']` | **Android real** |
| `tablet-portrait` | `devices['iPad (gen 7)']` (o viewport 768×1024) | Tablet retrato |
| `tablet-landscape` | viewport 1024×768 tras descriptor | Tablet horizontal |
| `mobile-small` | `devices['iPhone SE']` (375×667) | Gama pequeña → el peor caso |

> ⚠️ **Regla verificada en la doc:** si se define `viewport` propio, va **DESPUÉS**
> de hacer spread de `devices`, porque el descriptor ya trae su viewport.

### 4.2 Configuración (forma actual, verificada con Context7)
```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['github']] : 'list',
  snapshotDir: 'tests/e2e/__screenshots__',
  use: { baseURL: 'http://localhost:4173', trace: 'on-first-retry', locale: 'es-ES' },
  webServer: {
    command: 'npm run preview',          // build previo: `npm run build && vite preview`
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox-desktop',  use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-desktop',   use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-safari',    use: { ...devices['iPhone 13'] } },
    { name: 'mobile-chrome',    use: { ...devices['Pixel 5'] } },
    { name: 'mobile-small',     use: { ...devices['iPhone SE'] } },
    { name: 'tablet-portrait',  use: { ...devices['iPad (gen 7)'] } },
    { name: 'tablet-landscape', use: { ...devices['iPad (gen 7)'], viewport: { width: 1024, height: 768 } } },
  ],
});
```

### 4.3 Suite E2E — qué se prueba SIEMPRE (checklist por feature)
| # | Test | Dispositivos |
|---|---|---|
| E1 | **Smoke**: carga, sin errores de consola ni `pageerror`, sin `404` de red | TODOS |
| E2 | **Cálculo real**: Ezone 300 → añadir overgrip 6 g → resultados 306 g / 31,62 cm / SW intacto | TODOS |
| E3 | **Receta TWU**: plomo 10 g a 12 → SW +34,3 (±0,5) visible en pantalla | TODOS |
| E4 | **Flujo inverso**: cambiar spec → efectos en todos los parámetros | TODOS |
| E5 | **Consejero**: síntoma "se tuerce" → propone 3/9 con explicación | escritorio + iPhone |
| E6 | **Unidades en vivo**: metric→imperial → TODOS los números cambian sin recargar | TODOS |
| E7 | **i18n en vivo**: es→en → cero textos en español residuales (scan de DOM) | TODOS |
| E8 | **Tema claro/oscuro**: toggle + persistencia tras `reload` + `prefers-color-scheme` | TODOS |
| E9 | **Sin scroll horizontal**: `documentElement.scrollWidth <= innerWidth` en CADA viewport | TODOS |
| E10 | **Touch targets**: elementos interactivos ≥ 44×44 px en móviles | móviles |
| E11 | **Drag de cinta en el SVG** con `pointer` (dedo): colocar plomo y ver Δ | iPhone + Pixel |
| E12 | **Animaciones**: tras cambiar spec, el balance llega al estado final (espera por `transitionend`/estado) y con `reducedMotion: 'reduce'` también | TODOS |
| E13 | **Regresión visual**: screenshot comparativo por viewport × tema × idioma | TODOS |
| E14 | **A11y**: axe-core sin violaciones serias; foco visible; `aria-label` del SVG actualizado | chromium |
| E15 | **Offline PWA**: `context.setOffline(true)` → la app sigue calculando | chromium |
| E16 | **Export**: PNG generado + enlace compartible abre igual en pestaón anónima | escritorio |
| E17 | **Rendimiento**: sin largos bloqueos; `largest-contentful-paint` razonable (medición informativa) | chromium |

### 4.4 Análisis de "calidad profesional" (más allá de pasar)
> 🚫 **NO NEGOCIABLE (D24):** diseño **espectacular**, moderno y una experiencia
> de usuario **increíble** en animaciones y presentación de la información.
> Este checklist **bloquea el merge**: si no se ve y se siente profesional en
> móvil, tablet y escritorio, no se aprueba — da igual que los cálculos pasen.

Checklist que se revisa en **cada Deploy Preview** (humano + capturas E13):
- [ ] **Números**: siempre unidades visibles, sin saltos de layout al cambiar cifras (tabular-nums).
- [ ] **Jerarquía**: el dato principal (peso/balance/SW/TW) manda visualmente.
- [ ] **Coherencia de marca**: paleta `03-MARCA` literal, tipografía Ubuntu, mismos radios/sombras.
- [ ] **Feedback**: todo cambio tiene animación o transición (nada aparece de golpe).
- [ ] **Animaciones espectaculares**: conteo de cifras, spring del balance, morfo del punto dulce, drag de cinta — presentes y fluidas (60 fps en gama media).
- [ ] **Microinteracciones**: hover/press/toggle con respuesta inmediata; skeletons en cargas.
- [ ] **Presentación de datos**: cada tabla/gráfico se entiende de un vistazo; deltas con color e icono ↑/= ↓.
- [ ] **Vacios/errores**: estados empty, loading y error diseñados (no "undefined").
- [ ] **Microcopy ES**: tono técnico-profesional, sin anglicismos innecesarios.
- [ ] **Movimiento**: respeta `prefers-reduced-motion`; sin parpadeos al cambiar tema.
- [ ] **Cero regresiones**: E13 sin diferencias no aprobadas.

### 4.5 Integración con GitFlow + Netlify (ver 05-GIT-CICD)
| Evento | Gate |
|---|---|
| PR `feature/*` → `dev` | `typecheck` + `lint` + `Vitest unit` + `Playwright (chromium-desktop + mobile-safari)` → **bloqueante** |
| Merge a `dev` | suite E2E **completa** (8 proyectos) + Deploy Preview |
| Tag `v*` → `main` | suite completa + smoke en la **URL de producción** de Netlify |
| Cada PR | capturas E13 actualizadas → se aprueban en el PR como "artifacts" |

> En CI: `npx playwright test` corre los 8 proyectos en paralelo; los artefactos
> (traces, HTML report, screenshots) se suben como artifacts de Actions.

---

## 5. Comandos (contrato de package.json)
```jsonc
{
  "scripts": {
    "typecheck": "vue-tsc --noEmit && tsc --noEmit -p tsconfig.tests.json",
    "lint": "eslint . --max-warnings 0 && prettier --check .",
    "test": "vitest run",                                   // unit + component
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",                  // debug local
    "test:e2e:mobile": "playwright test --project=mobile-safari --project=mobile-chrome",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview --port 4173"
  }
}
```

---

## 6. Reglas de escritura de tests (para el equipo/agentes)

1. **Arrancar por el test** en servicios: caso real de `01-FORMULAS` → test rojo → código.
2. Un test por **comportamiento observable**, no por función interna.
3. Datos de prueba = **números del estudio** (Ezone, TWU, Matcheur), nunca inventados.
4. Nada de `sleep` fijo en E2E → esperas por condiciones (`expect(...).toBeVisible()`).
5. Cada test E2E debe poder correr **en cualquier proyecto de dispositivo** (sin
   `if (project.name)` salvo justificado).
6. Screenshots: se actualizan solo con revisión humana en el PR (`--update-snapshots`
   nunca en CI automático).
7. Si un E2E flakea → se arregla el test o la app; **no** se sube el retry a lo bestia.

---

*Ver: 06-REQUISITOS-DECISIONES.md (D16 TS, D17 testing), 05-GIT-CICD-NETLIFY.md (gates),*
*01-FORMULAS.md (los números de los tests), 03-MARCA-INTERFAZ-UI.md (calidad visual).*
