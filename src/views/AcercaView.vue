<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import SocialLinks from '@/components/ui/SocialLinks.vue'

const { t } = useI18n({ useScope: 'global' })

/**
 * Avatar del autor (D20 / doc 10 §1.3): solo se usa en esta página,
 * nunca en la UI de cálculo.
 */
const AVATAR =
  'https://avatars.githubusercontent.com/u/47913953?s=400&u=cdbbaa5a7b248b08a833dcaebd89a8dbf402f36d&v=4'

const LINKS = [
  { href: 'https://joseluisgs.dev', labelKey: 'about.web' as const },
  { href: 'https://github.com/joseluisgs/SwingLab', labelKey: 'about.repo' as const },
  {
    href: 'https://github.com/joseluisgs/SwingLab/blob/main/LICENSE',
    labelKey: 'about.license' as const,
  },
]
</script>

<template>
  <article class="sl-about sl-container sl-rise">
    <header class="sl-about__hero">
      <img
        class="sl-about__avatar"
        :src="AVATAR"
        :alt="t('about.avatarAlt')"
        width="112"
        height="112"
        loading="lazy"
        decoding="async"
      />
      <div class="sl-about__heading">
        <h1>{{ t('about.title') }}</h1>
        <p class="sl-about__subtitle">{{ t('about.subtitle') }}</p>
      </div>
    </header>

    <section class="sl-about__block">
      <h2>{{ t('about.whatIsLabel') }}</h2>
      <p>{{ t('about.whatIs') }}</p>
      <ul class="sl-about__tech">
        <li v-for="item in t('about.libs').split(' · ')" :key="item" class="sl-about__chip">
          {{ item }}
        </li>
      </ul>
    </section>

    <section class="sl-about__block">
      <h2>{{ t('about.forWhoLabel') }}</h2>
      <p>{{ t('about.forWho') }}</p>
    </section>

    <section class="sl-about__block">
      <h2>{{ t('about.authorLabel') }}</h2>
      <p>{{ t('about.authorBio') }}</p>
      <ul class="sl-about__links">
        <li v-for="link in LINKS" :key="link.href">
          <a :href="link.href" target="_blank" rel="noopener noreferrer">
            {{ t(link.labelKey) }} <span aria-hidden="true">↗</span>
          </a>
        </li>
      </ul>
      <SocialLinks :size="20" class="sl-about__social" />
    </section>

    <section class="sl-about__block sl-about__block--muted">
      <h2>{{ t('about.creditsLabel') }}</h2>
      <p>{{ t('about.credits') }}</p>
    </section>
  </article>
</template>

<style scoped>
.sl-about {
  display: grid;
  gap: var(--sl-space-6);
  max-width: 760px;
}

.sl-about__hero {
  display: flex;
  align-items: center;
  gap: var(--sl-space-5);
}

.sl-about__avatar {
  flex: none;
  width: 112px;
  height: 112px;
  border: 3px solid var(--sl-accent);
  border-radius: 50%;
  object-fit: cover;
  background: var(--sl-control);
  box-shadow: var(--sl-elev-2);
}

.sl-about__heading h1 {
  margin: 0 0 var(--sl-space-1);
}

.sl-about__subtitle {
  margin: 0;
  color: var(--sl-text-mute);
  font-size: var(--sl-text-lg);
}

.sl-about__block {
  display: grid;
  gap: var(--sl-space-3);
  padding: var(--sl-space-4) var(--sl-space-5);
  border-radius: var(--sl-radius-md);
  background: var(--sl-bg-elv);
  box-shadow: var(--sl-elev-1);
}

.sl-about__block h2 {
  margin: 0;
  font-size: var(--sl-text-base);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--sl-text-subtle);
}

.sl-about__block p {
  margin: 0;
  color: var(--sl-text-mute);
}

.sl-about__block--muted {
  background: var(--sl-bg-alt);
}

.sl-about__tech,
.sl-about__links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-about__chip {
  padding: var(--sl-space-1) var(--sl-space-3);
  border: 1px solid var(--sl-border);
  border-radius: var(--sl-radius-sm);
  background: var(--sl-control);
  font-family: var(--sl-font-mono);
  font-size: var(--sl-text-xs);
  color: var(--sl-text-mute);
}

.sl-about__links a {
  display: inline-flex;
  align-items: center;
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-3);
  border-radius: var(--sl-radius-pill);
  background: var(--sl-control);
  color: var(--sl-text);
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
  text-decoration: none;
  transition: background-color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-about__links a:hover {
  background: var(--sl-control-hover);
  color: var(--sl-accent);
}

.sl-about__social {
  margin-top: var(--sl-space-1);
}

@media (max-width: 560px) {
  .sl-about__hero {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--sl-space-4);
  }
}
</style>
