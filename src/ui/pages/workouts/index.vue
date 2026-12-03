<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore } from '@nanostores/vue'
import { exercisesStore, executionsStore, workoutsStore } from '@/ui/store'
import { plannedSeconds, type Workout } from '@/domain/workouts'
import type { Execution } from '@/domain/log'
import type { Exercise } from '@/domain/exercises'
import { localeStore, t, weekdayLabels } from '@/ui/shared/i18n'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'
import { AppButton } from '@/ui/shared/ui-kit/app-button'

const workouts = useStore(workoutsStore)
const executions = useStore(executionsStore)
const exercises = useStore(exercisesStore)

const lastDates = computed(() => {
  const map: Record<string, string> = {}
  for (const e of executions.value as Execution[]) {
    if (!map[e.workoutId] || map[e.workoutId]! < e.date) map[e.workoutId] = e.date
  }
  return map
})

function lastDate(workoutId: string): string {
  const date = lastDates.value[workoutId]
  if (!date) return ''
  return new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(date + 'T12:00:00'),
  )
}

const query = ref('')

const exerciseNames = computed(() => {
  const map: Record<string, string> = {}
  for (const e of exercises.value as Exercise[]) map[e.id] = e.name.toLowerCase()
  return map
})

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q
    ? workouts.value.filter(
        (workout) =>
          workout.name.toLowerCase().includes(q) ||
          workout.slots.some((slot) => exerciseNames.value[slot.exerciseId]?.includes(q)),
      )
    : workouts.value

  return [...list].sort(
    (a, b) =>
      Number(!!b.pinned) - Number(!!a.pinned) ||
      Number(b.weekdays.length > 0) - Number(a.weekdays.length > 0) ||
      a.name.localeCompare(b.name),
  )
})

function exerciseCount(count: number): string {
  return t('workouts.exerciseCount', { n: count })
}

function scheduleLabel(weekdays: readonly number[]): string {
  const labels = weekdayLabels()
  return weekdays.length
    ? weekdays.map((day) => labels[day]).join(', ')
    : t('workouts.noSchedule')
}

function plannedLabel(slots: readonly Workout['slots'][number][]): string {
  const seconds = plannedSeconds(slots)
  return seconds === undefined ? '' : t('detail.plannedMinutes', { n: Math.round(seconds / 60) })
}
</script>

<template>
  <PageHeader :title="t('workouts.title')">
    <template #actions>
      <IconButton icon="plus" :label="t('workouts.add')" to="/workouts/new" />
    </template>
  </PageHeader>

    <input
    v-model.trim="query"
    type="search"
    name="workout-search"
    class="search-input"
    :placeholder="t('workouts.search')"
    :aria-label="t('workouts.search')"
  />

  <AppEmptyState v-if="workouts.length === 0">
    <p>{{ t('workouts.empty') }}</p>
    <AppButton to="/workouts/new">{{ t('workouts.add') }}</AppButton>
  </AppEmptyState>

  <template v-else>
    <ul v-if="filtered.length" class="workout-list">
      <li v-for="workout in filtered" :key="workout.id" class="workout-row">
      <RouterLink class="workout-card" :to="`/workouts/${workout.id}`">
        <span class="workout-text">
          <span class="workout-name"
            >{{ workout.name }}<span v-if="workout.pinned" class="workout-pin" aria-hidden="true"> ★</span></span
          >
          <span class="workout-meta">
            {{ exerciseCount(workout.slots.length) }}<template v-if="plannedLabel(workout.slots)"> · {{ plannedLabel(workout.slots) }}</template> · {{ scheduleLabel(workout.weekdays) }}<template v-if="lastDate(workout.id)"> · {{ t('exercises.lastDone') }} {{ lastDate(workout.id) }}</template>
          </span>
        </span>
      </RouterLink>
    </li>
    </ul>

    <AppEmptyState v-else>
      <p>{{ t('workouts.searchEmpty') }}</p>
    </AppEmptyState>
  </template>
</template>

<style scoped>
.workout-list {
  display: grid;
  margin: 0;
  padding: 0 1.25rem 1rem;
  list-style: none;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.workout-card {
  display: flex;
  align-items: center;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--rule);
  color: inherit;
  text-decoration: none;
}

.workout-row:last-child .workout-card {
  border-bottom: 0;
}

.workout-card:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.workout-text {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.workout-name {

  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.2;
}

.workout-pin {
  color: var(--accent-text);
}

.workout-card:hover .workout-name,
.workout-card:active .workout-name {
  color: var(--accent-text);
}

.workout-meta {
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}
</style>
