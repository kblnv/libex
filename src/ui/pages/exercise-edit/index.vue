<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, toRaw, watch } from 'vue'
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
import PhotoPicker from './components/photo-picker.vue'
import { exercisesStore, executionsStore, removeExercise, saveExercise, workoutsStore } from '@/ui/store'
import type { Exercise } from '@/domain/exercises'
import { normalizeLink } from '@/domain/exercises'
import { newId } from '@/domain/id'
import { exerciseUsage, exerciseWeeklyCounts } from '@/domain/log'
import { addDays, dayKeyOf, weekStartOf } from '@/domain/schedule'
import { localeStore, t } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppField } from '@/ui/shared/ui-kit/app-field'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'

const route = useRoute()
const router = useRouter()

const id = typeof route.params.id === 'string' ? route.params.id : undefined
const existing: Exercise | undefined = id
  ? exercisesStore.get().find((exercise) => exercise.id === id)
  : undefined

const editing = ref(existing === undefined)
const confirmOpen = ref(false)

const form = reactive({
  name: existing?.name ?? '',
  description: existing?.description ?? '',
  photoLink: existing?.photoLink ?? '',
  photoBlob: existing?.photoBlob,
  videoLink: existing?.videoLink ?? '',
})

function resetForm() {
  form.name = existing?.name ?? ''
  form.description = existing?.description ?? ''
  form.photoLink = existing?.photoLink ?? ''
  form.photoBlob = existing?.photoBlob
  form.videoLink = existing?.videoLink ?? ''
}

function formSnapshot(): string {
  return JSON.stringify({
    name: form.name,
    description: form.description,
    photoLink: form.photoLink,
    videoLink: form.videoLink,
  })
}

const originalSnapshot = ref(formSnapshot())

const originalPhotoBlob = ref(existing?.photoBlob)
const dirty = computed(
  () =>
    editing.value &&
    (formSnapshot() !== originalSnapshot.value || form.photoBlob !== originalPhotoBlob.value),
)

function markSaved() {
  originalSnapshot.value = formSnapshot()
  originalPhotoBlob.value = form.photoBlob
}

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

function enterEdit() {
  editing.value = true
}

function enterView() {
  resetForm()
  editing.value = false
}

const error = ref('')

const usage = computed(() =>
  id ? exerciseUsage(executionsStore.get(), workoutsStore.get(), id) : { count: 0, last: undefined },
)

const trend = computed(() =>
  id ? exerciseWeeklyCounts(executionsStore.get(), workoutsStore.get(), id, dayKeyOf(new Date())) : [],
)

const directVideo = computed(() => /\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(form.videoLink))

const usedIn = computed(() =>
  id
    ? workoutsStore
        .get()
        .filter((w) => w.slots.some((s) => s.exerciseId === id))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [],
)

function trendHeight(count: number): string {
  const max = Math.max(...trend.value, 1)
  return `${Math.max((count / max) * 100, 6)}%`
}

const trendWeekStarts = computed(() => {
  const current = weekStartOf(new Date())
  return Array.from({ length: 6 }, (_, i) => addDays(current, (i - 5) * 7))
})

function trendWeekLabel(index: number): string {
  return new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(trendWeekStarts.value[index]! + 'T12:00:00'),
  )
}

function usageDate(date: string): string {
  return new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(date + 'T12:00:00'),
  )
}

function onPhotoFile(blob: Blob) {
  form.photoBlob = blob
  form.photoLink = ''
}

function clearPhoto() {
  form.photoBlob = undefined
  form.photoLink = ''
}

async function save() {
  const name = form.name.trim()
  if (!name) {
    error.value = t('edit.enterName')
    return
  }

  const exercise: Exercise = {
    id: id ?? newId(),
    name,
    description: form.description.trim(),
  }
  if (form.photoLink) exercise.photoLink = normalizeLink(form.photoLink)

  if (form.photoBlob) exercise.photoBlob = toRaw(form.photoBlob)
  if (form.videoLink) exercise.videoLink = normalizeLink(form.videoLink)

  error.value = ''
  try {
    await saveExercise(exercise)
    markSaved()
    await router.push('/exercises')
  } catch {
    error.value = t('exercises.saveFailed')
  }
}

async function confirmRemove() {
  if (!id) return
  confirmOpen.value = false
  try {
    await removeExercise(id)
    await router.push('/exercises')
  } catch {
    error.value = t('exercises.deleteFailed')
  }
}

async function duplicate() {
  if (!existing) return
  const copy: Exercise = {
    ...existing,
    id: newId(),
    name: t('exercises.duplicateName', { name: existing.name }),
  }
  try {
    await saveExercise(copy)
    await router.push(`/exercises/${copy.id}`)
  } catch {
    error.value = t('exercises.saveFailed')
  }
}

function onMenuSelect(details: { value: string | number }) {
  if (details.value === 'delete') confirmOpen.value = true
  if (details.value === 'duplicate') void duplicate()
}

const viewPhotoUrl = ref<string | undefined>()

watch(
  () => form.photoBlob,
  (blob, previous) => {
    if (viewPhotoUrl.value && previous !== blob) {
      URL.revokeObjectURL(viewPhotoUrl.value)
      viewPhotoUrl.value = undefined
    }
    if (blob) viewPhotoUrl.value = URL.createObjectURL(blob)
  },
  { immediate: true },
)

onUnmounted(() => {
  if (viewPhotoUrl.value) URL.revokeObjectURL(viewPhotoUrl.value)
})

function previewSrc(): string | undefined {
  return form.photoLink || viewPhotoUrl.value
}

const photoBroken = ref(false)
watch(
  () => form.photoLink,
  () => {
    photoBroken.value = false
  },
)

const photoOpen = ref(false)
</script>

<template>
  <PageHeader
    :title="editing ? (id ? t('exercises.existing') : t('exercises.new')) : form.name"
    :crumbs="[{ label: t('exercises.title'), to: '/exercises' }]"
  >
    <template v-if="id && existing" #actions>
      <IconButton v-if="!editing" icon="edit" :label="t('detail.edit')" @click="enterEdit" />
      <IconButton v-if="editing" icon="eye" :label="t('detail.view')" @click="enterView" />
      <Menu.Root @select="onMenuSelect">
        <Menu.Trigger as-child>
          <IconButton icon="kebab" :label="t('detail.menu')" />
        </Menu.Trigger>
        <Menu.Positioner class="menu-positioner">
          <Menu.Content class="menu-content">
            <Menu.Item value="duplicate" class="menu-item">
              {{ t('exercises.duplicate') }}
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
    <p>{{ t('exercises.notFound') }}</p>
    <AppButton variant="secondary" to="/exercises">
      {{ t('exercises.toLibrary') }}
    </AppButton>
  </AppEmptyState>

    <div v-else-if="!editing" class="exercise-view">
    <button
      v-if="(form.photoBlob || form.photoLink) && !photoBroken"
      type="button"
      class="view-photo-button"
      :aria-label="t('photo.zoom')"
      @click="photoOpen = true"
    >
      <img
        :src="previewSrc()"
        :alt="t('photo.previewAlt')"
        class="view-photo"
        @error="photoBroken = true"
      />
    </button>
    <video
      v-if="form.videoLink && directVideo"
      :src="form.videoLink"
      class="view-video"
      controls
      preload="metadata"
    />
    <a
      v-else-if="form.videoLink"
      class="view-video-link"
      :href="form.videoLink"
      target="_blank"
      rel="noopener"
    >
      {{ t('exercises.watchVideo') }}
    </a>
    <p v-if="form.description" class="view-description">{{ form.description }}</p>

    <p v-if="usage.count" class="view-usage">
      {{ t('exercises.usageCount', { n: usage.count }) }}
      <template v-if="usage.last">
        · {{ t('exercises.lastDone') }} {{ usageDate(usage.last) }}
      </template>
    </p>

    <div v-if="usage.count" class="view-trend">
      <div class="trend-bars" role="img" :aria-label="t('exercises.trend')">
        <span
          v-for="(count, i) in trend"
          :key="i"
          class="trend-col"
          :class="{ 'trend-col-current': i === trend.length - 1 }"
        >
          <span class="trend-bar" :class="{ 'trend-bar-filled': count > 0 }" :style="{ height: trendHeight(count) }" />
          <span class="trend-label" aria-hidden="true">{{ trendWeekLabel(i) }}</span>
        </span>
      </div>
      <span class="trend-caption">{{ t('exercises.trend') }}</span>
    </div>

    <div v-if="usedIn.length" class="view-used">
      <span class="field-label">{{ t('exercises.inWorkouts') }}</span>
      <ul class="used-list">
        <li v-for="workout in usedIn" :key="workout.id">
          <RouterLink class="used-link" :to="`/workouts/${workout.id}`">
            {{ workout.name }}
          </RouterLink>
        </li>
      </ul>
    </div>

    <p v-if="!form.description && !form.photoBlob && !form.photoLink" class="view-empty">
      {{ t('exercises.emptyHint') }}
    </p>
  </div>

    <form v-else class="form" @submit.prevent="save">
    <AppField as="label" :label="t('edit.name')">
      <input
        v-model.trim="form.name"
        class="name-input"
        type="text"
        name="exercise-name"
        :placeholder="t('exercises.namePlaceholder')"
        :aria-invalid="!!error"
        aria-describedby="form-error"
      />
    </AppField>

    <AppField as="label" :label="t('exercises.description')">
      <textarea
        v-model.trim="form.description"
        rows="3"
        name="exercise-description"
        :placeholder="t('exercises.descriptionPlaceholder')"
      />
    </AppField>

    <div class="field">
      <span class="field-label">{{ t('exercises.photo') }}</span>
      <label class="field">
        <span class="field-hint">{{ t('exercises.photoLinkLabel') }}</span>
        <input
          v-model.trim="form.photoLink"
          type="url"
          name="photo-link"
          placeholder="https://…"
          @input="form.photoBlob = undefined"
        />
      </label>
      <PhotoPicker :link="form.photoLink" :blob="form.photoBlob" @select="onPhotoFile" />
      <button
        v-if="form.photoLink || form.photoBlob"
        type="button"
        class="button-text"
        @click="clearPhoto"
      >
        {{ t('exercises.removePhoto') }}
      </button>
    </div>

    <AppField as="label" :label="t('exercises.video')">
      <span class="field-hint">{{ t('exercises.videoLinkLabel') }}</span>
      <input v-model.trim="form.videoLink" type="url" placeholder="https://…" name="video-link" />
    </AppField>

        <p v-if="error" id="form-error" class="error" role="alert">{{ error }}</p>

    <div class="form-actions">
      <button type="submit" class="button button-primary">{{ t('edit.save') }}</button>
    </div>
  </form>

  <DialogRoot v-model:open="confirmOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('exercises.deleteTitle') }}</DialogTitle>
        <DialogDescription>
          {{ t('exercises.deleteHint', { name: form.name }) }}
        </DialogDescription>
                <p v-if="usedIn.length" class="dialog-used-list">
          {{ t('exercises.deleteUsedIn', { names: usedIn.map((w) => w.name).join(', ') }) }}
        </p>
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
        <DialogDescription>{{ t('edit.leaveHintExercise') }}</DialogDescription>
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

  <DialogRoot v-model:open="photoOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content photo-dialog">
        <DialogCloseTrigger class="photo-dialog-close" :aria-label="t('photo.close')">×</DialogCloseTrigger>
        <img v-if="form.photoBlob || form.photoLink" :src="previewSrc()" :alt="t('photo.previewAlt')" class="photo-dialog-img" />
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>
</template>

<style scoped>
.exercise-view {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  padding: 1.25rem 1.25rem 1rem;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.view-photo-button {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}

.view-photo-button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.view-photo {
  display: block;
  width: 100%;
  max-width: 22rem;
  max-height: 20rem;
  border: 1px solid var(--rule-strong);
  object-fit: contain;
}

.photo-dialog {
  max-width: none;
  gap: 0.5rem;
  padding: 0.75rem;
}

.photo-dialog-close {
  align-self: flex-end;
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--rule-strong);
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
}

.photo-dialog-img {
  display: block;
  max-width: calc(100vw - 4rem);
  max-height: 75vh;
  object-fit: contain;
}

.view-video {
  width: 100%;
  max-width: 22rem;
  border: 1px solid var(--rule-strong);
}

.view-video-link {
  color: var(--accent-text);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.view-video-link:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.view-description {
  margin: 0;
  white-space: pre-wrap;
}

.view-usage {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

.view-trend {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.trend-bars {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.4rem;
  height: 3.9rem;
}

.trend-col {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
}

.trend-bar {
  width: 100%;
  background: var(--rule);
}

.trend-bar-filled {
  background: var(--rule-strong);
}

.trend-col-current .trend-bar-filled {
  background: var(--accent);
}

.trend-label {
  padding-top: 0.25rem;
  color: var(--muted);
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
}

.trend-caption {
  color: var(--muted);
  font-size: 0.8rem;
}

.used-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.used-link {
  display: block;
  padding: 0.55rem 0;
  color: inherit;
  text-decoration: none;
}

.used-link:hover,
.used-link:active {
  color: var(--accent-text);
}

.view-empty {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
}
</style>
