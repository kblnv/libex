import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import AppEmptyState from './AppEmptyState.vue'

describe('AppEmptyState', () => {
  it('renders slot content inside the empty-state wrapper', () => {
    const wrapper = mount(AppEmptyState, {
      slots: { default: () => h('p', 'Nothing here') },
    })

    expect(wrapper.classes()).toEqual(['empty-state'])
    expect(wrapper.find('p').text()).toBe('Nothing here')
  })
})
