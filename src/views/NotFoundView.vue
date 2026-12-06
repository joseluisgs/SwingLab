<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t } = useI18n({ useScope: 'global' })
</script>

<template>
  <section class="sl-notfound sl-container sl-rise">
    <p class="sl-notfound__code sl-num">404</p>
    <h1>{{ t('sections.notFound.title') }}</h1>
    <p>{{ t('sections.notFound.text') }}</p>
    <RouterLink class="sl-notfound__link" :to="{ name: 'home' }">← {{ t('nav.home') }}</RouterLink>
  </section>
</template>

<style scoped>
.sl-notfound {
  display: grid;
  gap: var(--sl-space-3);
  justify-items: start;
  padding-block: var(--sl-space-6);
}

.sl-notfound__code {
  margin: 0;
  font-size: clamp(3rem, 12vw, 6rem);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-accent);
  line-height: 1;
}

.sl-notfound p {
  margin: 0;
  color: var(--sl-text-mute);
  max-width: 50ch;
}

.sl-notfound__link {
  font-weight: var(--sl-weight-medium);
  text-decoration: none;
}
</style>
