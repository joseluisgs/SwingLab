# Igualación

**La pantalla del encordador.** Aquí se igualan raquetas: metes un lote —una o varias—, dices a qué quieres igualarlas y la aplicación te dice cómo conseguirlo y qué desviación te queda en cada una.

Pensada para quien prepara dos o tres raquetas idénticas y no quiere estar repitiendo la cuenta a mano.

## Cómo se usa

1. **Elige el modo de reparto**: *Solo objetivo* (te dice a qué llega cada raqueta) o *Con plan* (te propone el reparto concreto de masas).
2. **Fija el objetivo**: masa, balance y las inercias que te interesen.
3. **Tolerancia**: *Exacta* por defecto, o *entre raquetas* si lo que quieres es que las raquetas queden iguales entre sí —cada una mide contra el objetivo la mitad de lo que se desvía la pareja—.
4. La aplicación reparte, respeta la **zona vetada por set** —donde no conviene poner masa— y avisa si no hay reparto posible.

## Lo que verás

- **Techos y zonas**: hasta dónde se puede llegar en cada magnitud y qué zonas están vetadas.
- **Desviación por raqueta** bajo cada tabla, para ver de un vistazo cuánto se separa cada una. Cada plan se mide contra **su propio** objetivo: ningún plan sale pintado con los números de otro.
- **Masas sumadas por posición**: si una misma posición lleva varias piezas, la lista y el dibujo muestran una sola fila con el total —dos piezas en el mango salen como «Mango +7,8 g», no como dos filas—. El esquema pinta una bola por posición con toda la masa ahí acumulada.
- **Avisos de «sin red de seguridad»** cuando la solución se queda fuera de lo razonable.
- **Botón de pesa en la fila del lote** —abre un formulario con la masa, la posición y la casilla «en todas las raquetas»—, y la píldora `fijo +5,0 g · 67 cm` que marca lo que ya está decidido.
- **Masa fija**: si fijas una masa, pasa al estado base de la raqueta, se veta su zona solo para ella y el plan la señala primero como «Fijo por ti».

## La búsqueda profunda

Botón **opcional** al final del resultado. El motor ya devuelve un plan bueno en milisegundos, pero sin garantía de que no exista otro mejor; este botón da esa garantía.

- Recorre **todos** los repartos posibles, sin atajos, y responde de dos formas: **certificado** de que no hay nada mejor, o **un plan mejor** con sus números. Si se gasta el presupuesto de cálculo, lo dice y no certifica a medias.
- **No corre solo**: solo cuando lo pide el técnico, y tarda unos segundos (un par de segundos en el lote de ejemplo).
- Cuando termina, su plan entra en la lista con el título **«Plan búsqueda profunda»**, se **ordena junto con los demás** —el selector «Ordenar los planes por» lo incluye— y se retoca a mano igual que cualquier otro.
- Sus lecturas de peso, balance y SW se comparan contra **su** objetivo, no contra el del motor.

## Qué puedes hacer desde aquí

- Guardar la igualación con nombre, compartirla y descargarla en PDF, igual que en el resto de pantallas.
