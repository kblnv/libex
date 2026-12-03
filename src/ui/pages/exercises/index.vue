<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useStore } from '@nanostores/vue'
import { exercisesStore, executionsStore, workoutsStore } from '@/ui/store'
import type { Exercise } from '@/domain/exercises'
import { exerciseLastDates, type Execution } from '@/domain/log'
import type { Workout } from '@/domain/workouts'
import { localeStore, t } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppEmptyState } from '@/ui/shared/ui-kit/app-empty-state'
import { IconButton } from '@/ui/shared/ui-kit/icon-button'
import { PageHeader } from '@/ui/shared/ui-kit/page-header'

const exercises = useStore(exercisesStore)
const executions = useStore(executionsStore)
const workouts = useStore(workoutsStore)

const lastDates = computed(() => exerciseLastDates(workouts.value as Workout[], executions.value as Execution[]))

function lastDone(exerciseId: string): string {
  const date = lastDates.value[exerciseId]
  if (!date) return ''
  return new Intl.DateTimeFormat(localeStore.get(), { day: 'numeric', month: 'short' }).format(
    new Date(date + 'T12:00:00'),
  )
}

const query = ref('')

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q
    ? exercises.value.filter(
        (exercise) =>
          exercise.name.toLowerCase().includes(q) ||
          (exercise.description ?? '').toLowerCase().includes(q),
      )
    : exercises.value
  return [...list].sort((a, b) => a.name.localeCompare(b.name))
})

const blobUrls = ref<Record<string, { blob: Blob; url: string }>>({})

const brokenPhotos = ref<Record<string, true>>({})

watch(
  exercises,
  (list) => {
    const previous = blobUrls.value
    const next: Record<string, { blob: Blob; url: string }> = {}
    for (const exercise of list) {
      if (!exercise.photoBlob) continue
      const cached = previous[exercise.id]
      if (cached?.blob === exercise.photoBlob) {
        next[exercise.id] = cached
      } else {
        if (cached) URL.revokeObjectURL(cached.url)
        next[exercise.id] = {
          blob: exercise.photoBlob,
          url: URL.createObjectURL(exercise.photoBlob),
        }
      }
    }
    for (const [id, cached] of Object.entries(previous)) {
      if (!(id in next)) URL.revokeObjectURL(cached.url)
    }
    blobUrls.value = next
  },
  { immediate: true },
)

onUnmounted(() => {
  for (const cached of Object.values(blobUrls.value)) URL.revokeObjectURL(cached.url)
})

function previewSrc(exercise: Exercise): string | undefined {
  if (brokenPhotos.value[exercise.id]) return undefined
  return exercise.photoLink || blobUrls.value[exercise.id]?.url
}
</script>

<template>
  <PageHeader :title="t('exercises.title')">
    <template #actions>
      <IconButton icon="plus" :label="t('exercises.add')" to="/exercises/new" />
    </template>
  </PageHeader>

    <input
    v-model.trim="query"
    type="search"
    name="exercise-search"
    class="search-input"
    :placeholder="t('exercises.search')"
    :aria-label="t('exercises.search')"
  />

  <AppEmptyState v-if="exercises.length === 0">
    <p>{{ t('exercises.empty') }}</p>
    <AppButton to="/exercises/new">{{ t('exercises.add') }}</AppButton>
  </AppEmptyState>

  <template v-else>
    <ul v-if="filtered.length" class="exercise-list">
      <li v-for="exercise in filtered" :key="exercise.id">
      <RouterLink class="exercise-card" :to="`/exercises/${exercise.id}`">
        <img
          v-if="previewSrc(exercise)"
          :src="previewSrc(exercise)"
          alt=""
          loading="lazy"
          class="exercise-photo"
          @error="brokenPhotos[exercise.id] = true"
        />
        <span v-else class="exercise-photo exercise-photo-empty" aria-hidden="true">
          {{ exercise.name.charAt(0) }}
        </span>
        <span class="exercise-text">
          <span class="exercise-name"
            >{{ exercise.name
            }}<span v-if="exercise.videoLink" class="exercise-video-mark" :title="t('exercises.video')" aria-hidden="true"> ▶</span></span
          >
          <span v-if="exercise.description" class="exercise-description">
            {{ exercise.description }}
          </span>
          <span v-if="lastDone(exercise.id)" class="exercise-last">
            {{ t('exercises.lastDone') }} {{ lastDone(exercise.id) }}
          </span>
        </span>
      </RouterLink>
    </li>
    </ul>

    <AppEmptyState v-else>
      <p>{{ t('exercises.searchEmpty') }}</p>
    </AppEmptyState>
  </template>
</template>

<style scoped>
.exercise-list {
  display: grid;
  margin: 0;
  padding: 0 1.25rem 1rem;
  list-style: none;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.exercise-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--rule);
  color: inherit;
  text-decoration: none;
}

.exercise-list > li:last-child .exercise-card {
  border-bottom: 0;
}

.exercise-card:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.exercise-photo {
  flex: none;
  width: 56px;
  height: 56px;
  border: 1px solid var(--rule-strong);
  object-fit: cover;
}

.exercise-photo-empty {
  display: grid;
  place-items: center;
  background: var(--ground-lift);
  color: var(--accent-text);
  font-size: 1.3rem;
  font-weight: 700;
}

.exercise-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.exercise-name {
  font-size: 1.1rem;
  font-weight: 700;
}

.exercise-video-mark {
  color: var(--accent-text);
  font-size: 0.75rem;
}

.exercise-card:hover .exercise-name,
.exercise-card:active .exercise-name {
  color: var(--accent-text);
}

.exercise-description {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: 0.85rem;
}

.exercise-last {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  font-size: 0.85rem;
}
</style>
