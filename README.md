# 🎾 SwingLab Tennis

> **La física de tu raqueta, en el bolsillo.**
> Herramienta de personalización de raquetas de tenis con cálculos reales,
> visualización interactiva y un análisis que razona _por qué_ — no solo _cuánto_.

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vitest](https://img.shields.io/badge/Vitest-unit-729b1b?logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2ead33?logo=playwright&logoColor=white)](https://playwright.dev)
[![PWA](https://img.shields.io/badge/PWA-offline-blueviolet)](#)
[![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-blue)](LICENSE)

---

## ¿Qué es SwingLab Tennis?

SwingLab Tennis es una **SPA (aplicación de una sola página) en español e inglés** para
**personalizar raquetas de tenis** con criterio de laboratorio: introdues las
especificaciones de tu raqueta (o eliges una de plantilla, como la
**Yonex Ezone 2025 300 g**), añades modificaciones —plomo, cuerdas, tensión,
overgrip, antivibrador— y ves **en vivo**, con gráficos espectaculares, cómo
cambian:

| Magnitud                | Qué te dice                                                  |
| ----------------------- | ------------------------------------------------------------ |
| **Peso**                | Gramos totales tras cada modificación                        |
| **Balance**             | Centro de masas en mm/puntos HL-HH, con barra animada        |
| **Swingweight (SW)**    | Inercia al girar; potencia y «plow-through»                  |
| **Twistweight (TW)**    | Resistencia a la torsión: estabilidad en golpes descentrados |
| **MGR/I y punto dulce** | Dónde está y cómo se mueve la zona útil del cordaje          |
| **Rigidez y torsión**   | Qué cambia de verdad (y qué **nunca** cambia: el RA)         |

### Secciones

1. **Personalización** — dos pestañas: _«He puesto 4 g a 3 y 9»_ → la app te
   muestra **todo lo que cambia**; _«Quiero más potencia»_ → te dice **qué receta**
   aplicar.
2. **Experimentación** — pesas la raqueta: eliges masa y posición, añades todos
   los pesos que quieras y ves el informe resultante; o preguntas qué buscas y
   te damos recetas con su efecto y su cuidado.
3. **Análisis** — de los datos de tu raqueta a informe exportable (PDF + QR),
   con lo que dice el modelo: Δ por componente, dónde compensa poner masa,
   reparto aro↔mango y veredicto frente a lo típico.
4. **Física 🧪** — modo friki: cada fórmula explicada con **causa → efecto**,
   slider vivo y enlace al test que la valida.

## Principios (no negociables)

- 🇪🇸 **Español de España (RAE)** por defecto + inglés; **sistema métrico** por
  defecto + imperial — ambos conmutables en vivo.
- 📐 **Cálculos verificados**: cada fórmula está contrastada con la literatura
  especializada de ingeniería del tenis (Cross, 2001; Cross & Lindsey, 2019…).
  **Si un número es estimado, se marca como tal.**
- ⚠️ **Honestidad**: las medidas son **orientativas** — no sustituyen a una
  máquina profesional. SwingLab Tennis es una **guía de experimentación y conocimiento**
  antes de tocar la raqueta.
- 🚫 **Sin servidores, sin cuentas, sin cookies de terceros**: todo el cálculo
  ocurre en tu dispositivo (PWA, funciona sin conexión).
- ⚛️ **TypeScript estricto** + **Vitest** para la lógica de física y
  **Playwright E2E en todos los dispositivos** (escritorio, móvil y tablet).
- 🚫 **Diseño espectacular, NO negociable:** moderno, animaciones y presentación
  de la información **increíbles** — requisito duro del proyecto, verificado en
  cada PR con regresión visual. Si no se ve y se siente profesional en móvil,
  tablet y escritorio, no se aprueba.
- 🎨 Identidad visual heredada de [joseluisgs.dev](https://joseluisgs.dev)
  (tipografía Ubuntu, azul de marca, temas claro/oscuro).

## Estado

🟢 **Fase de estudio y diseño completada.** Toda la investigación está
documentada en [`docs/estudio-twu/`](docs/estudio-twu/INDICE.md):

| Doc                                                                                      | Contenido                                                |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [01-FORMULAS](docs/estudio-twu/01-FORMULAS.md)                                           | Catálogo completo de fórmulas verificado numéricamente   |
| [02-GUIA-TRUCOS-TW](docs/estudio-twu/02-GUIA-TRUCOS-TW.md)                               | Recetas y reglas de oro de personalización               |
| [03-MARCA-INTERFAZ-UI](docs/estudio-twu/03-MARCA-INTERFAZ-UI.md)                         | Paleta, temas, i18n, responsive, animaciones             |
| [04-TIRAS-PLOMO-TUNGSTENO](docs/estudio-twu/04-TIRAS-PLOMO-TUNGSTENO.md)                 | Mercado de cintas, densidades y guía de «tamaño»         |
| [05-GIT-CICD-NETLIFY](docs/estudio-twu/05-GIT-CICD-NETLIFY.md)                           | Netlify + GitFlow reducido + GitHub Actions              |
| [06-REQUISITOS-DECISIONES](docs/estudio-twu/06-REQUISITOS-DECISIONES.md)                 | **Fuente única de verdad**: decisiones D1-D23            |
| [07-RIGIDEZ-Y-TORSION](docs/estudio-twu/07-RIGIDEZ-Y-TORSION.md)                         | RA, rigidez dinámica, torsión y qué cambia de verdad     |
| [08-TESTING-CALIDAD-PLAYWRIGHT](docs/estudio-twu/08-TESTING-CALIDAD-PLAYWRIGHT.md)       | Estrategia de calidad Vitest + Playwright                |
| [09-MATRICES-EZONE](docs/estudio-twu/09-MATRICES-EZONE.md)                               | Matrices fábrica vs. personalizado con la Ezone 2025     |
| [10-CONTENIDO-ACERCA-ADVERTENCIAS](docs/estudio-twu/10-CONTENIDO-ACERCA-ADVERTENCIAS.md) | Textos de «Acerca de» y «Advertencias» (ES/EN)           |
| [11-PROS-CONTRAS-OPCIONES](docs/estudio-twu/11-PROS-CONTRAS-OPCIONES.md)                 | Pros y contras de cada opción (12 vs 3/9, polarización…) |

### Estado del build — iteración 1 ✅

Scaffold completo y en verde:

- Vue 3.5 + Vite 8 + **TypeScript estricto** (`strict`, `noUncheckedIndexedAccess`).
- Tokens `--sl-*` con la **paleta exacta de joseluisgs.dev**, verificada contra su CSS
  (incluido el acento oscuro `#7289da`, el `accent-soft #1438b824/29` y el hover).
- i18n **es-ES / en** e unidades métrico/imperial, conmutables en vivo.
- Shell: cabecera, router con carga perezosa, **menú burger + cajón** (< 1024 px),
  pie con autoría y redes. Iconos **Font Awesome** (misma librería que joseluisgs.dev).
- `src/services/physics/` — balance, swingweight, twistweight, MGR/I, RW, punto dulce
  con **40 tests Vitest** verificados contra TWU.
- CI en GitHub Actions: `lint · format:check · typecheck · vitest · build`.
- Bundle actual: **97 kB gzip** (presupuesto ≤ 180 kB).

### ▶ Siguiente paso

1. **Playwright** con la matriz de 8 dispositivos (D17) + un smoke E2E en CI:
   es la puerta de calidad y tiene que existir _antes_ de construir funcionalidad.
2. **Componentes**: specs base de la Ezone 2025 300 g, alta de componentes con
   Δ en vivo y el SVG interactivo de la raqueta.
3. **PWA**: manifest + iconos rasterizados desde `public/favicon.svg` (16/32/180/192/512 + maskable).

## Desarrollo

```bash
git clone https://github.com/joseluisgs/SwingLab.git
cd SwingLab
npm install
npm run dev        # desarrollo
npm run test       # Vitest (unidad)
npm run test:e2e   # Playwright (todos los dispositivos)
npm run build      # producción
```

Flujo Git: `main` (etiquetas `v*`) ← `dev` ← `feature/*` (commits convencionales).
CI con GitHub Actions; despliegue en Netlify. Detalle en
[05-GIT-CICD-NETLIFY](docs/estudio-twu/05-GIT-CICD-NETLIFY.md).

## Autor

**[José Luis González Sánchez, PhD](https://joseluisgs.dev)** — Doctor en
Informática y profesor de Desarrollo de Software (IES Luis Vives · Universidad
Carlos III de Madrid). Kotlin Trainer Certified by JetBrains · GitHub Campus
Advisor. Tenista de fin de semana obsesionado con los números.

📫 [Web](https://joseluisgs.dev) · [GitHub](https://github.com/joseluisgs) ·
[X](https://x.com/JoseLuisGSDev) ·
[LinkedIn](https://www.linkedin.com/in/joseluisgsdev) ·
[Instagram](https://www.instagram.com/joseluisgs.dev) ·
[YouTube](https://www.youtube.com/@joseluisgs)

## Aviso legal

Los cálculos de SwingLab Tennis son **orientativos** y se basan en fórmulas físicas
verificadas. **No sustituyen** a la medición con equipos profesionales
especializados. Úsala como guía de experimentación y conocimiento; modifica tu
raqueta bajo tu responsabilidad. Consulta la sección «Advertencias» de la app.

## Licencia

[MIT](LICENSE)
