<template>
  <div class="empty-state">
    <slot />
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 3rem 1.25rem;
  color: var(--muted);
  text-align: center;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.empty-state :deep(p) {
  margin: 0;
  font-size: 1.1rem;
}
</style>
