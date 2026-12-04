<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BrandMark from '@/components/ui/BrandMark.vue'
import type { SectionId } from '@/types/sections'

const { t } = useI18n({ useScope: 'global' })

const CARDS: SectionId[] = ['directo', 'inverso', 'consejero', 'fisica']
</script>

<template>
  <div class="sl-home sl-container">
    <section class="sl-hero sl-rise">
      <div class="sl-hero__copy">
        <p class="sl-hero__eyebrow">{{ t('home.hero.eyebrow') }}</p>
        <h1 class="sl-hero__title">{{ t('home.hero.title') }}</h1>
        <p class="sl-hero__subtitle">{{ t('home.hero.subtitle') }}</p>

        <div class="sl-hero__cta">
          <RouterLink class="sl-btn sl-btn--primary" :to="{ name: 'directo' }">
            {{ t('home.hero.ctaPrimary') }}
          </RouterLink>
          <RouterLink class="sl-btn sl-btn--ghost" :to="{ name: 'fisica' }">
            {{ t('home.hero.ctaSecondary') }}
          </RouterLink>
        </div>

        <ul class="sl-hero__stats">
          <li>{{ t('home.stats.formulas') }}</li>
          <li>{{ t('home.stats.deltas') }}</li>
          <li>{{ t('home.stats.offline') }}</li>
        </ul>
      </div>

      <div class="sl-hero__art" aria-hidden="true">
        <BrandMark :size="260" detail="full" accent="var(--sl-success)" class="sl-hero__mark" />
      </div>
    </section>

    <section class="sl-grid" :aria-label="t('nav.label')">
      <RouterLink
        v-for="(card, index) in CARDS"
        :key="card"
        class="sl-card sl-rise"
        :to="{ name: card }"
        :style="{ animationDelay: `${120 + index * 70}ms` }"
      >
        <h2 class="sl-card__title">{{ t(`sections.${card}.title`) }}</h2>
        <p class="sl-card__text">{{ t(`sections.${card}.text`) }}</p>
        <span class="sl-card__arrow" aria-hidden="true">→</span>
      </RouterLink>
    </section>
  </div>
</template>

<style scoped>
.sl-home {
  display: grid;
  gap: var(--sl-space-7);
}

.sl-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  align-items: center;
  gap: var(--sl-space-6);
}

.sl-hero__eyebrow {
  display: inline-block;
  margin: 0 0 var(--sl-space-3);
  padding: var(--sl-space-1) var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
  font-size: var(--sl-text-xs);
  font-weight: var(--sl-weight-bold);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.sl-hero__title {
  margin: 0 0 var(--sl-space-4);
  font-size: clamp(2rem, 5vw, 3.25rem);
  letter-spacing: -0.03em;
}

.sl-hero__subtitle {
  margin: 0;
  max-width: 54ch;
  font-size: var(--sl-text-lg);
  color: var(--sl-text-mute);
}

.sl-hero__cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-3);
  margin-top: var(--sl-space-5);
}

.sl-btn {
  display: inline-flex;
  align-items: center;
  min-height: var(--sl-tap);
  padding: 0 var(--sl-space-5);
  border-radius: var(--sl-radius-pill);
  font-weight: var(--sl-weight-medium);
  text-decoration: none;
  transition:
    transform var(--sl-dur-fast) var(--sl-ease-spring),
    box-shadow var(--sl-dur-fast) var(--sl-ease-out),
    background-color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-btn:active {
  transform: scale(0.97);
}

.sl-btn--primary {
  background: var(--sl-accent-bg);
  color: var(--sl-accent-contrast);
  box-shadow: var(--sl-elev-2);
}
.sl-btn--primary:hover {
  background: var(--sl-accent-hover);
  box-shadow: var(--sl-elev-3);
}

.sl-btn--ghost {
  background: var(--sl-control);
  color: var(--sl-text);
}
.sl-btn--ghost:hover {
  background: var(--sl-control-hover);
}

.sl-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-4);
  margin: var(--sl-space-5) 0 0;
  padding: 0;
  list-style: none;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-subtle);
}
.sl-hero__stats li {
  display: flex;
  align-items: center;
  gap: var(--sl-space-2);
}
.sl-hero__stats li::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sl-accent);
}

.sl-hero__art {
  display: grid;
  place-items: center;
}
.sl-hero__mark {
  color: var(--sl-accent);
  filter: drop-shadow(0 18px 40px #253c8d2e);
}

.sl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--sl-space-4);
}

.sl-card {
  position: relative;
  display: grid;
  gap: var(--sl-space-2);
  align-content: start;
  padding: var(--sl-space-5);
  border: 1px solid var(--sl-divider);
  border-radius: var(--sl-radius-lg);
  background: var(--sl-bg-elv);
  text-decoration: none;
  color: inherit;
  box-shadow: var(--sl-elev-1);
  transition:
    transform var(--sl-dur-base) var(--sl-ease-out),
    box-shadow var(--sl-dur-base) var(--sl-ease-out),
    border-color var(--sl-dur-base) var(--sl-ease-out);
}
.sl-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--sl-elev-3);
  border-color: var(--sl-accent);
}

.sl-card__title {
  margin: 0;
  font-size: var(--sl-text-lg);
}

.sl-card__text {
  margin: 0;
  font-size: var(--sl-text-sm);
  color: var(--sl-text-mute);
}

.sl-card__arrow {
  justify-self: end;
  color: var(--sl-accent);
  font-size: var(--sl-text-xl);
  transition: transform var(--sl-dur-base) var(--sl-ease-spring);
}
.sl-card:hover .sl-card__arrow {
  transform: translateX(6px);
}

@media (max-width: 900px) {
  .sl-hero {
    grid-template-columns: 1fr;
  }
  .sl-hero__art {
    order: -1;
  }
  .sl-hero__mark {
    width: min(60vw, 200px);
    height: auto;
  }
}
</style>
