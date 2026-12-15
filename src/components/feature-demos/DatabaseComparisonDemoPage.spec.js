import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import DatabaseComparisonDemoPage from './DatabaseComparisonDemoPage.vue'

enableAutoUnmount(afterEach)

const loadDocument = async (wrapper, isReport, demo = 'database-comparison') => {
  const frame = wrapper.get('[data-testid="demo-frame"]')
  const content = document.implementation.createHTMLDocument('演示')
  if (isReport) {
    content.body.dataset.guideImages = 'real-frontend'
    if (demo) content.body.dataset.axonDemo = demo
  }
  Object.defineProperty(frame.element, 'contentDocument', { configurable: true, value: content })
  await frame.trigger('load')
  return frame
}

describe('DatabaseComparisonDemoPage', () => {
  it('embeds the packaged report in the content region and finishes loading only for the report document', async () => {
    const wrapper = mount(DatabaseComparisonDemoPage)

    const frame = wrapper.get('[data-testid="demo-frame"]')
    // A separate document request can be rejected by intranet authentication or frame headers.
    expect(frame.attributes('src')).toBeUndefined()
    const html = frame.attributes('srcdoc') || ''
    expect(html.includes('data-embedded="true"')).toBe(true)
    expect(html.includes('<base href="about:srcdoc">')).toBe(true)
    expect(html.includes('data-axon-demo="database-comparison"')).toBe(true)
    expect(html.includes('data-guide-images="real-frontend"')).toBe(true)
    expect(html.includes('data:image/png;base64,')).toBe(true)
    expect(html).toContain('为目标库单独设置 SQL')
    expect(html).toContain('两条 SQL 都在 BASE 母库校验')
    const guide = new DOMParser().parseFromString(html, 'text/html')
    const example = guide.querySelector('#custom-sql details pre')?.textContent
    const instructions = guide.querySelector('#custom-sql')?.textContent
    expect(instructions).toContain('同一张主表')
    expect(instructions).toContain('多组时手动选择')
    expect(instructions).toContain('MAX(period) AS period')
    expect(instructions).toContain('EXPLAIN')
    expect(instructions).toContain('a.amount + COALESCE(g.delta, 0) AS amount')
    expect(instructions).toContain('GROUP BY d.account_id')
    expect(instructions).toContain("INTERVAL '90 days'")
    expect(instructions).toContain("INTERVAL '91 days'")
    expect(instructions).toContain('最多返回一行')
    expect(instructions).not.toContain('结果列只能引用主表字段')
    expect(example).toMatch(/^SELECT a\.id, a\.account_no, a\.amount, a\.currency\s+FROM account a\s+JOIN branch b/)
    expect(example).toMatch(/WHERE EXISTS \(\s*SELECT 1\s+FROM account_tag t\s+JOIN tag_rule r/)
    expect(wrapper.get('[data-testid="demo-frame"]').attributes('title')).toBe('数据库比对功能演示')
    expect(wrapper.get('[role="status"]').text()).toContain('加载')
    await loadDocument(wrapper, true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="demo-frame"]').attributes('aria-hidden')).toBe('false')
  })

  it('shows an actionable failure instead of treating an SPA fallback as the report, and retries in place', async () => {
    const wrapper = mount(DatabaseComparisonDemoPage)
    const firstFrame = await loadDocument(wrapper, false)

    expect(wrapper.get('[role="alert"]').text()).toContain('未能加载')
    expect(wrapper.get('[data-testid="demo-frame"]').attributes('aria-hidden')).toBe('true')
    await wrapper.get('[data-testid="demo-retry"]').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toContain('加载')
    expect(wrapper.get('[data-testid="demo-frame"]').element).not.toBe(firstFrame.element)
    expect(wrapper.get('[data-testid="demo-frame"]').attributes('src')).toBeUndefined()
    expect((wrapper.get('[data-testid="demo-frame"]').attributes('srcdoc') || '').includes('data-embedded="true"')).toBe(true)
    await loadDocument(wrapper, true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it.each(['other-demo', ''])('rejects a different report even if it uses real frontend screenshots (%s)', async demo => {
    const wrapper = mount(DatabaseComparisonDemoPage)
    await loadDocument(wrapper, true, demo)
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="demo-frame"]').attributes('aria-hidden')).toBe('true')
  })

  it('handles a network failure and ignores an obsolete frame load after retry', async () => {
    const wrapper = mount(DatabaseComparisonDemoPage)
    const oldFrame = wrapper.get('[data-testid="demo-frame"]')
    await oldFrame.trigger('error')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)

    await wrapper.get('[data-testid="demo-retry"]').trigger('click')
    await oldFrame.trigger('load')
    expect(wrapper.get('[role="status"]').text()).toContain('加载')
    await loadDocument(wrapper, true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('opens the application navigation through the mobile page control', async () => {
    const wrapper = mount(DatabaseComparisonDemoPage)
    await wrapper.get('[data-testid="demo-navigation-toggle"]').trigger('click')
    expect(wrapper.emitted('toggleNavigation')).toEqual([[]])
  })
})
