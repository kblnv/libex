import { nextTick } from 'vue'
import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router'
import { t } from '@/ui/shared/i18n'

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('@/ui/pages/home/index.vue') },
  { path: '/workouts', name: 'workouts', component: () => import('@/ui/pages/workouts/index.vue') },
  { path: '/workouts/new', name: 'workout-new', component: () => import('@/ui/pages/workout-edit/index.vue') },
  { path: '/workouts/:id', name: 'workout-edit', component: () => import('@/ui/pages/workout-edit/index.vue') },
  { path: '/workouts/:id/run', name: 'workout-run', component: () => import('@/ui/pages/workout-run/index.vue') },
  { path: '/exercises', name: 'exercises', component: () => import('@/ui/pages/exercises/index.vue') },
  { path: '/exercises/new', name: 'exercise-new', component: () => import('@/ui/pages/exercise-edit/index.vue') },
  { path: '/exercises/:id', name: 'exercise-edit', component: () => import('@/ui/pages/exercise-edit/index.vue') },
  { path: '/settings', name: 'settings', component: () => import('@/ui/pages/settings/index.vue') },

  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/ui/pages/not-found/index.vue') },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,

  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
})

const TITLE_KEYS = {
  home: 'tab.home',
  workouts: 'tab.workouts',
  exercises: 'tab.exercises',
  settings: 'tab.settings',
  'not-found': 'notFound.title',
} as const

router.afterEach((to) => {
  const key = TITLE_KEYS[to.name as keyof typeof TITLE_KEYS]
  document.title = key ? t(key) : 'libex'
})

export function installViewTransitions(r: Router): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  r.beforeResolve(async (_to, from) => {

    if (!document.startViewTransition || reducedMotion.matches || from.matched.length === 0) return
    await new Promise<void>((resolve) => {
      document.startViewTransition(async () => {

        resolve()
        await nextTick()
      })
    })
  })
}

installViewTransitions(router)
