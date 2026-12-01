import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ChainImpactSidebar from './ChainImpactSidebar.vue'

describe('ChainImpactSidebar', () => {
  it('starts with only the current page section expanded', () => {
    const wrapper = mount(ChainImpactSidebar, { props: {
      domains: [],
      activeDomainId: '',
      systemStats: { status: 'normal', statusText: '系统运行正常' },
      totalTransactions: 0,
      impactStats: {},
      currentPage: 'replay-issues',
      impactMode: 'table',
    } })

    const submenus = wrapper.findAll('.cis-block-sub')
    expect(submenus).toHaveLength(6)
    expect(submenus.map((submenu) => !submenu.attributes('style')?.includes('display: none'))).toEqual([
      false, false, false, true, false, false,
    ])
  })

  it('expands the section when the current page changes externally', async () => {
    const wrapper = mount(ChainImpactSidebar, { props: {
      domains: [],
      activeDomainId: '',
      systemStats: { status: 'normal', statusText: '系统运行正常' },
      totalTransactions: 0,
      impactStats: {},
      currentPage: 'replay-issues',
      impactMode: 'table',
    } })

    await wrapper.setProps({ currentPage: 'code-dashboard' })

    const submenus = wrapper.findAll('.cis-block-sub')
    expect(submenus.at(4).attributes('style')?.includes('display: none') ?? false).toBe(false)
  })

  it('emits replay page selection from a SQL-peer first-level menu', async () => {
    const wrapper = mount(ChainImpactSidebar, { props: {
      domains: [],
      activeDomainId: '',
      systemStats: { status: 'normal', statusText: '系统运行正常' },
      totalTransactions: 0,
      impactStats: {},
      currentPage: 'chain',
      impactMode: 'table',
    } })

    await wrapper.get('[data-testid="replay-section-toggle"]').trigger('click')
    await wrapper.get('[data-testid="replay-issues-menu"]').trigger('click')

    expect(wrapper.emitted('selectReplayPage')).toEqual([['replay-issues']])
  })

  it('places database comparison registration immediately after replay issues', async () => {
    const wrapper = mount(ChainImpactSidebar, { props: {
      domains: [],
      activeDomainId: '',
      systemStats: { status: 'normal', statusText: '系统运行正常' },
      totalTransactions: 0,
      impactStats: {},
      currentPage: 'replay-issues',
      impactMode: 'table',
    } })

    const replayItems = wrapper.findAll('[data-testid^="replay-"]')
      .filter((item) => item.attributes('data-testid') !== 'replay-section-toggle')
    expect(replayItems.map((item) => item.text())).toEqual([
      expect.stringContaining('全量交易人员清单'),
      expect.stringContaining('数据库表人员清单'),
      expect.stringContaining('忽略清单'),
      expect.stringContaining('回放问题清单'),
      expect.stringContaining('回放数据库比对字段登记'),
      expect.stringContaining('回放数据库问题清单'),
    ])

    await wrapper.get('[data-testid="replay-database-comparison-fields-menu"]').trigger('click')
    expect(wrapper.emitted('selectReplayPage')?.at(-1)).toEqual(['replay-database-comparison-fields'])
  })

  it('adds a peer feature-demo section below code submissions and selects the embedded demo', async () => {
    const wrapper = mount(ChainImpactSidebar, { props: { domains: [], currentPage: 'chain' } })
    const headings = wrapper.findAll('.cis-section-hd').map(item => item.text())
    expect(headings.slice(-2)).toEqual(['代码提交', '功能演示'])
    const toggle = wrapper.get('[data-testid="demo-section-toggle"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await wrapper.get('[data-testid="demo-database-comparison-menu"]').trigger('click')
    expect(wrapper.emitted('selectDemoPage')).toEqual([['demo-database-comparison']])
  })

  it('opens and highlights the demo section for a direct or external page selection', async () => {
    const wrapper = mount(ChainImpactSidebar, { props: { domains: [], currentPage: 'chain' } })
    await wrapper.setProps({ currentPage: 'demo-database-comparison' })
    expect(wrapper.get('[data-testid="demo-section-toggle"]').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('[data-testid="demo-database-comparison-menu"]').classes()).toContain('active')
    expect(wrapper.get('[data-testid="demo-database-comparison-menu"]').isVisible()).toBe(true)
  })
})
