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
const frequent = {
  ...item, targetId: 119, serviceName: 'customer', abstractHash: 'd'.repeat(64),
  abstractSql: 'select name from customers', execCount: 12, sqlKind: 'SELECT',
  tableNames: ['customers'], sourceKind: 'ODB', domain: '存款',
}
const pending = { ...item, targetId: 121, status: 'PENDING', serviceName: 'loan', abstractHash: 'b'.repeat(64), abstractSql: 'select amount from loans', execCount: 8, weeklyNote: null }
const observation = {
  observationId: 7, round, serviceName: '', abstractHash: hash, abstractSql: item.abstractSql,
  sourceLocation: 'account_query.xml', maxTimeMs: 2100, execCount: 1,
}
const frequentObservation = {
  ...observation, observationId: 8, serviceName: frequent.serviceName, abstractHash: frequent.abstractHash,
  abstractSql: frequent.abstractSql, execCount: frequent.execCount,
}
const requests = []
let wrapper, conflict, noRun, onlyOldRun, rejectReport
function reply(data, status = 200, message = '') {
  return Promise.resolve({ ok: status === 200, status, json: async () => ({ code: status, message, data }) })
}
function serve(path) {
  const url = new URL(path, 'http://fixture.invalid')
  requests.push(url)
  const q = url.searchParams
  if (url.pathname.endsWith('/slow-sql/rounds')) return reply(['20261120', round])
  if (url.pathname.endsWith('/ai/observations')) {
    let row = q.has('abstractHash') ? observation : frequentObservation
    if (q.get('round') !== round) row = {
      ...frequentObservation, round: q.get('round'), abstractHash: 'c'.repeat(64), abstractSql: 'select name from earlier_import',
    }
    return reply({ total: 1, items: [row], summary: { total: 1, execCount: row.execCount } })
  }
  if (url.pathname.endsWith('/ai/report')) {
    if (rejectReport) return reply(null, 500, '查询失败')
    const target = onlyOldRun || q.get('runId') === '11' ? old : item
    const versions = noRun ? [] : onlyOldRun ? [old] : [item, old]
    let rows = [target, frequent, pending]
    if (q.get('ledgerView') === 'true') rows = [frequent, pending]
    if (q.has('abstractHash') || target === old) rows = [target]
    if (noRun) rows = []
    return reply({
      weekStart: q.get('weekStart') || week, rounds: [round], versions,
      total: rows.length, items: rows, summary: {
        analyzed: rows.filter(row => row.status === 'ANALYZED').length,
        pending: rows.filter(row => row.status === 'PENDING').length,
        execCount: rows.reduce((sum, row) => sum + row.execCount, 0),
      },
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
  conflict = noRun = onlyOldRun = rejectReport = false
  vi.stubGlobal('fetch', vi.fn(serve))
})
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })

describe('慢 SQL 轮次、周报和台账', () => {
  it('默认读取最新轮次，已分析行显示建议，尚待回传行只显示采集信息', async () => {
    await mountPage()
    expect(lastQuery('/ai/report').get('round')).toBe(round)
    expect(lastQuery('/ai/report').get('ledgerView')).toBe('true')
    expect(lastQuery('/ai/report').has('weekStart')).toBe(false)
    expect(lastQuery('/ai/report').has('runId')).toBe(false)
    const cards = wrapper.get('.report ul.sql-cards').findAll('li.sql-card')
    expect(cards).toHaveLength(2)
    const [analyzedCard, pendingCard] = cards
    const heading = analyzedCard.get('.card-heading')
    expect(heading.get('.kind').text()).toBe('SELECT')
    expect(heading.get('.source-tag').text()).toBe('odb')
    expect(heading.get('.card-name').text()).toBe('customers')
    expect(heading.get('.domain').text()).toBe('存款')
    expect(analyzedCard.get('.status').text()).toContain('已分析')
    expect(analyzedCard.text()).toContain('检查索引')
    const sql = pendingCard.get('pre.sql-text')
    expect(sql.isVisible()).toBe(true)
    expect(sql.text()).toBe(pending.abstractSql)
    expect(sql.get('.sql-kw').text()).toBe('select')
    expect(pendingCard.text()).toContain(pending.serviceName)
    expect(pendingCard.text()).toContain('执行 8 次')
    expect(pendingCard.text()).not.toMatch(/等待 Agent|待回传|检查索引/)
  })
  it('从清单进入指定轮次，切换分析轮次再返回时清单跟随当前选择', async () => {
    noRun = true
    await mountPage('dii-slow-sql')
    await wrapper.get('.slow-wrap select').setValue('20261120')
    await visibleButton('本轮 AI 分析').trigger('click')
    await flushPromises()
    expect(lastQuery('/ai/observations').get('round')).toBe('20261120')
    await wrapper.get('.report select').setValue(round)
    await flushPromises()
    await visibleButton('返回慢 SQL 台账').trigger('click')
    await flushPromises()
    expect(wrapper.get('.slow-wrap select').element.value).toBe(round)
    expect(lastQuery('/slow-sql').get('round')).toBe(round)
  })
  it('管理周报按周一查询，选择旧版本时显示旧快照且不能回查新台账', async () => {
    await mountPage()
    await visibleButton('管理周报').trigger('click')
    await flushPromises()
    expect(lastQuery('/ai/report').get('weekStart')).toBe(week)
    expect(lastQuery('/ai/report').has('round')).toBe(false)
    expect(lastQuery('/ai/report').has('ledgerView')).toBe(false)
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
    expect(Object.fromEntries(lastQuery('/ai/report'))).toMatchObject({ round, abstractHash: hash, serviceName: '', ledgerView: 'true' })
    expect(Object.fromEntries(lastQuery('/ai/observations'))).toMatchObject({ round, abstractHash: hash, serviceName: '' })
    const card = wrapper.get('.report li.sql-card')
    expect(card.get('pre.sql-text').text()).toBe(observation.abstractSql)
    expect(card.text()).toContain('执行 1 次')
    expect(card.find('.status').exists()).toBe(false)
    expect(wrapper.get('.report').text()).not.toMatch(/未分析|slow-sql-round-report/)
    rejectReport = true
    await visibleButton('刷新').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('查询失败')
    const fallbackCard = wrapper.get('.report li.sql-card')
    expect(fallbackCard.get('pre.sql-text').text()).toBe(observation.abstractSql)
    expect(fallbackCard.find('.status').exists()).toBe(false)
    expect(fallbackCard.text()).not.toContain('分析状态未知')
  })
  it('重导后默认显示当前轮次的采集记录，显式选旧版本仍显示快照', async () => {
    onlyOldRun = true
    await mountPage()
    const currentCard = wrapper.get('.report li.sql-card')
    expect(currentCard.get('pre.sql-text').text()).toBe(frequentObservation.abstractSql)
    expect(currentCard.text()).not.toContain(item.recommendation)
    await wrapper.findAll('.report select')[1].setValue('11')
    await flushPromises()
    expect(lastQuery('/ai/report').get('runId')).toBe('11')
    expect(lastQuery('/ai/report').has('ledgerView')).toBe(false)
    const oldCard = wrapper.get('.report li.sql-card')
    expect(oldCard.get('pre.sql-text').text()).toBe(old.abstractSql)
    expect(oldCard.text()).toContain(old.recommendation)
    expect(oldCard.text()).not.toContain(observation.sourceLocation)
  })
  it('周报读取失败时不把当前轮次的采集行当成周报', async () => {
    await mountPage()
    rejectReport = true
    await visibleButton('管理周报').trigger('click')
    await flushPromises()
    expect(wrapper.get('.report [role=alert]').text()).toContain('查询失败')
    expect(wrapper.find('.report tbody').exists()).toBe(false)
  })
  it('切换轮次后忽略较晚返回的上一轮明细', async () => {
    noRun = true
    await mountPage()
    let release
    const delayed = new Promise(resolve => { release = resolve })
    vi.mocked(fetch).mockImplementation(path => {
      const url = new URL(path, 'http://fixture.invalid')
      const response = serve(path)
      if (url.pathname.endsWith('/ai/observations') && url.searchParams.get('round') === round) {
        return delayed.then(() => response)
      }
      return response
    })
    await visibleButton('刷新').trigger('click')
    await flushPromises()
    await wrapper.get('.report select').setValue('20261120')
    await flushPromises()
    expect(wrapper.get('.report pre.sql-text').text()).toBe('select name from earlier_import')
    release()
    await flushPromises()
    expect(wrapper.get('.report ul.sql-cards').text()).not.toContain(frequentObservation.abstractSql)
    expect(wrapper.get('.report pre.sql-text').text()).toBe('select name from earlier_import')
  })
  it('历史巡检保留查询且不出现批量触发按钮', async () => {
    await mountPage('dii-tasks')
    expect(wrapper.getComponent(DaoTaskList).text()).toContain('历史巡检任务')
    expect(wrapper.getComponent(DaoTaskList).findAll('button').some(b => b.text().includes('触发任务'))).toBe(false)
    expect(requests.some(url => url.pathname.endsWith('/batch-analyze'))).toBe(false)
  })
})
