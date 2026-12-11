# Reglas de trabajo para agentes

## 1. Actuar, no leer (regla del autor, 08/12/2026)

- **Prohibido leer sin escribir código de vuelta.** Si llevas más de un par de
  lecturas seguidas sin haber editado un fichero, estás perdiendo el tiempo del
  autor: para, escribe la siguiente pieza y ejecuta la validación.
- **No planees el conjunto entero de acciones antes de empezar.** Ve paso a paso:
  una tarea → su código → su validación → la siguiente. El plan global ya está
  en la cabeza y en los docs; repetirlo en cada turno no aporta nada.
- **Lo que ya sabes que hay que hacer, hazlo.** No re-leas el mismo fichero dos
  veces, no re-confirmes decisiones ya tomadas, no pidas permiso para lo
  autorizado. Si un dato te falta, lo buscas con una sola búsqueda y sigues.
- **Optimiza producto y resultado, no el razonamiento.** El valor está en lo que
  sale compilado, testado y visible, no en el análisis previo.
- **Entrega continua, prohibido el bloqueo largo.** Si una tarea es grande,
  fragmenta: entrega el trozo lo antes posible (código + validación) y sigue
  con el siguiente. Nunca más de unos minutos leyendo o razonando sin mandar
  un fragmento compilable; esperar a tener «todo el conjunto» analizado para
  actuar está prohibido.

## 2. Reglas fijas del proyecto

- **R-0**: nada de commit sin permiso explícito del autor.
- **R-11**: sin mayúsculas de énfasis (nada de remarcar en mayúsculas); textos con mayúscula inicial, traducidos es/en.
- **R-12**: citas de terceros solo en `docs/estudio-twu/*` y «Créditos y fuentes».
- Validación mínima antes de dar por terminada una tarea:
  `npx prettier --write` de lo tocado → `npm run check` → `npm run build`.
- Al final de una fase grande: `npm run test:e2e` completo y capturas en
  escritorio, tablet y móvil.
