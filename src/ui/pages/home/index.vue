<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useStore } from '@nanostores/vue'
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from '@ark-ui/vue'
import { addDays, dayKeyOf, weekStartOf, weekdayOf } from '@/domain/schedule'
import {
  assignmentsStore,
  executionsStore,
  recordExecution,
  removeExecution,
  workoutsStore,
} from '@/ui/store'
import { buildTimeline, dayStreak, totalSeconds, type DayRecord, type Execution } from '@/domain/log'
import type { Assignment, DayKey } from '@/domain/schedule'
import type { Workout } from '@/domain/workouts'
import { plannedSeconds } from '@/domain/workouts'
import { capitalize, localeStore, t, weekdayLabel, weekdayLabels } from '@/ui/shared/i18n'
import { Icon } from '@/ui/shared/ui-kit/icon'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'

const workouts = useStore(workoutsStore)
const assignments = useStore(assignmentsStore)
const executions = useStore(executionsStore)

const today = dayKeyOf(new Date())
const currentWeekStart = weekStartOf(new Date())

const weekOffset = ref(0)

function records(from: string, to: string): DayRecord[] {
  return buildTimeline(
    from,
    to,
    workouts.value as Workout[],
    assignments.value as Assignment[],
    executions.value as Execution[],
  )
}

const weekStart = computed(() => addDays(currentWeekStart, weekOffset.value * 7))
const weekEnd = computed(() => addDays(weekStart.value, 6))
const week = computed(() => records(weekStart.value, weekEnd.value))

const weekLabel = computed(() => {
  const fmt = new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' })
  return `${fmt.format(new Date(weekStart.value + 'T12:00:00'))} – ${fmt.format(new Date(weekEnd.value + 'T12:00:00'))}`
})

const dayFormat = new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'numeric' })

function dayDate(key: DayKey): string {
  return dayFormat.format(new Date(key + 'T12:00:00'))
}

function cellAriaLabel(day: DayRecord, visible: string): string {
  const date = new Intl.DateTimeFormat(localeStore.get(), {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(day.key + 'T12:00:00'))
  const name = `${visible}, ${date}`
  if (day.executions.length) return t('home.cellDone', { date: name })
  if (day.scheduled.length) return t('home.cellPlanned', { date: name })
  return name
}

const view = ref<'week' | 'month'>(
  localStorage.getItem('home-view') === 'month' ? 'month' : 'week',
)
watch(view, (next) => localStorage.setItem('home-view', next))
const monthCursor = ref(`${today.slice(0, 7)}-01`)

function monthEndOf(key: DayKey): DayKey {
  const [y, m] = key.split('-').map(Number)
  const last = new Date(y!, m!, 0).getDate()
  return `${key.slice(0, 7)}-${String(last).padStart(2, '0')}`
}

const monthStart = computed(() => monthCursor.value)
const monthEnd = computed(() => monthEndOf(monthCursor.value))
const month = computed(() => records(monthStart.value, monthEnd.value))

const monthLabel = computed(() =>
  capitalize(
    new Intl.DateTimeFormat(localeStore.get(), { month: 'long', year: 'numeric' }).format(
      new Date(monthCursor.value + 'T12:00:00'),
    ),
  ),
)

const monthDayCount = computed(() => Number(monthEnd.value.slice(8)))
const leadingDays = computed(() => {
  const pad = weekdayOf(monthStart.value)
  const [y, m] = monthStart.value.split('-').map(Number)
  const prevLast = new Date(y!, m! - 1, 0).getDate()
  return Array.from({ length: pad }, (_, i) => prevLast - pad + 1 + i)
})
const trailingDays = computed(() => {
  const cells = Math.ceil((leadingDays.value.length + monthDayCount.value) / 7) * 7
  return Array.from({ length: cells - leadingDays.value.length - monthDayCount.value }, (_, i) => i + 1)
})

const isCurrentMonth = computed(() => monthCursor.value.slice(0, 7) === today.slice(0, 7))

function shiftMonth(delta: number) {
  const [y, m] = monthCursor.value.split('-').map(Number)
  const date = new Date(y!, m! - 1 + delta, 1)
  monthCursor.value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

const weekCount = computed(() => week.value.reduce((n, day) => n + day.executions.length, 0))
const weekMinutes = computed(() => Math.round(totalSeconds(executions.value as Execution[], weekStart.value, weekEnd.value) / 60))
const streak = computed(() => dayStreak(executions.value as Execution[], today))

const monthCount = computed(() => month.value.reduce((n, day) => n + day.executions.length, 0))
const monthMinutes = computed(() =>
  Math.round(totalSeconds(executions.value as Execution[], monthStart.value, monthEnd.value) / 60),
)
const currentPeriod = computed(() => (view.value === 'week' ? weekOffset.value === 0 : isCurrentMonth.value))

const awayFromToday = computed(
  () => (view.value === 'week' ? weekOffset.value !== 0 : !isCurrentMonth.value),
)

function goToday() {
  if (view.value === 'week') weekOffset.value = 0
  else monthCursor.value = `${today.slice(0, 7)}-01`
  selected.value = today
}

const selected = ref<DayKey>(today)

const selectedRecord = computed(
  () => week.value.find((day) => day.key === selected.value) ?? records(selected.value, selected.value)[0]!,
)

const selectedEmpty = computed(() => selectedRecord.value.scheduled.length === 0)

const selectedDate = computed(() =>
  capitalize(
    new Intl.DateTimeFormat(localeStore.get(), { weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(selected.value + 'T12:00:00'),
    ),
  ),
)

function select(day: DayRecord) {
  selected.value = day.key
}

function shiftWeek(delta: number) {
  weekOffset.value += delta

  selected.value = addDays(weekStart.value, weekdayOf(selected.value))
}

function planned(workout: Workout): string {
  const seconds = plannedSeconds(workout.slots)
  return seconds === undefined ? '' : t('detail.plannedMinutes', { n: Math.round(seconds / 60) })
}

function isDone(workoutId: string): boolean {
  return selectedRecord.value.executions.some((e) => e.workoutId === workoutId)
}

function canMark(workoutId: string): boolean {
  return selectedRecord.value.key <= today && !isDone(workoutId)
}

async function markDone(workoutId: string) {
  await recordExecution(workoutId, undefined, selectedRecord.value.key)
}

const unmarkOpen = ref(false)
const pendingUnmark = ref<Execution | null>(null)

function unmark(execution: Execution) {
  pendingUnmark.value = execution
  unmarkOpen.value = true
}

async function confirmUnmark() {
  const execution = pendingUnmark.value
  unmarkOpen.value = false
  pendingUnmark.value = null
  if (execution) await removeExecution(execution.id)
}

function unmarkWorkout(workout: Workout) {
  const execution = selectedRecord.value.executions.find((e) => e.workoutId === workout.id)
  if (execution) unmark(execution)
}
</script>

<template>
  <div class="week-nav">
    <IconButton
      icon="arrow-left"
      :label="view === 'week' ? t('home.weekPrev') : t('home.monthPrev')"
      @click="view === 'week' ? shiftWeek(-1) : shiftMonth(-1)"
    />
    <span class="week-label" aria-live="polite">{{ view === 'week' ? weekLabel : monthLabel }}</span>
    <IconButton
      icon="arrow-right"
      :label="view === 'week' ? t('home.weekNext') : t('home.monthNext')"
      :disabled="view === 'week' ? weekOffset === 0 : isCurrentMonth"
      @click="view === 'week' ? shiftWeek(1) : shiftMonth(1)"
    />
  </div>

    <ol v-if="view === 'week'" :key="weekStart" class="timeline" :aria-label="t('home.week')">
    <li
      v-for="day in week"
      :key="day.key"
      :class="{ 'day-cell-selected': day.key === selected, 'day-cell-today': day.key === today }"
    >
      <button
        type="button"
        class="day-cell"
        :aria-pressed="day.key === selected"
        :aria-label="
          cellAriaLabel(day, `${weekdayLabel(weekdayOf(day.key)).toUpperCase()} ${dayDate(day.key)}`)
        "
        @click="select(day)"
      >
        <span class="day-dow">{{ weekdayLabel(weekdayOf(day.key)) }}</span>
                {{ ' ' }}
        <span class="day-date">{{ dayDate(day.key) }}</span>
        <span class="day-marks">
          <span v-if="day.executions.length" class="day-dot" />
          <span v-if="day.scheduled.length" class="month-dot-planned" />
        </span>
      </button>
    </li>
  </ol>

  <div v-else :key="monthCursor" class="month-view" role="group" :aria-label="t('home.monthView')">
    <div class="month-head">
      <span v-for="label in weekdayLabels()" :key="label">{{ label }}</span>
    </div>
    <div class="month-grid">
      <span v-for="(num, i) in leadingDays" :key="`pad-${i}`" class="month-pad">{{ num }}</span>
      <button
        v-for="day in month"
        :key="day.key"
        type="button"
        class="month-cell"
        :class="{
          'month-cell-selected': day.key === selected,
          'month-cell-today': day.key === today,
        }"
        :aria-pressed="day.key === selected"
        :aria-label="cellAriaLabel(day, day.key.slice(8))"
        @click="select(day)"
      >
        <span class="month-date">{{ day.key.slice(8) }}</span>
        <span class="day-marks">
          <span v-if="day.executions.length" class="day-dot" />
          <span v-if="day.scheduled.length" class="month-dot-planned" />
        </span>
      </button>
      <span v-for="(num, i) in trailingDays" :key="`trail-${i}`" class="month-pad">{{ num }}</span>
    </div>
    <div class="month-legend">
      <span><span class="day-dot" /> {{ t('home.legendDone') }}</span>
      <span><span class="month-dot-planned" /> {{ t('home.legendPlanned') }}</span>
    </div>
  </div>

  <p class="week-stats">
    <span>
      {{ view === 'week'
        ? t('home.weekCount', { n: weekCount })
        : t('home.monthCount', { n: monthCount }) }}
      <template v-if="(view === 'week' ? weekMinutes : monthMinutes) > 0">
        ·
        {{
          (view === 'week' ? t('home.weekTime', { n: weekMinutes }) : t('home.monthTime', { n: monthMinutes }))
        }}
      </template>
    </span>
    <span v-if="currentPeriod && streak > 0" class="week-streak">
      {{ t('home.streak', { n: streak }) }}
    </span>
  </p>

  <div class="view-row">
    <button v-if="awayFromToday" type="button" class="today-jump" @click="goToday">
      {{ t('home.today') }}
    </button>
    <IconButton
      class="view-toggle"
      :icon="view === 'week' ? 'calendar' : 'week'"
      :label="view === 'week' ? t('home.monthView') : t('home.week')"
      @click="view = view === 'week' ? 'month' : 'week'"
    />
  </div>

    <section class="day-content" :key="selected">
    <h2 class="day-title">{{ selectedDate }}</h2>

    <p v-if="selectedEmpty" class="day-empty">{{ t('home.dayEmpty') }}</p>

    <template v-else>
      <ul v-if="selectedRecord.scheduled.length" class="day-workouts">
        <li
          v-for="workout in selectedRecord.scheduled"
          :key="workout.id"
          class="day-workout"
          :class="{ 'day-workout-done': isDone(workout.id) }"
        >
          <RouterLink class="day-workout-name" :to="`/workouts/${workout.id}`">
            {{ workout.name }}
          </RouterLink>
          <span v-if="planned(workout)" class="day-planned">{{ planned(workout) }}</span>
          <span class="day-actions">
            <IconButton
              v-if="canMark(workout.id)"
              class="day-mark"
              icon="check"
              :label="t('home.markDone')"
              @click="markDone(workout.id)"
            />
            <button
              v-else-if="isDone(workout.id)"
              type="button"
              class="day-unmark"
              :aria-label="t('home.unmark')"
              @click="unmarkWorkout(workout)"
            >
              ×
            </button>
            <span
              v-else-if="selectedRecord.key >= today"
              class="day-status"
              role="img"
              :aria-label="t('home.pending')"
            >
              <Icon name="clock" />
            </span>
          </span>
        </li>
      </ul>
    </template>
  </section>

  <DialogRoot v-model:open="unmarkOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('home.unmarkTitle') }}</DialogTitle>
        <DialogDescription>{{ t('home.unmarkHint') }}</DialogDescription>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmUnmark">
            {{ t('home.unmark') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>
</template>

<style scoped>
.week-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 1.25rem 1.25rem 0.5rem;
}

.week-label {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
}

.timeline {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin: 1.25rem 1.25rem 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--rule-strong);

  animation: rise-in var(--motion-base) var(--ease-out);
}

.month-view {

  animation: rise-in var(--motion-base) var(--ease-out);
}

.timeline li + li {
  border-left: 1px solid var(--rule);
}

.day-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  width: 100%;
  padding: 0.5rem 0.1rem 0.55rem;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.7rem;
  cursor: pointer;
}

.day-cell:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

li:not(.day-cell-selected) .day-cell:hover,
li:not(.day-cell-selected) .day-cell:active {
  background: var(--ground-lift);
}

.day-dow {
  text-transform: uppercase;
}

.day-date {
  font-variant-numeric: tabular-nums;
}

.day-dot {
  width: 4px;
  height: 4px;
  background: var(--accent);
}

.day-marks {
  display: flex;
  gap: 3px;
  align-items: center;
  min-height: 6px;
}

li.day-cell-selected .day-cell {
  background: var(--accent);
  color: var(--ground);
}

li.day-cell-today:not(.day-cell-selected) .day-cell {
  color: var(--accent-text);
  font-weight: 700;
}

li.day-cell-selected .day-dot {
  background: var(--ink);
}

.week-stats {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0.5rem 1.25rem 0;
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.week-streak {
  color: var(--accent-text);
  font-weight: 700;
}

.day-title {
  margin: 0;
  padding: 1.2rem 1.25rem 0.6rem;
  font-size: 1rem;
  color: var(--muted);
  font-weight: 700;
}

.day-workouts {
  display: grid;
  margin: 0;
  padding: 0 1.25rem;
  list-style: none;
}

.day-workout {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--rule);
}

.day-content {

  animation: rise-in var(--motion-base) var(--ease-out);
}
.day-workout-name {
  color: var(--ink);
  font-size: 1.1rem;
  font-weight: 700;
  text-decoration: none;
  min-width: 0;
}

.day-workout-name:hover,
.day-workout-name:active {
  color: var(--accent-text);
}

.day-workout-done .day-workout-name {
  text-decoration: line-through;
}

.day-planned {
  flex: none;
  color: var(--muted);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

.day-actions {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex: none;
}

.day-status {
  flex: none;
  color: var(--accent-text);
  font-size: 0.8rem;
}

.day-status :deep(svg) {
  display: block;
  width: 12px;
  height: 12px;
}

.day-mark {
  flex: none;
  width: 1.4rem;
  height: 1.4rem;
}

.day-mark :deep(svg) {
  width: 10px;
  height: 10px;
}

.day-unmark {
  flex: none;
  width: 1.4rem;
  height: 1.4rem;
  padding: 0;
  border: 1px solid var(--rule);
  background: transparent;
  color: var(--muted);
  font: inherit;
  line-height: 1;
  cursor: pointer;
}

.day-unmark:hover,
.day-unmark:active {
  border-color: var(--accent-text);
  color: var(--accent-text);
}

.day-unmark:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.day-empty {
  margin: 0;
  padding: 0.5rem 1.25rem;
  color: var(--muted);
}

.view-row {
  display: flex;
  justify-content: flex-end;
  gap: 1.25rem;
  margin: 0.35rem 1.25rem 0;
}

.today-jump {
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent-text);
  font: inherit;
  font-size: 0.8rem;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.month-head,
.month-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin: 1.25rem 1.25rem 0;
}

.month-head {
  color: var(--muted);
  font-size: 0.7rem;
  text-align: center;
  text-transform: uppercase;
}

.month-grid {
  border: 1px solid var(--rule-strong);
}

.month-pad {
  padding: 0.5rem 0.1rem 0.55rem;

  color: var(--muted);
  font-size: 0.7rem;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.month-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.7rem 0.1rem 0.75rem;
  border: 0;
  border-left: 1px solid var(--rule);
  border-top: 1px solid var(--rule);
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}

.month-cell:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

.month-cell:not(.month-cell-selected):hover,
.month-cell:not(.month-cell-selected):active {
  background: var(--ground-lift);
}

.month-cell-today {
  color: var(--accent-text);
  font-weight: 700;
}

.month-cell-selected {
  background: var(--accent);
  color: var(--ground);
}

.month-cell-selected .day-dot {
  background: var(--ink);
}

.month-dot-planned {
  width: 4px;
  height: 4px;
  border: 1px solid var(--muted);
}

.month-legend {
  display: flex;
  gap: 1.25rem;
  margin: 0.75rem 1.25rem 0;
  color: var(--muted);
  font-size: 0.8rem;
}

.month-legend .day-dot,
.month-legend .month-dot-planned {
  display: inline-block;
  margin-right: 0.35rem;
  vertical-align: middle;
}
</style>
