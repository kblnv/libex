import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppButton from './AppButton.vue'

describe('AppButton', () => {
  it('renders slot content in a button', () => {
    const wrapper = mount(AppButton, { slots: { default: 'Save' } })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.text()).toBe('Save')
  })

  it('defaults to the primary variant', () => {
    const wrapper = mount(AppButton)

    expect(wrapper.classes()).toEqual(['button', 'button-primary'])
    expect(wrapper.attributes('type')).toBe('button')
  })

  it('applies the danger variant class', () => {
    const wrapper = mount(AppButton, { props: { variant: 'danger' } })

    expect(wrapper.classes()).toContain('button-danger')
  })

  it('applies the text variant class', () => {
    const wrapper = mount(AppButton, { props: { variant: 'text' } })

    expect(wrapper.classes()).toContain('button-text')
  })

  it('renders a router link when to is provided', () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div />' } }],
    })
    const wrapper = mount(AppButton, {
      props: { to: '/' },
      global: { plugins: [router] },
    })

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/')
  })
})
