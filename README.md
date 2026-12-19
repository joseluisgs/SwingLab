# 🎾 SwingLab Tennis

![SwingLab Tennis](public/og.png)

**La física de tu raqueta, en el bolsillo.**

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Pinia](https://img.shields.io/badge/Pinia-estado-FFD859?logo=pinia&logoColor=black)](https://pinia.vuejs.org)
[![Vitest](https://img.shields.io/badge/Vitest-unit-729b1b?logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2ead33?logo=playwright&logoColor=white)](https://playwright.dev)
[![PWA](https://img.shields.io/badge/PWA-sin%20conexión-blueviolet)](#)
[![Netlify](https://img.shields.io/badge/Netlify-despliegue-00C7B7?logo=netlify&logoColor=white)](https://netlify.com)
[![Licencia CC](https://img.shields.io/badge/Licencia-CC%20BY--NC--SA%204.0-lightgrey)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es)

## 📖 Descripción

SwingLab Tennis es una aplicación web para **personalizar raquetas de tenis con criterio**. Introduces los datos de tu raqueta —o eliges una del catálogo—, añades lo que le vayas a poner —plomo, cuerdas, tensión, empuñadura, antivibrador— y ves **en directo** cómo cambia cada cosa:

| Magnitud                | Qué te dice                                         |
| ----------------------- | --------------------------------------------------- |
| **Peso**                | Gramos totales tras cada modificación               |
| **Balance**             | Centro de masas en milímetros o en puntos HL/HH     |
| **Swingweight**         | Inercia al girar: potencia y empuje al impacto      |
| **Twistweight**         | Resistencia a la torsión en golpes descentrados     |
| **MGR/I y punto dulce** | Dónde está y cómo se mueve la zona útil del cordaje |
| **Rigidez y torsión**   | Qué cambia de verdad —y qué nunca cambia: el RA     |

Y no solo te da el número: la aplicación **razona el por qué** de cada cambio y te dice qué compensa poner en otro sitio.

## ▶ Pruébalo ya

**[swinglabtennis.netlify.app](https://swinglabtennis.netlify.app)** — ya en producción. No hay nada que instalar: abres y empiezas a personalizar.

## ✨ Características

- 📐 **Cálculos en directo** — cada magnitud se recalcula mientras mueves los controles, con la fórmula contrastada y marcando lo que es una estimación.
- 🔁 **Sincroniza en todos tus dispositivos** — crea una cuenta y lo que guardas en el ordenador aparece en el móvil, y al revés; sin conexión también se guarda y luego se sube solo.
- 📤 **Comparte tus raquetas personalizadas** — enlace corto, código QR para escanear con otro móvil, o importar o exportar una copia de seguridad completa.
- 📄 **Genera informes** — cada análisis sale en PDF con tus datos, tus gráficos y un veredicto; desde el propio informe se guarda o se imprime.
- 🌐 **Español e inglés** — los dos idiomas y las dos unidades (métrico/imperial), conmutables en caliente.
- 🌗 **Tema claro y oscuro**, pensado para **móvil, tablet y escritorio**.
- 📱 **Instalable y sin conexión** — se añade al móvil como cualquier aplicación y sigue funcionando sin red.

## 🗂️ Secciones de la aplicación

| Sección                                       | Qué encontrarás                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Personalización](docs/01-personalizacion.md) | Introduce lo que le has puesto a tu raqueta y mira qué cambia; o dile qué buscas y te propone qué poner |
| [Igualación](docs/02-igualacion.md)           | Iguala dos raquetas —o una serie— al peso, al balance y a la inercia que buscas                         |
| [Análisis](docs/03-analisis.md)               | La ficha de tu raqueta convertida en informe, con comparativas entre dos raquetas                       |
| [Experimentación](docs/04-experimentacion.md) | Pesas la raqueta en la aplicación: colocas masas, miras el resultado y guardas cada prueba              |
| [Aprendizaje](docs/05-aprendizaje.md)         | Lecciones cortas para entender qué significan los números                                               |
| [Física](docs/06-fisica.md)                   | Las fórmulas explicadas con causa → efecto y un control deslizante para experimentar con ellas          |
| [Advertencias](docs/07-advertencias.md)       | Lo que no conviene tocar y hasta dónde se puede llegar                                                  |
| [Configuración](docs/08-configuracion.md)     | Idioma, unidades, tema, fuentes de datos, calibración y copia de seguridad                              |
| [Mi cuenta](docs/09-mi-cuenta.md)             | Tu perfil y todo lo que tienes guardado, con sus acciones                                               |
| [Ayuda](docs/10-ayuda.md)                     | Qué hay y qué se puede hacer en cada pantalla                                                           |
| [Acerca de](docs/11-acerca-de.md)             | De dónde sale todo esto y quién lo hace                                                                 |

## 📚 Documentación

La documentación está en [`docs/`](docs/README.md): ahí tienes el índice y, para cada sección de la aplicación, una ficha con lo que hace, cómo se usa y qué puedes hacer desde ella.

## 🏃 Inicio rápido

SwingLab Tennis ya está en producción: **no hay nada que instalar ni que configurar**.

1. Entra en **[swinglabtennis.netlify.app](https://swinglabtennis.netlify.app)**.
2. Elige una sección en el menú —empieza por **Personalización** si quieres ver algo enseguida—.
3. Guarda con nombre, comparte por QR o descarga el informe en PDF.

Si quieres que tus guardados te sigan de un dispositivo a otro, crea cuenta desde **Mi cuenta**; si no, todo funciona igual, guardado en tu navegador.

## 👨‍💻 Autor

Codificado con 💖 por [José Luis González Sánchez](https://joseluisgs.dev)

[![GitHub](https://img.shields.io/github/followers/joseluisgs?style=social)](https://github.com/joseluisgs)
[![GitHub](https://img.shields.io/github/stars/joseluisgs?style=social)](https://github.com/joseluisgs)

### Contacto

<p>
    <a href="https://joseluisgs.dev/" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/favicon.png" height="32">
    </a>&nbsp;
    <a href="https://github.com/joseluisgs" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/github.svg" height="32">
    </a>&nbsp;
    <a href="https://www.linkedin.com/in/JoseLuisGSDev" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/linkedin.png" height="32">
    </a>&nbsp;
    <a href="https://www.youtube.com/@joseluisgs" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/youtube.png" height="32">
    </a>&nbsp;
    <a href="https://x.com/JoseLuisGSDev" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/twitter.png" height="32">
    </a>&nbsp;
    <a href="https://www.instagram.com/joseluisgs.dev/" target="_blank">
        <img loading="lazy" src="https://raw.githubusercontent.com/joseluisgs/joseluisgs/master/images/social-icons/instagram.png" height="32">
    </a>
</p>

## Licencia de uso

Este repositorio está licenciado bajo **Creative Commons**. Por favor, si compartes, usas o modificas este proyecto, cita a su autor.

<a rel="license" href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es"><img alt="Licencia de Creative Commons" style="border-width:0" src="https://i.creativecommons.org/l/by-nc-sa/4.0/88x31.png" /></a>
