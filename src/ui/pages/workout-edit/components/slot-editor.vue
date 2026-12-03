<script setup lang="ts">
import { computed } from 'vue'
import type { Exercise } from '@/domain/exercises'
import type { Slot } from '@/domain/workouts'
import { t } from '@/ui/shared/i18n'
import { AppButton } from '@/ui/shared/ui-kit/app-button'
import { AppField } from '@/ui/shared/ui-kit/app-field'

const props = defineProps<{
  slot: Slot
  exercises: readonly Exercise[]
  index: number
  total: number
  error: string
}>()

const emit = defineEmits<{
  'move-up': []
  'move-down': []
  remove: []
}>()

const secondsMode = computed(() => props.slot.seconds !== undefined)

function setSecondsMode(event: Event) {
  const seconds = (event.target as HTMLInputElement).checked
  if (seconds) {
    props.slot.seconds = typeof props.slot.reps === 'number' ? props.slot.reps : 1
    props.slot.reps = undefined
  } else {
    props.slot.reps = typeof props.slot.seconds === 'number' ? props.slot.seconds : 1
    props.slot.seconds = undefined
  }
}
</script>

<template>
  <li class="slot-editor">
    <div class="slot-editor-head">
      <span class="slot-number">{{ t('slot.title', { n: index + 1 }) }}</span>
      <div class="slot-actions">
        <AppButton
          variant="text"
          class="slot-up"
          :disabled="index === 0"
          :aria-label="t('slot.moveUp')"
          @click="emit('move-up')"
        >
          ↑
        </AppButton>
        <AppButton
          variant="text"
          class="slot-down"
          :disabled="index === total - 1"
          :aria-label="t('slot.moveDown')"
          @click="emit('move-down')"
        >
          ↓
        </AppButton>
        <AppButton variant="text" class="slot-remove" @click="emit('remove')">
          {{ t('slot.remove') }}
        </AppButton>
      </div>
    </div>

    <AppField as="label" :label="t('slot.exercise')">
      <select v-model="slot.exerciseId" class="slot-exercise" name="slot-exercise">
        <option v-for="exercise in exercises" :key="exercise.id" :value="exercise.id">
          {{ exercise.name }}
        </option>
      </select>
    </AppField>

    <div class="slot-numbers">
      <AppField as="label" :label="t('slot.sets')">
        <input v-model.number="slot.sets" class="slot-sets" type="number" inputmode="numeric" name="slot-sets" min="1" step="1" />
      </AppField>

      <label class="slot-mode">
        <input
          class="slot-mode-toggle"
          type="checkbox"
          role="switch"
          :checked="secondsMode"
          @change="setSecondsMode"
        />
        <span>{{ t('slot.secondsMode') }}</span>
      </label>

      <AppField v-if="secondsMode" as="label" :label="t('slot.seconds')">
        <input v-model.number="slot.seconds" class="slot-seconds" type="number" inputmode="numeric" name="slot-seconds" min="1" step="1" />
      </AppField>
      <AppField v-else as="label" :label="t('slot.reps')">
        <input v-model.number="slot.reps" class="slot-reps" type="number" inputmode="numeric" name="slot-reps" min="1" step="1" />
      </AppField>

      <AppField as="label" :label="t('slot.rest')">
        <input
          v-model.number="slot.restSeconds"
          class="slot-rest"
          type="number"
          inputmode="numeric"
          name="slot-rest"
          min="0"
          step="1"
          placeholder="0"
        />
      </AppField>
    </div>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </li>
</template>

<style scoped>
.slot-editor {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.85rem;
  border: 1px solid var(--rule);
}

.slot-editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-bottom: 1px solid var(--rule);
  padding-bottom: 0.5rem;
}

.slot-number {
  color: var(--muted);
  font-size: 0.95rem;
  font-weight: 600;
}

.slot-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.slot-actions .button-text:disabled {
  color: var(--muted);
  cursor: default;
  opacity: 0.5;
  text-decoration: none;
}

.slot-numbers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.slot-mode {
  display: flex;
  align-items: center;
  align-self: end;
  gap: 0.5rem;
  padding-bottom: 0.6rem;
  font-size: 0.9rem;
}

.slot-mode-toggle {
  position: relative;
  flex: none;
  width: 2.6rem;
  height: 1.4rem;
  background: var(--rule-strong);
  appearance: none;
  cursor: pointer;
  transition: background var(--motion-fast) var(--ease-out);
}

.slot-mode-toggle::before {
  position: absolute;
  top: 0.15rem;
  left: 0.15rem;
  width: 1.1rem;
  height: 1.1rem;
  background: var(--ink);
  content: '';
  transition: transform var(--motion-fast) var(--ease-out);
}

.slot-mode-toggle:checked {
  background: var(--accent);
}

.slot-mode-toggle:checked::before {
  transform: translateX(1.2rem);
}

.slot-mode-toggle:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
</style>
