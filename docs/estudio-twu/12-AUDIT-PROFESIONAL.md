# 🔍 Auditoría profesional — qué falta en SwingLab
## Mirada de técnico de raquetas (nivel ATP) y del sector de personalización
## Restricción: aplicación 100% cliente (sin servidor, sin cuentas)

> Regla de oro del sector: **lo que hace profesional a una herramienta no es
> calcular — es el flujo de trabajo completo del oficio**. Esta auditoría lista
> lo que un técnico/jugador profesional echaría en falta, con su encaje en una
> app solo-cliente.

---

## 1. Hallazgos CRÍTICOS (deberían estar en el MVP)

### 1.1 Emparejamiento de raquetas («matching») — EL flujo nº 1 del profesional
Un jugador ATP lleva **4-6 raquetas idénticas** (¡las del mismo molde pueden
diferir hasta 14 g!). Alternar entre dos que no están igualadas se nota en cada
golpe. Flujo real (Matcheur/Tennis Tension Lab):
1. Pesar/balancear/SW **cada marco** del set.
2. Elegir **referencia = el marco más pesado** (masa solo se AÑADE, nunca se quita).
3. Añadir gramos a los más ligeros hasta igualar peso → balance → SW.
4. **Verificar** (báscula + péndulo) antes de dar por bueno.

**En la app:** pestaña «Mi set» con N raquetas, tabla de desviaciones
(Δpeso/Δbalance/ΔSW por marco), barra de tolerancia y receta de igualación.
Tolerancias profesionales: **±1 g, ±1-2 mm balance, ±3-5 SW**.
*Cliente: 100% viable (IndexedDB por raqueta).*

### 1.2 Bitácora / historial de modificaciones («diario de la raqueta»)
Hoy la app calcula «el estado actual», pero el profesional vive de la
**evolución**: qué puse el 12/03, qué noté, qué retiré. Sin historial no hay
aprendizaje — y el usuario es un obsesivo del dato.
- **Versión A/B/C** del setup con comparador (ya tenemos comparador A/B: falta
  guardar versiones y poder volver atrás — **deshacer/rehacer**).
- Notas por sesión («en el servicio se notó más peso»).
- *Cliente: IndexedDB, sin problema.*

### 1.3 Ciclo de vida del encordado («¿me toca reencordar?»)
El sector tiene un reloj claro: **poly pierde ~41% de tensión**, nylon ~21%,
gut ~15%. Un técnico profesional pregunta siempre: *¿cuándo se encordó?*
- Fecha de encordado + horas de juego → **indicador «tensión efectiva actual»**
  y aviso «considera reencordar» (ej. poly a las 2-3 semanas).
- Selección de cuerda por objetivo (control/potencia/brazo) con sus
  rigideces (gut 93 / nylon 158 / poly 201 lb/pulg) — ya lo tenemos en 07.
*Cliente: recordatorio in-app (sin push server; la app lo muestra al abrir).*

### 1.4 Comprobador de legalidad ITF (Regla 4 + Apéndice II)
Ninguna herramienta del sector lo integra bien y es **oro** para el jugador:
- Longitud máx. **73,7 cm (29 in)**; ancho máx. **31,7 cm (12,5 in)**;
  área de golpeo máx. **39,4 × 29,2 cm (15,5 × 11,5 in)**.
- Adornos/peso: solo sobre el marco, tamaño razonable, **nada que cambie la
  inercia durante el punto** (cinta fija = legal; peso móvil = ilegal).
- Antivibrador: inferior, entre cuerdas.
- **La app avisa si tu configuración es legal para competición.**
*Cliente: tabla estática + reglas → trivial y fiable.*

### 1.5 Deshacer/rehacer + export/import de datos (supervivencia solo-cliente)
Sin servidor, **LocalStorage/IndexedDB se puede perder** (limpieza de datos
del navegador). Obligatorio:
- **Exportar/importar JSON** de todas las raquetas y versiones (nube del
  usuario: su Google Drive, su correo).
- *Sin esto, el MVP tiene un agujero de fuga de datos.*

---

## 2. Hallazgos IMPORTANTES (iteración 2)

| # | Qué falta | Por qué lo pide el sector | Cliente |
|---|---|---|---|
| 2.1 | **Ficha de encordado** (cuerda, calibre, tensión, patrón, fecha, nudos) por raqueta | El encordado es MITAD de la puesta a punto | ✅ |
| 2.2 | **Selector de cuerda/tensión por objetivo** (potencia/control/brazo) con Δ estimados | El técnico vende cuerda con criterio | ✅ |
| 2.3 | **Simulador de golpe descentrado** («si pego 4 cm descentrado…»): error direccional, masa efectiva, rebote (datos Cross & Lindsey 2019: rebote 0,4 centro → 0,1-0,2 borde, 0,3 con peso a 3/9) | Es EL gráfico que hace «wow» y explica el porqué | ✅ |
| 2.4 | **Asa: calibre + build-up** (sleeves, cuero vs sintético) con efecto en balance/SW y error típico (medir con el dedo índice, 1-2 huecos) | Masa en el mango = ajuste fino + ergonomía | ✅ |
| 2.5 | **Contador de horas/bolas** por raqueta → recomendación de reencordado y de retirada de marco (fatiga: RA −1..−5 en 2-6 años, torsión primero) | El marco también envejece (07 §5.1) | ✅ |
| 2.6 | **Recetas guardadas** (biblioteca del usuario) + aplicar a otra raqueta + compartir | Retención y viralidad | ✅ |
| 2.7 | **Comparador de mercado** (dos modelos cara a cara) | Decisión de compra — requiere catálogo (D3: limitado al MVP) | ✅ con catálogo local |
| 2.8 | **Perfil del jugador** (nivel, brazo sensible, estilo: golpeador/levantador) para sesgar el consejero | Personalización real, no genérica | ✅ |
| 2.9 | **Modo medición guiada** (cómo pesar, cómo hallar el balance en el borde, método del péndulo con cronómetro) | Puente entre «orientativo» y «real»; refuerza la credibilidad (advertencias) | ✅ |
| 2.10 | **Ficha imprimible** de la raqueta (PDF con specs + gráfico) | El técnico la pega en el estuche / la envía al jugador | ✅ |

---

## 3. Deseos «frikis» de alto impacto (si hay tiempo)

- **Medición real de SW con el móvil**: cronómetro del péndulo asistido por
  *tilt* del móvil (Web APIs) o cámara → la app **mide** en vez de solo calcular.
  Puerta entre el modo orientativo y el profesional.
- **Mapa de calor de impactos** en el cordaje (dónde pegas, dónde se mueve el
  punto dulce) con anotación manual — espectacular en SVG.
- **Estimación de ángulo de lanzamiento** por patrón (16x19 vs 18x20) y
  tensión — el «launch angle» del que habla el sector.
- **QR** del setup para pegar en el estuche y abrir en otro dispositivo.
- **Glosario interactivo** integrado (los términos ya están en 02).

---

## 4. Qué NO meter (disciplina por ser solo-cliente)

- ❌ **Cuentas/sincronización en la nube** (D1): lo resolvemos con export/import.
- ❌ **Catálogo gigante de raquetas** en el MVP (D3): datos de fábrica no
  fiables sin fuente; catálogo local curado y ampliable después.
- ❌ **Notificaciones push del servidor**: imposibles; usar avisos in-app.
- ❌ **IA de recomendación** (D5): árbol de reglas determinista y explicable.
- ❌ **Comunidad/red social dentro de la app**: fuera de alcance y de foco.

---

## 5. Resumen de prioridades

```
MVP (iteración 1):  matching de set · bitácora/versiones · deshacer+export/import
                    · legalidad ITF · avisos de reencordado
Iteración 2:        ficha de encordado · simulador descentrado · asa/build-up
                    · recetas guardadas · perfil jugador · modo medición · ficha PDF
Frikis:             SW con el móvil · mapa de impactos · launch angle · QR · glosario
```

**Impacto:** el MVP pasa de «calculadora potente» a **«herramienta de taller»**
— que es exactamente lo que usa un profesional en el banco de trabajo.

---

*Ver: 06-REQUISITOS-DECISIONES.md (D1-D24), 07-RIGIDEZ (ciclo de vida),
11-PROS-CONTRAS (decisiones), 10-CONTENIDO (advertencias).*
*Fuentes de esta auditoría: ITF Rules 2026 (Apéndice II), Matcheur (matching),
Tennis Tension Lab (matching, ciclos), Cross & Lindsey/TWU (impactos descentrados).*
