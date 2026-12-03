<script setup lang="ts">
withDefaults(
  defineProps<{
    as?: 'label' | 'div'
    label?: string
    hint?: string
  }>(),
  { as: 'label' },
)
</script>

<template>
  <component :is="as" class="field">
    <span v-if="label" class="field-label">{{ label }}</span>
    <slot />
    <span v-if="hint" class="field-hint">{{ hint }}</span>
  </component>
</template>
