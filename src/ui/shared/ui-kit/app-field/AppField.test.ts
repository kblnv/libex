import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import AppField from './AppField.vue'

describe('AppField', () => {
  it('renders a label with label, slot and hint', () => {
    const wrapper = mount(AppField, {
      props: { label: 'Name', hint: 'Required' },
      slots: { default: () => h('input') },
    })

    expect(wrapper.element.tagName).toBe('LABEL')
    expect(wrapper.classes()).toEqual(['field'])
    expect(wrapper.find('.field-label').text()).toBe('Name')
    expect(wrapper.find('.field-hint').text()).toBe('Required')
    expect(wrapper.find('input').exists()).toBe(true)
  })

  it('renders a div wrapper when as is div', () => {
    const wrapper = mount(AppField, { props: { as: 'div' } })

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.classes()).toEqual(['field'])
  })
})
