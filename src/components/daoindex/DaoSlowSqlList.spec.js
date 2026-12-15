import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DaoSlowSqlList from './DaoSlowSqlList.vue'
import {
  importSlowSql, listSlowSql, listSlowSqlDomains, listSlowSqlBizTypes, listSlowSqlRounds, getWhitelistApprovers,
  markSlowSqlOptimized, revokeSlowSqlOptimized,
} from '../../api/daoIndex.js'

vi.mock('../../api/daoIndex.js', async importOriginal => ({
  ...await importOriginal(),
  importSlowSql: vi.fn(),
  listSlowSql: vi.fn(),
  listSlowSqlDomains: vi.fn(),
  listSlowSqlBizTypes: vi.fn(),
  listSlowSqlRounds: vi.fn(),
  getWhitelistApprovers: vi.fn(),
  markSlowSqlOptimized: vi.fn(),
  revokeSlowSqlOptimized: vi.fn(),
}))
vi.mock('../../api/auth.js', () => ({ getCurrentUser: vi.fn().mockResolvedValue({ username: 'editor' }) }))

const importStats = {
  round: '20261101-20261107', rawRows: 7, aggregatedRows: 3,
  repeatHit: 1, skipped: 2, filtered: 1, overwritten: 4, reappearedHit: 1,
}

async function prepareImport(wrapper) {
  await flushPromises()
  await wrapper.findAll('.slow-tb-right button').find(button => button.text() === '导入 Excel/CSV').trigger('click')
  const fileInput = wrapper.get('.slow-modal input[type="file"]')
  Object.defineProperty(fileInput.element, 'files', { value: [new File(['fixture'], 'slow-sql.csv')], configurable: true })
  await fileInput.trigger('change')
  await wrapper.get('.slow-modal input[placeholder^="轮次"]').setValue('20261101-20261107')
}

describe('DaoSlowSqlList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    importSlowSql.mockReset().mockResolvedValue(importStats)
    listSlowSql.mockResolvedValue({ items: [], total: 0 })
    listSlowSqlDomains.mockResolvedValue([])
    listSlowSqlBizTypes.mockResolvedValue([])
    listSlowSqlRounds.mockResolvedValue([])
    getWhitelistApprovers.mockResolvedValue({ l1Approvers: [], l2Approvers: [] })
  })

  const bx = 'bx1201-bx1208'
  const uat = 'uat1116～uat1119'
  const row = { id: 1, service_name: 'svc', abstract_hash: 'a'.repeat(64), abstract_sql: 'select 1' }
  async function showRounds(status = {}) {
    listSlowSqlRounds.mockResolvedValue(['BX1210', 'Uat1120', '20261212', bx, '复测', uat])
    listSlowSql.mockImplementation(async ({ round }) => ({ items: [{ ...row, ...status, round }], total: 1 }))
    const wrapper = mount(DaoSlowSqlList)
    await flushPromises()
    return wrapper
  }

  async function selectRound(wrapper, round) {
    await wrapper.get('.slow-toolbar select').setValue(round)
    await flushPromises()
  }

  it('defaults to the last import and enables optimization on the last import of each prefix', async () => {
    const wrapper = await showRounds()
    try {
      expect(wrapper.get('.slow-toolbar select').element.value).toBe(uat)
      expect(wrapper.get('.slow-act-btn').text()).toBe('去优化')
      for (const round of [bx, '复测']) {
        await selectRound(wrapper, round)
        expect(wrapper.get('.slow-act-btn').text()).toBe('去优化')
      }
      for (const round of ['BX1210', 'Uat1120', '20261212']) {
        await selectRound(wrapper, round)
        expect(wrapper.get('.slow-act-btn').text()).toBe('申请白名单')
        expect(wrapper.find('.act-more').exists()).toBe(false)
      }
    } finally { wrapper.unmount() }
  })

  it('marks the row opened for optimization even when the selected round changes', async () => {
    const wrapper = await showRounds({ optimize_status: 'REGRESSED' })
    try {
      await wrapper.get('.slow-act-btn').trigger('click')
      await wrapper.get('.slow-modal textarea').setValue('补充索引')
      await selectRound(wrapper, bx)
      await wrapper.get('.slow-modal-foot button.primary').trigger('click')
      await flushPromises()
      expect(markSlowSqlOptimized).toHaveBeenCalledWith({
        serviceName: 'svc', abstractHash: row.abstract_hash, round: uat, note: '补充索引',
      })
    } finally { wrapper.unmount() }
  })

  it('offers edit and revoke only on the latest import for the same prefix', async () => {
    const wrapper = await showRounds({ optimize_status: 'OPTIMIZED', optimized_round: uat })
    vi.stubGlobal('confirm', () => true)
    try {
      await selectRound(wrapper, 'BX1210')
      expect(wrapper.get('.act-wrap').text()).toBe('')
      await selectRound(wrapper, bx)
      expect(wrapper.get('.slow-act-btn').text()).toBe('编辑优化')
      await wrapper.get('.act-more').trigger('click')
      expect(wrapper.get('.act-menu-item').text()).toBe('撤销优化')
      await wrapper.get('.act-menu-item').trigger('click')
      await flushPromises()
      expect(revokeSlowSqlOptimized).toHaveBeenCalledWith({
        serviceName: 'svc', abstractHash: row.abstract_hash, round: bx,
      })
    } finally { vi.unstubAllGlobals(); wrapper.unmount() }
  })

  it('keeps whitelist actions and read-only report targeting on a prefix latest round', async () => {
    const wrapper = await showRounds({ whitelist_status: 'APPROVED' })
    try {
      await selectRound(wrapper, bx)
      expect(wrapper.get('.slow-act-btn').text()).toBe('查看详情')
      expect(wrapper.find('.act-more').exists()).toBe(false)
      await wrapper.setProps({ filter: { target: { round: bx, serviceName: 'svc', abstractHash: row.abstract_hash } } })
      await flushPromises()
      expect(wrapper.get('tbody').text()).toContain('只读定位')
      expect(wrapper.find('.act-wrap').exists()).toBe(false)
    } finally { wrapper.unmount() }
  })

  it.each([
    [true, '使用sssCount累计执行次数'],
    [false, '按每行1次累计执行次数'],
    [undefined, '按每行1次累计执行次数'],
  ])('explains the counting mode for preAggregated=%s while retaining import statistics', async (preAggregated, countingMode) => {
    importSlowSql.mockResolvedValue({ ...importStats, preAggregated })
    const wrapper = mount(DaoSlowSqlList)
    try {
      await prepareImport(wrapper)
      await wrapper.get('.slow-modal-foot button.primary').trigger('click')
      await flushPromises()
      const message = wrapper.get('.slow-modal').findAll('p.slow-hint').at(-1).text()
      expect(message).toContain(countingMode)
      expect(message).toContain('有效输入 7 行')
      expect(message).toContain('聚合 3 类')
      expect(message).toContain('1 条曾在历史轮次出现')
      expect(message).toContain('跳过 2')
      expect(message).toContain('采集过滤名单排除 1 行')
      expect(message).toContain('覆盖旧轮 4 条')
      expect(message).toContain('本批次 1 条优化未生效')
      expect(wrapper.get('.slow-modal-foot button.primary').text()).toBe('已导入')
      expect(wrapper.get('.slow-modal-foot button.primary').element.disabled).toBe(true)
    } finally { wrapper.unmount() }
  })
})
