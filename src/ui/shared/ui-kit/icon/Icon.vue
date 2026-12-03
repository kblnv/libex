<script setup lang="ts">
import { computed } from 'vue'
import { BITMAPS, type ComponentName } from './icon-names'

const props = defineProps<{ name: ComponentName }>()

const rects = computed(() => {
  const parts: string[] = []
  BITMAPS[props.name].forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] !== 'X') {
        x++
        continue
      }
      let end = x
      while (end < row.length && row[end] === 'X') end++
      parts.push(`M${x} ${y}h${end - x}v1h-${end - x}z`)
      x = end
    }
  })
  return parts.join('')
})
</script>

<template>
  <svg viewBox="0 0 8 8" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">
    <path :d="rects" />
  </svg>
</template>
