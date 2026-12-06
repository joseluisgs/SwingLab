# ✅ Requisitos y decisiones confirmados (v1)
## Fuente única de verdad de QUÉ construimos — *SwingLab*

> Decisiones validadas directamente por José Luis (04/12/2026).
> Si algo no está aquí, no está decidido → preguntar antes de implementar.

> ## 🟢 ESTUDIO COMPLETO — LISTO PARA CONSTRUIR (04/12/2026)
> **16 documentos** (`ESTUDIO-TWU` + 01-15) cubren: fórmulas verificadas,
> recetas, marca/interfaz, cintas, Git/CI, requisitos **D1-D29**, rigidez,
> testing, matrices Ezone, contenido, pros/contras, auditoría profesional (C1-C5
> + iteración 2), auditoría de nombre, pedagogía (D25-D28) y stack (D29).
> **Todo apuntado. Falta únicamente la orden «apunta todo» para empezar el
> scaffold** (Vue 3 + Vite + TS estricto + Vitest + Playwright + Netlify).
> Pendientes menores de §4 (package manager, dominio, Netlify, publicar docs)
> se resuelven en el propio scaffold sin bloquear.

---

## 1. Decisiones confirmadas

| # | Área | Decisión |
|---|---|---|
| D1 | **Persistencia** | **LocalStorage / IndexedDB** en el dispositivo. Sin backend, sin login, sin nube. Guardar: raquetas del usuario, personalizaciones, experimentos, preferencias (idioma/unidades/tema). Export/import manual opcional. |
| D2 | **PWA** | **PWA completa**: manifest + service worker + offline (usable en pista/taller sin cobertura). Icono propio (spec en 03-MARCA §7). |
| D3 | **Catálogo de raquetas** | **Por ahora: solo Yonex Ezone 2025 300g como plantilla** + entrada manual de specs por el usuario. El catálogo amplio de modelos reales va en **iteraciones posteriores** (hoy no hay mediciones fiables de specs de fábrica de otros modelos — curar con cuidado antes de publicar cifras). |
| D4 | **Exportar/compartir** | **Los tres**: imagen PNG del resultado + **PDF informe técnico** + **enlace compartible** (config codificada en URL, sin backend). |
| D5 | **Motor consejero** | **Reglas deterministas** (árbol "sintoma → recomendación" alimentado por las fórmulas y umbrales de los docs 01/02/04). Explicable, offline, testeable. Sin IA en v1. |
| D6 | **Gráficos** | **SVG 2D animado** (vista frontal de raqueta, capas, drag de cinta, balance animado, punto dulce morph). Sin Three.js en v1. |
| D7 | **Repo GitHub** | **Público** → `joseluisgs/SwingLab` (✅ creado; el directorio local se mantiene `PersonalizaTusRaquetas`). Actions + Netlify conectados. |
| D8 | **Soporte navegador** | **Últimos 2 años** (Chrome/Edge/Firefox/Safari actual, iOS Safari 16+, Android Chrome gama media). Sin soporte legacy. |
| D9 | **Despliegue** | **Netlify** (ver 05-GIT-CICD-NETLIFY.md). |
| D10 | **Git** | **GitFlow reducido**: `main` = **solo producción** (avanza por merge desde `dev` **con tag** `v*`), `dev` = integración, `feature/*`. **Toda rama `feature/*` nace en `dev` y muere en `dev`** (merge `--no-ff` + borrado). **Al remoto solo se suben `dev` y `main`: PROHIBIDO subir `feature/*` u otras ramas locales** — si se sube algo indebido, se borra de inmediato (`git push origin --delete`). Commits convencionales. |
| D11 | **Idiomas** | **es-ES por defecto** + en. Cambio en vivo. |
| D12 | **Unidades** | **Métrico por defecto** + imperial en vivo (sin re-pedir datos). |
| D13 | **Temas** | **Claro + oscuro**, persistencia + `prefers-color-scheme`, paleta exacta de joseluisgs.dev (03-MARCA). |
| D14 | **Referencia de test** | **Yonex Ezone 2025 300g** para validar TODA fórmula (specs y experimentos en ESTUDIO-TWU.md). |
| D15 | **Alcance de flujos** | **Directo** (quiero X → cómo lo consigo) + **Inverso** (qué he hecho → qué efecto tiene) + **Consejero** (síntoma → receta), como TWU. |
| D16 | **Lenguaje** | **TypeScript estricto** (`strict`, `noUncheckedIndexedAccess`...) — NUNCA JavaScript. `typecheck` bloqueante en CI. |
| D17 | **Testing** | **Vitest** para los servicios TS puros y duros (física, unidades, i18n, reglas) con cobertura ≥ 90% en `physics/**`. Tests de componentes opcionales (Vue Test Utils). **Playwright E2E para TODO**, en TODOS los dispositivos (8 proyectos: Chromium/Firefox/WebKit + iPhone 13/Pixel 5/iSE + iPad), SIEMPRE como puerta de calidad. Ver `08-TESTING-CALIDAD-PLAYWRIGHT.md`. |
| D18 | **Idioma y vocabulario** | **Español de España con normas RAE** siempre que exista equivalente: *raqueta, encordado, cuerda, plomo, cinta, tensión, punto dulce, **base del puño**, **punto de suspensión**, aro, garganta*. Anglicismo solo si es sigla técnica consagrada (SW, TW, RA, MGR/I) o término ya asimilado. Ortografía es-ES (tildes, «solo» sin tilde, comillas «», guion). Cero calcos del inglés en la UI. **Verificado en el DLE (04/12/2026):** ❌ *culatín* = «suplemento plegable de las **metralletas**», no aplica a raquetas → usar **base del puño** (RAE «puño» 2.a/2.c: *parte por donde se coge el bastón*; sin. empuñadura, mango). ❌ *distancia de colgamiento* = calco de *hanging distance* → usar **distancia de suspensión** (RAE «suspensión» 1.a da el ejemplo del **punto de suspensión** de un péndulo). |
| D19 | **Apartado «Física» (modo friki)** | Pestaña independiente que explica **cada fórmula con causa-efecto**: qué la determina, fórmula viva con unidades, slider que muestra Δ en directo + reacción en el SVG. 7 bloques: peso/balance, swingweight, twistweight, MGR/I y punto dulce, rigidez/torsión, cuerdas/patrón/longitud, péndulo TWU. Las fórmulas mostradas son **literalmente** las funciones de `src/services/physics/*` (mismo código, mismo test). Fuente: `01-FORMULAS.md` + `07-RIGIDEZ-Y-TORSION.md`. No es el flujo principal: accesible desde el menú. |
| D20 | **Sección «Acerca de»** | Bio del autor (José Luis González Sánchez, PhD), enlaces a web personal (`joseluisgs.dev`), repositorio y redes (X, LinkedIn, Instagram, YouTube), créditos de fuentes y licencia MIT. Textos bilingües listos en `10-CONTENIDO-ACERCA-ADVERTENCIAS.md`. |
| D21 | **Sección «Advertencias»** | Aviso de primera visita (una vez) + pestaña permanente: medidas **orientativas**, no sustituyen a máquinas profesionales especializadas; objetivo = **guía de experimentación y conocimiento** antes de aplicar cambios o pedir medida profesional. Exposición en modal, pestaña, pie de Física, resultados, exportes PNG/PDF y enlace compartible. Textos ES/EN en `10-CONTENIDO-ACERCA-ADVERTENCIAS.md`. |
| D22 | **Pros y contras obligatorios** | Toda opción/receta de personalización se presenta con **LO QUE GANAS / LO QUE PAGAS** (12 vs 3/9 vs 10/2, polarizado vs depolarizado, tensiones, patrones) + **alternativa B** con sus contras. Selector de perfil que reordena recetas (potencia/torsión/punto dulce/brazo/maniobrabilidad). Fuente: `11-PROS-CONTRAS-OPCIONES.md`. |
| D23 | **Nombre del producto** | App: **SwingLab** (marca corta, bilingüe, aire de laboratorio técnico). Repo remoto: `joseluisgs/SwingLab` ✅. Directorio local: se mantiene `PersonalizaTusRaquetas` (no renombrable en caliente). Tagline: *«SwingLab — la física de tu raqueta, en el bolsillo»*. |
| D24 | **Diseño espectacular (NO NEGOCIABLE)** | **Diseño moderno, animaciones y presentación de la información increíbles son requisito duro**, no aspiracional. Afecta a TODA la app: transiciones de datos (conteo, spring del balance), gráficos espectaculares (SVG animado), microinteracciones, jerarquía visual impecable, estados vacíos/carga diseñados, coreografía de entrada. **Nada se da por bueno si no se ve y se siente profesional en móvil, tablet y escritorio.** Verificado con Playwright E12/E13 (animaciones + regresión visual) y checklist `08-TESTING` §4.4. |
| D25 | **Tutoriales por sección** | Cada sección tiene un **tutorial breve** (coach marks, 3-6 pasos sobre la interfaz). **Solo se muestra la primera visita** (guardado en LocalStorage); después nunca solo, siempre con botón **«¿Cómo funciona?»**. Ajustes: «repetir todos», modo «solo a petición». Nunca bloqueante (✕ en cualquier paso). Ver `14-TUTORIALES-APRENDIZAJE.md` §1. |
| D26 | **Sección «Aprendizaje»** | Ficha por parámetro para novatos: ¿qué es?, ¿cómo se mide?, ¿qué pasa si lo subo/bajo?, ¿qué lo cambia?, síntoma típico, advertencia, ver también — con mini-sliders animados, glosario, nivel avanzado (fórmula) desplegable y **ruta de 7 fichas** con progreso. Ver `14` §2. |
| D27 | **Laboratorio visual (jugar sin números)** | Taller visual para entender *por qué*: **«¿por qué 32 cm?»** con fulcro arrastrable y torques visibles (Στ = 0), **mesa de trabajo** (arrastrar plomo a la silueta y ver balance/SW/punto dulce moverse en vivo), taller de punto dulce, de cuerdas/tensión y del asa. Sin formulario: se mueve, se ve, se entiende. Ver `14` §3. |
| D28 | **10 ideas novedosas** | Complementos «de la app soñada»: mesa de trabajo, traductor de sensaciones, duelo A/B ciego, diario de sensaciones, ruta del novato, tu raqueta vs. el circuito, simulador descentrado, péndulo con el móvil, modo hipótesis «¿qué me pasa si…?», ficha/QR del setup. Prioridad en `14` §4-§5. |
| D29 | **Sistema de estilos** | **CSS moderno con tokens propios (`--sl-*`), SIN framework** (sin Tailwind). `tokens.css` = espejo literal de `03-MARCA` (fuente única de verdad). CSS nativo: `clamp()`, `:has()`, container queries, `@layer`, `dvh`, `tabular-nums`, `@keyframes`, transiciones GPU. Motivo: la app es física+SVG+animación, no formulario/layout — el CSS a medida que D24 exige se escribiría igual con Tailwind; así, un solo sistema auditable. Detalle completo en `15-TECNOLOGIAS-STACK.md` §3. |
| D30 | **Licencia** | **MIT** — confirmada por el autor (04/12/2026: «déjala MIT por ahora»). Fichero `LICENSE` con copyright «José Luis González Sánchez». Revisar antes de lanzamiento o monetización, junto con la marca (doc 13). |

---

## 2. Alcance de la iteración 1 (MVP) — confirmado por José Luis (04/12/2026)

> ⏸️ **TODO APUNTADO. NO SE EMPIEZA A CONSTRUIR hasta la orden «apunta todo»**
> (o luz verde equivalente de José Luis). Hasta entonces: solo documentación.

### 2.1 Base del MVP
> Orden pensado para tener algo usable pronto y validar el motor físico.

1. **Motor físico** (`PhysicsEngine`): balance, ΔSW, ΔTW, MGR/I, RW, punto dulce
   (docs 01) + tests unitarios con la Ezone (cobertura ≥ 90%).
2. **Shell de la app**: Vue 3 + Vite + router, i18n (es/en), temas claro/oscuro,
   unidades métrico/imperial, layout responsive (móvil-first, 03-MARCA §5).
3. **SVG de la raqueta** con capas: marco, cordaje, grip, zonas de reloj,
   punto dulce, centro de masas, eje SW — animaciones core (03-MARCA §6).
4. **Flujo directo**: especificaciones base (Ezone precargada) + añadir componentes
   (overgrip, antivibrador, cuerdas, cinta por zonas) → resultados animados en vivo.
5. **Flujo inverso**: elegir qué has cambiado → ver efecto en todos los parámetros.
6. **Consejero por reglas**: mapeo síntoma → receta (tablas 02-GUIA §4.2).
7. **Export**: PNG + enlace (PDF puede ir al final del MVP).
8. **PWA + Netlify + GitFlow + Actions** (05-GIT-CICD).

### 2.2 Críticos del MVP (apuntados por José Luis — 12-AUDIT-PROFESIONAL)

| # | Feature | Detalle acordado |
|---|---|---|
| C1 | **Matching de set** | El flujo nº 1 del profesional: 4-6 raquetas idénticas; **referencia = la más pesada** (masa solo se añade); igualar peso → balance → SW; tolerancias **±1 g, ±1-2 mm balance, ±3-5 SW**; tabla de desviaciones por marco + receta de igualación. |
| C2 | **Bitácora / versiones con deshacer** | Evolución, no solo estado actual: versiones A/B/C del setup, deshacer/rehacer, notas por sesión. |
| C3 | **Ciclo de vida del encordado** | Fecha de encordado + horas → «tensión efectiva actual» y aviso «te toca reencordar»: **poly ~41% de pérdida, nylon ~21%, gut ~15%**. |
| C4 | **Comprobador ITF** | Regla 4 + Apéndice II: longitud ≤ **73,7 cm (29 in)**, ancho ≤ **31,7 cm (12,5 in)**, área de golpeo ≤ **39,4 × 29,2 cm (15,5 × 11,5 in)**; adornos fijos (nada móvil); antivibrador inferior. Avisa si la configuración es legal. |
| C5 | **Export/import JSON** | Todas las raquetas + versiones a JSON (y restauración) — sin esto los datos del navegador se pueden perder. |

### 2.3 Iteración 2 (apuntada)

- **Ficha de encordado** (cuerda, calibre, tensión, patrón, fecha, nudos)
- **Simulador de golpe descentrado** (Cross & Lindsey 2019: rebote 0,4 centro → 0,1-0,2 borde)
- **Asa / build-up** (sleeves, calibre, cuero vs sintético)
- **Recetas guardadas** (biblioteca del usuario + aplicar a otra raqueta)
- **Perfil del jugador** (nivel, brazo, estilo) para sesgar el consejero
- **Modo medición guiada** (cómo pesar, balance en el borde, método del péndulo)
- **Ficha imprimible (PDF)** de la raqueta

**Frikis (si hay tiempo):** SW con el móvil (péndulo), mapa de impactos,
launch angle por patrón/tensión, QR del setup, glosario interactivo.

### 2.4 Fuera de alcance (decidido)

Catálogo amplio de raquetas (hasta nuevo aviso), chat IA, multi-idioma extra,
cuentas/nube, notificaciones push de servidor (ver `12` §4).

### 2.5 Pedagogía (D25-D28)

Tutoriales por sección, sección «Aprendizaje», laboratorio visual y las 10
ideas → prioridad según `14-TUTORIALES-APRENDIZAJE.md` §5.

---

## 3. Restricciones de calidad ("nivel profesional ATP")

> 🚫 **NO NEGOCIABLE (D24):** diseño **espectacular**, moderno y una experiencia
> de usuario **increíble** en animaciones y presentación de la información.
> Si no se ve y se siente profesional en móvil, tablet y escritorio → **no se
> aprueba**, da igual que la física cuadre. Este criterio se revisa en cada PR
> (checklist `08-TESTING` §4.4 + capturas E13).

- [ ] Toda fórmula validada contra TWU/Matcheur/TW (docs 01/02) y contra la Ezone.
- [ ] Nunca inventar specs: si un dato no se conoce, el usuario lo introduce
      (regla: "si no hay base, solo se muestran Δ, no absolutos").
- [ ] Advertencias TW visibles: SW irreversible, no cargar punta en HH sin contrapeso,
      simetría 10/2 y 3/9, límite 3" de cinta en punta.
- [ ] El usuario VE el cambio: animación de balance, deltas, punto dulce (03-MARCA §6).
- [ ] **Diseño espectacular**: coreografía de datos (conteo, spring, morfo),
      microinteracciones en cada control, estados vacío/carga/error diseñados,
      gráficos animados, 60 fps en gama media (D24).
- [ ] 60 fps en móvil gama media; sin scroll horizontal nunca; touch ≥ 44 px.
- [ ] `prefers-reduced-motion` y tema oscuro sin regresiones.
- [ ] i18n: cero strings hardcodeados; unidades por `Intl` + factores del doc 03 §4.2.

---

## 4. Abierto / por confirmar (NO dar por supuesto)

| Pregunta | Nota |
|---|---|
| Nombre exacto del repo al crearlo | ✅ `joseluisgs/SwingLab` (creado; app se llama **SwingLab**) |
| Package manager (npm vs pnpm) | Decidir con vue-architect en el scaffold |
| Dominio final (netlify.app vs dominio propio) | El usuario "publicará en Netlify" — ¿dominio propio? |
| ¿Alta en Netlify desde cuenta personal o team de Joséluis? | Acceso/organización de Netlify |
| ¿Mantener `docs/estudio-twu/` en el repo público? | El estudio es valioso; ¿lo publicamos como documentación del proyecto? |
| Fecha/límite de la iteración 1 | El usuario dice "poco a poco" — ritmo sin fecha |
| PDF: ¿jsPDF o imprimir a PDF del navegador? | Decisión de implementación |
| ¿Incluir "matching de raquetas" (igualar ejemplares) en MVP? | ✅ **SÍ — C1** (apuntado 04/12/2026, ver §2.2) |

---

*Ver: ESTUDIO-TWU.md · 01-FORMULAS.md · 02-GUIA-TRUCOS-TW.md ·
03-MARCA-INTERFAZ-UI.md · 04-TIRAS-PLOMO-TUNGSTENO.md · 05-GIT-CICD-NETLIFY.md*
