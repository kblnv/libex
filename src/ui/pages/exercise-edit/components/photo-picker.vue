<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { compressImage } from '@/domain/data'
import { t } from '@/ui/shared/i18n'

const props = defineProps<{ link?: string; blob?: Blob }>()
const emit = defineEmits<{ select: [Blob] }>()

const busy = ref(false)
const error = ref('')
const blobUrl = ref<string>()

watch(
  () => props.blob,
  (blob) => {
    if (blobUrl.value) URL.revokeObjectURL(blobUrl.value)
    blobUrl.value = blob ? URL.createObjectURL(blob) : undefined
  },
  { immediate: true },
)

onUnmounted(() => {
  if (blobUrl.value) URL.revokeObjectURL(blobUrl.value)
})

const src = computed(() => (props.blob ? blobUrl.value : props.link) || undefined)

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  busy.value = true
  error.value = ''
  try {
    emit('select', await compressImage(file))
  } catch {
    error.value = t('photo.failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="photo-picker">
    <img v-if="src" :src="src" :alt="t('photo.previewAlt')" class="photo-picker-preview" />
    <div class="photo-picker-actions">
      <label class="button button-secondary">
        {{ src ? t('photo.replace') : t('photo.pick') }}
        <input
          class="sr-only"
          type="file"
          name="photo-file"
          accept="image/*"
          :disabled="busy"
          @change="onFileChange"
        />
      </label>
      <span v-if="busy" class="field-hint">{{ t('photo.processing') }}</span>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.photo-picker {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.photo-picker-preview {
  max-width: 100%;
  max-height: 240px;
  object-fit: contain;
}

.photo-picker-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
</style>
