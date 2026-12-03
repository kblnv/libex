<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { t } from '@/ui/shared/i18n'
import { Icon } from '@/ui/shared/ui-kit/icon'

defineProps<{
  title: string

  crumbs?: { label: string; to?: string }[]
}>()
</script>

<template>
  <header class="page-header">
    <nav v-if="crumbs" class="crumbs" :aria-label="t('nav.breadcrumbs')">
      <template v-for="(crumb, index) in crumbs" :key="index">
        <RouterLink v-if="crumb.to" :to="crumb.to" class="crumb-link">
          <Icon name="arrow-left" class="crumb-icon" />
          {{ crumb.label }}
        </RouterLink>
      </template>
    </nav>
    <div class="page-title-row">
      <h1>{{ title }}</h1>
      <div v-if="$slots.actions" class="page-actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.page-header {
  margin: 0 1.25rem;
  padding: 1.5rem 0 0.9rem;
  border-bottom: 2px solid var(--rule-strong);
}

.crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1rem;
  margin-bottom: 0.6rem;
}

.crumb-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;

  padding: 0.75rem 0.5rem;
  margin: -0.75rem -0.5rem;
  color: var(--muted);
  font-size: 0.85rem;
  text-decoration: none;
}

.crumb-link:hover,
.crumb-link:active {
  color: var(--ink);
}

.crumb-link:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.crumb-icon {
  width: 8px;
  height: 8px;
}

.page-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;

  min-height: 2.75rem;
}

.page-title-row h1 {
  margin: 0;
  font-size: 1.3rem;
  letter-spacing: 0.02em;
  min-width: 0;
}

.page-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.5rem;
}
</style>
