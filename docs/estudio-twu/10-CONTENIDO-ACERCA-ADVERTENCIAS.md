# 📣 Contenido — «Acerca de» y «Advertencias»
## Textos bilingües listos (es-ES por defecto / en) + dónde se muestran

> Fuentes de la bio: [joseluisgs.dev](https://joseluisgs.dev) y
> [github.com/joseluisgs](https://github.com/joseluisgs) (10/12/2026).
> Decisiones **D20** (Acerca de) y **D21** (Advertencias) en `06-REQUISITOS-DECISIONES.md`.

---

## 1. Sección «Acerca de» (D20)

### 1.1 Qué contiene (estructura)
| Bloque | Contenido | Enlace |
|---|---|---|
| **Presentación** | Quién soy + qué es la app | — |
| **La app** | Qué hace, para quién, tecnologías | — |
| **Autor** | José Luis González Sánchez, PhD | `joseluisgs.dev` |
| **Repositorio** | Código fuente, issues, estrella | `github.com/joseluisgs/SwingLab` |
| **Redes** | Iconos con enlaces (abren en pestaña nueva, `rel="noopener"`) | ver §1.3 |
| **Créditos** | Fuentes: TWU, Tennis Warehouse, Rod Cross (2001)… | — |
| **Licencia** | MIT (proyecto abierto) | enlace al `LICENSE` del repo |

### 1.2 Datos de autoridad (verificados hoy)
- **José Luis González Sánchez, PhD** — Doctor en Informática (desarrollo de
  software y sistemas interactivos).
- **Profesor de Desarrollo de Software**: IES Luis Vives (FP) y
  **Universidad Carlos III de Madrid** (Grado de Informática).
- **Kotlin Trainer Certified by JetBrains** · **GitHub Campus Advisor** ·
  contenido en JetBrains Academy/Hyperskill (ecosistema Kotlin).
- Apasionado del **tenis** 🎾, la música rock 🎸, la guitarra, los videojuegos y
  la docencia — *SwingLab* nace de unir tenis + ingeniería.

### 1.3 Enlaces (íconos SVG inline, no fuentes externas)
| Red | URL |
|---|---|
| Web personal | `https://joseluisgs.dev` |
| GitHub | `https://github.com/joseluisgs` |
| X | `https://x.com/JoseLuisGSDev` |
| LinkedIn | `https://www.linkedin.com/in/joseluisgsdev` |
| Instagram | `https://www.instagram.com/joseluisgs.dev` |
| YouTube | `https://www.youtube.com/@joseluisgs` |
| Email (opcional) | formulario de ayuda de la web (`forms.gle/V2m42qiW1s6X4oNt8`) |

> **Decisión de diseño:** no exponer email directo en la app; usar el formulario
> de la web (evita spam). Avatar: usar `avatar.webp` de la web **solo** en la
> página «Acerca de» (no en la UI de cálculo).

### 1.4 Textos i18n listos

**ES (clave `about.*`)**
```json
{
  "about.title": "Acerca de",
  "about.subtitle": "SwingLab — la física de tu raqueta, en el bolsillo",
  "about.whatIs": "Aplicación de bolsillo para entender y predecir cómo cambia una raqueta de tenis al personalizarla: peso, balance, swingweight, twistweight, punto dulce y más. Cálculos 100% en tu dispositivo, sin servidores ni cuentas.",
  "about.forWho": "Pensada para técnicos, jugadores exigentes y curiosos que quieren saber el POR QUÉ de cada cambio antes de tocar la raqueta.",
  "about.author": "Autor",
  "about.authorBio": "José Luis González Sánchez, PhD. Doctor en Informática y profesor de Desarrollo de Software (IES Luis Vives y Universidad Carlos III de Madrid). Kotlin Trainer Certified by JetBrains y GitHub Campus Advisor. Tenista de fin de semana con obsesión por los números.",
  "about.repo": "Código fuente",
  "about.license": "Licencia MIT",
  "about.credits": "Fideos de cálculo verificados con las herramientas de Tennis-Warehouse (TWU), la guía de personalización de Tennis Warehouse y la investigación «Customizing a tennis racket by adding weights» de Rod Cross (Sports Engineering, 2001).",
  "about.tech": "Vue 3 · TypeScript · SVG · PWA"
}
```

**EN (clave `about.*` en `en.json`)**
```json
{
  "about.title": "About",
  "about.subtitle": "SwingLab — your racquet's physics, in your pocket",
  "about.whatIs": "A pocket-sized app to understand and predict how a tennis racquet changes when customized: weight, balance, swingweight, twistweight, sweet spot and more. 100% on-device calculations, no servers, no accounts.",
  "about.forWho": "Built for stringers, demanding players and geeks who want to know the WHY behind every change before touching the racquet.",
  "about.author": "Author",
  "about.authorBio": "José Luis González Sánchez, PhD. Computer Scientist and Software Development lecturer (IES Luis Vives and Universidad Carlos III de Madrid). JetBrains Certified Kotlin Trainer and GitHub Campus Advisor. Weekend tennis player obsessed with numbers.",
  "about.repo": "Source code",
  "about.license": "MIT License",
  "about.credits": "Formulas verified against Tennis-warehouse's TWU tools, the Tennis Warehouse customization guide, and Rod Cross's research «Customizing a tennis racket by adding weights» (Sports Engineering, 2001).",
  "about.tech": "Vue 3 · TypeScript · SVG · PWA"
}
```

### 1.5 Dónde se muestra
- Pestaña **`Acerca de ⓘ`** en el menú (junto a `Física 🧪`).
- Pie de página (footer) con iconos de redes en TODAS las pantallas.
- En los **exportes** (PNG/PDF): pie con «SwingLab · joseluisgs.dev».

---

## 2. Sección «Advertencias» (D21)

### 2.1 Opinión y alcance (por qué es obligatoria)
Las medidas de la app son **cálculos teóricos orientativos** basados en fórmulas
físicas verificadas; **no sustituyen** a la medición de máquinas profesionales
especializadas (básculas de balance, péndulos de swingweight, escáneres de
torsión). El **objetivo** es ofrecer una **guía de experimentación y
conocimiento**: entender el impacto y el efecto de cada modificación *antes* de
aplicarla o de pagar una medida profesional. Comunicado con honestidad, esto
**aumenta** la confianza en la herramienta.

### 2.2 Aviso de primera visita (modal/consentimiento no invasivo)
- Se muestra **una sola vez** (`localStorage: sl-notice-ack`).
- Botón **«Entendido»** (no es cookie banner; no hay cookies de terceros).
- Texto breve con enlace a la página completa.

**ES (clave `notice.*`)**
```json
{
  "notice.title": "Antes de empezar",
  "notice.body": "Los cálculos de esta aplicación son orientativos y se basan en fórmulas físicas verificadas. No sustituyen a la medición de máquinas profesionales especializadas. Su objetivo es servir de guía de experimentación y conocimiento: entender el efecto de cada modificación antes de aplicarla.",
  "notice.accept": "Entendido",
  "notice.more": "Ver advertencias completas"
}
```

**EN**
```json
{
  "notice.title": "Before you start",
  "notice.body": "This app's calculations are indicative and based on verified physical formulas. They do not replace measurements from specialised professional machines. Their purpose is to be an experimentation and knowledge guide: understand the effect of every modification before applying it.",
  "notice.accept": "Got it",
  "notice.more": "Read full disclaimer"
}
```

### 2.3 Página completa «Advertencias» (bloques)

**ES (clave `disclaimer.*`)**
```json
{
  "disclaimer.title": "Advertencias",
  "disclaimer.lead": "SwingLab es una herramienta de cálculo y aprendizaje. Úsala para entender, no para sustituir instrumentos de medida profesionales.",
  "disclaimer.d1.t": "Las medidas son orientativas",
  "disclaimer.d1.b": "Los valores de peso, balance, swingweight, twistweight y punto dulce se obtienen de fórmulas físicas (masa, brazos de palanca, momento de inercia). Son cálculos teóricos: la raqueta real tiene tolerancias de fábrica, variaciones de encordado, desgaste y materiales que estas fórmulas no capturan al completo.",
  "disclaimer.d2.t": "No sustituyen a equipos profesionales",
  "disclaimer.d2.b": "Para una medida fiable de tu raqueta usa una balanza calibrada, un báscula de balance y un péndulo o máquina de swingweight. Si vas a competir o a encargar una personalización seria, mide antes y después con instrumentos especializados.",
  "disclaimer.d3.t": "Objetivo: experimentar y aprender",
  "disclaimer.d3.b": "Esta app existe para que puedas predecir el impacto y el efecto de cada modificación —plomo, cuerdas, tensión, overgrip— antes de tocar la raqueta. Es una guía de conocimiento, no un certificado de especificaciones.",
  "disclaimer.d4.t": "Seguridad y responsabilidad",
  "disclaimer.d4.b": "Modifica tu raqueta bajo tu responsabilidad. No pegues peso en zonas no recomendadas (más de 3" en la punta), no sobrecargues la base del puño sin contrapeso y respeta los límites de tensión del fabricante. Ante dudas, consulta a un profesional.",
  "disclaimer.d5.t": "Sin datos, sin garantías",
  "disclaimer.d5.b": "La aplicación funciona sin servidores: nada sale de tu dispositivo. Se ofrece «tal cual», sin garantías de exactitud; los responsables del proyecto no se hacen cargo de decisiones tomadas únicamente con estos datos."
}
```

**EN (mismas claves en `en.json`)**
```json
{
  "disclaimer.title": "Disclaimer",
  "disclaimer.lead": "SwingLab is a calculation and learning tool. Use it to understand, not to replace professional measuring instruments.",
  "disclaimer.d1.t": "Measurements are indicative",
  "disclaimer.d1.b": "Weight, balance, swingweight, twistweight and sweet spot values come from physical formulas (mass, lever arms, moment of inertia). They are theoretical: a real racquet has factory tolerances, stringing variations, wear and materials these formulas cannot fully capture.",
  "disclaimer.d2.t": "They do not replace professional equipment",
  "disclaimer.d2.b": "For a reliable measurement use a calibrated scale, a balance board and a swingweight pendulum or machine. If you compete or order a serious customisation, measure before and after with specialised instruments.",
  "disclaimer.d3.t": "Purpose: experiment and learn",
  "disclaimer.d3.b": "This app exists so you can predict the impact and effect of every modification —lead, strings, tension, overgrip— before touching the racquet. It is a knowledge guide, not a specification certificate.",
  "disclaimer.d4.t": "Safety and responsibility",
  "disclaimer.d4.b": "Modify your racquet at your own risk. Do not apply weight in unrecommended areas (more than 3\" at the tip), do not overload the butt without a counterweight and respect the manufacturer's tension limits. When in doubt, ask a professional.",
  "disclaimer.d5.t": "No data, no warranties",
  "disclaimer.d5.b": "The app runs without servers: nothing leaves your device. It is provided «as is», without accuracy guarantees; the project's authors are not responsible for decisions taken solely with this data."
}
```

### 2.4 Dónde se muestra (checklist de exposición)
| Punto | Elemento | Momento |
|---|---|---|
| ✅ | Modal «Antes de empezar» | Primera visita |
| ✅ | Pestaña `Advertencias ⚠️` en el menú | Permanente |
| ✅ | Nota al pie del apartado `Física 🧪` | En cada fórmula |
| ✅ | Nota discreta bajo los resultados (`Δ` calculado) | Permanente, 1 línea |
| ✅ | Pie del **PNG / PDF exportado** | Exportación |
| ✅ | Al final del **enlace compartible** | Apertura |
| ✅ | Footer con enlace | Todas las pantallas |

### 2.5 Tono (regla de estilo)
- Honesto y didáctico, **nunca alarmista** (sin signos de exclamación rojos).
- Nunca decir «cálculo exacto» ni «garantizado»; sí «orientativo», «teórico»,
  «verificado con fórmulas».
- En la pestaña Física, junto a cada fórmula: *«Esto es lo que dice la teoría;
  tu raqueta real puede variar ±tolerancia de fábrica»*.

---

## 3. Navegación final propuesta (5 pestañas)

| Pestaña | Icono | Contenido |
|---|---|---|
| **Personalizar** | 🎾 | Flujo directo + SVG interactivo + resultados |
| **Consejero** | 🧭 | Síntoma → receta (árbol de reglas) |
| **Física** | 🧪 | Fórmulas con causa-efecto (D19) |
| **Acerca de** | ⓘ | Bio, repo, redes, créditos (D20) |
| **Advertencias** | ⚠️ | Aviso completo (D21) |

*Ver: 03-MARCA-INTERFAZ-UI.md (temas, i18n, responsive), 06-REQUISITOS-DECISIONES.md (D18-D21),*
*08-TESTING-CALIDAD-PLAYWRIGHT.md (tests E7 de i18n y E15 de aviso).*
