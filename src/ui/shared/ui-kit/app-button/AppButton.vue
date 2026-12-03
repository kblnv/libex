<script setup lang="ts">
import { RouterLink } from 'vue-router'

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'danger' | 'text'
    to?: string
  }>(),
  { variant: 'primary' },
)
</script>

<template>
  <component
    :is="to ? RouterLink : 'button'"
    class="button"
    :class="`button-${variant}`"
    :to="to as string"
    :type="to ? undefined : 'button'"
  >
    <slot />
  </component>
</template>
