<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FormulaBlock from '@/components/ui/FormulaBlock.vue'
import { useSettingsStore } from '@/stores/settings'

const { t } = useI18n({ useScope: 'global' })
const settings = useSettingsStore()
/** El banner de unidades cambia con el sistema elegido en Ajustes. */
const isMetric = computed(() => settings.units === 'metric')

/** Identificadores de fórmula → claves `physics.items.*` tipadas en compilación. */
type PhysicsId =
  | 'balance'
  | 'swing'
  | 'twist'
  | 'mgr'
  | 'rw'
  | 'cop'
  | 'pendulum'
  | 'segments'
  | 'ratio'
  | 'copCross'
  | 'vibration'
  | 'power'
  | 'strings'
  | 'stiffness'

interface FormulaItem {
  readonly id: PhysicsId
  readonly tex: string
}

/**
 * Catálogo de fórmulas en los documentos de estudio del proyecto
 * (privados).
 * Todas verificadas numéricamente con datos de TWU y literatura.
 * Las dos últimas son de cordajes (17/12/2026) →14 en total.
 */
const ITEMS: readonly FormulaItem[] = [
  {
    // Balance y su cambio por gramo: las dos caras de la misma moneda
    // (agrupación del autor, 08/12/2026 → 12 fórmulas).
    id: 'balance',
    tex: String.raw`\begin{aligned}
h &= \frac{M \cdot h_{0} + \sum_{i} m_{i}\, x_{i}}{M + \sum_{i} m_{i}} \\
\Delta h &= \frac{m\,(x - h)}{M + m} \\
\Delta h\,[\mathrm{mm}] &= 10 \cdot \Delta h\,[\mathrm{cm}]
\end{aligned}`,
  },
  {
    id: 'swing',
    tex: String.raw`\begin{aligned}
\Delta SW &= \frac{m}{1000}\, d^{2} \\
d &= x - 10
\end{aligned}`,
  },
  {
    id: 'twist',
    tex: String.raw`\Delta TW = \frac{m}{1000}\, r^{2}`,
  },
  {
    id: 'mgr',
    tex: String.raw`\begin{aligned}
I &= SW + 0.001\, M\, (20h - 100) \\
\mathrm{MGR/I} &= \frac{0.001 \cdot M \cdot 980.5 \cdot h}{I}
\end{aligned}`,
  },
  {
    id: 'rw',
    tex: String.raw`RW = SW - 0.001\, M\, (h - 10)^{2}`,
  },
  {
    id: 'cop',
    tex: String.raw`\begin{aligned}
\mathrm{CoP} &= \frac{980.5}{\mathrm{MGR/I}} \\
\mathrm{nodo} &\approx \mathrm{CoP} + 5.4
\end{aligned}`,
  },
  {
    id: 'pendulum',
    tex: String.raw`\begin{aligned}
SW &= \mathrm{round}\!\left( M \cdot Q \right) \\
Q &= \frac{b\, T^{2}}{40.28} - \frac{b^{2}}{1000} + \frac{(h - 10)^{2}}{1000}
\end{aligned}`,
  },
  // --- Cross (2001), Sports Engineering 4(2) ---
  {
    // Reparto de masa: las dos fórmulas de Cross (2001) juntas — una da el
    // balance desde los dos segmentos, la otra el reparto desde ese balance.
    id: 'segments',
    tex: String.raw`\begin{aligned}
h &= \frac{L\,(M_{1} + 3M_{2})}{4\,(M_{1} + M_{2})} \\
I_{h} &= \frac{(M_{1} + 7M_{2})\,L^{2}}{12}
\end{aligned}`,
  },
  {
    id: 'ratio',
    tex: String.raw`\frac{M_{2}}{M_{1}} = \frac{4h - L}{3L - 4h}`,
  },
  {
    id: 'copCross',
    tex: String.raw`\begin{aligned}
b &= \frac{I_{cm}}{M\,c} \\
d &= L - h - b
\end{aligned}`,
  },
  {
    id: 'vibration',
    tex: String.raw`\begin{aligned}
\mathrm{nodo} &= 0{,}224\,L \\
\omega &= \frac{G^{2}\,a}{L^{2}}\,\sqrt{\frac{E}{12\rho}}
\end{aligned}`,
  },
  {
    id: 'power',
    tex: String.raw`\begin{aligned}
v &= \frac{k\,(1 + e_{A})\,(A + L - x)}{\sqrt{I_{cm} + (A + h)^{2}}} \\
n &\approx 0{,}314
\end{aligned}`,
  },
  // --- cordajes (tarea de cordajes,17/12/2026) ---
  {
    // Peso de las cuerdas: la masa que suma encordar, con las mismas
    // fórmulas de balance y SW que el resto (el informe de Análisis la
    // llama «Peso de las cuerdas»: ~18 g a50 cm).
    id: 'strings',
    tex: String.raw`\begin{aligned}
m_{c} &= L_{c} \cdot \mu \\
\Delta h &= \frac{m_{c}\,(x_{c} - h)}{M + m_{c}} \\
\Delta SW &= \frac{m_{c}}{1000}\, (x_{c} - 10)^{2}
\end{aligned}`,
  },
  {
    // Rigidez y elongación: tracción lenta (kg/mm) frente al impacto
    // (g/mm); de ahí sale cuánto cede y qué cómoda es para el brazo.
    id: 'stiffness',
    tex: String.raw`\begin{aligned}
\Delta L &= \frac{T}{k_{\mathrm{est}}} \quad [\mathrm{mm}] \\
k_{\mathrm{est}} &: \text{tracción lenta} \\
k_{\mathrm{din}} &: \text{impacto, inversa de la comodidad}
\end{aligned}`,
  },
]
</script>

<template>
  <article class="sl-physics sl-container sl-rise">
    <header class="sl-physics__head">
      <h1>{{ t('sections.fisica.title') }}</h1>
      <p class="sl-physics__intro">{{ t('physics.intro') }}</p>
      <p class="sl-physics__units">
        <span class="sl-physics__label">{{ t('physics.verified') }}</span>
        {{ isMetric ? t('physics.unitsMetric') : t('physics.unitsImperial') }}
      </p>
    </header>

    <div class="sl-physics__grid">
      <section v-for="item in ITEMS" :key="item.id" class="sl-physics__card">
        <h2 class="sl-physics__title">{{ t(`physics.items.${item.id}.title`) }}</h2>
        <FormulaBlock :tex="item.tex" :alt="t(`physics.items.${item.id}.title`)" />
        <p class="sl-physics__desc">{{ t(`physics.items.${item.id}.desc`) }}</p>
      </section>
    </div>
  </article>
</template>

<style scoped>
.sl-physics {
  display: grid;
  gap: var(--sl-space-6);
}

.sl-physics__head {
  display: grid;
  gap: var(--sl-space-3);
  max-width: 74ch;
}

.sl-physics__intro {
  margin: 0;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

.sl-physics__units {
  margin: 0;
  padding: var(--sl-space-3) var(--sl-space-4);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-physics__label {
  display: inline-block;
  margin-right: var(--sl-space-2);
  padding: 2px var(--sl-space-2);
  border-radius: var(--sl-radius-xs);
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sl-physics__grid {
  display: grid;
  /* Como máximo 2 columnas en cualquier ancho de pantalla */
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sl-space-4);
}

@media (max-width: 720px) {
  .sl-physics__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sl-physics__card {
  display: grid;
  gap: var(--sl-space-3);
  align-content: start;
  padding: var(--sl-space-4) var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-physics__title {
  margin: 0;
  font-size: var(--sl-text-h2);
}

.sl-physics__desc {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

/* ------------------------------------------------------------------
   Impresión: las fórmulas nunca se cortan ni muestran scroll.
   ------------------------------------------------------------------ */
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }

  .sl-physics {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sl-physics__grid {
    /* 1 columna en papel: las fórmulas cogen todo el ancho de la página */
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .sl-physics__card {
    break-inside: avoid;
    box-shadow: none;
    border: 1px solid #999;
    background: #fff;
    color: #000;
    padding: 8px 10px;
  }

  .sl-physics__head {
    break-after: avoid;
  }

  /* Nada recortado: fuera los contenedores con scroll.
     `.sl-formula` es raíz de un componente hijo, así que hereda el scope. */
  .sl-formula,
  .sl-physics__card,
  .sl-physics {
    overflow: visible !important;
  }

  .sl-formula--block {
    background: #f2f2f2;
    color: #000;
    padding: 6px 8px;
  }

  /* Sin forzar tamaño: siguen mandando las container queries de FormulaBlock,
     así la fórmula se adapta al ancho de la columna impresa. */
  .sl-formula :deep(.katex) {
    color: #000;
  }
}
</style>
