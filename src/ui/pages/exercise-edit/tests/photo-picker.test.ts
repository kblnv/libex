import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { compressImage } from '@/domain/data'
import PhotoPicker from '@/ui/pages/exercise-edit/components/photo-picker.vue'

vi.mock('@/domain/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/domain/data')>()
  return {
    ...actual,
    compressImage: vi.fn(async () => new Blob(['compressed'], { type: 'image/jpeg' })),
  }
})

describe('PhotoPicker', () => {
  it('compresses the selected file and emits the result through select', async () => {
    const wrapper = mount(PhotoPicker)
    const input = wrapper.find('input[type="file"]')
    const file = new File(['raw'], 'photo.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })

    await input.trigger('change')
    await flushPromises()

    expect(vi.mocked(compressImage)).toHaveBeenCalledWith(file)
    expect(wrapper.emitted('select')?.[0]?.[0]).toBeInstanceOf(Blob)
  })
})
