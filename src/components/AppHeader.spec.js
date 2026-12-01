import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AppHeader from './AppHeader.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../router/index.js', () => ({ clearCurrentUser: vi.fn() }))
vi.mock('../api/auth.js', () => ({ getCurrentUser: vi.fn().mockResolvedValue({ username: 'demo' }), logout: vi.fn() }))
vi.mock('../api/daoIndex.js', () => ({ getWhitelistTodoCount: vi.fn().mockResolvedValue({ total: 0 }) }))
enableAutoUnmount(afterEach)

describe('AppHeader mobile navigation entry', () => {
  it('offers a navigation entry only when the current page needs it', async () => {
    const wrapper = mount(AppHeader, { props: { showNavigationToggle: true } })
    await flushPromises()
    await wrapper.get('[data-testid="app-mobile-navigation-toggle"]').trigger('click')
    expect(wrapper.emitted('toggleNavigation')).toEqual([[]])
    await wrapper.setProps({ showNavigationToggle: false })
    expect(wrapper.find('[data-testid="app-mobile-navigation-toggle"]').exists()).toBe(false)
  })
})
