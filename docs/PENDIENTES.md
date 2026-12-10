# pendientes

Lista de tareas por completar, hacer y mejorar. Se va tachando conforme se
cierra.

**Protocolo (autor)**: el va escribiendo cosas y **esta lista es la cola**: se
apuntan en cuanto las dice y se procesan **cuando toca**, diciendo en todo
momento qué se está haciendo. Nada se salta el orden.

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
- [ ] **lecturas repetidas dos veces** (así lo pide el autor): **todos** los
      datos en los dos sitios, no solo los que sirven para ver el antes y el
      después:
      - en la **imagen de pesos** (panel en vivo) salen ya:
        - peso `302,0 g` · `300,0 g +2,0`
        - balance `32,2 cm` · `32,0 cm +1,5 mm`
        - swingweight `290,1` · `286,2 +3,9`
        - twistweight `6,84` · `6,50 +0,34`
        - centro de percusión `46,8 cm` · `46,7 cm +1,0 mm`
        - MGR/I `20,96` · `21,00 −0,04`
      - en la **imagen de la raqueta con el antes y el después**, los recuadros
        de abajo deben repetir **todos** esos valores igual (ahora solo saca 4:
        balance, centro de percusión, nodo de vibración `52,2 cm` · `52,1 cm
        +1,0 mm` y MGR/I), para que el antes y el después se vean completos.
      - **no hacerlo aún**: solo apuntado.
- [x] **tamaño de los gráficos** (petición del autor): en un monitor normal
      los gráficos de experimentación y análisis salían **inmensos**. Tope de
      `46rem` (736 px) centrado en `.sl-diagram` (RacquetDiagram) y en
      `.sl-stage` (WeightStage). Medido a 1536×864: escena de pesos **673 →
      480 px** de alto, diagrama del informe **895 → 634 px**. Los rótulos del
      SVG se quedan en su tamaño nominal (12-15 px) en vez de salir a 20-25 px.
      Por debajo de 736 px no cambia nada, así el móvil sigue igual.
- [ ] **auditoría de textos de toda la app** (así lo pide el autor): revisar
      **uno a uno** textos, botones, etiquetas y títulos — no con un script a
      ciegas. Cuatro frentes:
      1. **expresiones**: hay frases que **no existen en español** o suenan
         raras, forzadas o traducidas (ej. el botón **«cargar el guardado»**,
         que no es una forma natural de decirlo). Buscar y reescribir todas
         las que suenen mal.
      2. **tono comercial en castellano de España**: nada de traducciones
         literales del inglés. Frases naturales y directas. Ejemplos que ya ha
         señalado el autor y que **siguen sin revisar en el resto de la app**:
         - «La misma raqueta con y sin tus pesos: cada magnitud movida y el
           dibujo superpuesto» → se ha reescrito.
         - «dónde queda tu raqueta» sonaba a sitio, no a comparación →
           «tu raqueta en comparación con la media».
         - «los datos que has introducido, de dónde sale cada número y cómo se
           comporta la raqueta» → «horrorosa» según el autor.
         - «El QR abre este experimento… o sálvalo con nombre para volver a
           usarlo» → «suena raro».
         - **«bola» solo cuando sea la bola de tenis**: para lo que se coloca
           en la raqueta decir **«peso»** o **«masa»** («dos bolas
           simétricas» → «dos pesos simétricos»).
         - «en el mismo dibujo» → «en un mismo gráfico».
      3. **corrección RAE (España)**: auditar ortografía y sintaxis contra la
         norma — tildes, comas, «sí/no», tiempos verbales, concordancia,
         registros (revisado también «salvalo» → «sálvalo»).
      4. **mayúsculas**: mayúscula inicial, mayúscula tras el punto, **botones
         en mayúscula**, siglas en mayúsculas (QR, SW, TW, RA, MGR/I, HL) y
         fuera los calcos del inglés («lienzo», «dwell», «timing», «feedback»,
         «puno» → «puño»).
- [ ] **PDFs**: revisar **todos** — tipo y color de letra y colores de la
      raqueta en la impresión están mal. Mirar `@media print` de
      `src/styles/base.css` y las hojas de cada informe.
- [ ] **consejos con mini-raquetas** + botón «aplicar receta»
      (`src/services/experiment/recipes.ts` ya está; falta `MiniRacquet.vue` y
      cablearlo).
- [ ] **curva de reparto de masa** en el informe.
- [ ] **escenarios A/B** del experimento.
- [ ] **e2e `experiment.spec.ts`** en los 8 proyectos de Playwright.
- [ ] **capturas finales**: escritorio, tablet y móvil.
- [ ] **commit**: esperando permiso explícito (R-0).

## mejorar

- [ ] **R-11 del AGENTS.md**: dice «textos en minúscula» y choca con la
      indicación del autor de que las frases empiecen con mayúscula. Reescribir
      la regla para que diga «sin mayúsculas de énfasis» y nada más.
- [ ] **desbordes a 320 px**: fieldset de `/configuracion`, `sl-placeholder`
      en `/personalizacion` e `/igualacion`.
- [ ] **frase del plomo en 3 y 9** en `docs/estudio-twu/01-FORMULAS.md` §12.6
      y `14-TUTORIALES-APRENDIZAJE.md` §C: pendiente de confirmación (R-12).
- [ ] **build**: aviso de chunks de más de 320 kB (`index-*.js`).
