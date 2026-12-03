<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Icon } from '@/ui/shared/ui-kit/icon'
import type { ComponentName } from '@/ui/shared/ui-kit/icon/icon-names'

defineProps<{
  icon: ComponentName
  label: string
  to?: string
  danger?: boolean
  disabled?: boolean
}>()
</script>

<template>
  <component
    :is="to ? RouterLink : 'button'"
    class="icon-button"
    :class="{ 'icon-button-danger': danger }"
    :to="to as string"
    :type="to ? undefined : 'button'"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
  >
    <Icon :name="icon" />
  </component>
</template>

<style scoped>
.icon-button {
  display: grid;
  place-items: center;

  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 1px solid var(--rule-strong);
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  text-decoration: none;
}

.icon-button svg {
  width: 16px;
  height: 16px;
}

.icon-button:hover {
  border-color: var(--ink);
}

.icon-button:active:not(:disabled) {
  opacity: 0.7;
}

.icon-button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.icon-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.icon-button-danger {
  color: var(--accent-text);
}

.icon-button-danger:hover,
.icon-button-danger:active {
  border-color: var(--accent-text);
}
</style>
