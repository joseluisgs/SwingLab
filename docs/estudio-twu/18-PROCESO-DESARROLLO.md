# 18 · Protocolo de desarrollo

> **Por qué existe este documento.** En la sesión del pulido del laboratorio se
> invirtió cerca de una hora en corregir errores que un protocolo habría
> evitado: pantalla en blanco por un mensaje i18n mal formado, build roto con
> el lint en verde, capturas de navegador desfasadas repetidas y una matriz
> E2E de 2,5 min lanzada para un cambio cosmético.
>
> **Objetivo: de verde a commit en menos de 10 minutos por bloque.**

---

## 1 · Los 5 fallos que nos han costado tiempo

| # | Síntoma | Causa real | Regla que lo evita |
|---|---|---|---|
| 1 | **Pantalla en blanco** en `dev` | Un solo mensaje usaba `{{x}}` y el resto de la app `{x}`. vue-i18n lanza al compilar → Vue no monta nada | **R-1**: todo mensaje nuevo pasa por `messages.spec.ts` (530 mensajes con `t()` real) |
| 2 | **Build roto con lint en verde** | `lint` no ejecuta TypeScript; el error (`TS6133`, `TS2540`) aparecía solo en `build` | **R-2**: nunca `lint` solo → `npm run check` |
| 3 | **`SlTabs` sin cerrar** → pantalla en blanco | Dos `edit` **en paralelo sobre el mismo fichero**: uno abría la etiqueta, el otro no llegó a cerrarla | **R-3**: **un edit por fichero por bloque** |
| 4 | **~6 capturas perdidas** | El capturador del navegador devuelve frames antiguos; reinténtelo y volvía a salir viejo | **R-4**: afirmación de DOM primero, **una sola** captura al final; si sale vieja, no reintentar |
| 5 | **2,5 min de E2E para un cambio de color** | Matriz completa lanzada sin discriminar el tipo de cambio | **R-5**: matriz completa **solo antes de `merge` a `dev`** |

---

## 2 · Niveles de verificación (elegir el mínimo suficiente)

| Nivel | Comando | Coste | Cuándo |
|---|---|---|---|
| **T0** | `npm run lint` | ~3 s | Tras **cada** edición |
| **T1** | **`npm run check`** (lint + typecheck + test) | ~10 s | Al cerrar **cada bloque lógico** (un componente) |
| **T2** | `npm run ci` (+ build) | ~20 s | **Antes de cada commit** |
| **T3** | `npx playwright test` | ~2,5 min | **Solo antes de `merge` a `dev`** |

**Regla de oro: no empieces un bloque nuevo con T1 en rojo.**

`check` es el nivel que faltaba: `lint` solo pasaba con errores de tipo
abiertos, que es exactamente el fallo nº 2.

---

## 3 · Ciclo de trabajo (por bloque)

```
1. ASEGURARSE   git status · rama feature · CI previo en verde
2. ALCANCE      una frase: qué cambia + criterio de aceptación medible
3. EDITAR       UN fichero por bloque        ← R-3
4. T0           npm run lint                 ← 3 s
5. REPETIR 3-4  hasta cerrar el bloque lógico
6. T1           npm run check                ← 10 s
7. CAPTURA      DOM primero, 1 captura       ← R-4
8. T2           npm run ci
9. COMMIT       **solo si el autor lo autoriza** (R-0) — hasta entonces los
                cambios se quedan en el working tree
```

**Un bloque lógico = un componente o una vista.** Si el cambio toca 5
ficheros, son 5 bloques, no uno.

### Antes de tocar nada (no negociable)

```bash
git status            # ¿qué hay sin commitear?
git branch --show-current
npm run check         # ¿partimos de verde?
```

Si el previo está en rojo, **se arregla antes de empezar**, no al final.

---

## 4 · Reglas duras

- **R-0 · NADA de commit sin permiso explícito del autor.** Se verifica, se
  enseña el resultado y **se espera a que diga «commit»**. Si duda, se pregunta.
  *(Regla añadida por el autor el 06/12/2026 tras varios commits no pedidos.)*
- **R-11 · Sin mayúsculas de énfasis en los textos.** Nada de «su ANCHURA» ni
  «its WIDTH»: si algo hay que remarcar, se remarca con la frase, no
  escribiéndolo en mayúsculas. *(Regla añadida por el autor el 06/12/2026.)*
- **R-12 · Sin citas de fuentes en la interfaz.** Se estudia lo que hacen
  TWU, Yonex, Cross y compañía **para aprender y usarlo**, pero **no se citan
  en los textos de la app**: repetir el nombre de un tercero en cada pantalla
  le resta valor al producto y da la sensación de que está copiado. Las citas
  viven en los documentos de estudio (`docs/estudio-twu/*`) y en la sección
  «Créditos y fuentes», que es exactamente para eso. *(Regla añadida por el
  autor el 06/12/2026.)*
- **R-1 · Mensajes i18n**: cualquier clave nueva o modificada pasa por
  `src/locales/messages.spec.ts`. Un `{{}}` donde debe ir `{}` deja la app
  entera en blanco.
- **R-2 · `check`, no `lint`**: `lint` no ejecuta TypeScript.
- **R-3 · Un edit por fichero por bloque**: nunca dos ediciones en paralelo
  sobre el mismo fichero (abrir/cerrar etiquetas → build roto).
- **R-4 · DOM antes que captura**: afirmaciones con Playwright `evaluate`;
  **una** captura al final. Si sale desfasada, no se reintenta — se confía en
  el DOM.
- **R-5 · E2E por niveles**: matriz completa solo antes de `merge` a `dev`.
  Para un cambio de estilo: `npx playwright test tests/e2e/<spec>` o nada.
- **R-6 · Texto con scripts `.mjs`, nunca por shell**: PowerShell se comió
  `$1` en un `replace` y dejó `{}` en un mensaje. Transformaciones de
  contenido → fichero `.mjs` temporal, ejecutar y borrar.
- **R-7 · Slice vertical**: terminar y verificar un experimento antes de
  empezar el siguiente. Nada de tocar los 5 a la vez.
- **R-8 · Avisar antes de los bloques largos**: nada de silencios de 10 min.
  Si un bloque va a pasar de 3 min, se comunica antes.
- **R-9 · GitFlow**: `feature/*` nace en `dev`, muere en `dev`
  (`merge --no-ff` + `git branch -d`). Al remoto solo `dev` y `main`.
- **R-10 · Nada de PowerShell para transformar contenido** (ya en R-6, pero
  aplica también a `git add` masivos ciegos: `git status` antes y después).

---

## 5 · Definición de «terminado» para un bloque

- [ ] `npm run check` en verde (lint + typecheck + 42 tests)
- [ ] Cero errores de consola en la página afectada (Playwright `console`)
- [ ] Afirmación DOM del criterio de aceptación (no «se ve bien»)
- [ ] `npm run ci` en verde
- [ ] Commit convencional en la rama `feature/*`
- [ ] Informe 17 actualizado: tarea marcada ✅ + *Verificación*

**Y nada de esto cuenta como terminado si la pantalla está en blanco.**

---

## 6 · Si algo se rompe

1. **Pantalla en blanco** → consola del navegador (Playwright `console` level
   `error`). Casi siempre es i18n o un `import`.
2. **`lint` verde y `build` rojo** → `npm run typecheck` a pelo: te da
   fichero, línea y código.
3. **Dos intentos fallidos con el mismo síntoma** → se para, se revierte
   (`git checkout -- <fichero>`) y se reanaliza. No se itera a ciegas.

---

## 7 · Métricas de éxito

| Métrica | Objetivo |
|---|---|
| De verde a commit | **< 10 min** por bloque |
| Pantallas en blanco en `dev` | **0** |
| Lanzamientos de matriz E2E | **1 por PR** |
| Ediciones paralelas sobre un mismo fichero | **0** |
| Capturas de navegador reintentadas | **≤ 1** |
