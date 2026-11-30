import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import DaoIndexPage from './DaoIndexPage.vue'
import DaoTaskList from './DaoTaskList.vue'

vi.mock('../../router/index.js', () => ({ default: {}, clearCurrentUser: vi.fn() }))
vi.mock('./DaoDashboard.vue', () => ({ default: { render: () => null } }))
vi.mock('./DaoSqlList.vue', () => ({ default: { render: () => null } }))
vi.mock('./DaoErDiagram.vue', () => ({ default: { render: () => null } }))
vi.mock('./DaoTaskDetail.vue', () => ({ default: { render: () => null } }))
vi.mock('./widgets/DiiEnvSwitcher.vue', () => ({ default: { render: () => null } }))

const round = '20261125-2'
const week = '2026-11-23'
const hash = 'a'.repeat(64)
const item = {
  runId: 12, sourceVersion: 2, analysisRevision: 2, targetId: 120, currentSource: true,
  round, serviceName: '', abstractHash: hash, abstractSql: 'select name from accounts',
  maxTimeMs: 1900, execCount: 1, weekStart: week, environment: 'uat', skillVersion: 'v1',
  status: 'ANALYZED', recommendation: '检查索引', summary: '命中大范围扫描', evidence: '观测窗口 A',
  acceptance: '复核执行计划', weeklyNote: '本周核实执行计划',
}
const old = { ...item, runId: 11, analysisRevision: 1, currentSource: false, sourceVersion: 1, targetId: 110, weeklyNote: '旧周报' }
const pending = { ...item, targetId: 121, status: 'PENDING', serviceName: 'loan', abstractHash: 'b'.repeat(64), weeklyNote: null }
const requests = []
let wrapper, conflict, noRun, rejectReport
function reply(data, status = 200, message = '') {
  return Promise.resolve({ ok: status === 200, status, json: async () => ({ code: status, message, data }) })
}
function serve(path) {
  const url = new URL(path, 'http://fixture.invalid')
  requests.push(url)
  const q = url.searchParams
  if (url.pathname.endsWith('/slow-sql/rounds')) return reply(['20261120', round])
  if (url.pathname.endsWith('/ai/report')) {
    if (rejectReport) return reply(null, 500, '查询失败')
    const target = q.get('runId') === '11' ? old : item
    const rows = noRun ? [] : q.has('abstractHash') || target === old ? [target] : [target, pending]
    return reply({
      weekStart: q.get('weekStart') || week, rounds: [round], versions: noRun ? [] : [item, old],
      total: rows.length, items: rows, summary: { analyzed: rows.length ? 1 : 0, pending: rows.length - 1 },
    })
  }
  if (url.pathname.endsWith('/slow-sql')) {
    if (conflict && q.has('expectedSourceVersion')) return reply(null, 409, '来源版本不符')
    const row = { id: 1, abstract_sql: item.abstractSql, service_name: '', abstract_hash: hash, round, exec_count: 1, low_frequency: true }
    return reply({ total: 1, items: [row], sourceVersion: 2 })
  }
  if (url.pathname.endsWith('/auth/me')) return reply({ username: 'reader' })
  if (url.pathname.includes('approvers')) return reply({ l1Approvers: [], l2Approvers: [] })
  if (url.pathname.endsWith('/batch-tasks')) return reply({ total: 0, items: [] })
  return reply([])
}
function mountPage(page = 'dii-sqls') {
  wrapper = mount(defineComponent({
    components: { DaoIndexPage },
    setup: () => ({ page: ref(page) }),
    template: '<DaoIndexPage :current-page="page" @navigate-page="page = $event" />',
  }))
  return flushPromises()
}
function visibleButton(label) {
  const button = wrapper.findAll('button').find(b => b.isVisible() && b.text() === label)
  expect(button, label).toBeDefined()
  return button
}
function lastQuery(suffix) { return requests.filter(url => url.pathname.endsWith(suffix)).at(-1)?.searchParams }

beforeEach(() => {
  requests.length = 0
  conflict = noRun = rejectReport = false
  vi.stubGlobal('fetch', vi.fn(serve))
})
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })

describe('慢 SQL 轮次、周报和台账', () => {
  it('默认按轮次倒序取首项、读取最新版本，并展示尚待回传目标', async () => {
    await mountPage()
    expect(lastQuery('/ai/report').get('round')).toBe(round)
    expect(lastQuery('/ai/report').has('weekStart')).toBe(false)
    expect(lastQuery('/ai/report').has('runId')).toBe(false)
    expect(wrapper.get('.report tbody').text()).toContain('检查索引')
    expect(wrapper.get('.report tbody').text()).toContain('等待 Agent 上传本条分析结果')
  })
  it('管理周报按周一查询，选择旧版本时显示旧快照且不能回查新台账', async () => {
    await mountPage()
    await visibleButton('管理周报').trigger('click')
    await flushPromises()
    expect(lastQuery('/ai/report').get('weekStart')).toBe(week)
    expect(lastQuery('/ai/report').has('round')).toBe(false)
    await wrapper.get('input[type=date]').setValue('2026-11-27')
    await flushPromises()
    expect(lastQuery('/ai/report').get('weekStart')).toBe(week)
    expect(wrapper.get('input[type=date]').element.value).toBe(week)
    await wrapper.get('.report select').setValue(round)
    await flushPromises()
    await wrapper.findAll('.report select')[1].setValue('11')
    await flushPromises()
    expect(lastQuery('/ai/report').get('runId')).toBe('11')
    expect(wrapper.get('.report').text()).toContain('旧周报')
    expect(wrapper.get('.report').text()).toContain('旧输入快照')
    expect(wrapper.get('.report tbody').findAll('button').some(b => b.text() === '查看对应台账')).toBe(false)
  })
  it('从周报按业务键和输入版本查低频行，保留空服务名，并返回同一修订的周报', async () => {
    await mountPage()
    await visibleButton('管理周报').trigger('click')
    await flushPromises()
    await visibleButton('查看对应台账').trigger('click')
    await flushPromises()
    expect(Object.fromEntries(lastQuery('/slow-sql'))).toEqual({ round, abstractHash: hash, serviceName: '', expectedSourceVersion: '2' })
    expect(wrapper.get('.slow-wrap').text()).toContain('低频 · 单条定位可见')
    expect(wrapper.get('.slow-wrap').text()).toContain('只读定位')
    await visibleButton('返回分析版本 #12').trigger('click')
    await flushPromises()
    expect(Object.fromEntries(lastQuery('/ai/report'))).toMatchObject({ round, weekStart: week, serviceName: '', abstractHash: hash, runId: '12' })
    expect(wrapper.get('.report tbody').text()).toContain(item.weeklyNote)
  })
  it('读台账时发生重导无法混入新值，退出定位恢复普通列表', async () => {
    await mountPage()
    conflict = true
    await visibleButton('查看对应台账').trigger('click')
    await flushPromises()
    expect(wrapper.get('.slow-wrap').text()).toContain('当前台账与所选分析版本不同')
    expect(wrapper.get('.slow-wrap').find('tbody').exists()).toBe(false)
    await visibleButton('退出单条定位').trigger('click')
    await flushPromises()
    expect(lastQuery('/slow-sql').has('expectedSourceVersion')).toBe(false)
  })
  it('从台账精确定位空服务名，区分无分析和接口错误', async () => {
    await mountPage('dii-slow-sql')
    noRun = true
    await visibleButton('查看 AI 建议').trigger('click')
    await flushPromises()
    expect(Object.fromEntries(lastQuery('/ai/report'))).toMatchObject({ round, abstractHash: hash, serviceName: '' })
    expect(wrapper.get('.report').text()).toContain('slow-sql-round-report')
    rejectReport = true
    await visibleButton('刷新').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('查询失败')
  })
  it('历史巡检保留查询且不出现批量触发按钮', async () => {
    await mountPage('dii-tasks')
    expect(wrapper.getComponent(DaoTaskList).text()).toContain('历史巡检任务')
    expect(wrapper.getComponent(DaoTaskList).findAll('button').some(b => b.text().includes('触发任务'))).toBe(false)
    expect(requests.some(url => url.pathname.endsWith('/batch-analyze'))).toBe(false)
  })
})
