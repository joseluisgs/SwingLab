# informe · lavado de cara

Cuatro frentes pedidos el 12/12/2026: experiencia de usuario y homogeneidad,
tipografías por sección, fuentes e iconos. Todo medido en Chromium real
(11 rutas × escritorio 1280 y móvil 375, datos reales de catálogo
interceptado). Nada de opiniones sin número detrás.

## 1 · experiencia de usuario, homogeneidad y producto

### lo que está bien (medido, no supuesto)

- **0 errores de consola** en las 11 rutas, en escritorio y en móvil.
- **0 desbordes horizontales** en las 11 rutas (y el e2e E11 ya blinda 320 px).
- **0 campos sin etiqueta**, **0 imágenes sin `alt`**, **1 h1 por vista** en
  todas (52 px en Inicio, 36 en el resto, 26 en móvil).
- Los patrones compartidos SÍ se usan donde toca: `sl-btn` en Inicio (2),
  Análisis (4) y Experimentación (4); `sl-tablist` en Aprendizaje (4) y en la
  pestaña de Experimentación (1); `sl-num` 59 veces en Aprendizaje; chips y
  `sl-form__hint` iguales en las dos vistas de formulario.
- **Física no usa ni una clase compartida** (14 propias), pero su tarjeta se
  ve idéntica a la de Inicio: radio 8 px, misma sombra `elev-1`, mismo fondo
  blanco. Es divergencia de nombres, **no de aspecto** — el ojo no nota nada.
  Sin acción.

### hallazgos por impacto/esfuerzo

| # | hallazgo | medido | impacto | esfuerzo |
| --- | --- | --- | --- | --- |
| 1 | **La escala de títulos h2 no existe**: cada vista se inventa un tamaño | 16 px en Física, Acerca, Advertencias, Análisis y Experimentación · **18** en Inicio · **22** en Aprendizaje | alto (se ve en cada navegación) | bajo (un token + 4 sitios) |
| 2 | **Acerca remata sus 5 h2 en mayúsculas** — incumple R-11 («sin mayúsculas de énfasis») | `text-transform: uppercase` + `letter-spacing: 0.06em` en `.sl-about__block h2` | medio | muy bajo |
| 3 | **El enlace «← Inicio» de las 3 vistas marcadas como «próximamente» no llega al objetivo táctil** | 58×25 px frente al mínimo propio de 44 px (`--sl-tap`) | medio (solo móvil) | muy bajo |
| 4 | **3 de las 11 rutas del menú acaban en un cartel de «próximamente»** (Personalización, Receta, Igualación) | 27 % del menú sin producto | alto de producto | fuera del alcance de este informe: es contenido |
| 5 | **No hay un estado vacío compartido**: cada lista tira lo suyo | 0 elementos `.sl-empty` en las 11 rutas; `SavedList` monta el suyo (`.sl-saved__empty`) | bajo (hoy solo 2 listas) | bajo si crece el número de listas |

**Veredicto**: la base es sólida — ni un error, ni un desborde, ni un campo
sin etiqueta en 22 recorridos. Lo que falta es **cerrar la escala tipográfica**
(1 y 2) y un par de detalles de táctil (3). El 4 es decisión de producto, no
de maquetación.

## 2 · tipografías por sección + PDFs

Tarea que ya estaba en curso. Se cierra aquí:

- **Inventario**: texto Ubuntu 400/500/700 · cifras y rótulos Ubuntu Mono con
  `tabular-nums` · fórmulas KaTeX (Computer Modern, 47 KB en 3 ficheros) ·
  PDF con las mismas familias (verificado en la tarea de PDFs).
- **Bug corregido en su día**: el token declaraba `'Ubuntu Mono'` pero el
  paquete no estaba instalado → todas las cifras salían en la mono del
  sistema. Instalado e importado.
- **Limpieza**: Ubuntu 300 e itálica 400 se importaban y no se usan → fuera.
- **Recomendación final (la que espera tu confirmación)**: **texto en Ubuntu,
  cifras y rótulos en Ubuntu Mono, fórmulas en KaTeX, y los PDF con las mismas
  familias.** La comparativa visual de 4 familias no mostró ninguna ventaja
  de cambio para el papel: Ubuntu Mono mantiene la «voz de anotación técnica»
  de los rótulos de gráfica y las cifras de tabla ya van en tabulares.

## 3 · fuentes: ¿estamos usando las mejores?

### coste real (antes / después de este informe)

| | antes | después |
| --- | --- | --- |
| latin-ext (46+37 KB) | **83 KB — descargados y sin uso** | **0 KB** |
| greek (Δ, ρ, ω de Física) | 0 — salían en la fuente del sistema | 15 KB, solo en su página |
| **total fuentes 1ª visita** | **275 KB** | **207 KB** (−68 KB, −25 %) |
| CSS total | 222 KB | 127 KB bruto / **28 KB gzip** |

**El bug**: `main.ts` importaba los CSS **por subconjunto**
(`latin-400.css`, `latin-ext-400.css`…) y esos ficheros **no declaran
`unicode-range`**. Resultado: dos declaraciones idénticas de `Ubuntu` 400
(familia, peso, estilo, sin rango) y el navegador bajaba las dos. Los
ficheros **agregados** (`400.css`, `500.css`, `700.css`) sí llevan rango por
subset → el navegador solo baja lo que toca. **Arreglado en `main.ts`**
(12/12/2026): 30 caras declaradas, solo las necesarias en `loaded`.

### comparativa (misma muestra, mismos tamaños — imagen entregada)

| familia | texto 400+500+700 (latin) | nota |
| --- | --- | --- |
| **Ubuntu (actual)** | 93 KB | identidad de la marca (paleta y voz de joseluisgs.dev) |
| Inter | 71 KB (−22) | neutra de pantalla, genérica |
| IBM Plex Sans | 68 KB (−25) | buen pareado técnico, más fría |
| Source Sans 3 | **46 KB (−47)** | la más ligera; corte más humanista |
| Ubuntu Mono → JetBrains Mono | 52 → 42 KB (−10) | **atención**: `MassDot` mide el ancho de carácter de Ubuntu Mono (8,8 px a 15 px) para colocar texto en el SVG — cambiar la mono rompe mediciones del dibujo |

### recomendación

**Mantener Ubuntu + Ubuntu Mono.** Con los datos sobre la mesa: el ahorro
real disponible era el de unicode-range (68 KB, ya hecho) y no el de cambiar
de familia (22-47 KB a cambio de perder la identidad de marca y rehacer los
rótulos del SVG). Solo si algún día quieres un look más «neutro de pantalla»,
Inter es la única alternativa seria — y sería un cambio de identidad, no de
rendimiento.

## 4 · iconos de Font Awesome: dónde encajan

**Coste ya verificado**: no hay `library.add` — todos los iconos se importan
uno a uno (`import { faBars } …`), así que el build solo incluye los usados.
Ahí no hay nada que optimizar.

### sí encajan (aciones reconocibles, con texto visible al lado)

| sitio | icono | por qué |
| --- | --- | --- |
| «Guardar en PDF» / imprimir (informes) | `faFilePdf` | la acción se reconoce antes de leer |
| Compartir / QR / descargar | `faShareNodes`, `faQrcode`, `faDownload` | grupo ya existente, hoy solo texto |
| Cargar / borrar de las listas guardadas | `faUpload`, `faTrash` | distinguen «cargar» de «borrar» de un vistazo |
| Estados vacíos (lista sin nada) | `faBoxOpen` | ancla visual del hueco; hoy solo hay frase |
| «Añadir peso» y los `±` de masa | `faPlus`, `faMinus` | ya van con texto; el signo refuerza |
| Aviso de primera visita y errores | `faTriangleExclamation` | **ya está así** — correcto, no tocar |

**Aplicado el 12/12/2026 tras el visto bueno del autor («busca más
sitios»)**, en una segunda tanda:

| sitio | icono |
| --- | --- |
| «Ver informe» (análisis) / «Siguiente: pesos» (experimentación) | `faFileLines` / `faArrowRight` |
| «Añadir dato» (el «+» textual pasa a icono) | `faPlus` |
| «Empezar de cero» / «Empezar de nuevo» | `faRotateLeft` |
| «Editar datos» | `faPencil` |
| «Guardar como» (QR) | `faFloppyDisk` |
| «Encender/apagar la cámara» (escáner) | `faQrcode` / `faXmark` |
| «Cargar el análisis/último experimento guardado» | `faUpload` |
| «Nuevo análisis» / «Empezar uno nuevo» / «Nuevo experimento» | `faPlus` |
| «Quitar este peso», `×` de la fila y «Limpiar todo» | `faTrash` |
| Acordeón de consejos: `−`/`+` textual | `faMinus` / `faPlus` |
| «Empezar a personalizar» (hero) | `faWrench` |
| Flecha `→` de las tarjetas de Inicio | `faArrowRight` |
| `×` del visor de foto y del campo añadido | `faXmark` / `faTrash` |
| «Entendido» (aviso de primera visita) | `faCheck` |

### no encajan

- **Tablas densas y rótulos de gráficas**: estorban y ya tienen `sl-num`.
- **Junto a etiquetas que se entienden solas** («Idioma», «Tema»): ruido.
- **En las pestañas del laboratorio** (`.sl-tab`): el texto basta; ahí ya se
  hizo el cambio a tabs y no pide más.
- **Cabeceras de sección**: es el sitio donde más se piden y donde peor
  funcionan — compiten con el título.

### reglas fijas (si se amplía)

Solo `solid`, tamaño 1× (14-16 px), `aria-hidden="true"` **siempre** con
texto visible al lado, nunca un icono suelto que sustituya una etiqueta, y
sin librerías nuevas (las actuales bastan).

## 5 · primer lavado de cara — propuesta

Con lo anterior, lo que yo tocaría ya (todo bajo, impacto visible):

1. **Escala h2 única** (hallazgo 1): un token `--sl-text-h2` y que las 5
   vistas de 16, Inicio con 18 y Aprendizaje con 22 midan lo mismo.
2. **Acerca sin mayúsculas** (hallazgo 2): fuera `text-transform` y
   `letter-spacing` — es R-11.
3. **«← Inicio» a 44 px** (hallazgo 3): padding para cumplir `--sl-tap`.
4. **Fuentes**: ya hecho en este informe (−68 KB).

Los puntos 1-3 son cambios visuales de maquetación; los dejo listos para
ejecutar en cuanto digas.
