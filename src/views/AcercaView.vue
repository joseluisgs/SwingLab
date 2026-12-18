<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faInstagram } from '@fortawesome/free-brands-svg-icons'
import SwingMark from '@/components/ui/SwingMark.vue'
import SocialLinks from '@/components/ui/SocialLinks.vue'

const { t } = useI18n({ useScope: 'global' })

/**
 * Avatar del autor (D20 / doc 10 §1.3): solo se usa en esta página,
 * nunca en la UI de cálculo. Alojado en local para que cargue también
 * sin conexión (la app promete funcionar offline).
 */
const AVATAR = '/img/avatar.jpg'

const LINKS = [
  { href: 'https://joseluisgs.dev', labelKey: 'about.web' as const },
  { href: 'https://github.com/joseluisgs/SwingLab', labelKey: 'about.repo' as const },
  {
    href: 'https://github.com/joseluisgs/SwingLab/blob/main/LICENSE',
    labelKey: 'about.license' as const,
  },
]

/**
 * Agradecimientos. El Instagram va como **enlace**, nunca en el texto:
 * vue-i18n interpreta `@` como sintaxis de enlace y una clave que contiene
 * `@` deja **toda la aplicación sin montar** (pantalla en blanco). Por eso el
 * `@` vive aquí, en el componente, y no en `es-ES.json`.
 */
const THANKS = [
  {
    nameKey: 'about.thanksXaviName' as const,
    textKey: 'about.thanksXaviText' as const,
    handle: '@bcntennislab',
    href: 'https://www.instagram.com/bcntennislab/',
  },
  {
    nameKey: 'about.thanksAlbertoName' as const,
    textKey: 'about.thanksAlbertoText' as const,
    handle: '@encuerda_tus_raquetas',
    href: 'https://www.instagram.com/encuerda_tus_raquetas/',
  },
]
</script>

<template>
  <article class="sl-about sl-container sl-rise">
    <header class="sl-about__hero">
      <SwingMark :size="96" class="sl-about__logo" />
      <div class="sl-about__heading">
        <h1>{{ t('about.title') }}</h1>
        <p class="sl-about__subtitle">{{ t('about.subtitle') }}</p>
      </div>
    </header>

    <section class="sl-about__block">
      <h2>{{ t('about.whatIsLabel') }}</h2>
      <p>{{ t('about.whatIs') }}</p>
    </section>

    <section class="sl-about__block">
      <h2>{{ t('about.forWhoLabel') }}</h2>
      <p>{{ t('about.forWho') }}</p>
    </section>

    <section class="sl-about__block">
      <h2>{{ t('about.authorLabel') }}</h2>
      <!-- Columna: foto a la izquierda, texto a la derecha SIN hueco entre el
           nombre y la bio. La foto se desplaza para igualar la línea superior. -->
      <div class="sl-about__author">
        <img
          class="sl-about__avatar"
          :src="AVATAR"
          :alt="t('about.avatarAlt')"
          width="96"
          height="96"
          loading="lazy"
          decoding="async"
        />
        <div class="sl-about__authorText">
          <p class="sl-about__authorName">{{ t('author.name') }}</p>
          <p>{{ t('about.authorBio') }}</p>
          <ul class="sl-about__links">
            <li v-for="link in LINKS" :key="link.href">
              <a :href="link.href" target="_blank" rel="noopener noreferrer">
                {{ t(link.labelKey) }} <span aria-hidden="true">↗</span>
              </a>
            </li>
          </ul>
          <SocialLinks :size="20" class="sl-about__social" />
        </div>
      </div>
    </section>

    <section class="sl-about__block">
      <h2>{{ t('about.thanksLabel') }}</h2>
      <div v-for="p in THANKS" :key="p.nameKey" class="sl-about__thanks">
        <p class="sl-about__thanksName">
          {{ t(p.nameKey) }}
          <!-- Solo el icono: el nombre de la cuenta va en aria-label/title -->
          <a
            class="sl-about__thanksIg"
            :href="p.href"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="p.handle"
            :title="p.handle"
          >
            <FontAwesomeIcon :icon="faInstagram" aria-hidden="true" />
          </a>
        </p>
        <p>{{ t(p.textKey) }}</p>
      </div>
    </section>

    <section class="sl-about__block sl-about__block--muted">
      <h2>{{ t('about.creditsLabel') }}</h2>
      <!-- Los enlaces van AQUÍ y no en el mensaje: la clave solo nombra los
           sitios. `scope="global"` porque la app trabaja con ámbito global:
           sin él, vue-i18n busca un ámbito de componente y avisa en consola. -->
      <i18n-t keypath="about.credits" tag="p" scope="global">
        <template #racqix>
          <a href="https://www.racqix.com" target="_blank" rel="noopener noreferrer">Racqix</a>
        </template>
        <template #twu>
          <a href="https://racquetfinder.com" target="_blank" rel="noopener noreferrer"
            >Racquetfinder.com</a
          >
        </template>
      </i18n-t>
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

/* El logo es de la APLICACIÓN; la cara del autor va en el bloque «Autor». */
.sl-about__logo {
  flex: none;
  color: var(--sl-accent);
}

.sl-about__author {
  display: flex;
  /* Arriba: la foto arranca a la altura del nombre, sin vacío debajo de él */
  align-items: flex-start;
  gap: var(--sl-space-4);
}

.sl-about__authorText {
  display: grid;
  gap: var(--sl-space-3);
  min-width: 0;
}

.sl-about__authorName {
  margin: 0;
  font-size: var(--sl-text-lg);
  font-weight: var(--sl-weight-bold);
  line-height: 1.3;
  color: var(--sl-text);
}

/* Agradecimientos: nombre en negrita, Instagram como enlace, texto debajo. */
.sl-about__thanks + .sl-about__thanks {
  margin-top: var(--sl-space-4);
}
.sl-about__thanksName {
  margin: 0;
  font-size: var(--sl-text-base);
  font-weight: var(--sl-weight-bold);
  color: var(--sl-text);
}
/* Icono de Instagram: solo el icono, con target táctil y color del tema. */
.sl-about__thanksIg {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--sl-tap);
  min-height: var(--sl-tap);
  margin-left: var(--sl-space-1);
  vertical-align: middle;
  border-radius: var(--sl-radius-pill);
  color: var(--sl-text-mute);
  text-decoration: none;
  transition: color var(--sl-dur-fast) var(--sl-ease-out);
}
.sl-about__thanksIg:hover {
  color: var(--sl-accent);
}

.sl-about__avatar {
  flex: none;
  /* Ajuste óptico: el círculo toca el borde de la caja y el texto arranca
     unos px más abajo por el interlineado; los igualamos. */
  margin-top: 5px;
  width: 96px;
  height: 96px;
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
  font-size: var(--sl-text-h2);
  /* Sin color: hereda --sl-text como en Física, Aprendizaje y Advertencias.
     Ponerle --sl-text-subtle dejaba los títulos más claros que en el resto. */
}

.sl-about__block p {
  margin: 0;
  color: var(--sl-text);
}

/* El bloque de créditos es secundario: ahí sí, texto tenue como el resto. */
.sl-about__block--muted p {
  color: var(--sl-text-mute);
}

.sl-about__block--muted {
  background: var(--sl-bg-alt);
}

.sl-about__links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sl-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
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
  justify-content: flex-start;
}

@media (max-width: 560px) {
  /* La raqueta del hero no aporta en teléfono: ocupa media pantalla y
     empuja el título hacia abajo (petición del autor). En tablet y
     escritorio se queda igual. */
  .sl-about__logo {
    display: none;
  }
  .sl-about__hero {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--sl-space-4);
  }
  .sl-about__author {
    flex-direction: column;
  }
  .sl-about__avatar {
    margin-top: 0;
  }
}
</style>
