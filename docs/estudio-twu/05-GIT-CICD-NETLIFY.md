# 🚀 Git, CI/CD y despliegue — Netlify + GitFlow reducido
## Decisiones de ingeniería para *SwingLab*

> Documento de decisiones (ADR ligero). Sin scaffolding todavía: aquí queda el
> "cómo trabajaremos" para cuando arranque la implementación.

---

## 1. Hosting: **Netlify** ✅ (visto bien)

Encaja perfecto porque la app es **100% cliente** (cálculos en el navegador, sin
backend). Netlify aporta de serie:

| Feature | Uso en este proyecto |
|---|---|
| **Deploy Previews por PR** | Cada PR a `dev` genera una URL de preview pública → probar en móvil/tablet antes de mergear |
| **Deploy de producción** | Solo desde `main` (o tag `v*`) |
| **Redirects SPA** | `/* → /index.html 200` (necesario si usamos rutas internas) |
| **Headers** | `Cache-Control` agresivo en assets con hash; seguridad básica |
| **Netlify Forms / Functions** | Reservado (posible "compartir build" o feedback en futuro — NO necesario para v1) |
| **Dominio** | `personalizatusraquetas.netlify.app` de inicio; dominio propio opcional luego |
| **Coste** | Free tier suficiente (estático, sin funciones) |

### 1.1 Configuración prevista (`netlify.toml`)
```toml
[build]
  command = "npm run build"      # Vite (por confirmar con vue-architect)
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
```

---

## 2. Git: **GitFlow reducido** (válido y simple)

```
main      → producción estable; SOLO tags/releases (v1.0.0); deploy Netlify PROD
  │
dev      → integración; recibe features; deploy Netlify PREVIEW
  │
feature/* → trabajo aislado por tarea/feature
```

### 2.1 Reglas
| Regla | Detalle |
|---|---|
| **Push al remoto** | **Solo se suben `dev` y `main`.** ❌ PROHIBIDO `git push origin feature/*` (ni `-u`/`--set-upstream`) o cualquier otra rama local. Si algo indebido llega al remoto → `git push origin --delete <rama>` y verificar con `git ls-remote --heads origin` |
| Ciclo de vida | Toda `feature/*` **nace en `dev` y muere en `dev`**: se mergea con `--no-ff` y **se borra** (`git branch -d`). No se dejan ramas feature vivas |
| Rama base de features | `feature/*` sale de **`dev`** y se mergea a **`dev`** |
| `main` | Solo avanza por merge desde `dev` **con tag** (`v*`) o hotfix |
| Hotfix | `hotfix/*` sale de `main`, merge a `main` **y** `dev` |
| Nombre de ramas | `feature/001-formulario-specs`, `feature/svg-raqueta-interactiva` (nº correlativo + slug) |
| Commits | Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`) → changelog automático opcional |
| Tags | `vMAJOR.MINOR.PATCH` en `main` → trigger de release |
| Protección rama | `main`: PR obligatorio + 1 review + CI verde. `dev`: PR + CI verde |
| Estado | WIP en el propio feature; nada roto en `dev` (CI siempre verde) |

### 2.2 Flujo de una tarea
```
1. git checkout dev && git pull
2. git checkout -b feature/012-punto-dulce-svg
3. commit(s) convencionales
4. npm run ci                      ← debe quedar en verde
5. git checkout dev
6. git merge --no-ff feature/012-punto-dulce-svg -m "merge(feature/012): integracion en dev (Git Flow)"
7. git branch -d feature/012-punto-dulce-svg      ← la rama MUERE en dev
8. git push origin dev             ← SOLO dev (y main solo en release con tag)
9. Cuando toque release: PR dev → main → tag v1.x → Deploy producción
```

> El agente **`git-flow`** (`.opencode/agents/git-flow.md`) revisa este flujo antes
> de integrar: rama origen, push indebido, CI verde y borrado de la feature.

---

## 3. CI/CD: **GitHub Actions**

### 3.1 Workflow `ci.yml` (en cada PR)
```yaml
name: CI
on:
  pull_request:
    branches: [dev, main]
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint        # ESLint + prettier --check
      - run: npm run test        # Vitest (unit: PhysicsEngine obligatorio)
      - run: npm run test:e2e    # Playwright (smoke: carga + cálculo Ezone)
      - run: npm run build       # Vite build = fallo si hay error TS
```

### 3.2 Deploy
| Opción | Decisión |
|---|---|
| Integración oficial **Netlify GitHub App** | ✅ Preferida: previews automáticos por PR + prod desde `main`/tags, sin secretos en Actions |
| Alternativa: actions `netlify/actions` con token | Solo si se necesita lógica custom de deploy |

### 3.3 Release (cuando haya tags)
- Tag `v*` en `main` → changelog (Changesets o release-please, opcional en v1).
- Netlify despliega producción automáticamente desde `main`.

### 3.4 Entornos
| Entorno | Rama | URL | Datos |
|---|---|---|---|
| Preview | `feature/*` (PR) | `deploy-preview-NN--...netlify.app` | locales, nada persistente |
| Dev/Integración | `dev` | `dev--...netlify.app` | locales |
| Producción | `main` (+tag) | dominio definitivo | locales (IndexedDB del usuario) |

---

## 4. Calidad mínima exigida al CI (definición de hecho)

- [ ] `lint` sin errores · [ ] `test unit` PhysicsEngine **≥ 90% cobertura** (es el corazón)
- [ ] `build` sin errores TS · [ ] smoke e2e Playwright en verde
- [ ] Preview probada en móvil (emulador Playwright viewport 390 px) en el PR
- [ ] `prefers-reduced-motion` y tema oscuro sin regresiones visuales (check manual en preview)

---

## 5. Pendiente de confirmar (ver preguntas al usuario)

1. **Nombre de usuario/org de GitHub** y si el repo es `joseluisgs/SwingLab` (✅ confirmado).
2. **Dominio**: ¿netlify.app de inicio o dominio propio ya?
3. **Package manager**: npm (default) vs pnpm — decidir con vue-architect.
4. Monorepo NO aplica (SPA única).

---

*Ver también: 03-MARCA-INTERFAZ-UI.md (UI/temas), ESTUDIO-TWU.md (física).*
