<script setup lang="ts">
import { useStore } from '@nanostores/vue'
import { installEvent } from '@/ui/store'
import { localeStore, setLocale, t, type Locale } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'
import DataSection from './components/data-section.vue'

const locale = useStore(localeStore)
const install = useStore(installEvent)

async function installApp() {
  const event = installEvent.get()
  if (!event) return
  await event.prompt()
  installEvent.set(null)
}

const LOCALES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'ru', label: 'Русский' },
]
</script>

<template>
    <PageHeader class="header-plain" :title="t('settings.title')" />

  <section class="settings-section">
    <h2 class="settings-section-title">{{ t('settings.language') }}</h2>
    <div class="language-switch" role="radiogroup" :aria-label="t('settings.language')">
      <button
        v-for="option in LOCALES"
        :key="option.value"
        type="button"
        class="language-option"
        role="radio"
        :aria-checked="locale === option.value"
        @click="setLocale(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </section>

  <section v-if="install" class="settings-section">
    <h2 class="settings-section-title">{{ t('settings.install') }}</h2>
    <AppButton class="install-button" @click="installApp">
      {{ t('settings.installAction') }}
    </AppButton>
  </section>

  <DataSection />
</template>

<style scoped>
.header-plain {
  border-bottom: 0;
}

.settings-section {
  padding-bottom: 1.25rem;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.install-button {
  margin: 0.9rem 1.25rem 0;
}

.settings-section-title {
  margin: 0 1.25rem;
  padding: 1.4rem 0 0.55rem;
  border-bottom: 1px solid var(--rule);
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.settings-section:first-of-type .settings-section-title {
  padding-top: 0.75rem;
}

.language-switch {
  display: flex;
  gap: 0;
  margin: 0.9rem 1.25rem 0;
  border: 1px solid var(--rule-strong);
  width: max-content;
}

.language-option {
  padding: 0.55rem 1.1rem;

  min-height: 2.75rem;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

.language-option + .language-option {
  border-left: 1px solid var(--rule-strong);
}

.language-option[aria-checked='true'] {
  background: var(--accent);
  color: var(--ground);
}

.language-option:active:not([aria-checked='true']) {
  color: var(--ink);
}

.language-option:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}
</style>
