<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue'
import { useStore } from '@nanostores/vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { Menu } from '@ark-ui/vue/menu'
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from '@ark-ui/vue'
import SlotEditor from './components/slot-editor.vue'
import {
  cancelTimer,
  exercisesStore,
  executionsStore,
  removeWorkout,
  saveWorkout,
  timerStore,
  workoutsStore,
} from '@/ui/store'
import { newId } from '@/domain/id'
import { executionMinutes, type Execution } from '@/domain/log'
import type { Slot, Workout } from '@/domain/workouts'
import { plannedSeconds } from '@/domain/workouts'
import { localeStore, t, weekdayLabels } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppField } from '@/ui/shared/ui-kit/app-field'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'

const route = useRoute()
const router = useRouter()
const exercises = useStore(exercisesStore)
const executions = useStore(executionsStore)

const id = typeof route.params.id === 'string' ? route.params.id : undefined
const existing: Workout | undefined = id
  ? workoutsStore.get().find((workout) => workout.id === id)
  : undefined

const editing = ref(existing === undefined)
const confirmOpen = ref(false)

const form = reactive({
  name: existing?.name ?? '',
  slots: (existing?.slots ?? []).map((slot) => ({ ...slot })) as Slot[],
  weekdays: [...(existing?.weekdays ?? [])],
})

const originalSnapshot = ref(
  JSON.stringify({
    name: form.name,
    slots: form.slots,
    weekdays: [...form.weekdays].sort(),
  }),
)

function markSaved() {
  originalSnapshot.value = JSON.stringify({
    name: form.name,
    slots: form.slots,
    weekdays: [...form.weekdays].sort(),
  })
}
const dirty = computed(
  () =>
    editing.value &&
    JSON.stringify({ name: form.name, slots: form.slots, weekdays: [...form.weekdays].sort() }) !==
      originalSnapshot.value,
)

const leaveOpen = ref(false)
let resolveLeave: ((ok: boolean) => void) | undefined

onBeforeRouteLeave(() => {
  if (!dirty.value) return true
  leaveOpen.value = true
  return new Promise<boolean>((resolve) => {
    resolveLeave = resolve
  })
})

function confirmLeave() {
  leaveOpen.value = false
  resolveLeave?.(true)
}

function cancelLeave() {
  leaveOpen.value = false
  resolveLeave?.(false)
}

function warnUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

window.addEventListener('beforeunload', warnUnload)
onUnmounted(() => window.removeEventListener('beforeunload', warnUnload))

function resetForm() {
  form.name = existing?.name ?? ''
  form.slots = (existing?.slots ?? []).map((slot) => ({ ...slot }))
  form.weekdays = [...(existing?.weekdays ?? [])]
}

function enterEdit() {
  editing.value = true
}

function enterView() {
  resetForm()
  editing.value = false
}

const error = ref('')

function hasRest(rest: number | undefined): rest is number {
  return rest !== undefined && String(rest) !== ''
}

function slotError(slot: Slot): string {
  if (!Number.isInteger(slot.sets) || slot.sets < 1) return t('edit.slotError')
  const value = slot.seconds !== undefined ? slot.seconds : slot.reps
  if (value === undefined || !Number.isInteger(value) || value <= 0) {
    return t('edit.slotError')
  }
  if (hasRest(slot.restSeconds) && !(Number.isInteger(slot.restSeconds) && slot.restSeconds >= 0)) {
    return t('edit.restError')
  }
  return ''
}

const canSave = computed(() => form.slots.every((slot) => !slotError(slot)))

function addSlot() {
  const first = exercises.value[0]
  if (!first) return
  form.slots.push({ exerciseId: first.id, sets: 1 })
}

function moveSlot(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= form.slots.length) return
  const [slot] = form.slots.splice(index, 1)
  form.slots.splice(target, 0, slot)
}

function removeSlot(index: number) {
  form.slots.splice(index, 1)
}

function toStoredSlot(slot: Slot): Slot {
  const stored: Slot = { exerciseId: slot.exerciseId, sets: Number(slot.sets) }
  if (slot.seconds !== undefined) stored.seconds = Number(slot.seconds)
  else stored.reps = Number(slot.reps)
  if (hasRest(slot.restSeconds)) stored.restSeconds = Number(slot.restSeconds)
  return stored
}

async function save() {
  const name = form.name.trim()
  if (!name) {
    error.value = t('edit.enterName')
    return
  }

  const workout: Workout = {
    id: id ?? newId(),
    name,
    slots: form.slots.map(toStoredSlot),
    weekdays: [...form.weekdays].sort((a, b) => a - b),

    pinned: pinnedNow.value ? true : undefined,
  }

  error.value = ''
  try {
    await saveWorkout(workout)
    markSaved()
    await router.push('/workouts')
  } catch {
    error.value = t('edit.saveFailed')
  }
}

async function confirmRemove() {
  if (!id) return
  confirmOpen.value = false
  try {

    if (timerStore.get()?.workoutId === id) await cancelTimer()
    await removeWorkout(id)
    await router.push('/workouts')
  } catch {
    error.value = t('workouts.deleteFailed')
  }
}

function onMenuSelect(details: { value: string | number }) {
  if (details.value === 'delete') confirmOpen.value = true
  if (details.value === 'duplicate') void duplicate()
  if (details.value === 'pin') void togglePin()
}

const pinnedNow = computed(() => id && workoutsStore.get().find((w) => w.id === id)?.pinned)

async function togglePin() {
  const workout = workoutsStore.get().find((w) => w.id === id)
  if (!workout) return
  try {
    await saveWorkout({ ...workout, pinned: !workout.pinned })
  } catch {
    error.value = t('edit.saveFailed')
  }
}

async function duplicate() {
  if (!existing) return
  const copy: Workout = {
    ...existing,
    id: newId(),
    name: t('workouts.duplicateName', { name: existing.name }),
    slots: existing.slots.map((slot) => ({ ...slot })),

    pinned: undefined,
  }
  try {
    await saveWorkout(copy)
    await router.push(`/workouts/${copy.id}`)
  } catch {
    error.value = t('edit.saveFailed')
  }
}

const history = computed(() =>
  executions.value
    .filter((e) => e.workoutId === id)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 5),
)

function historyDate(date: string): string {
  return new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(date + 'T12:00:00'),
  )
}

function historyMark(execution: Execution): string {
  return t('home.done', { minutes: executionMinutes(execution) })
}

function exerciseName(exerciseId: string): string {
  return exercises.value.find((e) => e.id === exerciseId)?.name ?? t('run.exerciseRemoved')
}

function slotParams(slot: Slot): string {
  return slot.seconds !== undefined
    ? t('run.paramsSeconds', { sets: slot.sets, value: slot.seconds })
    : t('run.paramsReps', { sets: slot.sets, value: slot.reps ?? 0 })
}

const scheduleLabel = computed(() => {
  const labels = weekdayLabels()
  return form.weekdays.length ? form.weekdays.map((day) => labels[day]).join(', ') : t('workouts.noSchedule')
})

const planned = computed(() => {
  const seconds = plannedSeconds(form.slots)
  return seconds === undefined ? undefined : Math.round(seconds / 60)
})
</script>

<template>
  <PageHeader
    :title="editing ? (id ? t('edit.workout.existing') : t('edit.workout.new')) : form.name + (pinnedNow ? ' ★' : '')"
    :crumbs="[{ label: t('workouts.title'), to: '/workouts' }]"
  >
    <template v-if="id && existing" #actions>
      <IconButton
        v-if="!editing"
        icon="edit"
        :label="t('detail.edit')"
        @click="enterEdit"
      />
      <IconButton
        v-if="editing"
        icon="eye"
        :label="t('detail.view')"
        @click="enterView"
      />
      <Menu.Root @select="onMenuSelect">
        <Menu.Trigger as-child>
          <IconButton icon="kebab" :label="t('detail.menu')" />
        </Menu.Trigger>
        <Menu.Positioner class="menu-positioner">
          <Menu.Content class="menu-content">
            <Menu.Item value="duplicate" class="menu-item">
              {{ t('workouts.duplicate') }}
            </Menu.Item>
            <Menu.Item value="pin" class="menu-item">
              {{ pinnedNow ? t('workouts.unpin') : t('workouts.pin') }}
            </Menu.Item>
            <Menu.Item value="delete" class="menu-item menu-item-danger">
              {{ t('edit.delete') }}
            </Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Menu.Root>
    </template>
  </PageHeader>

  <AppEmptyState v-if="id && !existing">
    <p>{{ t('run.notFound') }}</p>
    <AppButton variant="secondary" to="/workouts">{{ t('run.toWorkouts') }}</AppButton>
  </AppEmptyState>

    <div v-else-if="!editing" class="workout-view">
    <div class="view-field">
      <span class="view-label">{{ t('edit.slots') }}</span>
      <p v-if="form.slots.length === 0" class="view-hint">{{ t('run.empty') }}</p>
      <ol v-else class="view-slots">
        <li v-for="(slot, index) in form.slots" :key="index" class="view-slot">
          <span class="view-slot-number">{{ index + 1 }}</span>
          <span class="view-slot-text">
            <RouterLink
              v-if="exercises.some((e) => e.id === slot.exerciseId)"
              class="view-slot-name view-slot-link"
              :to="`/exercises/${slot.exerciseId}`"
            >
              {{ exerciseName(slot.exerciseId) }}
            </RouterLink>
            <span v-else class="view-slot-name">{{ exerciseName(slot.exerciseId) }}</span>
            <span class="view-slot-params">
              {{ slotParams(slot) }}
              <span v-if="slot.restSeconds"> · {{ t('run.rest', { value: slot.restSeconds }) }}</span>
            </span>
          </span>
        </li>
      </ol>
    </div>

    <div v-if="planned" class="view-field">
      <span class="view-label">{{ t('detail.planned') }}</span>
      <p class="view-schedule view-planned">{{ t('detail.plannedMinutes', { n: planned }) }}</p>
    </div>

    <div class="view-field">
      <span class="view-label">{{ t('edit.schedule') }}</span>
      <p class="view-schedule">{{ scheduleLabel }}</p>
    </div>

    <div v-if="history.length" class="view-field">
      <span class="view-label">{{ t('detail.history') }}</span>
      <ul class="history-list">
        <li v-for="execution in history" :key="execution.id" class="history-item">
          <span class="history-date">{{ historyDate(execution.date) }}</span>
          <span class="history-mark">{{ historyMark(execution) }}</span>
        </li>
      </ul>
    </div>

    <AppButton class="workout-start" :to="`/workouts/${id}/run`">
      {{ t('run.start') }}
    </AppButton>
  </div>

    <form v-else class="form" @submit.prevent="save">
    <AppField as="label" :label="t('edit.name')">
      <input
        v-model.trim="form.name"
        class="name-input"
        type="text"
        name="workout-name"
        :placeholder="t('edit.namePlaceholder')"
        :aria-invalid="!!error"
        aria-describedby="form-error"
      />
    </AppField>

    <div class="field">
      <span class="field-label">
        {{ t('edit.slots') }}
                <span v-if="planned" class="field-planned">
          {{ t('detail.plannedMinutes', { n: planned }) }}
        </span>
      </span>
      <p v-if="form.slots.length === 0" class="field-hint">
        {{ t('edit.slotsEmptyHint') }}
      </p>
      <ol v-else class="slot-list">
        <SlotEditor
          v-for="(slot, index) in form.slots"
          :key="index"
          :slot="slot"
          :exercises="exercises"
          :index="index"
          :total="form.slots.length"
          :error="slotError(slot)"
          @move-up="moveSlot(index, -1)"
          @move-down="moveSlot(index, 1)"
          @remove="removeSlot(index)"
        />
      </ol>
      <AppButton
        variant="secondary"
        class="add-slot"
        :disabled="exercises.length === 0"
        @click="addSlot"
      >
        {{ t('edit.addSlot') }}
      </AppButton>
      <p v-if="exercises.length === 0" class="field-hint">
        {{ t('edit.slotsLibraryHint') }}
        <RouterLink to="/exercises">{{ t('edit.libraryLink') }}</RouterLink>
      </p>
    </div>

    <AppField as="div" :label="t('edit.schedule')" :hint="t('edit.scheduleHint')">
      <div class="weekday-options">
        <label v-for="(label, day) in weekdayLabels()" :key="day" class="weekday-option">
          <input
            v-model="form.weekdays"
            class="weekday-checkbox"
            type="checkbox"
            name="workout-weekdays"
            :value="day"
          />
          {{ label }}
        </label>
      </div>
    </AppField>

        <p v-if="error" id="form-error" class="error" role="alert">{{ error }}</p>

    <div class="form-actions">
      <button type="submit" class="button button-primary" :disabled="!canSave">
        {{ t('edit.save') }}
      </button>
    </div>
  </form>

  <DialogRoot v-model:open="confirmOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('workouts.deleteTitle') }}</DialogTitle>
        <DialogDescription>{{ t('workouts.deleteHint') }}</DialogDescription>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmRemove">
            {{ t('edit.delete') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>

  <DialogRoot v-model:open="leaveOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content leave-dialog">
        <DialogTitle>{{ t('edit.leaveTitle') }}</DialogTitle>
        <DialogDescription>{{ t('edit.leaveHint') }}</DialogDescription>
        <div class="dialog-actions">
          <button type="button" class="button button-secondary" @click="cancelLeave">
            {{ t('assign.cancel') }}
          </button>
          <button type="button" class="button button-danger" @click="confirmLeave">
            {{ t('edit.leaveConfirm') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>
</template>

<style scoped>
.workout-view {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 1.25rem 1.25rem 1rem;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.view-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.view-label {
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.field-planned {
  margin-left: 0.5rem;
  color: var(--ink);
  font-weight: 400;
  letter-spacing: normal;
  text-transform: none;
}

.view-slot-list,
.view-slots {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.view-slot {
  display: flex;
  align-items: baseline;
  gap: 0.9rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--rule);
}

.view-slot-number {
  flex: none;
  min-width: 1.5rem;
  color: var(--accent-text);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.view-slot-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.view-slot-name {
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.2;
}

.view-slot-link {
  color: inherit;
  text-decoration: none;
}

.view-slot-link:hover,
.view-slot-link:active {
  color: var(--accent-text);
}

.view-slot-link:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.view-slot-params {
  color: var(--muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.view-hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
}

.view-schedule {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.workout-start {
  width: 100%;
  margin-top: 0.5rem;
}

.history-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.history-item {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--rule);
  font-variant-numeric: tabular-nums;
}

.history-mark {
  color: var(--accent-text);
  font-weight: 700;
}

.slot-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.add-slot {
  align-self: flex-start;
}

.weekday-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.weekday-option {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.6rem;

  min-height: 2.75rem;
  border: 1px solid var(--rule-strong);
  font-variant-numeric: tabular-nums;
  font-size: 0.9rem;
  cursor: pointer;
}

.weekday-option input {
  accent-color: var(--accent);
}

.weekday-option:has(input:focus-visible) {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.weekday-option:has(input:checked) {
  border-color: var(--accent-text);
  color: var(--accent-text);
  font-weight: 700;
}
</style>
