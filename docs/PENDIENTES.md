# pendientes

Lista de tareas por completar, hacer y mejorar. Se va tachando conforme se
cierra.

**Protocolo (autor)**: el va escribiendo cosas y **esta lista es la cola**: se
apuntan en cuanto las dice y se procesan **cuando toca**, diciendo en todo
momento qué se está haciendo. Nada se salta el orden.

**Protocolo de trabajo**: antes de **pasar a una tarea nueva** se pide permiso
al autor y se actualiza la tabla de abajo con cómo vamos.

## tabla de tareas

| tarea | estado |
| --- | --- |
| tamaño igual en antes y después | ✅ hecha |
| pestañas consistentes en toda la app | ✅ hecha |
| scroll fantasma de 32 px | ✅ hecha |
| colores: azul antes / naranja después | ✅ hecha |
| naranja del «después»: elección del autor | ✅ hecha (`#ea580c`) |
| resumen en palabras «qué te ha aportado» | ✅ hecha |
| tema claro legible | ✅ hecha |
| configuración en dos columnas | ✅ hecha |
| tamaño de los gráficos | ✅ hecha |
| auditoría de textos (es + en, todas las vistas) | ✅ hecha — 11/11 e2e en verde |
| lecturas repetidas dos veces | ✅ hecha — al antes/después del informe de experimentación le faltaban peso, SW y TW; ahora repite **las mismas 6 lecturas del panel en vivo + el nodo**, con valores idénticos (medido en Chromium) |
| **remaquetado de la pestaña Pesos** (pedido del autor, 11/12/2026) | ✅ hecha — **píldoras** de posición (6, con «Posición libre») como **tabs** (`.sl-tablist`, mismos que Aprendizaje), **lista de pesos antes que los cuadros**, controles **centrados** y, **por debajo de 879 px, las tres cajas apiladas con los deslizadores del mismo ancho** (medido: 2+1 entre 760-860 antes; ahora 3 filas, 576/696/704/764 iguales), **masa centrada** (152/152 a 640, 15/15 dentro de la caja), **garganta corregida** (`widthAt` sigue los brazos: 1 bola hasta 22,7 cm, pareja hasta 68,1), **lista de experimentos guardados** (`SavedList` unificado `kind`), **balance a dos decimales**, **4 bordes que no se pintaban** y caja de error con `--sl-danger-bg`. Deslizadores **siempre visibles** (nunca ocultos). Informe: `docs/INFORME-EXPERIMENTACION-PESOS.md` |
| **PDFs** | ✅ hecha — tema oscuro ya imprime en claro, impresión de experimentación y sin transiciones en papel |
| **tipografías por sección + PDFs** (petición del autor) | ✅ hecha y **confirmada por el autor** (12/12/2026) — **Ubuntu (texto) + Ubuntu Mono (cifras y rótulos, tabulares) + KaTeX (fórmulas)**, mismas familias en PDF; comparativa de 4 familias sin ventaja de cambio |
| **sombreado del texto en gráficas y dibujos** (petición del autor) | ✅ hecha — halos quitados del diagrama y de las masas |
| **redondeo de masas partidas** (petición del autor): «1,5 no son dos masas de 0,8… los dos decimales son válidos» | ✅ hecha — helper `mass.ts` + test que obliga a que el texto cuadre con la suma; los 4 sitios a 2 decimales; verificado en la app («0,75 g») |
| **créditos: web de la API de raquetas en «Acerca de»** (petición del autor) | ✅ hecha — Racqix (https://www.racqix.com) añadido a «Créditos y fuentes» en es/en |
| **análisis de la librería de iconos (¿ayuda a la UX?)** (petición del autor) | ✅ análisis hecho — veredicto: **mantener lo actual y no expandir** (detalle abajo) |
| **datos reales de raquetas (API Racqix) + buscador en todas las secciones** (nuevo reto) | ✅ estudio (§8-§12) + **opción 3 híbrida** (IndexedDB + `localStorage`) + **interfaz en Análisis y Experimentación** (buscador `RacquetSearch`, badge **«De serie»** — hasta el 11/12/2026 se llamó «Del catálogo» —, miniaturas, mapeo `fromCatalog`) + **e2e `racqix.spec.ts` (48 en verde)** — verificado en Chromium con datos reales. **No se puede enchufar en Personalización ni Igualación: ambas siguen siendo `SectionPlaceholder`** («próximamente», sin formulario) |
| **bug: «Nuevo análisis» y «Nuevo experimento» no reinician** (petición del autor) | ✅ hecha — reproducido y arreglado: el aviso reaparecía al instante en análisis; en experimentación se quedaban pesos e informe (ahora `reset` limpia todo lo de pantalla) |
| **miniatura de la raqueta + ver en grande** (petición del autor) | ✅ hecha — `RacquetPhoto.vue`: miniatura + visor modal (Escape/×/clic fuera), sin hueco roto si no hay foto |
| **maquetación del buscador, la raqueta en grande en el informe y que no se borre la elección** (petición del autor) | ✅ hecha — etiqueta encima del cuadro, tarjeta «Raqueta elegida» debajo, identidad en `input.racquet` (aguanta informe, recarga, guardado y QR) y cabecera con marca · modelo · año a 40 px |
| **la raqueta en el PDF, visible en Experimentación y maquetación unificada** (petición del autor) | ✅ hecha — foto y nombre en la cabecera de papel, tarjeta visible también en «Pesos»/«Consejos» e idéntico bloque de «cargar datos» en las dos vistas (1180 px en x = 50 en ambas) |
| **«Cordajes»: nueva entrada de menú con la física de los cuerdas** (petición del autor) | ⬜ **analizada como futura mejora** — sin API de cuerdas; datos solo en páginas HTML (detalle abajo) |
| **consejos con mini-raquetas** (acordeón) | ✅ hecha — **10 consejos** con textos propios en es/en (fuera `experiment.advice.*`), acordeón con uno abierto a la vez, mini raqueta en solo lectura y gráfico de ΔSW/ΔTW/Δbalance calculado con nuestro motor. Fuentes en `docs/estudio-twu/21-CONSEJOS-PLOMO.md`. **Queda** el botón «aplicar receta» |
| curva de reparto de masa | ❌ **descartada por el autor** (12/12/2026) — «ha quedado horroroso»: se implementó (`MassCurve.vue`, barras por posición en «Dónde va cada peso»), se le vio en la web y la retiró; el componente, las claves `whereChart` y el test se eliminaron. La cola no la incluye |
| escenarios A/B | ⬜ |
| **botón «aplicar receta» en los consejos** (cierre de la tarea de consejos, 12/12/2026) | ✅ hecha — `aplicarReceta()` coloca los pesos del consejo en la escena (reemplazando), salta a la pestaña Pesos y el informe sale solo; botón con `faWrench` en el acordeón (es/en `experiment.tips.apply`), e2e nuevo en `experiment.spec` |
| **los componentes solo en el informe si el montaje los lleva** (bug del autor, 11/12/2026) | ✅ hecha — el informe de análisis sacaba «Peso de las cuerdas/overgrip/antivibrador» sin marcar nada; filtrado por `rule.requires` y verificado en **las dos vistas** (0 filas sin montar, 1 con «Encordada», 2 con overgrip; experimentación no los menciona) |
| **flaky del e2e bajo carga** | ✅ hecha — eran aserciones sin reintentos midiendo valores en movimiento: `expect.poll` en `learn.spec` y `analysis.spec` + `document.fonts.ready` en E10. Dos pasadas completas en verde |
| e2e `experiment.spec.ts` | ✅ hecha — 6 tests × 8 proyectos: flujo completo, «Nuevo experimento», aviso al recargar, PDF, consejos, píldoras/deslizadores y **lista de guardados**. Última pasada completa: **335 passed / 17 skipped / 0 failed** |
| capturas finales (escritorio, tablet, móvil) | ⏸ **no ahora**: hechas y **borradas** — mientras el producto siga cambiando se quedan obsoletas; se sacan al cerrar versión (decisión del autor, 11/12/2026) |
| **iconos de Font Awesome: dónde encajan** (petición del autor, 11/12/2026) | ✅ análisis hecho — lista **sí/no con razones** entregada **antes de tocar código** (informe §4). **Ampliación aplicada el 12/12/2026** tras «busca más sitios»: **17 iconos distintos en 11 ficheros** (~30 puntos de aplicación) (PDF, compartir/QR/descargar, guardar como, cargar/borrar, estados vacíos, ± de masa, añadir/quitar/limpiar, editar, empezar de nuevo, escáner, hero, tarjetas, acordeones, visor de foto, aviso). Coste ok (sin `library.add`, import uno a uno) |
| **fuentes: ¿estamos usando las mejores?** (petición del autor, 11/12/2026) | ✅ análisis hecho + **bug arreglado** — los CSS por subconjunto de `@fontsource` no declaran `unicode-range`: se bajaba **83 KB de latin-ext sin un solo carácter en español**. `main.ts` importa ahora los agregados → **275 → 207 KB (−68 KB, −25 %)**. Comparativa (Ubuntu 93 / Inter 71 / Plex 68 / Source 46 / mono 52→JetBrains 42): **recomendación mantener Ubuntu + Ubuntu Mono** (identidad + `MassDot` mide su ancho). **Pendiente de visto bueno** |
| **experiencia de usuario, homogeneidad y producto** (petición del autor, 11/12/2026) | ✅ informe entregado — `docs/INFORME-LAVADO-DE-CARA.md`: 11 rutas × 2 viewports con **0 errores, 0 desbordes, 0 campos sin etiqueta**; 4 hallazgos (escala h2, mayúsculas en Acerca, táctil del enlace, 3 rutas «próximamente») |
| **lavado de cara: escala h2 + R-11 + táctil** (del informe anterior, 12/12/2026) | ✅ hecha y vista por el autor (12/12/2026) — tokens `--sl-text-h2` (22 px) y `--sl-text-h3` (18 px) unifican las 8 rutas (antes 16/18/22/28); Acerca sin `uppercase` (R-11); enlace «← Inicio» **58×25 → 74×44 px** en los 3 placeholders |
| **unificación de rótulos entre Análisis y Experimentación** (petición del autor, 12/12/2026) | ✅ hecha — parejas exactas: **«Nuevo análisis» / «Nuevo experimento»** (antes «Empezar de nuevo» / «Empezar uno nuevo»), **«Cargar el análisis guardado» / «Cargar el experimento guardado»** (antes «Cargar el último experimento»), mismo hint **«Puedes cargarlo o empezar uno nuevo»** y mismo título (antes «…guardado en este dispositivo»). El banner se cierra al pulsar «Siguiente: pesos» para que no convivan dos «Nuevo experimento». es/en + captura de los dos banners |
| **«Descargar PDF» junto al QR** (petición del autor, 12/12/2026) | ✅ hecha — el botón vive ahora en `QrPanel` (las dos vistas, idéntico): **[Descargar QR] · [Copiar enlace] · [Descargar PDF]** en azul con `faFilePdf`; fuera de `.sl-report__actions` (análisis) y del bloque propio de `ExperimentReport` (antes cada uno tenía el suyo, «Guardar en PDF»). Clave nueva `analysis.save.pdf`; **sin usar quedan `analysis.report.print` y `experiment.report.print`** (borrarlas solo con tu permiso). Test e2e adaptado |
| **banda del punto dulce en la regla: azul discontinuo del «antes»** (petición del autor, 12/12/2026) | ✅ hecha — en la regla, **el «después» se queda relleno como siempre** (naranja en experimentación, azul en análisis) y se **añade encima la banda del «antes» en azul discontinuo y sin relleno** (`ruleBandBefore`, `stroke-dasharray: 4 5`), al estilo de la marca de balance del antes. En análisis no hay antes, así que su regla no cambia. Primero lo hice mal (cambié el rect del después) y el autor lo rectificó |
| **PDF en Experimentación: no hay botón** (petición del autor, 11/12/2026) | ✅ hecha — botón «Guardar en PDF» en `ExperimentReport.vue` con `window.print()`; el CSS de papel ya existía; verificado en medio `print` (botón oculto, informe y escena visibles, pestañas fuera) |
| **experimentación: no se puede empezar uno nuevo y recargar lo borra** (petición del autor, 11/12/2026) | ✅ hecha — botón **«Nuevo experimento»** en la pestaña Pesos (limpia datos, pesos, selección y pestaña) + **aviso al recargar** con «Cargar el experimento guardado» / «Nuevo experimento» (antes se perdía en silencio: `writeLast` guardaba pero nadie leía; **rótulos unificados el 12/12/2026** con la pareja de Análisis — antes decía «Cargar el último experimento» y «Empezar uno nuevo»). Verificado en Chromium |
| **sanitizar el SW del catálogo (va con cuerdas)** (petición del autor, 11/12/2026) | ✅ hecha — `sanitizeSw()` en `toEntry()`: descarta el SW imposible/relleno (**577 de 715 son el 320 exacto**) y descuenta **28,8** de cuerdas al SW encordado → **Ezone 320 → 291,2**. **Cerrado el 12/12/2026**: la normalización de peso/balance de la rama «pareja encordada» y el rango de SW en `validate.ts` (aviso `warnInput`) ya estaban desde `5a454dd` — la nota «queda» era anterior a ese commit. **Bug hallado y arreglado al medir el catálogo real (1301 fichas)**: la junior B-Fly de 155 g se normalizaba a **137 g y balance 196,8 mm** (fuera de rango) → guardia `sinCuerdas < WEIGHT_RULE.min` que la deja tal cual; **problemas de peso: 4 → 0**. Queda como está el SW 206 de la junior de 222 g (fuera de la banda típica de adulta, pero válido) |
| **mejorar el motor de búsqueda: la variante que solo está en el slug** (petición del autor, 11/12/2026) | ✅ hecha — `variantOf()`/`displayName()` completan el nombre con la variante del slug («Pure Drive VS», «Aero Pro Drive GT Plus») sin repetir lo que ya se ve en la línea de specs, el nombre viaja en `RacquetRef.name` y `searchRacquets()` **ordena por relevancia**. Verificado: «pure drive vs» → una sola ficha y el informe titulado «Babolat Pure Drive VS». **1186 de 1301 fichas (91 %)** afectadas |
| **auditoría de componentes obsoletos y código muerto** (petición del autor, 11/12/2026) | ✅ **hecha y borrado** — 0 componentes sin usar; fuera `gsap` + `@vueuse/core`, `og.jpg`, **33 claves i18n** (es/en), **reglas CSS muertas en 9 ficheros** y **7 exports muertos**. Se conservan `RECIPES` (tarea pendiente), los exports solo-de-tests y las páginas de referencia |
| desbordes a 320 px | ✅ hecha — ver «mejorar» abajo (nuevo e2e E11) |
| **PNG/JPG de nuestra imagen + `og:image`** (petición del autor): «completar el SEO cuando se pegue enlaces en Twitter o redes sociales o WhatsApp» | ✅ hecha — `public/og.png` 1200×630 (SwingMark en blanco sobre azul Discord `#5865F2`, viewBox recortado: raqueta 358×252 → 558×442), metas `og:image` + `twitter:image` con URL absoluta y `twitter:card` a `summary_large_image`. Fuente: `brand/og-source.html`. **Falta** pegarla en los validadores de FB/X cuando se despliegue |
| commit de esta tanda | ✅ hecho — `43be458` (informe + fuentes), `fd46e34` (lavado de cara + iconos) y `e6a75a2` (tareas 3/5, rótulos, PDF y regla) con permiso del autor (12/12/2026); el anterior, `6096f90` |
| mejoras | ⬜ — R-11 reescrita ✓, desbordes y chunks cerrados; la «frase del plomo» la descartó el autor (11/12/2026) |

## en curso

- [x] **tamaño igual en antes y después** (petición del autor): los símbolos
      de los dos estados tienen que ir con el **mismo tamaño** — solo cambian
      color y posición. Si el «antes» es más grande, el círculo azul envuelve
      al naranja y **parece que uno queda dentro del otro**, y no se aprecia el
      desplazamiento. Hecho: radio de CoP y nodo `13 → 9`, y la marca de las
      barras del informe ahora es tan ancha como la actual. Validado con
      captura ampliada: mismo radio, el azul va discontinuo para que asome el
      naranja.
- [x] **pestañas inconsistentes en toda la app** (petición del autor): había
      tres estilos distintos. Ahora **todos usan `.sl-tablist` / `.sl-tab` de
      `lab.css`**: píldora gris para las inactivas y **activa en azul sólido
      con sombreado** (`box-shadow: var(--sl-elev-1)`), que es el sombreado
      que al autor le gustaba de Experimentación. Convertidas
      Experimentación, Personalización y el segmentado de Configuración;
      borrados los estilos propios `.sl-exp__switch`/`.sl-exp__btn` y
      `.sl-flow__switch`/`.sl-flow__btn`.
- [x] **scroll fantasma de 32 px en todas las vistas cortas**: `.sl-main`
      calculaba su alto con `--sl-header-h` (60 px) cuando la cabecera real
      mide ~113 px con la navegación en su fila. Arreglado con `#app` como
      columna flexible (`base.css`) y `.sl-main { flex: 1 0 auto }`: el main
      completa la ventana y el pie queda abajo, sin hueco y sin scroll.
      `/configuracion` a 1280×900: **900 px de contenido, sin scroll**.

- [x] **informe exp 5 — azul antes / naranja después**: el «antes» se queda
      en el azul de la app («como estábamos») y el «después» va en naranja —
      así el naranja no queda como fondo grande en el tema oscuro. Aura,
      banda, CoP, nodo, línea de balance, fulcro, regla, leyenda y marcas de
      las barras en los dos colores. La línea de balance del «después» va
      sólida: con las dos discontinuas y a milímetros los guiones se mezclaban
      y la línea salía moteada.
- [x] **resumen en palabras del experimento**: sección «Qué te ha aportado»
      al principio del informe — el cambio contado en lenguaje natural (qué
      significan las cifras), solo con las magnitudes que se han movido, en
      `es-ES.json` y `en.json` (`experiment.report.effects.*`).
- [x] **textos del experimento**: mayúscula inicial, mayúscula después de cada
      punto y siglas en mayúsculas (QR, SW, TW, RA, MGR/I, HL), en `es-ES.json`
      y `en.json`.
- [x] **«vaciar todos» → «limpiar todo»**.
- [x] **lint**: `playwright-report/` y `test-results/` fuera del alcance de
      eslint (rompían el `check`).

## por hacer

- [x] **configuración en dos columnas** (petición del autor): en pantallas
      grandes, **dos columnas de dos** (tema · idioma / unidades · balance);
      por debajo de 900 px, **una columna**. Hecho en
      `ConfiguracionView.vue` con `grid-template-columns: repeat(2,
      minmax(0, 1fr))`; título y entradilla ocupan las dos columnas.
      Validado a 1280×900: **sin scroll**; a 412 px sigue en una columna.
- [x] **tema claro ilegible** (petición del autor): en oscuro las letras se
      leen bien, pero en claro **todo estaba demasiado claro y costaba leer**.
      Ajustado en `tokens.css` (tema claro): texto tenue `#3c3c43c7 → #3c3c43e0`
      (contraste 5,6 → **7,6**), texto sutil `#3c3c438f → #3c3c43bf`
      (**3,1 → 5,2**, antes no llegaba a 4,5), dibujo técnico `#6d6f7a →
      #63656f` (5,0 → 5,8), bordes `#c2c2c4 → #a3a3a8` y rellenos de
      control algo más marcados. El tema oscuro no se ha tocado.
- [x] **lecturas repetidas dos veces** (pedido del autor): **todos** los
      datos en los dos sitios, no solo los que sirven para ver el antes y el
      después. **Hecho (11/12/2026)**: al bloque de **antes/después** del
      informe de experimentación le faltaban **peso, swingweight y
      twistweight** (solo tenía balance, centro de percusión, nodo y MGR/I).
      Ahí abajo salen **las mismas 6 lecturas del panel en vivo + el nodo**,
      con idénticos valores (medido en Chromium: en vivo `Peso 302,0 g ·
      300,0 g +2,0`, `Swingweight 290,1 · 286,2 +3,9`, `Twistweight 6,84 ·
      6,50 +0,34`… y el informe **igual**).
      - validación: `prettier` · `check` (216 tests) · `build` · e2e.
- [x] **tamaño de los gráficos** (petición del autor): en un monitor normal
      los gráficos de experimentación y análisis salían **inmensos**. Tope de
      `46rem` (736 px) centrado en `.sl-diagram` (RacquetDiagram) y en
      `.sl-stage` (WeightStage). Medido a 1536×864: escena de pesos **673 →
      480 px** de alto, diagrama del informe **895 → 634 px**. Los rótulos del
      SVG se quedan en su tamaño nominal (12-15 px) en vez de salir a 20-25 px.
      Por debajo de 736 px no cambia nada, así el móvil sigue igual.
- [x] **auditoría de textos de toda la app** (así lo pide el autor): revisados
      **uno a uno** los dos ficheros de idioma completos (771 líneas cada uno),
      `index.html` y los textos literales de las vistas (ninguno: todo pasa por
      los idiomas). Hecho:
      1. **expresiones**: «cargar el guardado» → **«Cargar el análisis
         guardado»** («el guardado» no es sustantivo), «salvar como» →
         «Guardar como» (consistente con «guardar en PDF»), «sálvalo» →
         «guárdalo», «pide timing» → **«exige golpear en el momento justo»**,
         «Motor de cálculo sobre las especificaciones» → «a partir de» (es y
         en).
      2. **tono**: frases ya reescritas por el autor verificadas; «bola» solo
         para la bola de tenis (los pesos se llaman peso/masa en todo el
         experimento).
      3. **RAE**: «+5,7 %» → «+5.7 %» en el inglés, «34.31» sin unidad →
         «34.31 kg·cm²», «p. ej.» inicial → «P. ej.», concordancia del pie
         del informe («es un cálculo… y no sustituye»).
      4. **mayúsculas**: mayúscula inicial en **todos** los rótulos, etiquetas,
         badges y botones de `analysis` y `learn` (es y en) —«Ver informe»,
         «Guardar como», «Tus datos», «Por defecto»…—, siglas en mayúsculas
         (RA, SW, RW, QR, PDF, CoP) y calcos fuera («lienzo», «puno»).
      5. **inglés**: un párrafo entero seguía **en español**
         (`learn.axisNSFeel`) traducido, «Este ↔ Oeste» → «East ↔ West»,
         grafías unificadas a Oxford (`-ize` + vocales británicas: centre,
         behaviour, manoeuvre, specialised) y «string bed» → «stringbed».
      6. **tests**: `analysis.spec.ts` actualizado a los textos nuevos —
         **11/11 e2e en verde** (analysis + i18n), `prettier` · `check` (162)
         · `build` ✅.
      - **dudas resueltas con el autor**: los 17 rótulos en mayúsculas del CSS
        (kickers, badges, claves de estadística) **son parte del diseño y se
        quedan**; «botones en mayúscula» = **mayúscula inicial** (como está,
        nada que cambiar).
      - **claves muertas detectadas** (no borradas, R-0/permiso):
        `analysis.feel.*`, `analysis.zones.*`, `analysis.diagram.balance/cop/node`,
        `balance.distance/points/both`.
- [x] **alternativas al naranja del «después»** (pedido del autor): contraste y
      distinción medidos y **elección del autor: `#ea580c`** en el tema claro
      (contraste 3,56 sobre blanco, distinción 2,80 contra el azul `#253c8d`;
      el `#c2410c` anterior apenas se distinguía: 1,92). Relleno suave
      `#ea580c2e`. El tema **oscuro se queda en `#e08a45`** (contraste 7,39;
      contra el azul oscuro ningún naranja distingue, solo salva el estilo
      sólido/discontinuo). Aplicado y verificado con captura.
- [x] **PDFs**: revisar **todos** — tipo y color de letra y colores de la
      raqueta en la impresión estaban mal. Hecho:
      1. **el tema oscuro solo es de pantalla**: el bloque de tokens oscuros
         de `tokens.css` y las zonas del MGR/I de `MgrBar.vue` van envueltos
         en `@media screen`, así que **en papel mandan siempre los tokens
         claros**. Antes, imprimir desde el tema oscuro salía ilegible
         (títulos claros sobre tarjeta blanca, badges blancos sobre gris y la
         raqueta en tonos de pantalla). Verificado: la captura del PDF en
         oscuro sale **idéntica byte a byte** a la del claro.
      2. **sin transiciones en papel** (`base.css`): al conmutar a `print`
         el fondo del body cambia de tema con una transición de 260 ms y la
         impresión podía pillar el color a medias (página gris o navy). En
         `@media print` se anulan transiciones y animaciones y el `body`
         queda en blanco.
      3. **`/experimentación` no tenía ninguna hoja de impresión** y sacaba
         pestañas, formulario y botones: nuevo `@page` A4, fuera pestañas,
         controles, ayudas, lista y botones; quedan escena, lecturas,
         informe antes/después y QR, con `print-color-adjust: exact` para
         que los colores de la raqueta (azul antes / naranja después) salgan
         en papel.
      4. **tipografía del informe**: la Ubuntu **sí carga en impresión**
         (comprobado: `document.fonts` en `loaded` con `print`, 400/700 y
         Ubuntu Mono); el título de la cabecera de papel pasa a **negrita**
         para igualar el de pantalla.
      5. **física**: `print-color-adjust: exact` para que los fondos de las
         fórmulas no se pierdan.
      - Validación: `prettier` · `check` (162) · `build` ✅ · e2e
        `analysis.spec.ts` **9/9** (incluido «el PDF lleva logo, pie y
        todas las gráficas») ✅.
- [x] **sombreado al texto en gráficas y dibujos** (petición del autor): «no
      entiendo el sombreado al texto en algunas gráficas y dibujos
      vectoriales, ensucia la lectura». Era el **halo** (`paint-order: stroke
      fill` + `stroke` de 4 px) alrededor de los rótulos del SVG. Quitado en
      los dos sitios donde existía: `RacquetDiagram` (`.sl-diagram__tag`, halo
      en `--sl-control`, el gris translúcido que se veía como mancha sobre el
      fondo claro) y `TwinRacquets` (`.sl-lab__mass text`, halo blanco sobre
      el dibujo). Ninguna línea cruza los rótulos en modo normal (la de
      balance empieza debajo del rótulo superior y termina sobre la regla) y
      los rótulos se pintan **los últimos**, siempre por encima de las marcas.
      Verificado en el CSS del build: sin `stroke` ni `paint-order`.
      `check` (162) ✅ · `build` ✅.
- [x] **redondeo de masas partidas** (petición del autor): en Experimentación
      salía «Masa: **1,5 g** · Se reparte en dos pesos de **0,8 g**» — y
      **0,8 + 0,8 = 1,6 ≠ 1,5**: el fallo era del **texto** (`fmt(x, 1)`),
      no de la física (el cálculo ya partía con **2 decimales**). Regla
      aplicada: **los dos decimales son válidos** → «0,75 g». Hecho:
      - helper nuevo `src/services/experiment/mass.ts` con
        `splitMassText` (siempre 2 decimales) y **test que obliga a que el
        texto cuadre con la suma** (dos veces lo mostrado = la masa, en
        todo el rango del deslizador 0,1-5 g);
      - los 4 sitios cambiados: `ExperimentacionView` («paired» y «twoBalls»
        de la lista), `ExperimentReport` («twoBalls» del informe) y
        `WeightStage` (etiquetas de las bolas emparejadas);
      - auditados los demás `fmt(masa, 1)`: son **totales** con paso 0,1 →
        siempre una decimal exacta, sin contradicción; las onzas ya iban a 2.
      - validación: `prettier` · `check` (**185 tests**) · `build` ✅ ·
        comprobación en la app: «1,5 g · … dos pesos de **0,75 g**» ✅.
- [x] **créditos: web de la API de raquetas** (petición del autor): en
      «Acerca de» → «Créditos y fuentes», añadida la web de la API de
      raquetas — **https://www.racqix.com** («El catálogo de raquetas de la
      app procede de la API de Racqix» / «The racquet catalogue in the app
      comes from the Racqix API»). Es en es/en, en `about.credits`.
      Validación: `prettier` · `check` · `build`.
- [x] **análisis de la librería de iconos** (petición del autor): «que como
      tenemos una librería de iconos si es a nivel de diseño bueno ponerlo
      si ayuda a la experiencia de usuario si no no». Inventario y veredicto:
      - **librería**: Font Awesome (ya instalada, `svg-core` +
        `vue-fontawesome` + sólidos y marcas) — solo se importan **los iconos
        usados** (tree-shaken), coste ≈1 kB por icono.
      - **dónde está hoy (15 iconos distintos)**: cabecera (sol/luna del tema, menú,
        código), cajón (cerrar, flecha de sección), aviso de primera visita
        (triángulo de aviso), glosario (flechas arriba/abajo y llave como
        **marcas de campo** «sube/baja/cambia» + flecha rotada 45° en el
        enlace «fórmula»), redes sociales y créditos (5 logos de marca).
      - **veredicto: SÍ, está bien puesto — mantener**. Los 15 pasan el
        criterio de UX: o son **universales** (menú, cerrar, sol/luna,
        aviso), o son **logos de marca** (el logo es lo reconocible; el
        botón ya lleva `aria-label`), o **acompañan a un texto** (marcas del
        glosario). Todos con `aria-hidden`, destinos táctiles ≥44 px y
        etiqueta accesible donde no hay texto visible.
      - **NO expandirlo**: no poner iconos en **gráficas, tablas ni
        etiquetas de formulario** — ahí el texto es más preciso, el icono
        añade ruido y choca con las siglas (R-11) y con la regla de
        mayúsculas. Si algún día se añade uno, solo para **acciones
        universales** (copiar, descargar, buscar, cerrar), siempre con
        `aria-label` y, si cabe, texto visible.
      - **único defecto menor encontrado**: ninguno que rompa UX; la flecha
        del enlace «fórmula» va rotada 45° («↗») y la del cajón se desliza
        al pasar el cursor — ambos correctos.
- [x] **datos reales de raquetas + buscador** (nuevo reto del autor): usar
      datos de verdad de raquetas (API Racqix) y tener **un buscador en todas
      las secciones de raquetas**. El autor pide **estudiar el problema antes
      de adoptar la solución dada**: hecho el estudio de viabilidad (medidas
      reales de los dos endpoints, CORS, calidad de datos, tamaño) en
      **`docs/ESTUDIO-VIABILIDAD-RACQIX.md`**. Hallazgos clave que cambian el
      plan: **la API no permite CORS** (el navegador no puede llamarla
      directamente), **no existe endpoint de búsqueda por marca/modelo**
      (la búsqueda solo puede ser local) y **el detalle exige dos slugs
      distintos** (el ejemplo del manual falla con 400). **Implementación
      interna terminada y verificada SIN interfaz** (autor: «termina su
      implementación y comprueba internamente que funciona, aunque no lo
      plasmes en la interfaz»): proxy (Netlify + Vite), servicio
      `src/services/racqix.ts` (recorte a 10 campos, normalización, índice
      precargado, búsqueda por tokens) y store `src/stores/racquets.ts`
      (**ahora en IndexedDB**, opción 3 de §12, TTL 24 h, sigue con copia
      si cae la red) + **20 tests nuevos**. La **§9 del estudio** recoge
      la cobertura medida (89 % de fichas completas; SW en el 55 %;
      longitud, puño, componentes y twistweight **no vienen**).
      **decisiones del autor (11/12/2026) — TOMADAS y aplicadas**:
      1. **badges de procedencia**: dato real del catálogo → **«De
         serie»** (4.º nivel, `catalog` en `AnalysisInput`; **renombrado
         el 11/12/2026**, hasta entonces «Del catálogo»); dato que
         no trae la base → **«Estimado»**; **todo es editable** — al
         teclear a mano sale de `catalog` y pasa a «Introducido»;
      2. **categoría de comparación: por tamaño de cabeza** (§10);
      3. **media de SW: solo sobre los que la traen, con aviso visible**
         («Estimado» cuando no venga);
      4. **fotos: opción A** (URL derivada con dos candidatas) + **miniatura
         y visor en grande** → hecho (tarea aparte de abajo).
      **interfaz en Análisis y Experimentación (11/12/2026, aprobada)**:
      componente `src/components/ui/RacquetSearch.vue` (debounce 200 ms,
      teclado ↑ ↓ Enter Escape, ARIA combobox, estados de carga/sin
      resultados/sin red, es/en), mapeo `src/services/analysis/fromCatalog.ts`
      (`racquetPatch` + `pickRacquet`, **sin pisar `given`**), miniaturas en
      la lista, y las vistas `/analisis` y `/experimentación` conectadas
      (`ensureCatalog()` al montar). **Verificado en Chromium con datos
      reales**: 8 resultados con 8 fotos cargadas (`naturalWidth` 300),
      ficha rellenada, informe con badges «Del catálogo» (5) y, en una
      junior sin foto, **0 huecos rotos**. **No hay nada que conectar en
      Personalización ni Igualación**: las dos vistas son todavía
      `SectionPlaceholder` («próximamente»), no tienen formulario — cuando
      tengan, el buscador ya es reutilizable (`RacquetSearch` +
      `pickRacquet`).
- [x] **bug: «Nuevo análisis» y «Nuevo experimento» no reinician**
      (petición del autor): «no funcionan, no eliminan lo que hay, empieza
      desde cero». **Reproducido y arreglado (11/12/2026)**:
      - **Análisis**: al pulsar «Nuevo análisis» el aviso de lo guardado
        reaparecía al instante (`offerSaved = readLast() !== null`), de
        modo que parecía que no borraba nada. Ahora `startNew()` solo
        resetea lo de pantalla y **no** vuelve a ofrecer el guardado en
        esa visita (en la próxima visita se ofrece de nuevo); lo guardado
        en `localStorage` **no se toca**.
      - **Experimentación**: «Empezar de cero» del formulario solo
        reseteaba la ficha y **dejaba los pesos y el informe** (medido:
        `pesos: 2, informe: 1` tras el clic). `AnalysisForm` emite
        `reset` y la vista hace `resetExperiment()` → pesos, borrador,
        selección, pestaña y URL limpios (medido: `pesos: 0, informe: 0`).
      - verificado en Chromium en las dos rutas, sin errores de página.
- [x] **miniatura de la raqueta + ver en grande** (petición del autor):
      «si hay imagen de la raqueta se previsualiza una miniatura de la
      misma, y si pulsas se ve en grande». **Hecho (opción A, §11)**:
      `src/components/ui/RacquetPhoto.vue` — miniatura en la ficha (junto
      al buscador) con `loading="lazy"` y **alt** descriptivo («Babolat
      Pure Drive (2023)») → clic → **visor en grande** (modal, Escape,
      × y clic fuera cierran). **Sin hueco roto**: si agota las dos
      candidatas no se pinta nada (verificado con una junior sin foto:
      0 miniaturas, 0 botones, 0 `img` con `naturalWidth` 0). También
      hay miniatura en cada resultado del buscador.
- [x] **maquetación del buscador + la raqueta en letras grandes en el
      informe + que la elección no se borre** (petición del autor,
      11/12/2026, con captura): tres arreglos en la misma entrega.
      1. **etiquetas pegadas al cuadro**: en `RacquetSearch` la etiqueta y
         el input iban en la misma línea (los estilos de `.sl-field` eran
         scoped de `AnalysisForm` y no llegaban). Ahora la etiqueta va
         **encima**, con su aire, y la lista de resultados se ancla al
         cuadro (no al bloque) para no abrir huecos con el aviso de carga.
      2. **«una imagen muy triste al lado»**: la foto suelta a la derecha
         se ha convertido en una **tarjeta «Raqueta elegida»** debajo del
         buscador: foto (o silueta neutra si no hay) + marca + modelo + año,
         con el visor en grande al pulsar.
      3. **en el informe, en letras grandes**: `AnalysisInput` gana el
         campo opcional **`racquet`** (`RacquetRef`: slug · marca · modelo
         · año), que rellena `racquetPatch()` al elegir. Como **vive dentro
         del análisis**, no es un estado de pantalla: aguanta el paso al
         informe, la recarga, «salvar como», el QR compartido y el PDF
         (cabecera con `clamp(1.5rem, 5vw, 2.5rem)`). Verificado en
         Chromium: etiqueta encima ✅, tarjeta debajo ✅, informe con
         «Babolat Pure Drive 2023» a **40 px** ✅ y **tras recargar y cargar
         lo guardado sigue la misma** ✅. Tests: `fromCatalog.spec.ts` 7/7
         (incluido el redondeo por JSON del QR).
      - validación: `prettier` → `check` (**195 tests**) → `build` →
        **`test:e2e` completo: 231 en verde, 17 omitidos** (los de siempre:
        PDF en firefox/webkit y objetivos táctiles en escritorio).
- [x] **la raqueta elegida en el PDF, en Experimentación y maquetación
      unificada** (petición del autor, 11/12/2026, con capturas):
      1. **PDF**: la foto de la raqueta entra también en el informe
         impreso — `RacquetPhoto` gana el modo `only` (solo imagen, sin
         caja ni texto) y la cabecera de papel ya lleva el nombre
         «marca modelo año». Verificado en **medio `print`** (que es lo
         que Chromium convierte en PDF): foto visible a 92×128, cargada,
         cabecera de papel y `Yonex Ezone 2022` presentes.
      2. **Experimentación no la perdía**: la tarjeta estaba dentro de la
         pestaña «Datos». Ahora se pinta **también en «Pesos» y
         «Consejos»** (medido: 1 miniatura + «Babolat Pure Drive» en
         Pesos), y el informe de experimentación la lleva igual que el de
         análisis (foto + nombre en grande).
      3. **maquetación unificada al cargar los datos**: en
         Experimentación el bloque venía centrado, con título propio
         («O carga los datos de otra forma») y la lista de guardados
         metida dentro de la tarjeta. Ahora usa **la misma estructura y
         los mismos estilos que análisis** — recuadro discontinuo con
         `analysis.scan.title` / `analysis.scan.hint` a la izquierda y
         `SavedList` como tarjeta aparte. Medido: **caja de 1180 px en
         x = 50 en las dos vistas** (idénticas). Clave
         `experiment.data.load` eliminada de es/en.
      - validación: `prettier` → `check` (**195 tests**) → `build` →
        **`test:e2e` completo: 231 en verde, 17 omitidos** (los de siempre).
- [x] **e2e `tests/e2e/racqix.spec.ts`** (paso 7 del §8; petición propia de
      cierre de fase, 11/12/2026): **6 tests × 8 proyectos = 48 en verde**.
      el catálogo va en una **ruta interceptada** (fixture de 3 fichas con
      un modelo sin SW/RA) y las fotos en otra, así el test **no depende de
      la red de racqix.com** ni del proxy. cubre:
      1. búsqueda → relleno de la ficha (peso 300, balance 32, cabeza 98) →
         informe con **«Del catálogo»** y el nombre de la raqueta en grande;
      2. tarjeta «Raqueta elegida» con foto (alt y `naturalWidth` > 0) y
         **visor en grande** que se cierra con Escape;
      3. **teclado y ARIA**: `role="combobox"`, `aria-expanded`,
         `aria-activedescendant` que sigue a ↑ y **Enter** que elige;
      4. **sin foto**: silueta neutra, 0 miniaturas y **0 `<img>` rotas**
         en toda la página;
      5. **red caída**: sin copia → aviso honesto y 0 resultados; con copia
         (IndexedDB) → tras recargar y cortar la red **se sigue buscando**;
      6. Experimentación: la raqueta elegida **sigue visible en «Pesos»**.
- [x] **motor de búsqueda: la variante que solo está en el `slug`** —
      **HECHO (11/12/2026)**:
      1. **`variantOf()` + `displayName()`** en `racqix.ts`: se quedan los
         trozos del `slug` que **no** explican marca, modelo ni un campo
         conocido (año, cabeza, peso, patrón — esos ya se ven en la línea de
         specs) y se aplican **ficha a ficha**; si no queda nada, **no se
         inventa**. Cada trozo con su casing (`gt` → **GT**, `plus` → **Plus**);
      2. el nombre viaja en **`RacquetRef.name`** (opcional: los enlaces
         antiguos siguen pintando `brand + model`) y se usa en el buscador,
         en la tarjeta y en la **cabecera de los dos informes**;
      3. **`searchRacquets()` ordena por relevancia**: modelo exacto o
         prefijo → modelo → solo slug; a igualdad, orden del catálogo;
      4. verificado en Chromium: «pure drive» → **Babolat Pure Drive ·
         Pure Drive Fsi · Pure Drive GT** (los plainos primero) y
         «pure drive vs» → **una sola ficha: «Babolat Pure Drive VS 2019»**,
         con el informe titulado igual.
      - tests: **6 nuevos** en `racqix.spec.ts` (24/24) y ajustado el de
        `fromCatalog.spec` (ahora el `racquet` lleva `name`).
      **el caso que planteó el autor el 11/12/2026 con la *Pure Drive VS*:**
      **el hecho, analizado y medido sobre el catálogo real (1301 fichas)**:
      - **1186 fichas (91 %)** traen al menos un token que **solo aparece en
        el `slug`** y no en `brand` + `model` + `year`. El `model` de la API
        viene **incompleto** a menudo. Caso confirmado por el autor:
        `babolat-aero-pro-drive-gt-plus-2010` → `model: "Aero"`, cuando el
        modelo real es **«Aero Pro Drive GT Plus»**; igual con
        `babolat-pure-drive-vs-2019` → `model: "Pure Drive"` cuando es
        **«Pure Drive VS»** (y así con la Pure Aero en algunos años).
      - tokens que más veces están **solo** en el slug: `tour` (99),
        `pro` (91), `plus` (84), `graphene` (67), `team` (60), `lite` (59),
        `mp` (50), `jr` (35), `l` (32), `midplus` (26)… más los que
        distinguen tamaño/peso (`100` 128, `98` 63, `300` 53, `16x19` 40).
      - **el buscador ya los encuentra**: `buildIndex()` indexa
        `brand + model + slug + year`, por eso «pure drive vs» da con la
        ficha (**confirmado por el autor**). Ahí no hay fallo.
      - **no hay base de datos alternativa** (dicho por el autor): hay que
        trabajar con lo que trae este catálogo.
      **dónde sí está el problema**:
      1. **la pantalla no lo muestra**: el resultado pinta
         `brand + model` → salen varias «Babolat Pure Drive» o «Babolat
         Aero» **idénticas**, distinguiéndose solo por el año de la línea
         de specs. El usuario **no sabe qué está eligiendo** y puede
         equivocarse;
      2. **sin ranking**: los resultados salen en orden de catálogo, no por
         relevancia, así que con «pure drive» hay que escanearlos todos;
      3. **caso límite**: si en alguna ficha ni `model` ni `slug` traen la
         variante, **no hay forma** de encontrarla ni de mostrarla (y no se
         debe inventar).
      **mejoras a valorar** (nada hecho todavía):
      a. **nombre visible derivado** — con **mucho cuidado**, que es donde
         insiste el autor: **no todo token del slug forma parte del
         modelo**. Criterio propuesto (nada implementado):
         - **se queda** el token si va entre el `model` y el `year` en el
           slug y **no** lo explica ya un campo conocido (`year`,
           `head_size`, `weight`, `string_pattern`);
         - **se descarta** si es año, tamaño de cabeza, peso, patrón de
           encordado o repetición de la marca;
         - **ante la duda no se inventa**: se deja el `model` tal cual y, si
           hace falta distinguir, se muestra el `slug` como referencia.
         Lo peligroso, con dos casos del propio catálogo:
         `dunlop-2024-cx-200` → el «200» **sí** es el modelo (CX 200);
         `babolat-pure-drive-98-2025` → el «98» es la cabeza y **no** es
         nombre. Y hay que aplicarlo **ficha a ficha**, no con una lista
         global de palabras prohibidas;
      b. **ranking** de resultados: coincidencia exacta del modelo →
         prefijo → el resto, antes que el orden del catálogo;
      c. **mostrar la variante** en la línea de specs cuando desambigue
         (o el `slug` a modo de referencia);
      d. **medir el resto de casos** (fichas donde ni slug ni model traen
         la variante) para saber el techo real de lo mejorable.
- [x] **sanitizar el SW (y el peso) del catálogo: el SW viene CON CUERDAS**
      (pedido del autor el 11/12/2026, con su Yonex como ejemplo).
      **BLOQUE A HECHO (11/12/2026) — propuesta a aplicada** en
      `src/services/racqix.ts`: función **`sanitizeSw(peso, sw)`** llamada
      dentro de `toEntry()`, así que **limpia el catálogo entero**
      (búsqueda, fichas y medias de la §10) en un solo sitio. Regla:
      1. `sw − peso` fuera de **[−20, +30]** → **sin SW** (que lo estime el
         motor, badge «Estimado»): aquí cae el **320 de relleno** y los
         datos imposibles;
      2. `sw − peso` **> +8** → SW encordado con peso de fábrica →
         **−28,8** (`deltaSw(18 g, 50 cm)`) → **320 − 28,8 = 291,2**;
      3. el resto → tal cual.
      **verificado**: en Chromium, la **Ezone 100 de la BD pasa de 320 a
      291,2** (badge «De serie») y la **Ezone 285 g** (SW 320 imposible)
      **pierde el SW** y el motor lo estima. validación: `prettier` ·
      `check` (**199 tests**, +4 de `sanitizeSw`) · `build` · e2e `racqix`
      **48/48**.
      **(b) y (iv) hechos (11/12/2026)**:
      - **(b)** `sanitizeSpec()` (antes `sanitizeSw`) normaliza ahora
        también la **pareja entera encordada**: peso **−18 g**, SW **−28,8**
        y balance por paralelogramo `bal' = (W·bal − 18·500)/(W − 18)` →
        301 g · 330,2 mm · SW 306 → **283 g · 319,4 mm · SW 277,2**
        (verificado en Chromium con la Pure Aero Team 2026 y en unit tests);
      - **(iv)** `warnInput()` en `validate.ts`, **aparte de `validateInput`
        para no romper enlaces antiguos**: SW > 305 sin encordar → «parece
        medido con cuerdas»; SW < 260 encordado → «parece bajo». Se pinta
        como **aviso en el formulario** y **desaparece al marcar
        «Encordada»** (verificado en Chromium);
      - **rótulo**: «Tus datos» → **«Tus datos al medirla»** (es) /
        **«Your data as measured»** (en), en Análisis y Experimentación.
      **Medido** (contexto del porqué):
      - **nuestro motor**, base Ezone 100 sin encordar (300 g · 320 mm ·
        68,58 cm · 100 in²): **SW 286,2** (estimado);
      - **la base de datos**: peso **300 g** (su documentación dice
        *unstrung weight*), balance **320 mm**, **SW 320**;
      - **la ficha de la tienda** (la que cree el autor): SW **315** con
        peso **318 g encordado** y balance 33,0 cm; otra fuente da 317.
      **la cuenta cuadra al decimal**: con nuestra propia fórmula
      `deltaSw(18 g, 50 cm)` → d = 40 cm → **ΔSW = 28,8 kg·cm²**, y
      **315 − 28,8 = 286,2** = exactamente nuestra base. Es decir: las
      fichas publican **SW encordado**, nosotros modelamos **sin encordar**,
      y la diferencia entre fuentes (320 vs 315) es **variación de máquina
      y de método** (lo que dice el autor). **Hoy el informe coge 320 tal
      cual con `strung: false`** → un SW ~29 por encima de lo coherente, y
      **la validación no lo coge** (`validate.ts` hoy **no mira el SW**;
      `TYPICAL.sw.unstrung` llega hasta 305).
      **propuestas** (nada hecho, a elegir):
      a. **normalizar a «sin encordar» al ingerir** (recomendada):
         `sw_usable = sw_bd − deltaSw(stringWeightG, 50)` → **320 − 28,8 =
         291,2**; si el usuario marca **Encordada**, se devuelve el 320 y el
         peso pasa a **318** (300 + 18) y el balance a ~330 (320 + 10, como
         publica la tienda). Badge con nota «medido con cuerdas»;
      b. **marcar la raqueta como encordada al elegirla** (porque el SW lo
         está): peso 300 → 318, balance 320 → 330, SW se queda en 320 —
         coherente pero cambia el estado de montaje sin que lo pida;
      c. **no tocar el número y avisar**: badge «De serie (con cuerdas)»
         con nota visible — honesto pero el informe sigue sin cuadrar con
         el modelo;
      d. **sanitizar también en el buscador**: detectar qué SW del catálogo
         son de encordar (`sw_bd − sw_estimado_sin_encordar > 15`) y
         normalizarlos en el índice, para que las fichas y las medias del
         informe (§10) no mezclen bases.
      - paso previo recomendado: **medir el catálogo completo** con el
        propio estimador para saber cuántos SW son de encordar y cuánto
        difieren por marca.
- [ ] **buscar una base de datos o API alternativa de especificaciones**
      (pedido del autor el 11/12/2026: «ojalá hubiese otra API»). Buscado:
      **no existe ninguna API pública JSON de raquetas** aparte de la que
      ya usamos; sí hay **datos** en HTML scrapeable — el buscador de la
      tienda que cita el autor (filtro por SW/peso/cabeza) y la **tabla de
      especificaciones de TWU** (peso, balance, SW, TW, flex RDC, frecuencia,
      sweet zone, power), que es de donde sale el 315 de la Ezone — y una
      **base de datos de specs** con sintaxis de consulta
      (`swingweight>320`). Ojo: **TW publica SW encordado**, así que una
      segunda fuente no arregla el problema del SW por sí sola; sirve para
      **contrastar** (la propia app ya cita TWU en los créditos).
      Pendiente: decidir si merece la pena un scraper de esa tabla (legal:
      confirmar términos, R-12) o si nos quedamos con una fuente.
- [x] **aprender ideas del «mod lab» que pasó el autor** (11/12/2026):
      simulador de cinta de plomo con **nodos por nombre** (12 en punto,
      10 y 2, 3 y 9, garganta, tapón del puño) y tabla **base vs
      modificado** en vivo (peso, balance, SW, TW). **Hecho (11/12/2026)**:
      1. **atajos de nodo** en la pestaña Pesos (`NODOS` + `aplicarNodo`):
         cinco botones («12 en punto», «10 y 2», «3 y 9», «Garganta»,
         «Tapón del puño») que preseleccionan posición y lateral sin
         arrastrar; el activo se marca con `aria-pressed`;
      2. **tabla base/modificado**: ya existía y ya cubre lo que pide —
         panel en vivo con **6 lecturas** y antes/después con **7** (peso,
         balance, SW, TW, CoP, nodo y MGR/I);
      3. **etiqueta de estado**: línea **«Raqueta de partida: 300,0 g sin
         encordar»** (o «encordado») sobre los controles, para que el peso
         de la ficha no se lea como si incluyera lo que no está montado;
      4. **bug encontrado y arreglado**: en la punta las **dos bolas de una
         colocación pareja se montaban una encima de otra** →
         `X_MAX_PAREJA` en `compute.ts` recorta la posición hasta donde caben
         (medido: en la punta las bolas quedan a **47 px** en vez de ~15);
      5. **alineación de los controles**: las tres cajas ahora tienen la
         **misma altura (111 px)** y los controles **la misma base** — antes
         cada una llevaba la suya;
      6. **fuera el aviso de arrastre** («Arrastra los pesos…»): sobraba.
      - validación: `prettier` · `check` (216 tests) · `build` · e2e.
- [x] **los componentes solo en el informe si el montaje los lleva** (bug del
      autor, 11/12/2026): el informe de **análisis** sacaba siempre las filas
      «Peso de las cuerdas / del overgrip / del antivibrador / posición del
      antivibrador» aunque no estuviera marcado nada, dando a entender que
      esos gramos ya estaban en el peso. **Arreglado en `report.ts`**: la
      tabla filtra por `rule.requires` (`!requires || montaje[requires]`).
      **Verificado en las dos vistas** (Chromium):
      - análisis sin montar → **0** filas de componente (9 filas);
      - con «Encordada» → **1** (cuerdas) y sigue sin overgrip ni
        antivibrador; con overgrip marcado → 2;
      - experimentación → el informe **no menciona** ninguno (y su botón
        «Guardar en PDF» está).
      test unitario nuevo en `report.spec.ts` (211 en total).
- [x] **e2e flaky bajo carga** (detectado 11/12/2026 al ampliar la suite con
      `racqix.spec.ts`): con 6 workers y 8 proyectos, en 2 de 3 pasadas
      completas falló **un test distinto cada vez** —
      `learn.spec.ts:81` y `learn.spec.ts:120` (firefox) y
      `layout.spec.ts:19` «E10 · objetivos táctiles» (mobile-chrome) — y
      **los tres pasaban sueltos**; la tercera pasada salió limpia (279 en
      verde).
      **Arreglado (11/12/2026)**: eran **aserciones sin reintentos** midiendo
      valores que aún se estaban actualizando:
      - `learn.spec` → las lecturas de peso y de peso+balance pasan a
        **`expect.poll`** con timeout;
      - `analysis.spec` → el conteo de `.sl-range` a **`expect.poll`**;
      - `layout.spec` E10 → **`document.fonts.ready`** antes de medir los
        objetivos táctiles (las tipografías cambian el tamaño de los botones).
      **Dos pasadas completas en verde tras el arreglo.**
- [ ] **«Cordajes»: nueva entrada de menú con la física de los cuerdas**
      (petición del autor) — **analizada como futura mejora, sin implementar**.
      Lo que pide: entrada de menú **Cordajes**; explicar **la física de los
      cuerdas** (materiales que hay y qué aporta cada uno, con **acordeón**);
      con los conceptos **Comfort, Power, Control, Stiffness Index, Friction
      Coefficient, Elasticity, Tension Hold y Calibre**; **buscar** la cuerda
      y sacar su **gráfica de prestaciones y su explicación**; y si se puede,
      **los mismos datos de la API de Racqix**. *investigación medida
      (11/12/2026)*:
      1. **NO existe endpoint de cuerdas.** Probado: `/api/strings`,
         `/api/strings?mode=minimal`, `/api/string`, `/api/tennis-strings`,
         `/api/cordajes`, `/api/docs`, `/api/openapi.json` → **404**; y en
         el host de API nueva, `api.racqix.com/api/v3/public-facing/strings*`
         → **404**. El único endpoint que existe sigue siendo el de raquetas
         (`/api/racquets` y `/api/compare`).
      2. **los datos sí están, pero en HTML servido por servidor** (medido):
         - hub `/en/tennis-strings` → **485 kB**;
         - páginas de marca `/en/tennis-strings/<marca>` → p. ej. Solinco
           con **98 fichas** de cuerda enlazadas (hay unas ~15 marcas);
         - ficha `/en/tennis-strings/<marca>/<slug>` → **1,5 MB** con todo
           **renderizado en el servidor**.
      3. **métricas que trae la ficha** (medidas en *Weiss Cannon Ultra Cable
         17 / 1.23*): barras 0-100 → **Comfort 45 · Power · Control 91 ·
         Spin 91 · Ball Pocketing 61 · Responsiveness 61 · Stability 73**;
         tarjetas → **Stiffness Index 174,9 · Friction Coefficient 0,065 ·
         Elasticity 82,8 · Tension Hold 52,3**; **calibre** en el subtítulo
         (**17 / 1,23 mm**), tipo de sección («Square») y recomendaciones
         («Avoid if: Needs Power») + descripción de la cuerda. *Falta
         confirmar si «Calibre» aparece como etiqueta propia en otras
         fichas (en esta no está literal).*
      4. **imágenes de cuerda**: `img.racqix.com/strings/<marca>/<nombre del
         producto>.webp` — **otro patrón distinto** al de raquetas (nombre
         de producto, no slug).
      5. **hay comparador propio** de cuerdas
         (`/en/tennis-strings/<marca>/compare-…`).
      **dos caminos posibles** (decisión del autor al retomarlo):
      - **A · catálogo propio por scraping** (recomendado): script
        pre-build que barre las ~15 páginas de marca → N fichas, recorta a
        las métricas útiles y lo sirve **con el mismo patrón ya aprobado
        para raquetas** (proxy + recorte + caché TTL + búsqueda local).
        Coste: depende del HTML de ellos (frágil) y 1,5 MB por ficha.
      - **B · pedir a Racqix** un `/api/strings?mode=minimal` como el de
        raquetas: solución limpia, pero **depende de ellos**.
      - la parte de **física y materiales es contenido nuestro** (texto
        propio en el acordeón; R-12: las citas solo en `docs/estudio-twu/*`
        y «Créditos y fuentes»).
      **estructura prevista del módulo** (cuando se apruebe): entrada de
      menú → `/cordajes`; acordeón de materiales (poliéster, multifilamento,
      gut natural, híbrido…) con lo que aporta cada uno; **buscador** con el
      mismo patrón que el de raquetas; ficha con **gráfica de barras de las
      7 prestaciones** + 4 tarjetas de métricas + calibre + explicación;
      tests unitarios y e2e. **estado: ⬜ futura mejora, nada escrito en
      código.**
- [x] **¿por qué no IndexedDB?** (pregunta del autor, previa a la
      implementación de la interfaz): **medido en Chromium real** (§12 del
      estudio, `bench-storage.cjs`, payloads de 243 kB y 1.224 kB): a
      nuestro tamaño **no hay diferencia de rendimiento** (todo entre 0,3 y
      5,5 ms, <1 % de un frame) y en lectura pura `localStorage` es hasta
      **más rápido** (0,3 vs 1,0 ms) **pero bloquea el hilo principal**
      (0,6-5,5 ms); IndexedDB **no bloquea** y gana en **capacidades**
      (5 MB vs GB, consultas, transacciones, Blob). **Decisión del autor:
      opción 3 (híbrida) → YA IMPLEMENTADA**: `services/storage/idb.ts`
      (`idbGet`/`idbSet`/`idbDel`, nunca explota) + catálogo de raquetas
      migrado a IndexedDB (hidratación asíncrona, TTL 24 h, copia previa
      si cae la red) + `fake-indexeddb` en los tests. Ajustes y avisos
      siguen en `localStorage`. Validación: `prettier` · `check` (**185
      tests**, store 8/8) · `build` ✅ · **verificado en Chromium real**
      (esquema, escritura/lectura de 1301 y borrado).
- [x] **`idb` del `package.json`**: estaba instalado sin usarse; ahora
      **ya se usa** (`services/storage/idb.ts`) — no hay nada que quitar.
- [ ] **tipografías por sección** (petición del autor): buscar y ajustar
      **distintos tipos de letra** para la app — «no siempre la Ubuntu es la
      mejor para todo; quizás en gráficas o reglas o dibujos haya que usar
      otra». Análisis como **experto en diseño** de alternativas tipográficas
      para cada sección (texto corrido, cifras de las tablas, rótulos de
      gráficas y reglas, SVG del diagrama, fórmulas), con propuesta
      justificada antes de cambiar nada. **Incluye la tipografía de los
      PDFs** («incluso tipografía para PDFs»): letra del informe impreso.
      *(en curso)* — hecho hasta ahora:
      1. **inventario por sección**: texto Ubuntu 400/500/700 · cifras y
         rótulos «Ubuntu Mono» con `tabular-nums` · fórmulas KaTeX
         (Computer Modern) · PDFs con las mismas familias (verificado en la
         tarea de PDFs).
      2. **bug encontrado**: el token declara `'Ubuntu Mono'` pero
         **`@fontsource/ubuntu-mono` no estaba instalado** → todas las cifras
         y rótulos «mono» salían en la **mono del sistema** (Cascadia/
         Consolas), distinta en cada máquina. **Arreglado**: instalado e
         importado `@fontsource/ubuntu-mono` (400/700, subset latin).
      3. **limpieza**: Ubuntu **300** e **itálica 400** se importaban y no
         se usan en ningún sitio → quitadas (`main.ts`).
      4. **comparativa visual entregada** (4 familias × regla, etiquetas de
         diagrama, lecturas y cifra de tabla): recomendación **mantener
         Ubuntu Mono en los rótulos** de gráficas/reglas/dibujos (voz de
         anotación técnica, coherente con las cifras, sin peso extra);
         **texto en Ubuntu** y **fórmulas en KaTeX** sin cambios. Falta la
         confirmación del autor.
      5. **mayúscula suelta**: la nota al pie de `BuildLab` decía
         «base: 300 g · 320 mm · SW 286,2» en minúscula (la de
         `TwinRacquets` ya decía «Base:») → **«Base:»** en las dos
         variantes (métrica e imperial).
      - validación: `prettier` · `check` (162) · `build` ✅.
- [x] **consejos con mini-raquetas** — **redefinida por el autor
      (11/12/2026)**: «al menos 8 consejos de la web de tenis, presentados
      como acordeón; al abrir, el texto del consejo y la mini raqueta con las
      mods y su gráfico». **Hecho**:
      1. **diez consejos** en `services/experiment/tips.ts` (los diez con
         colocación: `side`, `upper`, `tip`, `throat`, `butt`, `grip`,
         `small`, `match`, `gentle`, `hoop`);
      2. **textos propios en es/en** (`experiment.tips.*`): se retiró el
         bloque entero `experiment.advice.*` (5 objetivos × 2 recetas), que
         es lo que no le convencía al autor;
      3. **acordeón** con `aria-expanded`/`aria-controls` y **uno abierto a
         la vez**; al abrir: texto → **mini raqueta** (`WeightStage` en modo
         **solo lectura**, prop nueva `readonly`) con las masas en su sitio
         → **gráfico de tres barras** (ΔSW, ΔTW, Δbalance) calculado por
         `tipDeltas()` con **nuestro motor** sobre 300 g · 32,0 cm;
      4. **fuentes** consultadas (Tennis Warehouse, USTA/TENNIS Magazine,
         The Tennis Index, Tennis Tension Lab, TennCom) anotadas en
         **`docs/estudio-twu/21-CONSEJOS-PLOMO.md`** (R-12): en la app no
         hay ni una cita;
      5. comprobado en Chromium: **10 consejos** cerrados → al abrir, texto +
         2 bolas en la mini raqueta + 3 barras («Swingweight +6,7 /
         Twistweight +0,71 / Balance +2,5 mm»), sin desbordes.
      - validación: `check` (**216 tests**, +5 de `tips.spec`) · `build` ·
        e2e `experiment` 5/5 · e2e completo.
      - **queda aparte**: el botón «aplicar receta» (no lo pidió en la
        definición nueva; `recipes.ts` sigue intacto por si acaso).
- [ ] **curva de reparto de masa** en el informe.
- [ ] **escenarios A/B** del experimento.
- [x] **e2e `experiment.spec.ts`** en los 8 proyectos de Playwright.
      **Hecho (11/12/2026): 5 tests × 8 = 40 en verde.** Cubre (con el
      catálogo interceptado): **flujo completo** datos → pesos → informe con
      «Antes / después» y sus secciones; **«Nuevo experimento»** desde la
      pestaña de Pesos (pesos, informe, escena y pestaña a cero); **aviso al
      recargar** → «Cargar el experimento guardado» restaura; **«Guardar en
      PDF»** visible en pantalla y **oculto en papel** (con las pestañas
      también fuera); y **consejos** cambiando de objetivo (las recetas
      cambian y el chip queda `aria-pressed`).
- [ ] **capturas finales**: escritorio, tablet y móvil. **Puestas en pausa
      (11/12/2026)**: se llegaron a generar (5 vistas × 3 tamaños,
      `docs/capturas/`, 2,6 MB) y **se borraron** — mientras el producto
      siga cambiando salen obsoletas al día siguiente. Se sacan **al cerrar
      versión**, cuando el diseño deje de moverse.
- [x] **PNG/JPG de nuestra imagen + `og:image`** (petición del autor):
      «con ello podemos completar el SEO cuando se pegue enlaces en Twitter o
      redes sociales o WhatsApp». **Hecho 11/12/2026**:
      1. **imagen 1200×630** (`public/og.png`, 94 kB; también `public/og.jpg`,
         58 kB): **no** es el favicon reescalado sino el **`SwingMark`** del
         hero (la raqueta diagonal con la pelota) en blanco sobre **azul de
         Discord `#5865F2`** (color que pidió el autor) + «SwingLab Tennis»
         en Ubuntu 70 px. Fuente reproducible: **`brand/og-source.html`**
         (se pinta con Playwright — `deviceScaleFactor` 1, viewport
         1200×630 — y se guarda en `public/`).
      2. **recorte del `viewBox`** (`53 80 409 324`): el SVG del hero traía
         ~56 px de aire por lado; medido sobre el propio PNG, la raqueta
         pasó de **358×252 a 558×442 px** y el alto ocupado de **40 % a
         70 %**, con márgenes 94/94 y 32/36.
      3. **metas en `index.html`**: `og:image` (+ `width`, `height`, `alt`)
         y `twitter:image` (+ `alt`) con **URL absoluta**
         (`https://swinglabtennis.netlify.app/og.png`).
      4. **`twitter:card` → `summary_large_image`** (era `summary`): sin
         esto X recorta la imagen a miniatura.
      5. validado: `prettier` · `check` (195) · `build`, y `dist/index.html`
         + `dist/og.png` comprobados tras el build.
      - **pendiente**: el paso 4 original — pegar la URL en el **Sharing
        Debugger de Facebook** y en el validador de Twitter **cuando se
        despliegue** (ahora no hay deploy nuevo); WhatsApp lee los `og:`
        estándar.
- [x] **commit**: permiso explícito del autor → `d16dbd8` en `dev` (sin merge,
      sin push). Todo lo posterior a v0.1.3 queda así versionado.

## mejorar

- [x] **R-11 del AGENTS.md** (11/12/2026): la regla decía «textos en
      minúscula» y chocaban con la indicación del autor de que las frases
      empiecen con mayúscula. **Reescrita y aprobada por el autor**:
      *«sin mayúsculas de énfasis (nada de remarcar en mayúsculas); textos
      con mayúscula inicial, traducidos es/en».*
- [x] **desbordes a 320 px** (11/12/2026): medido, arreglado y **blindado
      con un e2e nuevo** (`layout.spec.ts` · E11: 10 rutas a 320 px, ninguna
      caja fuera de su padre y sin scroll horizontal).
      **qué fallaba** (medido con Playwright a 320 px):
      1. `/configuracion` — el `fieldset` declara `min-width: min-content`
         (default del navegador) y la pista de la rejilla crecía hasta
         **291 px en un contenedor de 288** → 3 px fuera en las 4 cajas.
      2. `/personalizacion` — `SectionPlaceholder` llevaba `sl-container`
         **anidado dentro de otro** y, como ítem de rejilla, su
         `min-width: auto` lo dejaba en 281 px (y 313 al quitarlo) → hasta
         **25 px** fuera y **9 px de scroll** horizontal.
      3. `/experimentacion` — `.sl-exp` y sus cabeceras crecían hasta el
         min-content de «Experimentación» → **3 px** en todas las hijas.
      4. `/igualacion` — sin desborde propio (heredaba el del punto 2).
      **arreglos**: `grid-template-columns: minmax(0, 1fr)` en `.sl-settings`,
      `.sl-exp`, `.sl-exp__head`, `.sl-analysis` y `.sl-analysis__head`;
      `min-width: 0` en los `fieldset`; el segmentado pasó de `flex` a
      **rejilla `auto-fit`** (a 320 px las 3 opciones van a 2 filas en vez de
      desbordar, y desde 375 px siguen en una); `sl-container` fuera de la
      raíz del placeholder (lo pone la vista que lo enmarca); `h1` **fluido**
      (`clamp(1.5rem, 7vw, var(--sl-text-3xl))`) para que «Experimentación»
      quepa a 320 px; y `overflow-wrap: anywhere` de refuerzo en el título
      del placeholder.
      - validación: `prettier` · `check` · `build` · **E11 en verde**.
- [x] **PDF en Experimentación** (pedido del autor, 11/12/2026: «¿por qué la
      experimentación no guarda las cosas en PDF?»). **Hecho el mismo día**:
      1. botón **«Guardar en PDF»** en la cabecera de `ExperimentReport.vue`,
         mismo estilo y misma posición que en análisis (`window.print()`,
         clave nueva `experiment.report.print` es/en);
      2. el **CSS de papel ya existía** (pestañas, pista, controles, chips,
         lista y `.sl-btn` se van; salen la gráfica y los pesos) — lo que
         faltaba era el botón que lo dispara;
      3. verificado en Chromium con `emulateMedia('print')`: botón
         **oculto en papel**, informe y escena **visibles**, pestañas fuera,
         **0 errores de página**.
- [x] **auditoría de componentes obsoletos y código muerto** (pedido del
      autor, 11/12/2026): «lo mismo estás usando componentes obsoletos y
      código muerto». Recorrer `src/` y `public/` y entregar una lista de lo
      que **no se usa de verdad**:
      1. **componentes**: qué `src/components/**` no se importa en ninguna
         vista/ruta (o solo en un sitio que ya no existe) y por qué quedó
         ahí — con especial ojo a los **dos marcos de logo**
         (`BrandMark.vue` y `SwingMark.vue`) y a las variantes de `brand/`
         (¿se usan las cinco?);
      2. **código muerto**: exports sin consumidores, helpers y constantes
         sin llamadas, slots/props/events que nadie emite o escucha, estilos
         CSS de clases que ya no existen en ningún template y claves de
         i18n sin usar (ni al revés: textos que se piden y no existen);
      3. **assets**: ficheros de `public/` que nadie enlaza (SVG de
         `svg-designs/`, galerías de prueba, capturas viejas);
      4. **dependencias**: paquetes de `package.json` sin import (caso ya
         visto: `idb` estaba instalado sin usarse).
      Entrega: lista con **fichero → prueba de que no se usa → borrar o
      justificar**, para revisar antes de borrar nada (R-0: no se borra sin
      permiso).

      **BARRIDO HECHO (11/12/2026) — NO se ha borrado nada, a esperar de tu
      visto bueno.** Recuento con script sobre `src/` + `public/` + configs:

      1. **componentes: 0 sin usar** — todos los de `src/components/**` se
         importan en alguna vista (incluidos `BrandMark` y `SwingMark`).
      2. **exports muertos (8)** — no los usa ni el código ni los tests:
         `isValidInput` (`analysis/validate`), `validateWeights`
         (`experiment/schema`), `SW_POINT_G_CM2`, `STRING_BED_X_CM`,
         `MAX_LEGAL_LENGTH_IN` (`physics/constants`), `idbReset`
         (`storage/idb`), `isSectionId` (`types/sections`) y **`RECIPES`
         (`experiment/recipes`) — este NO: es la base de la tarea «consejos
         con mini-raquetas»**.
      3. **exports solo de tests (16)** — utilidades del motor con tests pero
         sin consumidor en la app: `ozToG`, `lbToKg`, `kgToLb`, `inchesToCm`,
         `pointsToMm`, `mmToPoints`, `formatBalancePoints`, `pendulumSw`,
         `totalDeltaSw`, `totalDeltaTw`, `swFromMomentAboutButt`, `roundSw`,
         `massTextMax`, `emptyExperiment`, `isFullyIntroduced`, `idbDel`.
         **no se borran sin más**: son la biblioteca del motor; decidir si se
         conectan (p. ej. `totalDeltaSw` en el experimento) o se documentan.
      4. **i18n: 33 claves sin usar** (es y en **simétricas** ✓): `common.*`
         (loading, back, next, accept, cancel, reset, copy, copied),
         `app.description`, `nav.inversa` (la ruta ya es `personalizacion`),
         `analysis.unit.kg`, `analysis.error.ra`, `analysis.zones.*` (6),
         `analysis.feel.*` (6), `analysis.diagram.balance/cop/node`,
         `footer.*` (3) y `author.short/credentials/visitSite` (el footer
         usa `author.name` y `author.site`).
      5. **CSS muerto**: `.sl-sr-only` (el enlace de salto usa
         `sl-skip-link`), `.sl-swing-pulse`, `.vp-article-item` y `.vp-card`
         (restos del tema de documentación) y **bloques enteros de paneles
         que ya no se pintan**: `sl-lab__readouts/stat/btn/why/note/same/
         delta/switch` (TwinRacquets), `sl-ss__readouts/stat/btn/switch/note`
         (SweetSpotLab), `sl-tilt__*` y `sl-axislab__readouts/stat/btn/k/v/u`.
         *ojo con `is-30`/`is-40` y los `--modifier`: algunos se montan en
         runtime*.
      6. **assets de `public/` sin enlazar (3)**: `compara-raqueta.html` y
         `svg-galeria.html` (páginas de referencia sueltas) y **`og.jpg`**
         (variante de `og.png`, que sí se usa en `og:image`).
      7. **dependencias sin importar**: **`gsap`** y **`@vueuse/core`** —
         **nunca se usan** → candidatas a `npm uninstall`; `@vue/test-utils`
         (hoy no hay tests de componentes) → valorar; `@types/node`,
         `@types/qrcode`, `vue-eslint-parser` y `@vitest/coverage-v8` → **se
         usan** (configs y `npm run test:coverage`), **no tocar**.
      **BORRADO (11/12/2026, con visto bueno del autor)** — todo verificado
      antes con un script que contaba apariciones **fuera** de los bloques
      `<style>`/`.css` (0 en todos los casos):
      - **dependencias**: `gsap` y `@vueuse/core` (+3 paquetes sueltos) →
        `npm uninstall`; **`public/og.jpg`** (la que se usa es `og.png`);
      - **33 claves i18n** en es **y** en en (66 borrados);
      - **reglas CSS muertas en 9 ficheros**: `base.css`, `transitions.css`,
        `lab.css`, `TwinRacquets`, `SweetSpotLab`, `AxisSlider`,
        `BalanceSlider`, `AprendizajeView` y `AnalysisReport` — paneles de
        lectura enteros (`sl-lab__*`, `sl-ss__*`, `sl-tilt__*`,
        `sl-axislab__*`), `sl-sr-only`, `sl-swing-pulse`, `vp-card`,
        `vp-article-item`, `sl-report__links`, `sl-exp__extra`,
        `sl-exp__footNote` y `sl-table--grid`;
      - **7 exports muertos**: `isValidInput`, `validateWeights`,
        `SW_POINT_G_CM2`, `STRING_BED_X_CM`, `MAX_LEGAL_LENGTH_IN`,
        `idbReset`, `isSectionId`.
      **NO se ha borrado**: `RECIPES` (base de «consejos con mini-raquetas»),
      los 16 exports solo-de-tests (biblioteca del motor con tests),
      `@types/*`, `vue-eslint-parser`, `@vitest/coverage-v8`,
      `@vue/test-utils`, ni las páginas de referencia
      `public/compara-raqueta.html` y `public/svg-galeria.html`.
      **también fuera (11/12/2026, pedido del autor): la carpeta `brand/`** —
      se quedó solo **`brand/og-source.html`** (es la fuente de `og.png` y
      está citada en `index.html`); fuera `favicon.svg`,
      `icon-light-512.svg`, `icon-dark-512.svg`,
      `icon-swinglab-glyph/flat/maskable-512.svg` y `preview-iconos.html`.
      *ojo resuelto: `README.md` §PWA y `docs/estudio-twu/16-PLAN-IMPLEMENTACION.md`
      (tarea F6) decían que los iconos del manifest se rasterizaban desde
      `brand/` → **actualizados para rasterizar desde `public/favicon.svg`**
      (decisión del autor, 11/12/2026).*
      validación: `prettier` · `check` (210 tests) · `build` · e2e completo.
- [ ] **experiencia de usuario, homogeneidad y producto** (pedido del autor,
      11/12/2026): auditoría honesta de **si estamos creando un buen
      producto**. Recorrer las secciones reales (no las que faltan) y
      entregar un informe con hallazgos **ordenados por impacto/esfuerzo**:
      1. **recorrido del usuario**: qué se puede hacer de verdad hoy en
         Análisis, Experimentación, Aprendizaje, Física y Ajustes; dónde se
         atasca o no se entiende el siguiente paso;
      2. **homogeneidad**: patrones repetidos (botones, tarjetas, pestañas,
         formularios, avisos, estados vacíos/carga/error) — qué está unificado
         y qué se sale del molde;
      3. **coherencia de contenido**: títulos, textos es/en, jerarquía y
         promesas de cada sección frente a lo que realmente entrega;
      4. **accesibilidad y percepción**: foco, contraste, objetivos táctiles,
         carga y sensación de velocidad;
      5. **veredicto**: qué reforzar, qué aparcar y qué no merece la pena.
      *(esta es la que pediste con «etc»: se amplía si quieres más frentes)*
- [ ] **fuentes: ¿estamos usando las mejores?** (pedido del autor,
      11/12/2026): nivel superior al de «tipografías por sección» (que está
      en curso y espera tu confirmación). Cuestionar la **familia base
      (Ubuntu)** con datos, no con gustos:
      - **legibilidad** a 14-16 px en móvil, en tablas de cifras y en el PDF
        impreso (mismo texto, mismos tamaños);
      - **pareamiento**: ¿Ubuntu para texto + Ubuntu Mono para cifras sigue
        siendo la mejor pareja, o conviene una grotesca distinta (Inter,
        Source Sans, IBM Plex…) y monoespaciada de verdad (JetBrains Mono…);
      - **coste**: pesos reales descargados (subset latin, 400/500/700),
        cuántos bytes ahorra o gana cada alternativa y qué nota de
        rendimiento se lleva;
      - **consistencia con la identidad**: el informe y los rótulos técnicos
        son «voz de anotación»; ¿la familia actual la sostiene?
      Entrega: **comparativa visual con la misma muestra en cada familia**
      (como la de tipografías) + recomendación justificada. **No se cambia
      nada hasta tu visto bueno.**
- [ ] **iconos de Font Awesome: dónde encajan** (pedido del autor,
      11/12/2026): el análisis previo (ver tabla) cerró con **«mantener lo
      actual y no expandir»**; ahora pide concretar **dónde sí encajarían**
      iconos «si lo veías bien». Revisión por sección con la misma vara:
      - **dónde aportan de verdad**: estados y acciones del formulario
        (validación, añadir/quitar dato), botones de compartir/PDF/QR,
        pestañas, avisos y estados vacíos;
      - **dónde estorban**: junto a etiquetas que ya se entienden, dentro de
        tablas densas o en rótulos de gráficas;
      - **reglas fijas**: un solo estilo (solid), tamaño y alineación
        coherentes, `aria-hidden` + texto visible, sin icono suelto que
        sustituya una etiqueta, y **sin meter librerías nuevas**;
      - **coste**: comprobar que solo se descarga lo que se usa.
      Entrega: lista de **aplicaciones concretas (sí/no y por qué)** antes de
      tocar código.
- [x] **build: aviso de chunks de más de 320 kB (`index-*.js`)**.
      **Hecho (11/12/2026)**: el `index` pesaba **359 kB en bruto** (120 kB
      gzip) y saltaba el aviso de Vite (`chunkSizeWarningLimit: 320`). La
      solución no era subir el límite sino **partir el ecosistema de Vue a su
      propio chunk** (`manualChunks` en `vite.config.ts`: `vue`, `@vue/*`,
      `vue-router`, `pinia`, `vue-i18n`):
      - **`index`: 359 → 195 kB bruto (62 kB gzip)**;
      - **`vue`: 166 kB bruto (60 kB gzip)** nuevo;
      - primera carga igual en gzip (**122 kB** de 180 de presupuesto, doc 15
        §6) y el vendor se cachea aparte, que cambia mucho menos.
      el aviso ya no aparece en el build.
