<script setup lang="ts">
import { computed, onUnmounted } from 'vue'
import { useStore } from '@nanostores/vue'
import { useRoute, useRouter } from 'vue-router'
import { applySwUpdate, bootFailed, offline, swUpdateReady, timerStore, workoutsStore } from '@/ui/store'
import { localeStore, setLocale, t } from '@/ui/shared/i18n'
import { swipeTarget } from './swipe'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { Icon } from '@/ui/shared/ui-kit/icon'
import type { ComponentName } from '@/ui/shared/ui-kit/icon/icon-names'

useStore(localeStore)

const TABS: { to: string; key: 'tab.home' | 'tab.workouts' | 'tab.exercises' | 'tab.settings'; icon: ComponentName }[] = [
  { to: '/', key: 'tab.home', icon: 'home' },
  { to: '/workouts', key: 'tab.workouts', icon: 'workouts' },
  { to: '/exercises', key: 'tab.exercises', icon: 'exercises' },
  { to: '/settings', key: 'tab.settings', icon: 'settings' },
]

setLocale(localeStore.get())

const route = useRoute()
const router = useRouter()
const failed = useStore(bootFailed)
const updateReady = useStore(swUpdateReady)
const timer = useStore(timerStore)
const isOffline = useStore(offline)

function reloadPage() {
  window.location.reload()
}
const workouts = useStore(workoutsStore)

const ongoing = computed(() => {
  const running = timer.value
  if (!running || route.path === `/workouts/${running.workoutId}/run`) return undefined
  return workouts.value.find((w) => w.id === running.workoutId)?.name ?? t('run.fallbackTitle')
})

function isTabActive(to: string): boolean {
  return to === '/' ? route.path === '/' : route.path.startsWith(to)
}

let touchStart: { x: number; y: number; t: number } | undefined

function onTouchStart(event: TouchEvent) {
  const touch = event.touches[0]
  touchStart = touch ? { x: touch.clientX, y: touch.clientY, t: Date.now() } : undefined
}

function onTouchEnd(event: TouchEvent) {
  const start = touchStart
  touchStart = undefined
  const touch = event.changedTouches[0]
  if (!start || !touch) return
  const target = swipeTarget(
    route.path,
    touch.clientX - start.x,
    touch.clientY - start.y,
    Date.now() - start.t,
  )
  if (target && target !== route.path) void router.push(target)
}

document.addEventListener('touchstart', onTouchStart, { passive: true })
document.addEventListener('touchend', onTouchEnd, { passive: true })
onUnmounted(() => {
  document.removeEventListener('touchstart', onTouchStart)
  document.removeEventListener('touchend', onTouchEnd)
})
</script>

<template>
    <main v-if="failed" class="page boot-failed">
    <AppEmptyState>
      <p>{{ t('boot.storageError') }}</p>
      <AppButton @click="reloadPage">{{ t('boot.reload') }}</AppButton>
    </AppEmptyState>
  </main>
  <template v-else>
  <main class="page" :class="{ 'page-with-run-banner': !!ongoing }">
        <RouterView :key="$route.fullPath" />
  </main>
  <RouterLink
    v-if="timer && ongoing"
    class="run-banner"
    :to="`/workouts/${timer.workoutId}/run`"
  >
    <span class="run-banner-text">{{ t('run.ongoing', { name: ongoing }) }}</span>
    <span class="run-banner-action">{{ t('run.return') }}</span>
  </RouterLink>
  <div v-if="updateReady" class="update-banner" role="status">
    <span class="update-banner-text">{{ t('update.available') }}</span>
    <button type="button" class="update-banner-apply" @click="applySwUpdate">
      {{ t('update.apply') }}
    </button>
  </div>
  <div v-if="isOffline" class="offline-badge" role="status">{{ t('offline.badge') }}</div>
  <nav class="tab-bar">
    <RouterLink
      v-for="tab in TABS"
      :key="tab.to"
      :to="tab.to"
      class="tab"
      :aria-current="isTabActive(tab.to) ? 'page' : undefined"
    >
      <Icon :name="tab.icon" class="tab-icon" />
      <span>{{ t(tab.key) }}</span>
    </RouterLink>
  </nav>
  </template>
</template>

<style scoped>
.boot-failed {
  padding-top: 6rem;
}

.page {
  max-width: 40rem;
  margin: 0 auto;
  padding-bottom: calc(4.5rem + env(safe-area-inset-bottom));
}

.page-with-run-banner {
  padding-bottom: calc(7.2rem + env(safe-area-inset-bottom));
}

.tab-bar {
  position: fixed;
  inset: auto 0 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 10rem));
  justify-content: center;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--ground);
  border-top: 1px solid var(--rule);
}

@keyframes banner-in {
  from {
    transform: translateY(100%);
  }
}

.run-banner {
  position: fixed;
  inset: auto 0 calc(4.55rem + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 1.25rem;
  border-top: 1px solid var(--rule);
  background: var(--ground-lift);
  color: var(--ink);
  text-decoration: none;
  animation: banner-in var(--motion-base) var(--ease-out);
}

.run-banner:active {
  background: var(--rule);
}

.run-banner-text {
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 0.85rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-banner-action {
  flex: none;
  color: var(--accent-text);
  font-size: 0.85rem;
  font-weight: 700;
}

.update-banner {
  position: fixed;
  top: 0;
  inset-inline: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 1.25rem;
  padding-top: calc(0.55rem + env(safe-area-inset-top));
  border-bottom: 1px solid var(--rule);
  background: var(--ground-lift);
  animation: drop-in var(--motion-base) var(--ease-out);
}

@keyframes drop-in {
  from {
    transform: translateY(-100%);
  }
}

.update-banner-text {
  color: var(--muted);
  font-size: 0.85rem;
}

.update-banner-apply {
  flex: none;
  border: none;
  background: transparent;
  padding: 0;
  color: var(--accent-text);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.update-banner-apply:active {
  opacity: 0.7;
}

.offline-badge {
  position: fixed;
  inset: auto 0 calc(4.55rem + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.25rem;
  border-top: 1px solid var(--rule);
  background: var(--ground-lift);
  color: var(--muted);
  font-size: 0.85rem;
  animation: banner-in var(--motion-base) var(--ease-out);
}

.run-banner ~ .offline-badge {
  bottom: calc(8.2rem + env(safe-area-inset-bottom));
}

.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.55rem 0.25rem 0.6rem;
  color: var(--muted);
  font-size: 0.7rem;
  text-align: center;
  text-decoration: none;
}

.tab-icon {
  width: 16px;
  height: 16px;
}

.tab:active {
  color: var(--ink);
}

.tab.router-link-active {
  color: var(--ink);
}

.tab.router-link-active .tab-icon {
  color: var(--accent-text);
}
</style>

<style>
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
    animation: none !important;
  }
}
</style>
