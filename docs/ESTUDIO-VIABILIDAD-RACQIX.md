# estudio de viabilidad · datos reales de raquetas (Racqix) + buscador

**Reto (autor)**: usar datos de verdad de raquetas y tener un buscador en
todas las secciones de raquetas. Encargo explícito: **primero estudiar el
problema, analizar opciones y decidir juntos** — no adoptar la solución
traída de fuera tal cual.

Todas las cifras de este documento están **medidas** por mí contra la API el
10/12/2026 (no proceden del manual).

## 1 · qué responde la API de verdad

| medida | valor |
| --- | --- |
| `GET /api/racquets?mode=minimal` | 200 · **1.127.860 bytes** · `dataset_version` 2026.1 · `last_updated` 2026-07-04 |
| raquetas en el catálogo | **1301** (el manual decía 1283) |
| campos por raqueta | 13: `slug, brand, model, year, weight, swingweight, ra, balance_mm, head_size, string_pattern` + `summaries_expert_en, atp_players, wta_players` (los tres últimos de texto: son el grueso del megabyte) |
| catálogo **recortado a los 10 campos útiles** | **239.837 bytes** (~60-80 kB comprimido) |
| `GET /api/compare?slug1=…&slug2=…` | 200 · **2.531 bytes** con dos slugs · devuelve `racquet1`, `racquet2`, `deltas` y metadatos de completitud |
| **detalle con un solo slug** | **400** · **detalle con `slug1 = slug2`** (el ejemplo del manual) → **400**: hace falta **segundo slug distinto** |
| calidad: `swingweight` nulo | **586 de 1301 (45 %)** |
| calidad: `balance_mm` nulo | 63 de 1301 (5 %) |
| resto de campos prácticamente | completos |

**CORS (lo decisivo)**:

- `GET` con cabecera `Origin: http://localhost:4173` → **sin
  `access-control-allow-origin`** en la respuesta.
- `OPTIONS` (preflight) → 204 **sin** `allow-origin` ni `allow-methods`.
- `api.racqix.com` (el host que aparece en su CSP) → 404 en esa ruta.

**Conclusión: el navegador no puede llamar a `www.racqix.com` directamente
desde la app** — la petición se bloquea por CORS aunque el manual ponga
ejemplos de `fetch` desde JavaScript. Cualquier arquitectura que dé por
hecho un `fetch` directo desde el cliente **no funciona tal cual**.

La app **no tiene hoy service worker** (verificado: ni `registerSW`,
`vite-plugin-pwa` ni `workbox` en el proyecto).

## 2 · el problema detrás del problema

1. **No hay endpoint de búsqueda.** Solo existen catálogo y detalle: la
   opción «buscar directamente en el endpoint marca/modelo» **no existe**.
   Buscar por marca/modelo/año **solo puede hacerse en local** sobre el
   catálogo. Esto no es una preferencia arquitectónica: es la única vía.
2. **El service worker no salva el CORS.** Un `fetch` cross-origin hecho
   desde el service worker sigue necesitando las cabeceras CORS para poder
   *leer* la respuesta; sin ellas la respuesta queda opaca e ilegible. El SW
   solo sirve como **caché de peticiones que ya funcionan** (por nuestro
   origen o con CORS abierto).
3. **La sincronización periódica no es fiable.** El Periodic Background Sync
   solo existe en Chromium, exige PWA instalada y permiso, y el navegador
   decide el intervalo (mínimo ~12 h, a menudo nunca). No puede ser la base
   de la frescura de los datos; sí un refuerzo opcional.

## 3 · opciones de arquitectura

| | **A · proxy same-origin (Netlify)** | **B · snapshot en build** | **C · híbrido (B + refresco A)** |
| --- | --- | --- | --- |
| cómo | `_redirects`: `/api/racqix/* https://www.racqix.com/api/:splat 200` — el navegador habla con `swinglab.netlify.app` | script pre-build que baja y **recorta** el catálogo (10 campos, 240 kB) y lo publica como asset | snapshot de fábrica + revalidación en runtime por el proxy (stale-while-revalidate con TTL) |
| CORS | no aplica (mismo origen) | no aplica (es nuestro fichero) | no aplica |
| frescura | **siempre actualizado** | caduca hasta el próximo deploy (el dataset cambia poco: julio 2026) | actualizado si hay red; snapshot si no |
| dependencia en runtime | sí (API de terceros arriba) | **ninguna** | parcial |
| offline | solo si hubo caché previa | **siempre** | siempre (snapshot) |
| complejidad | mínima (1 línea + fetch + caché) | script de build + refresco manual/CI | media (lo anterior + lógica TTL) |
| rate/ToS en runtime | se nos atribuyen las peticiones | peticiones solo en build | intermedia |
| service worker | opcional (caché) | innecesario | opcional |

**La descarga desde el navegador cuando quiera la app no vale sola**:
«bajar el catálogo y filtrar en local» sigue chocando con el CORS — la
descarga está bloqueada; solo funciona si la bajamos **nosotros** en
build (eso es la B) o pasa por un proxy (A).

## 4 · cómo encajan los datos en nuestra app

- **`balance_mm` → cm**: dividir entre 10 (320 mm → 32,0 cm), ya es el
  formato del formulario.
- **`head_size` en in²** y **`string_pattern` «16x19»**: ya son los formatos
  del formulario, sin conversión.
- **`swingweight` nulo en el 45 %**: el formulario ya distingue
  «Por defecto / Estimado / Introducido» — rellenamos lo que existe (peso,
  balance, cabeza, patrón, rigidez) y el SW ausente **se estima y se declara
  como estimado**, que es justo lo que ya hace la app. Nunca inventamos.
- **`summaries_expert_en` y listas de jugadores**: no se bajan en el
  catálogo recortado (tamaño y están en inglés); si se quieren, se traen
  por raqueta con el detalle.

## 5 · dónde enchufa el buscador

- `/analisis` y `/experimentación` comparten **`AnalysisForm`** → un único
  componente de búsqueda cubre las dos.
- `/personalizacion` e `/inversa` **hoy son `SectionPlaceholder`** (no
  tienen formulario): cuando tengan, mismo componente reutilizable.
- `/igualación` (comparador) → encaje natural a futuro con el endpoint de
  comparación (dos slugs).
- Store único (Pinia) con el catálogo, búsqueda local con normalización de
  acentos y `debounce`; opcional `Fuse.js` para tolerancia a errores
  tipográficos. Todo local: **instantánea y sin llamadas por tecla**.

## 6 · riesgos y pendientes

1. **Términos de uso**: el manual remite a contactar con Racqix para
   confirmar condiciones. **Antes de publicar**: confirmar permiso de uso
   del dataset y acreditarlo en «Créditos y fuentes» (R-12).
2. **Disponibilidad de un tercero en runtime** (opción A): mitigable con
   caché local; la opción B no lo padece.
3. **No servir el catálogo crudo** (1,1 MB con resúmenes): recortar a los
   10 campos útiles (240 kB).
4. **Proxy de Netlify**: verificar en cuanto se despliegue que reenvía
   consulta y que las cabeceras de caché son las esperadas.
5. **Service worker**: añadir solo si se elige A/C y se quiere offline
   robusto; es una tarea aparte con sus propios tests.

## 7 · recomendación

**Empezar por A** — proxy same-origin de una línea en Netlify + catálogo
recortado en memoria con caché (TTL ~24 h) + búsqueda local — y dejar **B
como plan B** si el proxy o los términos no acompañan. Motivos: los datos
siempre frescos sin redeploy, cero cambios de infraestructura, la búsqueda
local es obligatoria de todos modos, y el dataset cambia tan poco que una
caché de 24 h es imperceptible. **C** solo si más adelante se quiere
offline total sin redeploy.

El **service worker** queda fuera de la primera entrega: no resuelve el
CORS, no es fiable para «cada cierto tiempo» y la app funciona hoy sin él.

**Preferencia expresada por el autor en la conversación** (10/12/2026):
**A — proxy same-origin en Netlify**, buscador en los **4 formularios** y
**service worker con caché** en la entrega.

**aprobación del autor (11/12/2026)**: manda **implementar lo que queda y
aplicarlo a `/experimentación` y `/analisis`** (después vendrán
`/personalizacion` y `/igualacion`), con las decisiones de la §9 ya dadas.
El **service worker** sigue **sin decidir** (explicados sus problemas:
desactualización y tests flaky; sin él la caché ya funciona en IndexedDB).

## 8 · plan de implementación — pasos 1-5 y 7 (unit + e2e) hechos, 6 fuera, 8 pendiente

orden (aplicado primero a **Experimentación y Análisis**), cada paso con su
validación (`prettier` → `check` → `build`):

1. **proxy en mismo origen** (sin esto no hay datos) ✅
   - `netlify.toml`: bloque `[[redirects]]` `/api/racqix/*` →
     `https://www.racqix.com/api/:splat` con `status = 200`, **antes** del
     fallback de SPA (el orden importa: gana la primera regla que coincide).
   - `vite.config.ts`: `server.proxy` y `preview.proxy` con el mismo
     prefijo (`/api/racqix` → `https://www.racqix.com`, reescribiendo la
     ruta) para que en local y en los e2e funcione igual que en Netlify.
   - verificación: `curl` a `https://<sitio>.netlify.app/api/racqix/racquets?mode=minimal`
     tras el deploy.
2. **servicio** `src/services/racqix.ts` ✅
   - `fetchCatalog()` a `/api/racqix/racquets?mode=minimal`; recorte a los
     **10 campos útiles** (los resúmenes y jugadores no se bajan: eran el
     grueso del MB); tipos `RacquetEntry`/`RacquetCatalog`.
   - `normalize()` (sin acentos, minúsculas), `buildIndex()` (texto de
     búsqueda **precargado una sola vez** por raqueta — a 1301 no compensa un
     índice invertido, pero normalizar en cada tecla sí sobra) y
     `searchRacquets()` por tokens con TODOS los términos.
   - fotos (§11): `racquetImageUrl()` / `racquetImageCandidates()` con las
     **dos candidatas**.
3. **store** `src/stores/racquets.ts` (Pinia) ✅
   - catálogo en **IndexedDB** (opción 3 híbrida, §12; módulo
     `src/services/storage/idb.ts`, clave `cat.racqix`) con marca de
     tiempo y **TTL de 24 h**; la hidratación es **asíncrona** (un store
     nuevo arranca vacío hasta el primer `ensureCatalog()`); no toca la
     red si hay copia fresca, y si la red falla **sigue con la copia
     previa** anotando el error; `search()` local instantáneo.
4. **componente de búsqueda** `src/components/ui/RacquetSearch.vue` ✅
   - input + lista de resultados (marca · modelo · año · peso · balance ·
     cabeza · SW), miniatura por resultado, `debounce` 200 ms, teclado
     (↑ ↓ Enter Escape), estados de cargando/sin resultados/sin red, textos
     es/en (R-11) y accesibilidad (combobox ARIA con
     `aria-activedescendant`).
5. **conexión a los 4 formularios** — **hecha en 2 de 4**
   - ✅ `/analisis` y `/experimentación` (comparten `AnalysisForm`): al
     elegir una raqueta se rellena la ficha mediante
     `src/services/analysis/fromCatalog.ts` (`racquetPatch` + `pickRacquet`)
     — peso g, balance mm, `head_size`, `string_pattern`, rigidez; **SW solo
     si lo trae**; cada campo rellenado se apunta en `input.catalog` para el
     badge **«Del catálogo»** (4.º nivel de procedencia en `report.ts`); lo
     que el usuario ya haya tecleado **no se pisa** (`given` manda); todo
     editable. `ensureCatalog()` se llama al montar cada vista.
     - **identidad y presentación (11/12/2026)**: `racquetPatch()` añade
       también **`input.racquet`** (slug · marca · modelo · año), así la
       elección **no se borra** (informe, recarga, guardado, QR y PDF) y la
       cabecera del informe la remarca **en letras grandes**
       (`clamp(1.5rem, 5vw, 2.5rem)`). La tarjeta «Raqueta elegida» va
       debajo del buscador (etiqueta **encima** del cuadro), con foto o
       silueta neutra — nunca un hueco roto.
   - ⛔ `/personalizacion` e `/inversa`: **no procede todavía** — las dos
     vistas son `SectionPlaceholder` («próximamente») y **no tienen
     formulario** donde enchufar nada (comprobado 11/12/2026). Cuando lo
     tengan, el enchufe es el mismo de siempre: `RacquetSearch` +
     `pickRacquet()`.
6. **service worker** — **fuera de esta entrega** (decisión del autor,
   11/12/2026): la feature no depende de él; si se pide después,
   `vite-plugin-pwa` con precaché de assets con hash + *stale-while-revalidate*
   con TTL para el catálogo, desactivado en desarrollo.
7. **tests**
   - ✅ unit: mapeo del API (nulos incluidos), normalización, búsqueda por
     tokens, TTL del store, **badges «Del catálogo»** (4 tests nuevos en
     `report.spec.ts`) y **`fromCatalog.spec.ts`** (6: parche completo,
     nulos, mezcla sin romper el formulario, URLs de foto).
   - ✅ e2e `tests/e2e/racqix.spec.ts` (**6 tests × 8 proyectos = 48 en
     verde**, 11/12/2026): búsqueda → ficha → badge «Del catálogo» en el
     informe; tarjeta «Raqueta elegida» con foto y visor (Escape); teclado
     y ARIA del combobox; «sin foto» sin ninguna `<img>` rota; **red
     caída** — aviso si no hay copia y búsqueda normal con la copia de
     IndexedDB tras recargar; y la raqueta siguiendo visible en
     Experimentación. El catálogo va en una **ruta interceptada** (fixture
     de 3 fichas) para que el test no dependa de la red de racqix.com.
   - ⬜ `npm run test:e2e` completo + capturas al cerrar la fase.
8. **legal y créditos**: confirmar términos de uso con Racqix antes de
   publicar y acreditar el dataset en «Créditos y fuentes» (R-12) — el
   crédito ya está escrito; falta la confirmación de términos.

**verificación en Chromium con datos reales (11/12/2026)**: en `/analisis`,
«pure drive» → 8 resultados con **8 fotos cargadas** (`naturalWidth` 300),
ficha rellenada (peso 285, balance 32), informe con badges **5 «Del
catálogo» / 6 «Por defecto» / 2 «Estimado»** y **0 errores de página**; en
una `yonex` junior sin foto, **0 miniaturas y 0 `img` rotas**. Miniatura +
visor (Escape cierra) funcionando en `/analisis` y `/experimentación`.

**borradores prematuros ya escritos** (sin aprobación, a la espera de
decisión del autor): `netlify.toml`, `vite.config.ts`, `src/services/racqix.ts`
y `src/stores/racquets.ts` — *ya aprobados y en uso*.

## 9 · cobertura de datos: ¿tenemos datos de todo? (medido,10/12/2026)

sobre las **1301 raquetas** del catálogo:

| dato | ¿lo trae Racqix? | nulos | estado |
| --- | --- | --- | --- |
| peso (`weight`) | ✅ | 37 (2,8 %) | casi completo |
| balance (`balance_mm`) | ✅ | 63 (4,8 %) | casi completo |
| superficie de cabeza (`head_size`) | ✅ | **0** | completo |
| patrón de encordado (`string_pattern`) | ✅ | **0** | completo |
| rigidez (`ra`) | ✅ | 90 (6,9 %) | bueno |
| año (`year`) | ✅ | 142 (11 %) | bueno (solo informativo) |
| **swingweight** | ⚠️ | **586 (45 %)** | parcial → estimar cuando falte |
| **longitud** | ❌ no | — | por defecto (68,58 cm) + decirlo |
| **longitud del puño** | ❌ no | — | por defecto + decirlo |
| peso de cuerdas / overgrip / antivibrador / posición | ❌ no (son componentes) | — | por defecto + decirlo (como ahora) |
| **twistweight** | ❌ no | — | siempre estimado (badge «Estimado») |
| SW, MGR/I, RW, CoP, nodo, puntos HL/HH | derivados por nosotros | — | se calculan; si falta SW, se estima |

**recuento de fichas**: **1162 de 1301 (89 %)** traen la ficha base completa
(peso + balance + cabeza + patrón + RA); **673 (52 %)** la traen con SW.

**lo que faltan las gráficas (medias por categoría)**: las medias y rangos
«Típico…» de los gráficos **sí se pueden calcular del catálogo, siempre en
la misma categoría** — categoría natural = **tamaño de cabeza** (único campo
al 100 % completo). Ejemplo medido, modelos de **100 in²** (571 en total,
333 con SW y balance): **media 284,3 g · 323,3 mm · SW 315,3 kg·cm²**. Ojo con
declararlo: la media de SW sale **sobre los que lo publican** (55 %), que
suele ser gama media-alta — no es la media de todas las raquetas.

**cómo se aplica la regla del autor (falta → indicar, decir o por defecto)**
— el badge del formulario ya distingue los tres casos:

- dato presente en el catálogo → se rellena con el badge **«Del catálogo»**
  (decisión del autor: hoy el sistema tiene «Por defecto / Estimado /
  Introducido» y «Introducido» significa «lo tecleó el usuario»);
- dato ausente (longitud, puño, componentes) → **valor por defecto** con el
  badge «Por defecto» visible;
- SW ausente o twistweight → **«Estimado»**, nunca inventado en silencio.

**y si el catálogo trae `null`** (decisión del autor): no se oculta — se
marca como **«Estimado»/deducido sobre lo usual** y **el usuario puede
cambiarlo**: **todos los campos son editables**.

**decisiones del autor para la interfaz (11/12/2026):**

1. badge para el dato que viene del catálogo (¿«Introducido» o etiqueta
   nueva tipo «De la ficha»?);
2. categoría de comparación de las medias: ¿por tamaño de cabeza? (es la
   única completa);
**decisiones del autor (11/12/2026) — RESUELTAS:**

1. ✅ **badges**: dato real del catálogo → **«De serie»** (renombrado el
   11/12/2026; hasta entonces «Del catálogo»); dato que no
   trae la base → **«Estimado»**; «Introducido» queda para lo que teclea
   el usuario; **todo editable**;
2. ✅ **categoría de comparación: por tamaño de cabeza** (ver §10);
3. ✅ **media de SW: solo sobre los que la traen**, con aviso visible;
4. ✅ ~~fotos de raqueta~~ → **opción A** (URL derivada con dos
   candidatas; ver §11) + **miniatura y visor en grande** en la ficha.

los cordajes (entrada de menú «Cordajes») están analizados como **futura
mejora** en `docs/PENDIENTES.md`: **no hay endpoint de cuerdas** (medido:
todos 404); los datos solo están en las páginas HTML de Racqix.

## 10 · servicio de «valores normales»: ¿misma categoría de qué? (diseño)

la frase «la zona en color marca los valores estimados normales» solo tiene
sentido si «normal» se calcula **sobre raquetas de la misma categoría**.
diseño del servicio (escrito, sin implementar):

**eje de categoría = banda de tamaño de cabeza** (`head_size`, el único
campo al 100 %). Por qué este y no otro:

- **NO por peso**: el peso es una de las variables que vamos a dar como
  «normal» — definir la categoría por ella hace la banda de peso circular e
  inútil (siempre saldría estrecha).
- **NO por rigidez ni balance**: mismo problema (son variables a promediar).
- **cabeza sí**: es un atributo fijo de la raqueta (no se promedia dentro
  de su propia banda) y es el eje con el que la industria clasifica
  (control ↔ potencia).

**bandas propuestas** (todas ≥95 in² = raqueta adulta; por debajo quedan
las infantiles, que no deben mezclarse):

| banda | head_size |
| --- | --- |
| media (mid) | 95-96 |
| media-plus (midplus) | 97-98 |
| estándar | 99-101 (aquí cabe la de 100: **571 modelos**) |
| oversize ligera | 102-105 |
| oversize | ≥106 |

**reglas del servicio**:

1. **mínimo de muestras (n ≥ 30)** por banda: si no llega, se **amplía con
   la banda vecina**; si aún así no llega, **no se pinta zona** y se dice
   «sin datos suficientes» (mejor no dibujar que inventar).
2. **estadística**: percentiles **p10-p90** de cada variable dentro de la
   banda → esa es la «zona en color» (robusta frente a modelos extremos).
3. **SW solo sobre los que lo traen** dentro de la banda, con la
   advertencia visible (hoy:55 % del catálogo; suele ser gama media-alta).
4. **época como filtro opcional** (p. ej. año ≥2015, corte fijo y
   documentado): mejora «lo normal HOY», pero el año del ratón del usuario
   no está en el formulario → si al filtrar una banda baja de 30 muestras,
   se quita el filtro antes que quedarse sin banda.
5. **variables que NO pueden salir del catálogo** (no existen ahí):
   twistweight, longitud y longitud del puño → se quedan con los rangos ya
   documentados en el estudio TWU, etiquetados como referencia.

**cómo se busca «de la misma categoría»** (sin coste por consulta): al
cargar el catálogo, **un solo pase** construye `Map<banda, entradas[]>` —
la raqueta en análisis mira su banda (`head_size` → índice O(1)) y el
servicio de rangos lee ese grupo. Búsqueda lineal en 1301 = <1 ms; no hace
falta índice invertido.

**qué gráficas se benefician**: peso, balance, swingweight, superficie de
cabeza y rigidez (los 5 campos con dato real). Ejemplo ya medido — estándar
100 in²: **n = 571 (333 con SW) → peso 284,3 g · balance 323,3 mm · SW 315,3
kg·cm²** de media; la banda p10-p90 sustituirá a los rangos «Típico…»
actuales, que hoy están escritos a mano.

**servicios previstos** (cuando el autor lo apruebe): `categories.ts`
(bandas + agrupación) y `ranges.ts` (percentiles por variable), con tests
unitarios (bandas, mínimo de muestras, degradación y SW parcial).

## 11 · ¿la API trae campo de imagen? (medido)

**No.** Respondido midiendo los tres accesos:

| acceso | campos | ¿imagen? |
| --- | --- | --- |
| `GET /api/racquets?mode=minimal` | los 13 del catálogo | **no** |
| `GET /api/racquets` (sin `mode`) | idénticos, 1,13 MB | **no** |
| `GET /api/racquets?mode=full` · `?mode=detail` | **400** (modos no existen) | **no** |
| `GET /api/compare?slug1=…&slug2=…` (detalle) | mismos 13 campos | **no** |

no hay ningún `image`, `img`, `photo`, `url`, `logo`, `src` ni `thumbnail`
en ninguna respuesta: **el dato no está en la API**.

**pero sí existen imágenes**, en su CDN y con URL derivable (medido):

- patrón: `https://img.racqix.com/racquets/<marca>/<año>/<fichero>.webp`
- **el fichero no es único**: en unas raquetas es el `slug` de la API
  (`babolat-pure-drive-98-2025.webp`) y en otras `<marca>-<año>-<modelo>`
  (`dunlop-2024-cx-200.webp`) — hay que probar las dos.
- **cobertura medida** (muestra aleatoria de **40** raquetas, 2 peticiones
  `HEAD` por candidata): **35 por slug + 1 por marca-año-modelo = 36/40
  (90 %)**; 4 sin imagen por URL (junior `yonex-super-rd-comp`, una
  `diadem` y una `yonex` de 2014).
- **el CDN deja enlazar**: `HEAD` → 200 con `Referer` nulo, con el de
  racqix.com y con el nuestro (`image/webp`, 5.131 bytes); no envía cabeceras
  CORS, pero **para `<img>` no hacen falta** (solo se necesitan para leer el
  píxel en `canvas`).
- las páginas de detalle (`/en/tennis-racquets/<slug>`, 1,6 MB cada una)
  sí contienen la URL exacta, pero **bajarlas para rellenar un campo sería
  desproporcionado** (1301 × 1,6 MB).

**opciones para la interfaz → decisión del autor: OPCIÓN A (11/12/2026):**

> **decisión del autor (11/12/2026): OPCIÓN A** — URL derivada con dos
> candidatas (`<slug>` y `<marca>-<año>-<modelo>`), sin inventar nada donde
> falle. Queda como **iteración futura** cargar el campo de imagen en la
> ficha «para que se vea realmente» (apuntado en `docs/PENDIENTES.md`); hoy
> la interfaz sigue sin fotos.

- **A · URL derivada con dos candidatas + `HEAD`** (✅ elegida): probar
  `<slug>` y luego `<marca>-<año>-<modelo>`; **90 % de acierto**, coste nulo
  (solo la imagen que se muestra). Donde falle → **sin foto**, no se inventa.
- **B · solo `<slug>`**: 88 % (35/40) con una sola petición.
- **C · sin fotos**: mantener el dibujo propio de la app (hoy).
- **D · pedir a Racqix** que exponga el campo en la API: la solución limpia,
  pero depende de ellos.

**regla común a A y B**: la imagen es **decoración de apoyo**, nunca fuente
de datos; si no carga, la ficha se ve igual (el dibujo SVG de la raqueta ya
existe en la app) y **no se muestra un hueco roto**.

## 12 · ¿por qué `localStorage` y no IndexedDB? (decisión de almacenamiento)

pregunta del autor antes de implementar la interfaz. respuesta medida:

| criterio | `localStorage` (lo usado) | IndexedDB |
| --- | --- | --- |
| tamaño del dato | **240 kB** recortados (1,13 MB en crudo) — el límite del origen es **~5 MB**: cabe sobrado | sobra capacidad, pero se paga en complejidad |
| patrón de acceso | **se lee entero una vez** y se queda en memoria (Pinia); la búsqueda es en memoria (**1301 → <1 ms**) | aporta solo si hay que **consultar sin cargar todo** (queries e índices en disco) — no es nuestro caso |
| API | **síncrona**: el store arranca ya con la copia, sin estados intermedios | **asíncrona**: estados «cargando/vacío/error», más código y más caminos de fallo |
| invalidación | una clave + `t` + **TTL 24 h** + JSON | transacciones + versionado de esquema para el mismo resultado |
| tests | `localStorage` viene de serie en happy-dom | hace falta `fake-indexeddb` → tests más frágiles |
| riesgo real | Safari en modo privado lanza excepción → **ya envuelto en `try/catch`** en `services/storage/local.ts` | también puede estar bloqueado, con más superficie de fallo |

### medido en Chromium real (11/12/2026, `bench-storage.cjs`)

payloads con **nuestros tamaños de verdad**: recortado **243 kB** · crudo
**1.224 kB** · 1301 raquetas · mediana de 15 ejecuciones (ms):

| operación | `localStorage` (síncrono) | IndexedDB (asíncrono) |
| --- | --- | --- |
| escribir 240 kB | **0,4** | 0,9 |
| leer + parsear 240 kB | **0,3** ← ¡más rápido! | 1,0 |
| escribir 1.130 kB | **3,7** | 4,1 |
| leer + parsear 1.130 kB | **0,9** | 2,9 |
| guardar desde objeto (stringify + write) 1.130 kB | **5,5** | 4,1 |
| hilo principal bloqueado en la lectura | **0,6 ms síncronos** (bloquea de verdad) | **0** (no bloquea: solo espera) |

**lectura honesta de los datos:**

1. **a nuestro tamaño NO hay diferencia técnica de rendimiento**: todo está
   entre **0,3 y 5,5 ms** — menos del **1 % de un frame** (16,7 ms). Si
   alguien eligiera una u otra «por rapidez», estaría midiendo ruido.
2. **en velocidad pura gana `localStorage`** en lectura (0,3 vs 1,0 ms):
   `getItem` + `JSON.parse` es más barato que una transacción de IDB.
   **pero bloquea el hilo** (0,6-5,5 ms parados); IDB no bloquea nunca.
3. **en capacidades gana IndexedDB, y de lejos**: límite **5 MB vs
   cientos de MB/2 GB**; sin `stringify`/`parse`; **consultas e índices**;
   transacciones; versionado de esquema; guarda **Blob** (¡imágenes!).
4. **conclusión técnica**: la elección **no es por rendimiento** (empate
   técnico medido), es por **patrón + complejidad**: hoy leemos todo de una
   clave y escribimos una vez al día. **`localStorage` es la herramienta
   correcta para ese patrón; IndexedDB es la base de datos correcta para
   crecer.**

**tres opciones sobre la mesa → DECISIÓN DEL AUTOR (11/12/2026): OPCIÓN 3
(híbrida), ya implementada.**

| opción | coste | cuándo compensa |
| --- | --- | --- |
| **1 · quedarse en `localStorage`** (estado actual) | **0** (ya está, 185 tests verdes) | mientras el dato guardado pase de **~500 kB** y no entre cuerdas/imágenes |
| **2 · migrar el catálogo a IndexedDB** | **bajo y acotado**: `idb` ya está en `package.json` → módulo nuevo `services/storage/idb.ts` (~60 líneas), `stores/racquets.ts` deja de leer síncrono (el store **ya es async** y ya tiene `ready`), + `fake-indexeddb` como devDependency para los tests | **recomendada si van a entrar cuerdas e imágenes** (sin techo de 5 MB, sin bloqueos, guarda Blob) |
| **3 · híbrida** ✅ **elegida** | como la 2, pero solo toca el catálogo | ajustes y avisos (≈100 B) se quedan en `localStorage`; catálogos grandes, en IDB |

**implementación hecha (11/12/2026):**

- `src/services/storage/idb.ts` — `idbGet`/`idbSet`/`idbDel` con la misma
  filosofía que `local.ts`: **nunca explota** (sin IndexedDB, modo privado o
  base caída → `null` al leer y traga el error al escribir: la caché es
  optimización, la red manda). BD `swinglab` v1, almacén único `kv`,
  claves con namespace (`cat.racqix`), **structured clone** (sin
  `stringify`/`parse`).
- `src/stores/racquets.ts` — el catálogo ya **no** vive en `localStorage`:
  hidratación **asíncrona** desde IndexedDB en el primer `ensureCatalog()`
  (un store nuevo arranca en `ready === false`), TTL de 24 h y «si la red
  falla, sigue con la copia previa» igual que antes.
- tests: `fake-indexeddb` como devDependency; el store pasa de 8/8 y el
  total sigue en **185**. *apunte técnico*: los `vi.useFakeTimers()` de
  vitest **bloquean la cola interna de fake-indexeddb** → el test de TTL ya
  no usa relojes falsos: envejece la copia en la base y rehidrata.
- verificado **en Chromium real** sobre el origen de la app (Playwright):
  esquema `kv`, escritura/lectura de las 1301 raquetas y borrado → OK.

**nuestro «índice» no es de la base de datos, es en RAM**: `buildIndex()`
precalcula una vez los textos normalizados y `searchRacquets()` recorre el
array — con 1301 filas un índice invertido no gana nada (medido en §8).

**cuándo sí tendría sentido IndexedDB** (apuntado, no decidido):

1. cuando entre **catálogo de cuerdas** (futura mejora) + imágenes + más
   datasets el total guardado se acerque a varios MB;
2. si algún día hay que **consultar sin cargar todo** el catálogo en memoria
   (decenas de miles de fichas);
3. caché de **imágenes** — aunque eso, si hay service worker, iría mejor en
   la **Cache API**, que es la diseñada para eso.

**hallazgo adicional**: `idb@8.0.4` estaba en `package.json` **sin usarse**
(0 importaciones); con la **opción 3 ya implementada ahora sí se usa**
(`services/storage/idb.ts`), así que no hay nada que quitar. Además se
añadió `fake-indexeddb` como devDependency para los tests del store.
