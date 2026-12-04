# 📚 Índice maestro — Documentación de *SwingLab*
## Lee en este orden

> 🟢 **Estado: ESTUDIO COMPLETO (04/12/2026) — 17 docs, D1-D30, todo apuntado.**
> Siguiente paso: **`16-PLAN-IMPLEMENTACION.md`** — orden de construcción de
> fácil a difícil. El scaffold, el shell, el motor, Física y la matriz de
> Playwright ya están hechos y en verde.

| # | Documento | Qué contiene | Estado |
|---|---|---|---|
| 0 | `ESTUDIO-TWU.md` | Análisis de las 3 herramientas TWU con Playwright + capturas + experimentos con la Ezone | ✅ |
| 1 | `01-FORMULAS.md` | **Catálogo completo de fórmulas** (balance, SW, TW, MGR/I, RW, péndulo, punto dulce, cuerdas, longitud) con verificación numérica | ✅ |
| 2 | `02-GUIA-TRUCOS-TW.md` | Guía práctica TW: recetas A-F verificadas, reglas de oro, biblioteca de recetas, mapeo síntoma→acción, glosario | ✅ |
| 3 | `03-MARCA-INTERFAZ-UI.md` | **Paleta exacta de joseluisgs.dev**, temas claro/oscuro, i18n es/en + unidades métrico/imperial, responsive, animaciones, favicon/PWA, a11y | ✅ |
| 4 | `04-TIRAS-PLOMO-TUNGSTENO.md` | Mercado de cintas: densidades Pb 11,34 / W 19,25 g/cm³, g/pulgada por ancho, guía de "tamaño" (objetivo → gramos → pulgadas) | ✅ |
| 5 | `05-GIT-CICD-NETLIFY.md` | **Netlify + GitFlow reducido (main/dev/feature) + GitHub Actions**, netlify.toml, gates de CI | ✅ |
| 6 | `06-REQUISITOS-DECISIONES.md` | **Fuente única de verdad**: D1-D30 confirmadas por José Luis + alcance MVP + pendientes | ✅ |
| 7 | `07-RIGIDEZ-Y-TORSION.md` | RA vs rigidez torsional (G·J), rigidez dinámica por zona de plomo (Rod Cross 2001), tabla "qué cambia y qué NO" | ✅ |
| 8 | `08-TESTING-CALIDAD-PLAYWRIGHT.md` | **Vitest (TS puro duro) + Playwright E2E total en todos los dispositivos**, matriz de 8 proyectos, checklist de calidad profesional | ✅ |
| 9 | `09-MATRICES-EZONE.md` | **Matrices fábrica vs personalizado de la Ezone 2025**: encordado, overgrip, antivibrador, plomo por zona (12 / 10-2 / 3-9 / garganta / base del puño), tensión, 16x19 vs 18x20, longitud, receta completa | ✅ |
| 10 | `10-CONTENIDO-ACERCA-ADVERTENCIAS.md` | Textos bilingües ES/EN de «Acerca de» y «Advertencias» (medidas orientativas) | ✅ |
| 11 | `11-PROS-CONTRAS-OPCIONES.md` | **LO QUE GANAS / LO QUE PAGAS** de cada opción (12 vs 3/9, polarizado, tensiones, patrones) + reglas de dosificación | ✅ |
| 12 | `12-AUDIT-PROFESIONAL.md` | **Auditoría como profesional del sector**: qué falta (matching, bitácora, ITF, encordado, export/import…) con encaje solo-cliente | ✅ |
| 13 | `13-AUDIT-NOMBRE-SWINGLAB.md` | **Auditoría de nombre**: apps en uso, marcas, dominios — veredicto y opciones | ✅ |
| 14 | `14-TUTORIALES-APRENDIZAJE.md` | **D25-D28**: tutoriales por sección, sección de Aprendizaje, laboratorio visual («¿por qué 32 cm?») y 10 ideas novedosas | ✅ |
| 15 | `15-TECNOLOGIAS-STACK.md` | **Stack tecnológico completo**: Vue/Vite/TS, CSS con tokens, animaciones en 3 capas (CSS+spring propio+GSAP opcional), SVG interactivo, IDB, PWA, testing, CI, presupuestos de rendimiento | ✅ |
| 16 | `16-PLAN-IMPLEMENTACION.md` | **Plan de construcción de fácil a difícil**: qué ya está hecho, 8 tareas ⭐ fáciles, 7 ⭐⭐ medias, 5 ⭐⭐⭐ difíciles y 5 ⭐⭐⭐⭐ — con orden de ejecución en 4 fases | ✅ |
| — | `capturas/` | 3 screenshots de TWU (input, resultados, worksheet) | ✅ |

## Resumen ejecutivo (si solo vas a leer una cosa)

1. **Física verificada** (01): todas las fórmulas cuadran con TWU y Matcheur
   hasta el decimal — el motor de cálculo es fiable.
2. **Identidad** (03): paleta, Ubuntu, temas, es-ES + métrico por defecto, PWA.
3. **Decisiones** (06): TS estricto, SVG 2D, consejero por reglas, localStorage,
   Netlify, GitFlow, Playwright siempre.
4. **Calidad** (08): Vitest para la lógica dura, Playwright E2E en 8 dispositivos
   para todo lo demás — ningún merge sin la puerta de calidad verde.
5. **Diseño** (D24): **espectacular y no negociable** — animaciones increíbles,
   información impecable, profesional en todo dispositivo o no se aprueba.
