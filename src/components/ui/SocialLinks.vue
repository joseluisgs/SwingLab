<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import {
  faGithub,
  faInstagram,
  faLinkedin,
  faXTwitter,
  faYoutube,
} from '@fortawesome/free-brands-svg-icons'
import { useI18n } from 'vue-i18n'

/**
 * Enlaces a las redes de José Luis González Sánchez.
 * Iconos Font Awesome (misma librería que joseluisgs.dev), en `currentColor`
 * para adaptarse al tema claro/oscuro.
 */
withDefaults(
  defineProps<{
    size?: number
    showLabels?: boolean
  }>(),
  { size: 20, showLabels: false },
)

const { t } = useI18n({ useScope: 'global' })

interface SocialLink {
  readonly href: string
  /** Clave literal → `t()` se comprueba en compilación (D17). */
  readonly labelKey:
    'social.github' | 'social.x' | 'social.linkedin' | 'social.instagram' | 'social.youtube'
  readonly icon: IconDefinition
}

const LINKS: readonly SocialLink[] = [
  { href: 'https://github.com/joseluisgs', labelKey: 'social.github', icon: faGithub },
  { href: 'https://x.com/JoseLuisGSDev', labelKey: 'social.x', icon: faXTwitter },
  {
    href: 'https://www.linkedin.com/in/joseluisgsdev',
    labelKey: 'social.linkedin',
    icon: faLinkedin,
  },
  {
    href: 'https://www.instagram.com/joseluisgs.dev',
    labelKey: 'social.instagram',
    icon: faInstagram,
  },
  { href: 'https://www.youtube.com/@joseluisgs', labelKey: 'social.youtube', icon: faYoutube },
]
</script>

<template>
  <ul class="sl-social" :aria-label="t('social.label')">
    <li v-for="link in LINKS" :key="link.labelKey">
      <a
        class="sl-social__link"
        :href="link.href"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="t(link.labelKey)"
        :title="t(link.labelKey)"
      >
        <FontAwesomeIcon
          class="sl-social__icon"
          :icon="link.icon"
          :style="{ fontSize: `${size}px` }"
          aria-hidden="true"
        />
        <span v-if="showLabels" class="sl-social__label">{{ t(link.labelKey) }}</span>
      </a>
    </li>
  </ul>
</template>

<style scoped>
.sl-social {
  display: flex;
  align-items: center;
  gap: var(--sl-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sl-social__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--sl-space-2);
  min-width: var(--sl-tap);
  min-height: var(--sl-tap);
  padding-inline: var(--sl-space-2);
  border-radius: var(--sl-radius-pill);
  color: var(--sl-text-mute);
  text-decoration: none;
  transition:
    color var(--sl-dur-fast) var(--sl-ease-out),
    background-color var(--sl-dur-fast) var(--sl-ease-out),
    transform var(--sl-dur-fast) var(--sl-ease-spring);
}

.sl-social__link:hover {
  color: var(--sl-accent);
  background: var(--sl-control-hover);
  transform: translateY(-2px);
}

.sl-social__icon {
  display: block;
  flex: none;
}

.sl-social__label {
  font-size: var(--sl-text-sm);
  font-weight: var(--sl-weight-medium);
}
</style>
