<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FormulaBlock from '@/components/ui/FormulaBlock.vue'

const { t } = useI18n({ useScope: 'global' })

/** Identificadores de fórmula → claves `physics.items.*` tipadas en compilación. */
type PhysicsId =
  | 'conversion'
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

interface FormulaItem {
  readonly id: PhysicsId
  readonly tex: string
}

/**
 * Fórmulas del doc 01 (`docs/estudio-twu/01-FORMULAS.md`).
 * Todas verificadas numéricamente con datos de TWU y literatura.
 */
const ITEMS: readonly FormulaItem[] = [
  {
    id: 'conversion',
    tex: String.raw`\mathrm{cm} = \mathrm{in} \times 2.54,\quad \mathrm{g} = \mathrm{oz} \times 28.3495,\quad \mathrm{mm} = \mathrm{pt} \times 3.175`,
  },
  {
    id: 'balance',
    tex: String.raw`h = \frac{M \cdot h_{0} + \sum_{i} m_{i}\, x_{i}}{M + \sum_{i} m_{i}}`,
  },
  {
    id: 'swing',
    tex: String.raw`\Delta SW = \frac{m}{1000}\, d^{2}, \qquad d = x - 10`,
  },
  {
    id: 'twist',
    tex: String.raw`\Delta TW = \frac{m}{1000}\, r^{2}`,
  },
  {
    id: 'mgr',
    tex: String.raw`I = SW + 0.001\, M\, (20h - 100), \qquad \mathrm{MGR/I} = \frac{0.001 \cdot M \cdot 980.5 \cdot h}{I}`,
  },
  {
    id: 'rw',
    tex: String.raw`RW = SW - 0.001\, M\, (h - 10)^{2}`,
  },
  {
    id: 'cop',
    tex: String.raw`\mathrm{CoP} = \frac{980.5}{\mathrm{MGR/I}}, \qquad \mathrm{nodo} \approx \mathrm{CoP} + 5.4`,
  },
  {
    id: 'pendulum',
    tex: String.raw`SW = \mathrm{round}\!\left( M \left( \frac{b\, T^{2}}{40.28} - \frac{b^{2}}{1000} + \frac{(h - 10)^{2}}{1000} \right) \right)`,
  },
  // --- Cross (2001), Sports Engineering 4(2) ---
  {
    id: 'segments',
    tex: String.raw`h = \frac{L\,(M_{1} + 3M_{2})}{4\,(M_{1} + M_{2})}, \qquad I_{h} = \frac{(M_{1} + 7M_{2})\,L^{2}}{12}`,
  },
  {
    id: 'ratio',
    tex: String.raw`\frac{M_{2}}{M_{1}} = \frac{4h - L}{3L - 4h}`,
  },
  {
    id: 'copCross',
    tex: String.raw`b = \frac{I_{cm}}{M\,c}, \qquad d = L - h - b`,
  },
  {
    id: 'vibration',
    tex: String.raw`\mathrm{nodo} = 0{,}224\,L, \qquad \omega = \frac{G^{2}\,a}{L^{2}}\,\sqrt{\frac{E}{12\rho}}`,
  },
  {
    id: 'power',
    tex: String.raw`v = \frac{k\,(1 + e_{A})\,(A + L - x)}{\sqrt{I_{cm} + (A + h)^{2}}}, \qquad n \approx 0{,}314`,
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
        {{ t('physics.units') }}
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
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: var(--sl-space-4);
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
  font-size: var(--sl-text-base);
}

.sl-physics__desc {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}
</style>
