<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  DialogBackdrop,
  DialogCloseTrigger,
  DialogContent,
  DialogDescription,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
} from '@ark-ui/vue'
import { downloadExport, downloadMdExport, ImportError, parseSnapshot } from '@/domain/data'
import type { Snapshot } from '@/domain/data'
import {
  assignmentsStore,
  executionsStore,
  exercisesStore,
  loadAll,
  timerStore,
  useCases,
  workoutsStore,
} from '@/ui/store'
import { mdWords, t } from '@/ui/shared/i18n'

const { importData, resetAll } = useCases.data

const busy = ref(false)
const error = ref('')
const replaced = ref('')
const resetDone = ref(false)
const confirmOpen = ref(false)

const usage = ref('')

onMounted(async () => {
  const estimate = await navigator.storage?.estimate?.()
  if (estimate?.usage === undefined) return
  const mb = estimate.usage / (1024 * 1024)
  usage.value = t('data.usage', { n: mb >= 10 ? Math.round(mb) : mb.toFixed(1) })
})

const importOpen = ref(false)
const pendingImport = ref<{ bytes: Uint8Array; snapshot: Snapshot } | null>(null)

const exportOpen = ref(false)

async function runExport(kind: 'zip' | 'md') {
  exportOpen.value = false
  busy.value = true
  error.value = ''
  replaced.value = ''
  resetDone.value = false
  try {
    const snapshot = {
      exercises: exercisesStore.get(),
      workouts: workoutsStore.get(),
      assignments: assignmentsStore.get(),
      executions: executionsStore.get(),
    }
    if (kind === 'zip') await downloadExport(snapshot)
    else await downloadMdExport(snapshot, mdWords())
  } catch {
    error.value = t('data.exportFailed')
  } finally {
    busy.value = false
  }
}

async function onImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  error.value = ''
  replaced.value = ''
  resetDone.value = false
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    pendingImport.value = { bytes, snapshot: await parseSnapshot(bytes) }
    importOpen.value = true
  } catch (e) {
    error.value = e instanceof ImportError ? e.message : t('data.importFailed')
  }
}

async function confirmImport() {
  importOpen.value = false
  const pending = pendingImport.value
  pendingImport.value = null
  if (!pending) return

  busy.value = true
  error.value = ''
  replaced.value = ''
  resetDone.value = false
  try {
    await importData(pending.bytes)
    await loadAll()
    replaced.value = t('data.imported', {
      exercises: exercisesStore.get().length,
      workouts: workoutsStore.get().length,
      executions: executionsStore.get().length,
    })
  } catch {
    error.value = t('data.importFailed')
  } finally {
    busy.value = false
  }
}

async function confirmReset() {
  confirmOpen.value = false
  busy.value = true
  error.value = ''
  replaced.value = ''
  try {
    await resetAll()
    exercisesStore.set([])
    workoutsStore.set([])
    assignmentsStore.set([])
    executionsStore.set([])
    timerStore.set(null)
    resetDone.value = true
  } catch {
    error.value = t('data.resetFailed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="home-section data-section">
    <h2 class="home-section-title">{{ t('data.title') }}</h2>
    <p v-if="usage" class="data-usage">{{ usage }}</p>
    <div class="data-actions">
      <button type="button" class="button button-secondary data-export" :disabled="busy" @click="exportOpen = true">
        {{ t('data.export') }}
      </button>
      <label class="button button-secondary data-import">
        {{ t('data.import') }}
        <input
          class="sr-only"
          type="file"
          accept=".zip,application/zip"
          :disabled="busy"
          @change="onImport"
        />
      </label>
    </div>
    <div class="data-reset-zone">
      <p class="data-reset-hint">{{ t('data.resetHint') }}</p>
      <button type="button" class="button button-danger data-reset" :disabled="busy" @click="confirmOpen = true">
        {{ t('data.reset') }}
      </button>
    </div>
    <p v-if="error" class="error data-error">{{ error }}</p>
    <p v-if="replaced" class="data-replaced">{{ replaced }}</p>
    <p v-if="resetDone" class="data-replaced">{{ t('data.resetDone') }}</p>
  </section>

  <DialogRoot v-model:open="exportOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('data.export') }}</DialogTitle>
        <div class="export-options">
          <button type="button" class="button button-secondary export-option export-option-zip" @click="runExport('zip')">
            <p class="export-option-title">{{ t('data.exportZipTitle') }}</p>
            <p class="export-option-hint">{{ t('data.exportZipHint') }}</p>
          </button>
          <button type="button" class="button button-secondary export-option export-option-md" @click="runExport('md')">
            <p class="export-option-title">{{ t('data.exportMdTitle') }}</p>
            <p class="export-option-hint">{{ t('data.exportMdHint') }}</p>
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>

  <DialogRoot v-model:open="confirmOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('data.reset') }}</DialogTitle>
        <DialogDescription>{{ t('data.resetHint') }}</DialogDescription>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmReset">
            {{ t('data.reset') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>

  <DialogRoot v-model:open="importOpen" lazy-mount unmount-on-exit>
    <DialogBackdrop class="dialog-backdrop" />
    <DialogPositioner class="dialog-positioner">
      <DialogContent class="dialog-content">
        <DialogTitle>{{ t('data.importConfirm') }}</DialogTitle>
        <DialogDescription>{{ t('data.importConfirmHint') }}</DialogDescription>
        <p v-if="pendingImport" class="data-import-counts">
          {{
            t('data.importCounts', {
              exercises: pendingImport.snapshot.exercises.length,
              workouts: pendingImport.snapshot.workouts.length,
              executions: pendingImport.snapshot.executions.length,
            })
          }}
        </p>
        <div class="dialog-actions">
          <DialogCloseTrigger class="button button-secondary">{{ t('assign.cancel') }}</DialogCloseTrigger>
          <button type="button" class="button button-danger" @click="confirmImport">
            {{ t('data.import') }}
          </button>
        </div>
      </DialogContent>
    </DialogPositioner>
  </DialogRoot>
</template>

<style scoped>
.home-section {
  padding-bottom: 1.25rem;

  animation: rise-in var(--motion-base) var(--ease-out);
}

.home-section-title {
  margin: 0 1.25rem;
  padding: 1.4rem 0 0.55rem;
  border-bottom: 1px solid var(--rule);
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.data-usage {
  margin: 0.7rem 1.25rem 0;
  color: var(--muted);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

.data-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.7rem 1.25rem 0;
}

.data-section .error,
.data-replaced {
  margin: 0.75rem 1.25rem 0;
}

.data-replaced {
  color: var(--accent-text);
  font-weight: 600;
}

.data-reset-zone {
  margin: 0.9rem 1.25rem 0;
  padding-top: 0.9rem;
  border-top: 1px solid var(--rule);
}

.data-reset-hint {
  margin: 0 0 0.7rem;
  color: var(--muted);
  font-size: 0.85rem;
}

.data-import-counts {
  font-variant-numeric: tabular-nums;
}

.export-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.9rem;
}

.export-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
  width: 100%;
}

.export-option p {
  margin: 0;
  text-align: left;
}

.export-option-hint {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 400;
}
</style>
