<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useStore } from '@nanostores/vue'
import { useRoute, useRouter } from 'vue-router'
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from '@ark-ui/vue'
import {
  cancelTimer,
  elapsedSeconds,
  exercisesStore,
  executionsStore,
  finishTimer,
  pauseTimer,
  resumeTimer,
  saveTimerRun,
  startTimer,
  timerStore,
  workoutsStore,
} from '@/ui/store'
import type { Slot } from '@/domain/workouts'
import { plannedSeconds, remainingSeconds } from '@/domain/workouts'
import { executionMinutes } from '@/domain/log'
import { localeStore, t } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'
import { playRestEndCue } from './cue'

const route = useRoute()
const router = useRouter()
const workouts = useStore(workoutsStore)
const exercises = useStore(exercisesStore)
const timer = useStore(timerStore)

const id = typeof route.params.id === 'string' ? route.params.id : undefined
const workout = computed(() => (id ? workouts.value.find((w) => w.id === id) : undefined))
const running = computed(() => id !== undefined && timer.value?.workoutId === id)

const runningName = computed(() => {
  const current = timer.value
  if (!current) return ''
  return workouts.value.find((w) => w.id === current.workoutId)?.name ?? ''
})

const now = ref(Date.now())

const doneSlots = ref<Set<number>>(new Set())
const skippedSlots = ref<Set<number>>(new Set())
const setsDone = ref<Record<number, number>>({})

function persistMarks() {

  void saveTimerRun({
    marks: {
      done: [...doneSlots.value],
      sets: { ...setsDone.value },
      skipped: [...skippedSlots.value],
    },
  })
}

function restoreMarks(): boolean {
  const saved = timer.value?.marks
  if (!saved) return false

  const slots = workout.value?.slots ?? []
  const cleanedSets = Object.fromEntries(
    Object.entries(saved.sets)
      .map(([k, v]) => [Number(k), v] as const)
      .filter(
        ([i, v]) => Number.isInteger(i) && i >= 0 && i < slots.length && v >= 0 && v <= (slots[i]?.sets ?? 0),
      ),
  )

  doneSlots.value = new Set(
    saved.done.filter(
      (i) => Number.isInteger(i) && i >= 0 && i < slots.length && cleanedSets[i] === slots[i]?.sets,
    ),
  )
  skippedSlots.value = new Set(
    (saved.skipped ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < slots.length),
  )
  setsDone.value = cleanedSets

  persistMarks()
  return true
}

function clearMarks() {

  doneSlots.value = new Set()
  skippedSlots.value = new Set()
  setsDone.value = {}
}

const justFinished = ref<{ minutes?: number } | null>(null)

function toggleSlot(index: number) {

  if (doneSlots.value.has(index) || skippedSlots.value.has(index)) {
    const next = new Set(doneSlots.value)
    next.delete(index)
    doneSlots.value = next
    const nextSkipped = new Set(skippedSlots.value)
    nextSkipped.delete(index)
    skippedSlots.value = nextSkipped
    setsDone.value = { ...setsDone.value, [index]: 0 }
    persistMarks()
    return
  }
  const slot = workout.value?.slots[index]
  if (!slot) return
  const counted = (setsDone.value[index] ?? 0) + 1
  setsDone.value = { ...setsDone.value, [index]: counted }
  persistMarks()

  if (counted >= slot.sets) {
    const next = new Set(doneSlots.value)
    next.add(index)
    doneSlots.value = next

    const moreLeft = workout.value?.slots.some((_, i) => !next.has(i) && !skippedSlots.value.has(i))
    if (slot.restSeconds && restEndsAt.value === null && moreLeft) startRest(slot.restSeconds)
    if (!moreLeft) stopRest()
    void scrollToNextUndone()
  }
}

function skipSlot(index: number) {
  if (doneSlots.value.has(index) || skippedSlots.value.has(index)) return
  const nextSkipped = new Set(skippedSlots.value)
  nextSkipped.add(index)
  skippedSlots.value = nextSkipped
  persistMarks()
  void scrollToNextUndone()
}

const listEl = ref<HTMLOListElement | null>(null)

async function scrollToNextUndone() {
  await nextTick()
  const nextIndex =
    workout.value?.slots.findIndex((_, i) => !doneSlots.value.has(i) && !skippedSlots.value.has(i)) ??
    -1
  const el = listEl.value?.children[nextIndex]

  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el?.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'center' })
}

const restEndsAt = ref<number | null>(null)

const restPausedRemaining = ref<number | null>(null)

function persistRest() {
  void saveTimerRun({ rest: { endsAt: restEndsAt.value, paused: restPausedRemaining.value } })
}

watch([restEndsAt, restPausedRemaining], persistRest)

function restoreRest() {
  const saved = timer.value?.rest
  if (!saved) return
  if (saved.endsAt !== null && saved.endsAt > Date.now()) {
    restEndsAt.value = saved.endsAt
  } else if (saved.paused !== null) {
    restPausedRemaining.value = saved.paused
  } else {

    stopRest()
    persistRest()
  }
}

const restRemaining = computed(() => {
  if (restEndsAt.value === null) return null
  return Math.max(0, Math.ceil((restEndsAt.value - now.value) / 1000))
})

const restLabel = computed(() => {
  const total = restRemaining.value ?? restPausedRemaining.value ?? 0
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
})

const restUrgent = computed(() => restRemaining.value !== null && restRemaining.value <= 5)

const restTotalSeconds = ref(0)

const restProgress = computed(() => {
  const remaining = restRemaining.value ?? restPausedRemaining.value ?? 0
  return remaining / Math.max(restTotalSeconds.value, remaining, 1)
})

function startRest(seconds: number) {
  restEndsAt.value = Date.now() + seconds * 1000
  restTotalSeconds.value = seconds
}

function stopRest() {
  restEndsAt.value = null
  restPausedRemaining.value = null
}

function extendRest() {
  if (restEndsAt.value !== null) {
    restEndsAt.value += 30_000
    restTotalSeconds.value += 30
  } else if (restPausedRemaining.value !== null) {
    restPausedRemaining.value += 30
    restTotalSeconds.value += 30
  }
}

function shortenRest() {
  if (restEndsAt.value !== null) {
    const next = restEndsAt.value - 30_000
    if (next <= Date.now()) stopRest()
    else restEndsAt.value = next
  } else if (restPausedRemaining.value !== null) {
    const next = restPausedRemaining.value - 30
    if (next <= 0) stopRest()
    else restPausedRemaining.value = next
  }
}

let interval: ReturnType<typeof setInterval> | undefined

function stopTicking() {
  if (interval !== undefined) {
    clearInterval(interval)
    interval = undefined
  }
}

interface WakeLockSentinel {
  release(): Promise<void>
}
let wakeLock: WakeLockSentinel | null = null

async function requestWakeLock() {
  const nav = navigator as Navigator & {
    wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinel> }
  }
  try {
    if (nav.wakeLock) wakeLock = await nav.wakeLock.request('screen')
  } catch {
  }
}

async function releaseWakeLock() {
  try {
    await wakeLock?.release()
  } catch {
  }
  wakeLock = null
}

async function onVisibility() {
  if (document.visibilityState === 'visible' && running.value) await requestWakeLock()
}

document.addEventListener('visibilitychange', onVisibility)

watch(
  running,
  (isRunning) => {
    stopTicking()
    stopRest()
    if (!isRunning) {
      clearMarks()
      releaseWakeLock()
      return
    }

    if (!restoreMarks()) {
      doneSlots.value = new Set()
      setsDone.value = {}
    }
    restoreRest()
    justFinished.value = null
    requestWakeLock()
    now.value = Date.now()
    interval = setInterval(() => {
      now.value = Date.now()
    }, 1000)
  },
  { immediate: true },
)

onUnmounted(() => {
  stopTicking()
  releaseWakeLock()
  document.removeEventListener('visibilitychange', onVisibility)
})

const missing = computed(() => id !== undefined && !workout.value)
watch(
  missing,
  (isMissing) => {
    if (!isMissing) return
    stopTicking()
    stopRest()
    clearMarks()
    if (running.value) void cancelTimer()
  },
  { immediate: true },
)

watch(restRemaining, (next, prev) => {
  if (prev !== null && prev > 0 && next === 0) {
    if (typeof navigator.vibrate === 'function') navigator.vibrate([300, 100, 300])
    playRestEndCue()
  }
})

const restActive = computed(
  () => restRemaining.value !== null || restPausedRemaining.value !== null,
)
const pageBaseTitle = document.title

const elapsed = computed(() => Math.max(0, elapsedSeconds(now.value) ?? 0))

const paused = computed(() => !!timer.value?.pausedAt)

function togglePause() {
  if (paused.value) {
    void resumeTimer()

    if (restPausedRemaining.value !== null) {
      restEndsAt.value = Date.now() + restPausedRemaining.value * 1000
      restPausedRemaining.value = null
    }
  } else {
    void pauseTimer()
    if (restEndsAt.value !== null) {
      restPausedRemaining.value = restRemaining.value
      restEndsAt.value = null
    }
  }
}

const timerLabel = computed(() => {
  const total = elapsed.value
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return `${h}:${String(m).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

const pageTitle = computed(() => {
  if (restActive.value) return `${restLabel.value} · ${t('run.restNow')}`
  if (running.value) return `${timerLabel.value} · ${workout.value?.name ?? ''}`
  return pageBaseTitle
})

watch(
  pageTitle,
  (next) => {
    document.title = next
  },
  { immediate: true },
)

onUnmounted(() => {
  document.title = pageBaseTitle
})

function exerciseName(exerciseId: string): string {
  return exercises.value.find((e) => e.id === exerciseId)?.name ?? t('run.exerciseRemoved')
}

const photoUrls = ref<Record<string, string>>({})

watch(
  exercises,
  (list) => {
    for (const url of Object.values(photoUrls.value)) URL.revokeObjectURL(url)
    const next: Record<string, string> = {}
    for (const e of list) {
      if (e.photoBlob) next[e.id] = URL.createObjectURL(e.photoBlob)
    }
    photoUrls.value = next
  },
  { immediate: true },
)

onUnmounted(() => {
  for (const url of Object.values(photoUrls.value)) URL.revokeObjectURL(url)
})

function exercisePhoto(exerciseId: string): string | undefined {
  return photoUrls.value[exerciseId] ?? exercises.value.find((e) => e.id === exerciseId)?.photoLink
}

function exerciseVideo(exerciseId: string): string | undefined {
  return exercises.value.find((e) => e.id === exerciseId)?.videoLink
}

function exerciseDescription(exerciseId: string): string {
  return exercises.value.find((e) => e.id === exerciseId)?.description ?? ''
}

function slotParams(slot: Slot): string {
  return slot.seconds !== undefined
    ? t('run.paramsSeconds', { sets: slot.sets, value: slot.seconds })
    : t('run.paramsReps', { sets: slot.sets, value: slot.reps })
}

const nextUp = computed(() => {
  if (!workout.value) return undefined
  const next = workout.value.slots.find((_, i) => !doneSlots.value.has(i))
  return next ? exerciseName(next.exerciseId) : undefined
})

const nextIndex = computed(() =>
  workout.value
    ? workout.value.slots.findIndex((_, i) => !doneSlots.value.has(i) && !skippedSlots.value.has(i))
    : -1,
)

const allDone = computed(
  () =>
    !!workout.value &&
    workout.value.slots.length > 0 &&
    workout.value.slots.every((_, i) => doneSlots.value.has(i) || skippedSlots.value.has(i)),
)

const plannedMinutes = computed(() => {
  if (!workout.value) return undefined
  const seconds = plannedSeconds(workout.value.slots)
  return seconds === undefined ? undefined : Math.round(seconds / 60)
})

const remainingMinutes = computed(() => {
  if (!workout.value || !running.value) return undefined
  const seconds = remainingSeconds(workout.value.slots, doneSlots.value)
  return seconds === undefined ? undefined : Math.round(seconds / 60)
})

const executions = useStore(executionsStore)

const lastLabel = computed(() => {
  const last = [...executions.value]
    .filter((e) => e.workoutId === id)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0]
  if (!last) return ''
  const date = new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(last.date + 'T12:00:00'),
  )
  const mark = t('home.done', { minutes: executionMinutes(last) })
  return t('run.last', { date, mark })
})

const overwriteOpen = ref(false)

async function start() {
  if (!id) return
  const current = timer.value
  if (current && current.workoutId !== id) {

    overwriteOpen.value = true
    return
  }
  await startTimer(id)
}

async function confirmOverwrite() {
  if (!id) return
  overwriteOpen.value = false
  await startTimer(id)
}

async function finish() {
  stopRest()
  const execution = await finishTimer()

  if (execution) justFinished.value = { minutes: executionMinutes(execution) }
}

const cancelOpen = ref(false)

async function confirmCancel() {
  cancelOpen.value = false
  stopRest()
  clearMarks()
  await cancelTimer()
  await router.push('/workouts')
}
</script>

<template>
  <PageHeader
    :title="workout ? workout.name : t('run.fallbackTitle')"
    :crumbs="[
      { label: t('workouts.title'), to: '/workouts' },
      ...(workout ? [{ label: workout.name, to: `/workouts/${workout.id}` }] : []),
    ]"
  />

  <AppEmptyState v-if="!workout">
    <p>{{ t('run.notFound') }}</p>
    <AppButton variant="secondary" to="/workouts">{{ t('run.toWorkouts') }}</AppButton>
  </AppEmptyState>

  <template v-else>
    <p v-if="workout.slots.length === 0" class="field-hint run-empty">
      {{ t('run.empty') }}
    </p>
    <ol v-else ref="listEl" class="run-slot-list">
      <li
        v-for="(slot, index) in workout.slots"
        :key="index"
        class="run-slot"
        :class="{ 'run-slot-action': running, 'run-slot-done': doneSlots.has(index) || skippedSlots.has(index), 'run-slot-next': running && index === nextIndex }"
        :aria-current="running && index === nextIndex ? 'step' : undefined"
        @click="running && toggleSlot(index)"
      >
                <button
          v-if="running"
          type="button"
          class="run-slot-mark"
          :aria-pressed="doneSlots.has(index)"
          :aria-label="t('run.markSlot')"
        />
        <span class="run-slot-number">{{ index + 1 }}</span>
        <img
          v-if="exercisePhoto(slot.exerciseId)"
          :src="exercisePhoto(slot.exerciseId)"
          alt=""
          class="run-slot-photo"
        />
        <span class="run-slot-text">
          <RouterLink
            v-if="exerciseName(slot.exerciseId) !== t('run.exerciseRemoved')"
            class="run-slot-name"
            :to="`/exercises/${slot.exerciseId}`"
            @click.stop
          >
            {{ exerciseName(slot.exerciseId) }}
          </RouterLink>
          <span v-else class="run-slot-name">{{ exerciseName(slot.exerciseId) }}</span>
          <span v-if="exerciseDescription(slot.exerciseId)" class="run-slot-note">
            {{ exerciseDescription(slot.exerciseId) }}
          </span>
          <span class="run-slot-details">
            <span class="run-slot-params">{{ slotParams(slot) }}</span>
                        <a
              v-if="exerciseVideo(slot.exerciseId)"
              class="run-slot-video"
              :href="exerciseVideo(slot.exerciseId)"
              target="_blank"
              rel="noopener"
              @click.stop
            >
              {{ t('run.video') }}
            </a>
            <span
              v-if="running && !doneSlots.has(index) && (setsDone[index] ?? 0) > 0"
              class="run-slot-sets"
            >
              {{ t('run.setsProgress', { done: setsDone[index] ?? 0, total: slot.sets }) }}
            </span>
            <span v-if="skippedSlots.has(index)" class="run-slot-skipped">{{ t('run.skipped') }}</span>
            <button
              v-if="running && !doneSlots.has(index) && !skippedSlots.has(index)"
              type="button"
              class="run-slot-skip"
              @click.stop="skipSlot(index)"
            >
              {{ t('run.skip') }}
            </button>
            <button
              v-if="slot.restSeconds && running"
              type="button"
              class="run-slot-rest run-rest-start"
              @click.stop="startRest(slot.restSeconds)"
            >
              {{ t('run.rest', { value: slot.restSeconds }) }}
            </button>
            <span v-else-if="slot.restSeconds" class="run-slot-rest">
              {{ t('run.rest', { value: slot.restSeconds }) }}
            </span>
          </span>
        </span>
      </li>
    </ol>

    <div class="run-actions">
      <span v-if="plannedMinutes && !running" class="run-planned">
        {{ t('run.planned', { n: plannedMinutes }) }}
      </span>
      <span v-if="!running && lastLabel" class="run-last">{{ lastLabel }}</span>
      <template v-if="running">
        <div class="run-timer-row">
          <span class="run-timer">{{ timerLabel }}</span>
          <IconButton
            class="run-pause"
            :icon="paused ? 'play' : 'pause'"
            :label="paused ? t('run.resume') : t('run.pause')"
            @click="togglePause"
          />
        </div>
        <div
          class="run-progress-bar"
          role="progressbar"
          :aria-label="t('run.progress', { done: doneSlots.size, total: workout.slots.length })"
          :aria-valuemin="0"
          :aria-valuemax="workout.slots.length"
          :aria-valuenow="doneSlots.size"
        >
          <span class="run-progress-fill" :style="{ width: `${(doneSlots.size / workout.slots.length) * 100}%` }" />
        </div>
        <span v-if="remainingMinutes" class="run-planned">
          {{ t('run.remaining', { n: remainingMinutes }) }}
        </span>
        <span class="run-progress">
          {{ t('run.progress', { done: doneSlots.size, total: workout.slots.length }) }}
        </span>
        <span v-if="allDone" class="run-all-done" role="status">
          {{ t('run.allDone') }}
        </span>
        <div v-if="restRemaining !== null || restPausedRemaining !== null" class="run-rest-row">
          <button type="button" class="run-rest" @click="stopRest">
            <span class="run-rest-name">{{ t('run.restNow') }}</span>
            <span v-if="nextUp" class="run-rest-next">{{ t('run.next', { name: nextUp }) }}</span>
            <span class="run-rest-count" :class="{ 'run-rest-urgent': restUrgent }">{{ restLabel }}</span>
                        <span class="run-rest-bar" aria-hidden="true" :style="{ width: `${restProgress * 100}%` }" />
          </button>
          <button type="button" class="run-rest-shorten" @click="shortenRest">
            {{ t('run.shorten') }}
          </button>
          <button type="button" class="run-rest-extend" @click="extendRest">
            {{ t('run.extend') }}
          </button>
        </div>
        <div class="run-finish-row">
          <AppButton class="run-finish" @click="finish">
            {{ t('run.finish') }}
          </AppButton>
          <AppButton variant="secondary" class="run-cancel" @click="cancelOpen = true">
            {{ t('run.cancel') }}
          </AppButton>
        </div>
      </template>
      <template v-else-if="justFinished">
        <span class="run-finished" role="status">
          {{
            justFinished.minutes !== undefined
              ? t('run.finishedTime', { n: justFinished.minutes })
              : t('run.finished')
          }}
        </span>
        <div class="run-finish-row">
                    <AppButton class="run-again" @click="start">{{ t('run.again') }}</AppButton>
          <AppButton variant="secondary" to="/workouts">{{ t('run.toWorkouts') }}</AppButton>
        </div>
      </template>
      <AppButton v-else class="run-start" @click="start">
        {{ t('run.start') }}
      </AppButton>
    </div>
  </template>

  <DialogRoot v-model:open="cancelOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('run.cancelTitle') }}</DialogTitle>
        <DialogDescription>{{ t('run.cancelHint') }}</DialogDescription>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmCancel">
            {{ t('run.cancel') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>

  <DialogRoot v-model:open="overwriteOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('run.overwriteTitle') }}</DialogTitle>
        <DialogDescription>{{ t('run.overwriteHint', { name: runningName }) }}</DialogDescription>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmOverwrite">
            {{ t('run.overwriteConfirm') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>
</template>

<style scoped>
.run-slot-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0 1.25rem 1rem;
  list-style: none;
}

.run-slot {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 0.9rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--rule);
}

.run-slot-number {
  flex: none;
  min-width: 1.5rem;
  color: var(--accent-text);
  font-variant-numeric: tabular-nums;
  font-size: 1.05rem;
  font-weight: 700;
}

.run-slot-photo {
  flex: none;
  width: 2.2rem;
  height: 2.2rem;
  align-self: center;
  border: 1px solid var(--rule);
  object-fit: cover;
}

.run-slot-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.run-slot-name {

  display: inline-block;
  padding: 0.7rem 0;
  margin: -0.7rem 0;
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.2;
  color: inherit;
  text-decoration: none;
}

.run-slot-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: 0.8rem;
}

.run-slot-name:hover,
.run-slot-name:active {
  color: var(--accent-text);
}

.run-slot-action {
  cursor: pointer;
}

.run-slot-mark {
  position: absolute;
  inset: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.run-slot-name,
.run-slot-video,
.run-slot-skip,
.run-slot-rest {
  position: relative;
  z-index: 1;
}

.run-slot-action:focus-visible {
  outline: none;
}

.run-slot-mark:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}

.run-slot-done .run-slot-name {
  color: var(--muted);
  text-decoration: line-through;
}

.run-slot-done .run-slot-number {
  color: var(--muted);
}

.run-slot-next {
  box-shadow: inset 3px 0 0 var(--accent-text);
  padding-left: 0.9rem;
}

.run-slot-details {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  font-size: 0.9rem;
}

.run-slot-video {

  padding: 0.6rem 0.4rem;
  margin: -0.6rem -0.4rem;
  color: var(--accent-text);
  text-decoration: none;
  text-transform: lowercase;
}

.run-slot-video:hover,
.run-slot-video:active {
  text-decoration: underline;
}

.run-slot-name:focus-visible,
.run-slot-video:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.run-slot-sets {
  color: var(--accent-text);
  font-weight: 700;
}

.run-slot-skip {

  padding: 0.15rem 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.run-slot-skip:hover,
.run-slot-skip:active,
.run-slot-skip:focus-visible {
  color: var(--ink);
}

.run-slot-skipped {
  color: var(--muted);
  font-style: italic;
}

.run-empty {

  padding: 0.75rem 1.25rem 0;
}

.run-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.25rem 1.25rem;
}

.run-actions .button-primary {
  flex: 1;
  min-width: 8rem;
}

.run-timer-row {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  width: 100%;
}

.run-timer {
  flex: 1;
  color: var(--ink);
  font-size: 3.25rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  letter-spacing: 0.02em;
}

.run-progress-bar {
  flex-basis: 100%;
  height: 2px;
  margin-top: -0.3rem;
  background: var(--rule);
}

.run-progress-fill {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width var(--motion-base) var(--ease-out);
}

@media (prefers-reduced-motion: reduce) {
  .run-progress-fill {
    transition: none;
  }
}

.run-planned {
  flex-basis: 100%;
  margin-top: -0.4rem;
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.run-progress {
  color: var(--accent-text);
  font-size: 0.9rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.run-all-done {
  color: var(--accent-text);
  font-size: 0.9rem;
  font-weight: 700;
  animation: fade-in var(--motion-fast) var(--ease-out);
}

.run-finished {
  flex-basis: 100%;
  color: var(--accent-text);
  font-size: 1.05rem;
  font-weight: 700;
  animation: fade-in var(--motion-fast) var(--ease-out);
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}

.run-pause {
  flex: none;
}

.run-last {
  flex-basis: 100%;
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.run-last::first-letter {
  text-transform: uppercase;
}

.run-rest-row {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  animation: rest-in var(--motion-base) var(--ease-out);
}

@keyframes rest-in {
  from {
    transform: translateY(0.5rem);
    opacity: 0;
  }
}

.run-rest {
  position: relative;
  flex: 1;
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  min-width: 0;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--accent-deep);
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.run-rest-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  background: var(--accent);
  transition: width 1s linear;
}

.run-rest:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.run-rest:hover,
.run-rest:active {
  border-color: var(--accent-text);
}

.run-rest-extend,
.run-rest-shorten {
  flex: none;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--rule-strong);
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.run-rest-extend:hover,
.run-rest-extend:active,
.run-rest-shorten:hover,
.run-rest-shorten:active {
  border-color: var(--accent-text);
  color: var(--accent-text);
}

.run-rest-extend:focus-visible,
.run-rest-shorten:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.run-rest-name {
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.run-rest-next {
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-rest-count {
  margin-left: auto;
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.run-rest-urgent {
  color: var(--accent-text);
}

.run-rest-start {

  padding: 0.15rem 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.run-rest-start:hover,
.run-rest-start:active {
  color: var(--accent-text);
}

.run-finish-row {
  display: flex;
  gap: 0.75rem;
  width: 100%;
}

.run-finish-row .button {
  flex: 1;
  min-width: 8rem;
}
</style>
