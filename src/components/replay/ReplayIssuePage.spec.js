import { readImportBatch } from '../../utils/replayReleaseTime.js'
import { config, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ReplayIssuePage from './ReplayIssuePage.vue'
import { getReopenIssueCounts, getReopenPermissions } from '../../api/replayReopens.js'
vi.mock('../../api/replayReopens.js', () => ({ getReopenIssueCounts: vi.fn(), getReopenPermissions: vi.fn() }))
import {
  exportReplayIssues,
  getReplayIssueOptions,
  getReplayIssueHeaderFilterOptionCounts,
  getReplayIssueMailStatus,
  getReplayImportRounds,
  getReplayDailyReportBatches,
  getReplayIssueRoundTracking,
  getReplayIssueGroupSummaries,
  getReplayIssuePersonRankings,
  getReplayIssuePersonSchedule,
  getReplayIssueStats,
  getReplayCompletionDatePoints,
  getReplayCompletionDashboard,
  getReplayCompletionIssues,
  getReplayIssueReviewPermissions,
  getReplayIssuePlanDatePermissions,
  getReplayIssuePlanDateChanges,
  getReplayIssueDomainPermissions,
  getReplayIssueDomainTransfers,
  approveReplayIssue,
  getReplayWeeklyTask,
  replaceReplayWeeklyTask,
  downloadReplayDailyReport,
  regenerateReplayDailyReport,
  getReplayDailyReportMailConfig,
  getReplayReportAttachmentOptions,
  previewReplayReportMailBody,
  sendReplayDailyReportMail,
  getReplayWeeklyReportOptions,
  downloadReplayWeeklyReport,
  regenerateReplayWeeklyReport,
  getReplayWeeklyReportMailConfig,
  sendReplayWeeklyReportMail,
  importReplayIssues,
  listReplayIssues,
  searchReplayIssueUsers,
  sendReplayIssueMail,
  updateReplayIssue,
  updateReplayIssuePlannedCompletionDate,
  updateReplayIssueDomain,
} from '../../api/replayIssues.js'

vi.mock('../../api/replayIssues.js', () => ({
  exportReplayIssues: vi.fn(),
  getReplayIssueOptions: vi.fn(),
  getReplayIssueHeaderFilterOptionCounts: vi.fn(),
  getReplayIssueMailStatus: vi.fn(),
  getReplayImportRounds: vi.fn(),
  getReplayDailyReportBatches: vi.fn(),
  getReplayIssueRoundTracking: vi.fn(),
  getReplayIssueGroupSummaries: vi.fn(),
  getReplayIssuePersonRankings: vi.fn(),
  getReplayIssuePersonSchedule: vi.fn(),
  getReplayIssueStats: vi.fn(),
  getReplayCompletionDatePoints: vi.fn(),
  getReplayCompletionDashboard: vi.fn(),
  getReplayCompletionIssues: vi.fn(),
  getReplayIssueReviewPermissions: vi.fn(),
  getReplayIssuePlanDatePermissions: vi.fn(),
  getReplayIssuePlanDateChanges: vi.fn(),
  getReplayIssueDomainPermissions: vi.fn(),
  getReplayIssueDomainTransfers: vi.fn(),
  approveReplayIssue: vi.fn(),
  getReplayWeeklyTask: vi.fn(),
  replaceReplayWeeklyTask: vi.fn(),
  downloadReplayDailyReport: vi.fn(),
  regenerateReplayDailyReport: vi.fn(),
  getReplayDailyReportMailConfig: vi.fn(),
  getReplayReportAttachmentOptions: vi.fn(),
  previewReplayReportMailBody: vi.fn(),
  sendReplayDailyReportMail: vi.fn(),
  getReplayWeeklyReportOptions: vi.fn(),
  downloadReplayWeeklyReport: vi.fn(),
  regenerateReplayWeeklyReport: vi.fn(),
  getReplayWeeklyReportMailConfig: vi.fn(),
  sendReplayWeeklyReportMail: vi.fn(),
  importReplayIssues: vi.fn(),
  listReplayIssues: vi.fn(),
  searchReplayIssueUsers: vi.fn(),
  sendReplayIssueMail: vi.fn(),
  updateReplayIssue: vi.fn(),
  updateReplayIssuePlannedCompletionDate: vi.fn(),
  updateReplayIssueDomain: vi.fn(),
}))

vi.mock('../../utils/replayReleaseTime.js', async importOriginal => ({
  ...await importOriginal(), readImportBatch: vi.fn().mockResolvedValue(''),
}))
const fixtureRow = {
  id: 1, source_sheet: '贷款组', group_name: '贷款组', is_sandbox: 0, row_order: 2,
  domain: '贷款组', issue_domain: '贷款组', issue_domain_transfer_count: 0, sequence_no: '59', batch_no: 'RPT20260803-194444-3815',
  transaction_code: '6208', transaction_name: '对公贷款还款计划查询', issue_level: '交易级',
  registered_date: '20260803', field_name: '响应码', issue_description: 'CCBS响应不一致',
  transaction_owner: '张济华', matched_developer: '张三(c-zhangs3)、李四(c-lisi)', matched_bank_owner: '刘六(c-liul6)', matched_bank_owner_emp_nos: '200001', issue_status: '延后修复', issue_type: '代码问题', initial_analysis: '核对返回值',
  final_solution: '修正映射', cooperation_person_username: 'sunhy1', cooperation_person_real_name: '孙海英',
  serial_no: '001012213710102', planned_completion_date: '', planned_completion_date_change_count: 0, defect_repair_date: '', remark: '历史备注', import_date: '2026-08-04',
  sent_transaction_count: '120', affected_transaction_count: '58', issue_id: '000845', issue_key: 'TRAN|6208|响应码',
  historical_occurrence_count: '4', first_occurrence_date: '2026-07-28 00:00:00.0',
  last_occurrence_date: '2026-07-31 00:00:00.0', imported_at: '2026-08-04T10:00:00',
  coverage_round: '20260808-001', occurrence_rounds: '20260808-001、20260807-001', weekly_task: true,
}

const visibleColumnLabels = [
  'issue_id', '是否沙箱', '交易码', '交易名称', '问题级别', '字段名', '问题描述',
  '任务标记', '领域', '问题所属领域', '计划验证日期', '缺陷修复日期', '开发负责人', '科技负责人', '操作', '问题状态', '审核状态', '问题类型', '需协同人', '初步问题分析', '最终处理方案', '备注',
  '发送交易量', '出现笔数', '终身重开次数', 'issue_key', '首次出现日期', '流水号', '全局流水号', '出现批次',
]

function countedOptions(values, truncated = false, matchedIssueCount = values.length) {
  return {
    candidateCount: values.length,
    matchedIssueCount,
    truncated,
    items: values.map((value, index) => ({ value, count: index + 1 })),
  }
}

function arrangeApi({ total = 4607, items = [fixtureRow] } = {}) {
  listReplayIssues.mockResolvedValue({ total, items })
  getReplayIssueMailStatus.mockResolvedValue({ status: 'UNSENT', sentAt: null })
  getReplayIssueOptions.mockResolvedValue({
    groups: ['公共组'],
    issueLevels: ['交易级'],
    issueTypes: ['迁移问题', '防腐问题', '代码问题', '新核心下线', '参数问题', '平台问题', '合理差异', '规则性差异问题', '外围问题', '需规问题', '其他问题'],
    issueStatuses: ['新建', '打开', '无需处理', '延后修复', '修复待验证', '重新打开', '已修复'],
    reviewStatuses: ['待审核', '已审核（未填写原因）', '已审核（已填写原因）'],
    coverageRounds: ['20260808-001', '20260807-001'],
  })
  getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['张三(c-zhangs3)', '李四(c-lisi)', '赵六(c-zhaol6)']))
  getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: ['贷款组'], reviewersByGroup: { 贷款组: ['审核甲', '审核乙'] }, reviewableTransactionCodes: [] })
  getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['公共组'], editableTransactionCodes: [] })
  getReplayIssuePlanDateChanges.mockResolvedValue({ changeCount: 0, items: [] })
  getReplayIssueDomainPermissions.mockResolvedValue({ editableDomains: ['贷款组'] })
  getReplayIssueDomainTransfers.mockResolvedValue({ transferCount: 0, items: [] })
  updateReplayIssueDomain.mockImplementation((id, issueDomain) => Promise.resolve({ id, issueDomain, transferCount: 1 }))
  updateReplayIssuePlannedCompletionDate.mockImplementation((id, value) => Promise.resolve({ id, plannedCompletionDate: value, changeCount: 1 }))
  approveReplayIssue.mockResolvedValue({ ...fixtureRow, issue_status: '无需处理', review_status: '已审核', reviewer_real_name: '审核甲' })
  getReplayWeeklyTask.mockResolvedValue({ batchNames: ['20260808-001'], availableBatchNames: ['20260807-001', '20260808-001'], issueCount: 30 })
  replaceReplayWeeklyTask.mockResolvedValue({ batchNames: ['20260807-001'], availableBatchNames: ['20260807-001', '20260808-001'], issueCount: 18 })
  getReplayImportRounds.mockResolvedValue([
    { id: 2, roundCode: '20260808-001', inputRows: 3000 },
    { id: 1, roundCode: '20260807-001', inputRows: 2300 },
  ])
  getReplayDailyReportBatches.mockResolvedValue([])
  downloadReplayDailyReport.mockResolvedValue({ fileName: 'RPT20260808-001批次日报.xlsx' })
  regenerateReplayDailyReport.mockResolvedValue({ fileName: 'RPT20260808-001日报.xlsx' })
  getReplayDailyReportMailConfig.mockResolvedValue({
    batchNo: 'RPT20260903-01',
    subject: '对公分布式核心回放问题日报-20260903',
    toEmails: ['owner@example.com'],
    ccEmails: ['leader@example.com'],
    body: '各位好，附件为本批次回放问题日报，请查收。',
    status: 'UNSENT',
    sentAt: null,
    failureMessage: null,
    currentAttachment: { fileName: 'RPT20260903-01日报.xlsx', size: 1024, source: 'CURRENT_REPORT', batchNo: 'RPT20260903-01' },
  })
  getReplayReportAttachmentOptions.mockResolvedValue({ items: [], page: 0, size: 20, total: 0 })
  previewReplayReportMailBody.mockResolvedValue({ body: '自动查询正文' })
  sendReplayDailyReportMail.mockResolvedValue({ status: 'SENT', sentAt: '2026-09-08T12:00:00' })
  getReplayWeeklyReportOptions.mockResolvedValue({ dailyBatches: [], weeklyReports: [] })
  downloadReplayWeeklyReport.mockResolvedValue({ fileName: 'RPT20260908-01周报.xlsx' })
  regenerateReplayWeeklyReport.mockResolvedValue({ fileName: 'RPT20260908-01周报.xlsx' })
  getReplayWeeklyReportMailConfig.mockResolvedValue({
    startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01',
    subject: '对公分布式核心回放问题周报-20260908',
    toEmails: ['owner@example.com'], ccEmails: ['leader@example.com'],
    body: '各位好，附件为本周期回放问题周报，请查收。', status: 'UNSENT',
    currentAttachment: { fileName: 'RPT20260908-01周报.xlsx', size: 2048, source: 'CURRENT_REPORT', batchNo: 'RPT20260908-01' },
  })
  sendReplayWeeklyReportMail.mockResolvedValue({ status: 'SENT', sentAt: '2026-09-08T12:00:00' })
  getReplayIssueStats.mockResolvedValue({
    total,
    newTotal: 0,
    openTotal: 1200,
    reopenedTotal: 0,
    deferredTotal: 800,
    pendingVerificationTotal: 500,
    fixedTotal: 2107,
    groupCounts: {
      公共组: { total: 1000, new: 0, open: 300, reopened: 0, deferred: 200, pendingVerification: 100, fixed: 400 },
      存款组: { total: 1100, new: 0, open: 300, reopened: 0, deferred: 200, pendingVerification: 100, fixed: 500 },
      贷款组: { total: 1200, new: 0, open: 300, reopened: 0, deferred: 200, pendingVerification: 100, fixed: 600 },
      结算组: { total: 1307, new: 0, open: 300, reopened: 0, deferred: 200, pendingVerification: 200, fixed: 607 },
    },
    importedAt: '2026-08-04T10:00:00',
  })
  getReplayCompletionDatePoints.mockResolvedValue({
    datePoints: [
      { date: '2026-08-25', plannedCount: 5 },
      { date: '2026-08-26', plannedCount: 8 },
      { date: '2026-08-27', plannedCount: 6 },
    ],
    defaultStartDate: '2026-08-25',
    defaultEndDate: '2026-08-27',
  })
  getReplayCompletionDashboard.mockResolvedValue({
    effectiveStartDate: '2026-08-25', effectiveEndDate: '2026-08-27', today: '2026-08-27',
    summary: { plannedTotal: 19, onTimeFixedCount: 8, lateFixedCount: 2, unfinishedCount: 6, overdueUnfinishedCount: 3, completionRate: 52.63 },
    groups: [],
  })
  getReplayCompletionIssues.mockResolvedValue({ total: 0, items: [], limit: 20, offset: 0 })
  getReplayIssueGroupSummaries.mockResolvedValue([
    { groupName: '贷款组', newCount: 1, openCount: 8, reopenedCount: 2, deferredCount: 3, pendingVerificationCount: 1, pendingTotalCount: 15, noActionCount: 2, fixedCount: 4, fixedTotalCount: 6, totalCount: 21 },
  ])
  getReplayIssuePersonRankings.mockResolvedValue([
    { rank: 1, groupName: '贷款组', developer: '张三(c-zhangs3)、李四(c-lisi)', newCount: 1, openCount: 5, reopenedCount: 1, schedulePlannedCount: 5, scheduleTotalCount: 7, deferredCount: 2, pendingVerificationCount: 1, pendingTotalCount: 10, noActionCount: 2, fixedCount: 3, fixedTotalCount: 5, totalCount: 15 },
  ])
  getReplayIssuePersonSchedule.mockResolvedValue({
    groupName: '贷款组', developer: '张三(c-zhangs3)、李四(c-lisi)',
    scheduleTotalCount: 7, schedulePlannedCount: 5, scheduleUnplannedCount: 2, dateCounts: [],
  })
  importReplayIssues.mockResolvedValue({ totalRows: 16, sandboxRows: 8, nonSandboxRows: 8, rowsBySheet: {} })
  exportReplayIssues.mockResolvedValue({ fileName: '回放问题清单.xlsx' })
}

async function openImport(wrapper) {
  await wrapper.get('[data-testid="open-import"]').trigger('click')
  const input = wrapper.get('[data-testid="import-file"]')
  const file = new File(['x'], 'issues.xlsx')
  Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
  await input.trigger('change')
  await flushPromises()
  await wrapper.get('[data-testid="import-release-at"]').setValue('2026-10-14T12:00:01')
  await wrapper.get('[data-testid="import-token"]').setValue('secret')
  return file
}

const originalTeleportStub = config.global.stubs.teleport

beforeEach(() => {
  config.global.stubs.teleport = true
  vi.clearAllMocks()
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
  arrangeApi()
  getReopenIssueCounts.mockResolvedValue({ [fixtureRow.issue_key]: 3 })
  getReopenPermissions.mockResolvedValue({ enabled: false })
})

afterEach(() => {
  config.global.stubs.teleport = originalTeleportStub
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ReplayIssuePage', () => {
  it('toggles all seven task and owner columns together from an always visible header', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const labels = () => wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())
    const toggle = () => wrapper.get('[data-testid="task-columns-toggle"]')
    const collapsedLabels = visibleColumnLabels.filter(label => ![
      '任务标记', '领域', '问题所属领域', '计划验证日期', '缺陷修复日期', '开发负责人', '科技负责人',
    ].includes(label))
    expect(labels()).toEqual(visibleColumnLabels)
    expect(toggle().attributes('aria-expanded')).toBe('true')
    expect(toggle().element.closest('th').querySelector('span').textContent).toBe('问题描述')
    expect(toggle().text()).toBe('收起7列')
    expect(toggle().attributes('title')).toContain('任务标记、领域、问题所属领域、计划验证日期、缺陷修复日期、开发负责人、科技负责人')
    const requestsBeforeToggle = listReplayIssues.mock.calls.length

    await toggle().trigger('click')
    expect(labels()).toEqual(collapsedLabels)
    expect(wrapper.findAll('.replay-table col')).toHaveLength(collapsedLabels.length)
    expect(wrapper.findAll('[data-testid="replay-row"] td')).toHaveLength(collapsedLabels.length)
    expect(toggle().attributes('aria-label')).toBe('展开任务标记至科技负责人列')
    expect(toggle().attributes('aria-expanded')).toBe('false')
    expect(toggle().text()).toBe('展开7列')

    await toggle().trigger('click')
    expect(labels()).toEqual(visibleColumnLabels)
    expect(wrapper.findAll('[data-testid="replay-row"] td')).toHaveLength(visibleColumnLabels.length)
    expect(toggle().attributes('aria-label')).toBe('收起任务标记至科技负责人列')
    expect(listReplayIssues).toHaveBeenCalledTimes(requestsBeforeToggle)
    wrapper.unmount()
  })

  it.each([true, false])('keeps expanded=%s through pagination, page size, header queries and filter reset', async expanded => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['贷款组']))
    const domainHeader = wrapper.findAll('.replay-table thead th').find(header => header.text() === '领域')
    await domainHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    if (!expanded) await wrapper.get('[data-testid="task-columns-toggle"]').trigger('click')
    const assertLayout = () => {
      expect(wrapper.get('[data-testid="task-columns-toggle"]').attributes('aria-expanded')).toBe(String(expanded))
      expect(wrapper.findAll('.replay-table thead th')).toHaveLength(expanded ? 30 : 23)
    }

    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    assertLayout()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50, groupNames: ['贷款组'] }))
    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()
    assertLayout()
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['000845']))
    await wrapper.get('.replay-table thead th .replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    assertLayout()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ issueIds: ['000845'], groupNames: ['贷款组'] }))
    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    assertLayout()
    expect(listReplayIssues.mock.calls.at(-1)[0].groupNames).toBeUndefined()
    wrapper.unmount()
  })

  it('uses the visible column count for empty results after collapsing', async () => {
    arrangeApi({ total: 0, items: [] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="task-columns-toggle"]').trigger('click')
    expect(wrapper.get('.replay-table .replay-state').attributes('colspan')).toBe('23')
    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.replay-table .replay-state').attributes('colspan')).toBe('23')
    await wrapper.get('[data-testid="task-columns-toggle"]').trigger('click')
    expect(wrapper.get('.replay-table .replay-state').attributes('colspan')).toBe('30')
    wrapper.unmount()
  })

  it('visually separates the two toolbar filter groups', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-switch-toolbar"]').classes()).toContain('replay-toolbar-filter-group')
    expect(wrapper.get('[data-testid="statistics-group-switch-toolbar"]').classes()).toContain('replay-toolbar-filter-group')

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="replay-type-switch-modal"]').classes()).toContain('replay-modal-filter-group')
    expect(wrapper.get('[data-testid="statistics-group-switch-modal"]').classes()).toContain('replay-modal-filter-group')

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="completion-replay-type-switch"]').classes()).toContain('replay-completion-filter-group')
    expect(wrapper.get('[data-testid="completion-grouping-switch"]').classes()).toContain('replay-completion-filter-group')
  })

  it('uses replay type as the highest priority list and statistics baseline', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['2026-08-26']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-all-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ replayType: 'ALL' }))
    expect(getReplayIssueStats).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'ALL' })

    const planDateHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('计划验证日期'))
    await planDateHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.find('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await wrapper.get('[data-testid="weekly-task-only"]').setValue(true)
    await wrapper.get('[data-testid="affected-transaction-count-sort"]').trigger('click')
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()

    const listCallsBeforeSwitch = listReplayIssues.mock.calls.length
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()

    const switched = listReplayIssues.mock.calls.at(-1)[0]
    expect(listReplayIssues.mock.calls.length).toBeGreaterThan(listCallsBeforeSwitch)
    expect(switched).toMatchObject({ replayType: 'DZ', offset: 0 })
    expect(switched.plannedCompletionDates).toBeUndefined()
    expect(switched.weeklyTask).toBe(true)
    expect(switched.affectedTransactionCountOrder).toBeUndefined()
    expect(getReplayIssueStats).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'DZ' })

    const listCallsBeforeRepeatedClick = listReplayIssues.mock.calls.length
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()
    expect(listReplayIssues.mock.calls.length).toBeGreaterThan(listCallsBeforeRepeatedClick)

    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="replay-type-dz-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ replayType: 'DZ', offset: 0 }))
  })

  it('shows the current DZ or query batch family as selected in the occurrence filter', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const occurrenceHeader = () => wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('出现批次'))

    getReplayIssueHeaderFilterOptionCounts.mockResolvedValueOnce(countedOptions([
      'DZ20260815-001', 'DZ20260819-001',
    ]))
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()
    await occurrenceHeader().get('.replay-header-filter-button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-dz-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]')
      .map(checkbox => checkbox.element.checked)).toEqual([true, true])

    await wrapper.get('[data-testid="header-filter-panel"] [aria-label="关闭筛选"]').trigger('click')
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValueOnce(countedOptions([
      'RPT20260815-001', 'RPT20260819-001',
    ]))
    await wrapper.get('[data-testid="replay-type-query-toolbar"]').trigger('click')
    await flushPromises()
    await occurrenceHeader().get('.replay-header-filter-button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-query-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]')
      .map(checkbox => checkbox.element.checked)).toEqual([true, true])
  })

  it('inherits replay type into summary modals while keeping inner switches isolated', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-dz-modal"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayIssuePersonRankings).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'DZ' })

    await wrapper.get('[data-testid="replay-type-query-modal"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="replay-type-dz-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="replay-type-query-modal"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayIssuePersonRankings).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'QUERY' })

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="replay-type-dz-modal"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayIssueGroupSummaries).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'DZ' })
  })

  it('places planned completion after the two summary entries and hides the whole action row when statistics collapse', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.find('.replay-filters').exists()).toBe(false)
    expect(wrapper.find('[data-testid="query-button"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="group-filter"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="replay-filter-actions"]').exists()).toBe(false)
    expect(wrapper.findAll('.replay-summary-card > span').map(card => card.text())).toEqual([
      '问题总数（全部状态）',
      '问题新建总数',
      '问题打开总数',
      '问题重新打开总数',
      '问题延后修复总数',
      '问题待验证总数',
      '问题无需处理总数',
      '问题已修复总数',
    ])
    const row = wrapper.get('[data-testid="replay-summary-actions-row"]')
    const entries = row.get('.replay-summary-entries')
    const actions = row.get('[data-testid="replay-summary-right-actions"]')
    expect(row.classes()).toContain('replay-summary-actions-row-transparent')
    expect(wrapper.get('[data-testid="table-viewport"]').classes()).toContain('replay-table-viewport-aligned')
    expect(entries.findAll('.replay-summary-entry').map(entry => entry.text())).toEqual([
      '各组问题数',
      '各组开发负责人问题排名',
      '计划完成情况',
    ])
    expect(actions.findAll('[data-testid]')).toHaveLength(4)
    expect(actions.get('[data-testid="reset-filters"]').text()).toBe('重置筛选条件')
    expect(actions.find('[data-testid="planned-completion-entry"]').exists()).toBe(false)
    expect(actions.get('[data-testid="weekly-task-only"]').exists()).toBe(true)
    expect(actions.get('[data-testid="reset-filters"]').exists()).toBe(true)

    await actions.get('[data-testid="weekly-task-only"]').setValue(true)
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ weeklyTask: true, offset: 0 }))

    await actions.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    const resetParams = listReplayIssues.mock.calls.at(-1)[0]
    expect(resetParams.weeklyTask).toBe(true)
    expect(resetParams.offset).toBe(0)

    await wrapper.get('[data-testid="query-panel-toggle"]').trigger('click')
    expect(wrapper.find('[data-testid="group-summary-entry"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="person-ranking-entry"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="replay-summary-actions-row"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="planned-completion-entry"]').exists()).toBe(false)
  })

  it('opens planned completion statistics beside the two existing summary entries without changing list filters', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const listCallsBeforeOpen = listReplayIssues.mock.calls.length

    const entries = wrapper.findAll('.replay-summary-entry').map(entry => entry.text())
    expect(entries).toEqual(['各组问题数', '各组开发负责人问题排名', '计划完成情况'])

    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[aria-label="计划验证日期时间轴"]').exists()).toBe(true)
    expect(getReplayCompletionDatePoints).toHaveBeenCalledTimes(1)
    expect(listReplayIssues).toHaveBeenCalledTimes(listCallsBeforeOpen)
  })

  it('keeps a minimized completion window isolated from later toolbar changes and restores it', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="completion-replay-type-dz"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="completion-grouping-domain"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="minimize-completion-modal"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="planned-completion-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.get('.replay-completion-mask').attributes('style')).toContain('display: none')

    await wrapper.get('[data-testid="replay-type-query-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="stats-group-issue-domain-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="completion-replay-type-dz"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="completion-grouping-domain"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="planned-completion-entry"]').attributes('data-window-state')).toBe('open')
    expect(wrapper.get('.replay-completion-mask').attributes('style') || '').not.toContain('display: none')
  })

  it('isolates planned completion grouping and inherits the toolbar again after reopening', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()

    expect(getReplayCompletionDashboard).toHaveBeenLastCalledWith(expect.objectContaining({ groupBy: 'issueDomain' }))
    const statsCallsBeforeModalSwitch = getReplayIssueStats.mock.calls.length

    await wrapper.get('[data-testid="completion-grouping-domain"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="stats-group-issue-domain-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="completion-grouping-domain"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayIssueStats).toHaveBeenCalledTimes(statsCallsBeforeModalSwitch)
    expect(getReplayCompletionDashboard).toHaveBeenLastCalledWith(expect.objectContaining({ groupBy: 'domain' }))

    await wrapper.get('.replay-completion-close').trigger('click')
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="completion-grouping-issue-domain"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayCompletionDashboard).toHaveBeenLastCalledWith(expect.objectContaining({ groupBy: 'issueDomain' }))
  })

  it('inherits replay type into planned completion and restores the outer type after reopening', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="completion-replay-type-dz"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayCompletionDashboard).toHaveBeenLastCalledWith(expect.objectContaining({ replayType: 'DZ' }))

    await wrapper.get('[data-testid="completion-replay-type-query"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="replay-type-dz-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="completion-replay-type-query"]').attributes('aria-pressed')).toBe('true')

    await wrapper.get('.replay-completion-close').trigger('click')
    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="completion-replay-type-dz"]').attributes('aria-pressed')).toBe('true')
  })

  it('places planned completion date between description and defect date and applies group permissions', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, id: 1, group_name: '公共组', domain: '公共组', planned_completion_date: '2026-08-26' },
      { ...fixtureRow, id: 2, issue_key: 'TRAN|6208|第二个字段', planned_completion_date: '2026-09-10' },
      { ...fixtureRow, id: 3, issue_key: 'TRAN|6208|已完成字段', group_name: '公共组', domain: '公共组', planned_completion_date: '2026-08-25', defect_repair_date: '2026-08-26' },
    ] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.findAll('thead th').map((header) => header.get('span').text())).toEqual(visibleColumnLabels)
    expect(wrapper.get('[data-testid="plan-date-value-1"]').text()).toBe('2026-08-26')
    expect(wrapper.get('[data-testid="plan-date-edit-1"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="plan-date-value-2"]').text()).toBe('2026-09-10')
    expect(wrapper.find('[data-testid="plan-date-edit-2"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="plan-date-value-3"]').text()).toBe('2026-08-25')
    expect(wrapper.find('[data-testid="plan-date-edit-3"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="plan-date-display-3"]').classes()).toContain('is-repair-date-locked')
    expect(wrapper.get('[data-testid="plan-date-display-3"]').attributes('title')).toBe('已有缺陷修复日期，计划验证日期不可修改')
  })

  it('edits issue domain in the combined column and lazily shows newest transfer history', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_domain: '贷款组', issue_domain_transfer_count: 2 }] })
    getReplayIssueDomainTransfers.mockResolvedValue({
      transferCount: 2,
      items: [
        { fromDomain: '平台组', toDomain: '贷款组', operatorRealName: '李力', operatorUsername: 'c-ll', transferredAt: '2026-08-09 17:08:09' },
        { fromDomain: '公共组', toDomain: '平台组', operatorRealName: '李三', operatorUsername: 'c-ls', transferredAt: '2026-08-09 17:02:09' },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const select = wrapper.get('[data-testid="issue-domain-select-1"]')
    expect(select.findAll('option').map(option => option.text())).toEqual(['存款组', '贷款组', '公共组', '结算组', '迁移组', '平台组'])
    const blur = vi.spyOn(select.element, 'blur')
    await select.trigger('wheel')
    expect(blur).toHaveBeenCalledTimes(1)
    await select.setValue('平台组')
    await select.trigger('blur')
    await flushPromises()
    expect(updateReplayIssueDomain).toHaveBeenCalledWith(1, '平台组')

    const badge = wrapper.get('[data-testid="issue-domain-transfer-count-1"]')
    await badge.trigger('mouseenter')
    await flushPromises()
    expect(getReplayIssueDomainTransfers).toHaveBeenCalledWith(1)
    const history = wrapper.get('[data-testid="issue-domain-transfer-history-1"]')
    expect(badge.element.closest('td').classList.contains('replay-issue-domain-table-cell')).toBe(true)
    expect(history.text()).toContain('平台组 → 贷款组')
    expect(history.text().indexOf('17:08:09')).toBeLessThan(history.text().indexOf('17:02:09'))
  })

  it.each(['cached', 'pending'])('refreshes %s transfer history when a fixed issue starts a new cycle', async (priorRequest) => {
    const fixed = { ...fixtureRow, issue_status: '已修复', issue_domain: '平台组', issue_domain_transfer_count: 3, defect_repair_date: '2026-12-01' }
    const renewed = { ...fixed, issue_status: '新建', issue_domain: '贷款组', issue_domain_transfer_count: 1, defect_repair_date: '' }
    const oldHistory = ['公共组', '存款组', '贷款组'].map((fromDomain, index) => ({
      fromDomain, toDomain: ['平台组', '公共组', '存款组'][index], operatorRealName: '张三', transferredAt: '2026-12-01 09:00:00',
    }))
    const restored = { fromDomain: '平台组', toDomain: '贷款组', operatorRealName: '系统', operatorUsername: 'SYSTEM', transferredAt: '2026-12-05 09:00:00' }
    listReplayIssues.mockResolvedValueOnce({ total: 1, items: [fixed] }).mockResolvedValueOnce({ total: 1, items: [renewed] })
    let finishPriorRequest
    getReplayIssueDomainTransfers.mockImplementationOnce(() => new Promise(resolve => {
      finishPriorRequest = () => resolve({ transferCount: 3, items: oldHistory })
    })).mockResolvedValueOnce({ transferCount: 1, items: [restored, ...oldHistory] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const badge = () => wrapper.get('[data-testid="issue-domain-transfer-count-1"]')
    const history = () => wrapper.get('[data-testid="issue-domain-transfer-history-1"]')
    await badge().trigger('mouseenter')
    if (priorRequest === 'cached') {
      finishPriorRequest()
      await flushPromises()
      expect(history().findAll('strong')).toHaveLength(3)
    }
    await openImport(wrapper)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()
    const select = wrapper.get('[data-testid="issue-domain-select-1"]')
    expect(select.element.value).toBe('贷款组')
    expect(select.element.disabled).toBe(false)
    expect(badge().get('b').text()).toBe('1')
    await badge().trigger('focus')
    if (priorRequest === 'pending') finishPriorRequest()
    await flushPromises()
    expect(history().text()).toContain('本轮 1 次')
    expect(history().text()).toContain('历史共 4 条')
    expect(history().get('strong').text()).toBe('平台组 → 贷款组')
    expect(history().get('em').text()).toMatch(/^系统\s+2026-12-05 09:00:00$/)
    expect(history().findAll('strong')).toHaveLength(4)
    updateReplayIssueDomain.mockResolvedValueOnce({ id: 1, issueDomain: '公共组', transferCount: 2 })
    await select.setValue('公共组')
    await select.trigger('blur')
    await flushPromises()
    expect(updateReplayIssueDomain).toHaveBeenCalledWith(1, '公共组')
    expect(badge().get('b').text()).toBe('2')
    wrapper.unmount()
  })

  it('supports the existing counted header filter on issue domain', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['公共组', '平台组']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('问题所属领域'))
    expect(header.find('.replay-header-filter-button').exists()).toBe(true)
    await header.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'issueDomain',
    }))
    const options = wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]')
    await options.at(0).setValue(true)
    await options.at(1).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      issueDomains: ['公共组', '平台组'],
      offset: 0,
    }))
  })

  it('locks issue domain for repaired, unauthorized, or three-transfer rows and hides a zero-count badge', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, id: 1, issue_domain_transfer_count: 0 },
      { ...fixtureRow, id: 2, issue_key: 'key-2', issue_domain_transfer_count: 3 },
      { ...fixtureRow, id: 3, issue_key: 'key-3', issue_domain_transfer_count: 1, defect_repair_date: '2026-08-26' },
      { ...fixtureRow, id: 4, issue_key: 'key-4', issue_domain: '公共组', issue_domain_transfer_count: 1 },
    ] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.find('[data-testid="issue-domain-transfer-count-1"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="issue-domain-select-2"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="issue-domain-select-3"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="issue-domain-select-4"]').attributes('disabled')).toBeDefined()
  })

  it('lets an advanced current-domain editor transfer after three changes but still locks repaired rows', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, id: 1, issue_domain: '贷款组', issue_domain_transfer_count: 3 },
      { ...fixtureRow, id: 2, issue_key: 'key-2', issue_domain: '贷款组', issue_domain_transfer_count: 4, defect_repair_date: '2026-08-26' },
    ] })
    getReplayIssueDomainPermissions.mockResolvedValue({
      editableDomains: ['贷款组'],
      transferLimitBypassDomains: ['贷款组'],
    })
    updateReplayIssueDomain.mockResolvedValueOnce({ id: 1, issueDomain: '公共组', transferCount: 4 })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const editable = wrapper.get('[data-testid="issue-domain-select-1"]')
    expect(editable.attributes('disabled')).toBeUndefined()
    expect(editable.attributes('title')).toBe('选择后失去焦点自动保存')
    expect(wrapper.get('[data-testid="issue-domain-select-2"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="issue-domain-select-2"]').attributes('title')).toBe('已有缺陷修复日期，问题所属领域不可修改')

    await editable.setValue('公共组')
    await editable.trigger('blur')
    await flushPromises()
    expect(updateReplayIssueDomain).toHaveBeenCalledWith(1, '公共组')
  })

  it('keeps issue-domain selectors the same fixed width with or without a transfer badge', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, id: 1, issue_domain_transfer_count: 0 },
      { ...fixtureRow, id: 2, issue_key: 'key-2', issue_domain_transfer_count: 2 },
    ] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const firstStyle = wrapper.get('[data-testid="issue-domain-select-1"]').attributes('style')
    const secondStyle = wrapper.get('[data-testid="issue-domain-select-2"]').attributes('style')
    expect(firstStyle).toContain('width: 88px')
    expect(firstStyle).toContain('flex-basis: 88px')
    expect(firstStyle).toContain('flex-shrink: 0')
    expect(secondStyle).toBe(firstStyle)
  })

  it('rejects a plan validation date later than first occurrence plus seven natural days', async () => {
    arrangeApi({ items: [{ ...fixtureRow, first_occurrence_date: '2026-08-20 00:00:00.0', planned_completion_date: '' }] })
    getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['贷款组'] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await wrapper.get('[data-testid="plan-date-input-1"]').setValue('2026-08-28')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('blur')
    await flushPromises()

    expect(updateReplayIssuePlannedCompletionDate).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="plan-date-error"]').text()).toBe('计划验证日期不能晚于首次出现日期后 7 个自然日（最晚 2026-08-27）')
  })

  it('lets an advanced group editor save a valid date without an occurrence boundary', async () => {
    arrangeApi({ items: [{ ...fixtureRow, first_occurrence_date: '', planned_completion_date: '' }] })
    getReplayIssuePlanDatePermissions.mockResolvedValue({
      editableGroups: ['贷款组'],
      dateLimitBypassGroups: ['贷款组'],
      editableTransactionCodes: [],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await wrapper.get('[data-testid="plan-date-input-1"]').setValue('2026-09-30')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('blur')
    await flushPromises()

    expect(updateReplayIssuePlannedCompletionDate).toHaveBeenCalledWith(1, '2026-09-30')
    expect(wrapper.find('[data-testid="plan-date-error"]').exists()).toBe(false)
  })

  it('uses the approved list order, colors, compact widths, and date-only occurrence values', async () => {
    arrangeApi({ items: [{ ...fixtureRow, group_name: '公共组', domain: '公共组', planned_completion_date: '2026-08-30' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const headers = wrapper.findAll('thead th')
    expect(headers.map(header => header.get('span').text())).toEqual(visibleColumnLabels)
    expect(headers.map(header => header.get('span').text())).not.toContain('上次出现日期')
    const cells = wrapper.findAll('tbody tr[data-testid="replay-row"] td')
    expect(cells.at(visibleColumnLabels.indexOf('计划验证日期')).find('.replay-plan-date-emphasis').exists()).toBe(true)
    for (const label of ['初步问题分析', '最终处理方案', '备注']) {
      expect(cells.at(visibleColumnLabels.indexOf(label)).find('.replay-detail-value').exists()).toBe(true)
    }
    expect(cells.at(visibleColumnLabels.indexOf('问题状态')).find('.replay-manual-value').exists()).toBe(true)
    expect(cells.at(visibleColumnLabels.indexOf('需协同人')).find('.replay-manual-value').exists()).toBe(true)
    expect(cells.at(visibleColumnLabels.indexOf('首次出现日期')).text()).toBe('2026-07-28')

    const columnWidths = wrapper.findAll('col').map(column => column.attributes('style'))
    expect(columnWidths[visibleColumnLabels.indexOf('issue_id')]).toContain('width: 100px')
    expect(columnWidths[visibleColumnLabels.indexOf('issue_id')]).toBe(columnWidths[visibleColumnLabels.indexOf('交易码')])
    expect(columnWidths[visibleColumnLabels.indexOf('issue_id')]).not.toBe(columnWidths[visibleColumnLabels.indexOf('领域')])
    expect(columnWidths[visibleColumnLabels.indexOf('是否沙箱')]).toBe(columnWidths[visibleColumnLabels.indexOf('问题级别')])
    expect(columnWidths[visibleColumnLabels.indexOf('交易码')]).toBe(columnWidths[visibleColumnLabels.indexOf('问题级别')])
    expect(columnWidths[visibleColumnLabels.indexOf('问题所属领域')]).toContain('width: 140px')
    expect(columnWidths[visibleColumnLabels.indexOf('计划验证日期')]).toContain('width: 160px')
    expect(columnWidths[visibleColumnLabels.indexOf('问题状态')]).toContain('width: 99px')
    expect(columnWidths[visibleColumnLabels.indexOf('问题类型')]).toContain('width: 99px')
    expect(columnWidths[visibleColumnLabels.indexOf('需协同人')]).toContain('width: 135px')
    expect(columnWidths[visibleColumnLabels.indexOf('审核状态')]).toContain('width: 126px')
    expect(columnWidths[visibleColumnLabels.indexOf('出现笔数')]).toContain('width: 112px')
  })

  it('filters planned completion dates with multiple values while displaying empty cells as dash', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, id: 1, planned_completion_date: '' },
      { ...fixtureRow, id: 2, issue_key: 'TRAN|6208|第二个字段', planned_completion_date: '2026-08-26' },
    ] })
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['空', '2026-08-26', '2026-08-27']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="plan-date-value-1"]').text()).toBe('-')
    const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('计划验证日期'))
    expect(header.find('.replay-header-filter-button').exists()).toBe(true)

    await header.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'plannedCompletionDate',
    }))
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('空')
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('2026-08-26')

    const checkboxes = wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]')
    await checkboxes.at(0).setValue(true)
    await checkboxes.at(1).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      plannedCompletionDates: ['空', '2026-08-26'],
      offset: 0,
    }))
  })

  it('filters issue id serial numbers global serial numbers and defect dates with fuzzy candidates', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockImplementation(({ field, keyword }) => Promise.resolve(countedOptions({
      issueId: keyword ? ['ISS-200'] : ['空', 'ISS-100', 'ISS-200'],
      serialNo: ['空', 'SER-100', 'SER-200'],
      globalSerialNo: ['空', 'GS-100', 'GS-200'],
      defectRepairDate: ['空', '2026-08-20', '2026-08-21'],
    }[field] || [])))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    for (const label of ['issue_id', '流水号', '全局流水号', '缺陷修复日期']) {
      const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf(label))
      expect(header.find('.replay-header-filter-button').exists()).toBe(true)
    }

    const issueHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('issue_id'))
    await issueHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-search"]').setValue('SS-2')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'issueId', keyword: 'SS-2', serialNo: undefined, globalSerialNo: undefined, defectRepairDate: undefined,
    }))
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('ISS-200')
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    const serialHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('流水号'))
    await serialHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'serialNo', issueIds: ['ISS-200'],
    }))
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      issueIds: ['ISS-200'], serialNos: ['空'], offset: 0,
    }))
  })

  it('filters transaction name field name issue description and issue key with exact selected values', async () => {
    const candidates = {
      transactionName: ['账户查询'],
      fieldName: ['custName'],
      issueDescription: ['新老核心客户名称不一致'],
      issueKey: ['TC001|custName'],
    }
    getReplayIssueHeaderFilterOptionCounts.mockImplementation(({ field }) => Promise.resolve(countedOptions(candidates[field] || [])))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const fields = [
      ['交易名称', 'transactionName', 'transactionNames'],
      ['字段名', 'fieldName', 'fieldNames'],
      ['问题描述', 'issueDescription', 'issueDescriptions'],
      ['issue_key', 'issueKey', 'issueKeys'],
    ]
    for (const [label, field, requestKey] of fields) {
      const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf(label))
      expect(header.find('.replay-header-filter-button').exists()).toBe(true)
      await header.get('.replay-header-filter-button').trigger('click')
      await flushPromises()
      expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({ field }))
      await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
      await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
      await flushPromises()
      expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
        [requestKey]: candidates[field],
        offset: 0,
      }))
    }
  })

  it('shows Excel-style candidate and issue counts without recounting draft checkbox changes', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue({
      candidateCount: 2,
      matchedIssueCount: 11,
      truncated: false,
      items: [
        { value: '空', count: 3 },
        { value: '一段很长且不应换行的交易名称', count: 8 },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('交易名称'))
    await header.get('.replay-header-filter-button').trigger('click')
    await flushPromises()

    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'transactionName',
    }))
    expect(wrapper.get('[data-testid="header-filter-candidate-count"]').text()).toBe('筛选数（2）')
    expect(wrapper.get('[data-testid="header-filter-matched-count"]').text()).toBe('计数（11）')
    expect(wrapper.findAll('.replay-header-filter-option-count').map(node => node.text())).toEqual(['（3）', '（8）'])

    const requestCount = getReplayIssueHeaderFilterOptionCounts.mock.calls.length
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenCalledTimes(requestCount)
    await wrapper.get('[data-testid="header-filter-search"]').setValue('交易')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenCalledTimes(requestCount + 1)

    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      transactionNames: ['空'],
    }))

    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue({
      candidateCount: 500,
      matchedIssueCount: 37,
      truncated: true,
      items: [{ value: 'custName', count: 1 }],
    })
    const fieldHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('字段名'))
    await fieldHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="header-filter-candidate-count"]').text()).toBe('筛选数（500+）')
    expect(wrapper.get('[data-testid="header-filter-matched-count"]').text()).toBe('计数（37）')
  })

  it('cycles global serial sorting, preserves it across paging, and keeps the two column sorts exclusive', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="task-columns-toggle"]').trigger('click')
    const serialSort = () => wrapper.get('[data-testid="global-serial-no-sort"]')
    const countSort = () => wrapper.get('[data-testid="affected-transaction-count-sort"]')
    expect(serialSort().attributes('data-sort')).toBe('default')
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await serialSort().trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('asc')
    expect(serialSort().attributes('aria-label')).toBe('当前全局流水号升序，点击切换为降序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'ASC', offset: 0 }))
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'ASC', offset: 50 }))
    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'ASC', limit: 100 }))
    await serialSort().trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('desc')
    expect(serialSort().find('.lucide-arrow-down-wide-narrow').exists()).toBe(true)
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'DESC', offset: 0 }))
    await wrapper.get('[data-testid="export-excel"]').trigger('click')
    await flushPromises()
    expect(exportReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'DESC' }))
    await serialSort().trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('default')
    expect(listReplayIssues.mock.calls.at(-1)[0].globalSerialNoOrder).toBeUndefined()
    await serialSort().trigger('click')
    await flushPromises()
    await countSort().trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('default')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: undefined, affectedTransactionCountOrder: 'ASC' }))
    await serialSort().trigger('click')
    await flushPromises()
    expect(countSort().attributes('data-sort')).toBe('default')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ globalSerialNoOrder: 'ASC', affectedTransactionCountOrder: undefined }))
    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('default')
    expect(wrapper.get('[data-testid="task-columns-toggle"]').attributes('aria-expanded')).toBe('false')
    await serialSort().trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="replay-type-dz-toolbar"]').trigger('click')
    await flushPromises()
    expect(serialSort().attributes('data-sort')).toBe('default')
    wrapper.unmount()
  })

  it('cycles affected transaction count sorting while preserving header filters', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['公共组']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const domainHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('领域'))
    await domainHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    const sortButton = wrapper.get('[data-testid="affected-transaction-count-sort"]')
    expect(sortButton.attributes('data-sort')).toBe('default')
    expect(sortButton.classes()).not.toContain('is-active')
    expect(sortButton.attributes('aria-label')).toBe('按问题数升序排序')

    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('asc')
    expect(sortButton.classes()).toContain('is-active')
    expect(sortButton.find('.lucide-arrow-up-narrow-wide').exists()).toBe(true)
    expect(sortButton.attributes('aria-label')).toBe('当前问题数升序，点击切换为降序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], affectedTransactionCountOrder: 'ASC', offset: 0,
    }))

    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('desc')
    expect(sortButton.find('.lucide-arrow-down-wide-narrow').exists()).toBe(true)
    expect(sortButton.attributes('aria-label')).toBe('当前问题数降序，点击恢复默认排序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], affectedTransactionCountOrder: 'DESC', offset: 0,
    }))

    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('default')
    expect(sortButton.classes()).not.toContain('is-active')
    expect(sortButton.attributes('aria-label')).toBe('按问题数升序排序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], affectedTransactionCountOrder: undefined, offset: 0,
    }))
  })

  it('cycles sent volume sorting and retains header filters through paging, page size and export', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['公共组']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const domainHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('领域'))
    await domainHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.get('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()

    const sortButton = wrapper.get('[data-testid="sent-transaction-count-sort"]')
    expect(sortButton.attributes('data-sort')).toBe('default')
    expect(sortButton.classes()).not.toContain('is-active')
    expect(sortButton.attributes('aria-label')).toBe('按发送交易量升序排序')

    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('asc')
    expect(sortButton.classes()).toContain('is-active')
    expect(sortButton.find('.lucide-arrow-up-narrow-wide').exists()).toBe(true)
    expect(sortButton.attributes('aria-label')).toBe('当前发送交易量升序，点击切换为降序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: 'ASC', offset: 0,
    }))

    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: 'ASC', limit: 50, offset: 50,
    }))
    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: 'ASC', limit: 100, offset: 0,
    }))
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('desc')
    expect(sortButton.find('.lucide-arrow-down-wide-narrow').exists()).toBe(true)
    expect(sortButton.attributes('aria-label')).toBe('当前发送交易量降序，点击恢复默认排序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: 'DESC', limit: 100, offset: 0,
    }))
    await wrapper.get('[data-testid="export-excel"]').trigger('click')
    await flushPromises()
    expect(exportReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: 'DESC',
    }))

    await sortButton.trigger('click')
    await flushPromises()
    expect(sortButton.attributes('data-sort')).toBe('default')
    expect(sortButton.classes()).not.toContain('is-active')
    expect(sortButton.attributes('aria-label')).toBe('按发送交易量升序排序')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'], sentTransactionCountOrder: undefined, offset: 0,
    }))
    wrapper.unmount()
  })

  it.each([
    ['sent-transaction-count', 'affected-transaction-count', 'affectedTransactionCountOrder'],
    ['sent-transaction-count', 'global-serial-no', 'globalSerialNoOrder'],
    ['affected-transaction-count', 'sent-transaction-count', 'sentTransactionCountOrder'],
    ['global-serial-no', 'sent-transaction-count', 'sentTransactionCountOrder'],
  ])('switches from %s to %s with exactly one active sort', async (from, to, activeParameter) => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const sortButton = key => wrapper.get(`[data-testid="${key}-sort"]`)
    await sortButton(from).trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await sortButton(to).trigger('click')
    await flushPromises()

    expect(sortButton(to).attributes('data-sort')).toBe('asc')
    expect(sortButton(from).attributes('data-sort')).toBe('default')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      sentTransactionCountOrder: undefined,
      affectedTransactionCountOrder: undefined,
      globalSerialNoOrder: undefined,
      [activeParameter]: 'ASC', offset: 0,
    }))
    wrapper.unmount()
  })

  it.each([
    ['reset-filters', 'ALL'],
    ['replay-type-query-toolbar', 'QUERY'],
    ['replay-type-dz-toolbar', 'DZ'],
    ['replay-type-all-toolbar', 'ALL'],
  ])('clears sent volume sorting and returns to the first page on %s', async (action, replayType) => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const sortButton = wrapper.get('[data-testid="sent-transaction-count-sort"]')
    await sortButton.trigger('click')
    await flushPromises()
    await sortButton.trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await wrapper.get(`[data-testid="${action}"]`).trigger('click')
    await flushPromises()

    expect(sortButton.attributes('data-sort')).toBe('default')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      replayType, sentTransactionCountOrder: undefined, affectedTransactionCountOrder: undefined,
      globalSerialNoOrder: undefined, offset: 0,
    }))
    await wrapper.get('[data-testid="export-excel"]').trigger('click')
    await flushPromises()
    expect(exportReplayIssues.mock.calls.at(-1)[0].sentTransactionCountOrder).toBeUndefined()
    wrapper.unmount()
  })

  it('renders sent volume values and row order exactly as the server returns after sorting', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    listReplayIssues.mockResolvedValueOnce({
      total: 3,
      items: [
        { ...fixtureRow, id: 2, sent_transaction_count: '9007199254740993' },
        { ...fixtureRow, id: 3, sent_transaction_count: '9007199254740992' },
        { ...fixtureRow, id: 4, sent_transaction_count: null },
      ],
    })

    await wrapper.get('[data-testid="sent-transaction-count-sort"]').trigger('click')
    await flushPromises()

    const rows = wrapper.findAll('[data-testid="replay-row"]')
    expect(rows.map(row => row.findAll('td').at(visibleColumnLabels.indexOf('发送交易量')).text()))
      .toEqual(['9007199254740993', '9007199254740992', '-'])
    expect(rows.map(row => row.get('button[data-testid^="edit-"]').attributes('data-testid')))
      .toEqual(['edit-2', 'edit-3', 'edit-4'])
    wrapper.unmount()
  })

  it('resizes the long-text filter panel by pointer drag and preserves size until unmount', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['一段很长且不应换行的字段名称'.repeat(8)]))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const transactionHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('交易名称'))
    await transactionHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="header-filter-panel"]')
    expect(panel.attributes('style')).toContain('width: 280px')
    expect(panel.attributes('style')).toContain('height: 360px')
    expect(panel.get('.replay-header-filter-option-text').text()).toContain('一段很长')

    await panel.get('[data-testid="header-filter-resize-handle"]').trigger('pointerdown', {
      pointerId: 1, clientX: 280, clientY: 360,
    })
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 420, clientY: 440 }))
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 420, clientY: 440 }))
    await flushPromises()

    expect(panel.attributes('style')).toContain('width: 420px')
    expect(panel.attributes('style')).toContain('height: 440px')

    await panel.get('[aria-label="关闭筛选"]').trigger('click')
    const issueKeyHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('issue_key'))
    await issueKeyHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="header-filter-panel"]').attributes('style')).toContain('width: 420px')
    expect(wrapper.get('[data-testid="header-filter-panel"]').attributes('style')).toContain('height: 440px')

    const resizedPanel = wrapper.get('[data-testid="header-filter-panel"]')
    await resizedPanel.get('[data-testid="header-filter-resize-handle"]').trigger('pointerdown', {
      pointerId: 2, clientX: 420, clientY: 440,
    })
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: -500, clientY: -500 }))
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: -500, clientY: -500 }))
    await flushPromises()
    expect(resizedPanel.attributes('style')).toContain('width: 280px')
    expect(resizedPanel.attributes('style')).toContain('height: 260px')

    wrapper.unmount()
  })

  it('keeps an open header filter attached to its title after collapsing the query panel', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('计划验证日期'))
    const filterButton = header.get('.replay-header-filter-button')
    let anchorRect = { left: 520, right: 540, top: 100, bottom: 120, width: 20, height: 20 }
    vi.spyOn(filterButton.element, 'getBoundingClientRect').mockImplementation(() => anchorRect)

    await filterButton.trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="header-filter-panel"]').attributes('style')).toContain('top: 128px')

    anchorRect = { left: 520, right: 540, top: 40, bottom: 60, width: 20, height: 20 }
    await wrapper.get('[data-testid="query-panel-toggle"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="header-filter-panel"]').attributes('style')).toContain('top: 68px')
  })

  it('validates and auto-saves a changed plan date on blur without saving unchanged values', async () => {
    getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['贷款组'] })
    arrangeApi({ items: [{ ...fixtureRow, first_occurrence_date: '2026-08-20 00:00:00.0', planned_completion_date: '' }] })
    getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['贷款组'] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    const input = wrapper.get('[data-testid="plan-date-input-1"]')
    await input.setValue('2026-08-32')
    await input.trigger('blur')
    await flushPromises()
    expect(updateReplayIssuePlannedCompletionDate).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="plan-date-error"]').text()).toBe('填写日期格式不合法，请按 2026-08-26 格式填写')

    await wrapper.get('[data-testid="plan-date-input-1"]').setValue('2026-08-26')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('blur')
    await flushPromises()
    expect(updateReplayIssuePlannedCompletionDate).toHaveBeenCalledWith(1, '2026-08-26')
    expect(wrapper.get('[data-testid="plan-date-value-1"]').text()).toBe('2026-08-26')
    expect(wrapper.get('[data-testid="plan-date-change-count-1"]').text()).toContain('1')

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('blur')
    await flushPromises()
    expect(updateReplayIssuePlannedCompletionDate).toHaveBeenCalledTimes(1)
  })

  it('allows transaction-owned editing and lazily shows newest plan date changes including clears', async () => {
    arrangeApi({ items: [{
      ...fixtureRow,
      planned_completion_date: '2026-08-07',
      planned_completion_date_change_count: 3,
    }] })
    getReplayIssuePlanDatePermissions.mockResolvedValue({
      editableGroups: [],
      editableTransactionCodes: ['6208'],
    })
    getReplayIssuePlanDateChanges.mockResolvedValue({
      changeCount: 3,
      items: [
        { plannedCompletionDate: '2026-08-07', operatorRealName: '张三', operatorUsername: 'c-zhangs', changedAt: '2026-08-07 17:09:09' },
        { plannedCompletionDate: null, operatorRealName: '李四', operatorUsername: 'c-lisi', changedAt: '2026-08-06 14:09:09' },
        { plannedCompletionDate: '2026-08-05', operatorRealName: '王五', operatorUsername: 'c-wangw', changedAt: '2026-08-04 14:09:09' },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="plan-date-edit-1"]').exists()).toBe(true)
    const badge = wrapper.get('[data-testid="plan-date-change-count-1"]')
    expect(badge.text()).toContain('3')
    await badge.trigger('mouseenter')
    await flushPromises()

    expect(getReplayIssuePlanDateChanges).toHaveBeenCalledTimes(1)
    expect(getReplayIssuePlanDateChanges).toHaveBeenCalledWith(1)
    const tooltip = wrapper.get('[data-testid="plan-date-change-history-1"]')
    const text = tooltip.text()
    expect(text).toContain('计划时间：2026-08-07')
    expect(text).toContain('张三（c-zhangs）')
    expect(text).toContain('计划时间：-')
    expect(text.indexOf('2026-08-07')).toBeLessThan(text.indexOf('2026-08-05'))

    await badge.trigger('mouseenter')
    await flushPromises()
    expect(getReplayIssuePlanDateChanges).toHaveBeenCalledTimes(1)
  })

  it('clears an existing plan date and cancels changes with Escape', async () => {
    getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['贷款组'] })
    arrangeApi({ items: [{ ...fixtureRow, planned_completion_date: '2026-08-26' }] })
    getReplayIssuePlanDatePermissions.mockResolvedValue({ editableGroups: ['贷款组'] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await wrapper.get('[data-testid="plan-date-input-1"]').setValue('2026-08-27')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(updateReplayIssuePlannedCompletionDate).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="plan-date-value-1"]').text()).toBe('2026-08-26')

    await wrapper.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await wrapper.get('[data-testid="plan-date-input-1"]').setValue('')
    await wrapper.get('[data-testid="plan-date-input-1"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(updateReplayIssuePlannedCompletionDate).toHaveBeenCalledWith(1, null)
    expect(wrapper.get('[data-testid="plan-date-value-1"]').text()).toBe('-')
  })
  it('shows review status after issue status and lets the configured group reviewer approve it', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '无需处理', issue_type: '合理差异', review_status: '待审核' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.findAll('th').map(node => node.text())).toEqual(expect.arrayContaining(['问题状态', '审核状态']))
    expect(wrapper.get('[data-testid="review-1"]').text()).toBe('待审核')
    expect(wrapper.get('[data-testid="edit-1"]').attributes('disabled')).toBeUndefined()
    await wrapper.get('[data-testid="review-1"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="review-modal"]').text()).toContain('审核无需处理问题')
    await wrapper.get('[data-testid="submit-review"]').trigger('click')
    expect(wrapper.get('[data-testid="review-error"]').text()).toBe('请填写审核原因')
    await wrapper.get('[data-testid="review-reason"]').setValue('  属于合理差异  ')
    await wrapper.get('[data-testid="submit-review"]').trigger('click')
    await flushPromises()

    expect(approveReplayIssue).toHaveBeenCalledWith(1, '属于合理差异')
  })

  it('distinguishes approved reasons and lets authorized reviewers add or update them', async () => {
    arrangeApi({ items: [
      { ...fixtureRow, review_status: '已审核（未填写原因）', review_reason: '' },
      { ...fixtureRow, id: 2, review_status: '已审核（已填写原因）', review_reason: '原原因' },
    ] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="review-1"]').text()).toBe('已审核（未填写原因）')
    expect(wrapper.get('[data-testid="review-2"]').text()).toBe('已审核（已填写原因）')
    await wrapper.get('[data-testid="review-2"]').trigger('click')
    expect(wrapper.get('[data-testid="review-reason"]').element.value).toBe('原原因')
    expect(wrapper.get('[data-testid="review-modal"]').text()).toContain('更新审核原因')
  })

  it('renders review status as read only for unauthorized users', async () => {
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: [] })
    arrangeApi({ items: [{ ...fixtureRow, review_status: '待审核' }] })
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: [] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="review-1"]').element.tagName).toBe('SPAN')
    await wrapper.get('[data-testid="review-1"]').trigger('click')
    expect(wrapper.find('[data-testid="review-modal"]').exists()).toBe(false)
  })

  it('locks approved no-action rows for non-reviewers and limits editable no-action types', async () => {
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲', '审核乙'] } })
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '无需处理', issue_type: '合理差异', review_status: '已审核' }] })
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲', '审核乙'] } })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="edit-1"]').attributes('disabled')).toBeDefined()

    arrangeApi()
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: ['贷款组'], reviewersByGroup: { 贷款组: ['审核甲'] } })
    const editable = mount(ReplayIssuePage)
    await flushPromises()
    await editable.get('[data-testid="edit-1"]').trigger('click')
    await editable.get('[data-testid="edit-status"]').setValue('无需处理')
    await flushPromises()
    const typeSelect = editable.get('[data-testid="edit-type"]')
    expect(typeSelect.element.value).toBe('合理差异')
    expect(typeSelect.attributes('disabled')).toBeUndefined()
    expect(typeSelect.findAll('option').map(option => option.text())).toEqual([
      '请选择问题类型', '合理差异', '规则性差异问题', '外围问题',
    ])
    await editable.get('[data-testid="edit-status"]').setValue('延后修复')
    await flushPromises()
    expect(editable.get('[data-testid="edit-type"]').element.value).toBe('迁移问题')
    expect(editable.get('[data-testid="edit-type"]').attributes('disabled')).toBeDefined()
  })

  it.each(['规则性差异问题', '外围问题'])('preserves %s when saving a no-action issue', async (issueType) => {
    arrangeApi()
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '无需处理', issue_type: issueType })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-status"]').setValue('无需处理')
    await wrapper.get('[data-testid="edit-type"]').setValue(issueType)
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(updateReplayIssue).toHaveBeenCalledWith(1, expect.objectContaining({
      issueStatus: '无需处理',
      issueType,
    }))
  })

  it('keeps pending no-action issues editable for ordinary users', async () => {
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: [] })
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '无需处理', issue_type: '合理差异', review_status: '待审核' }] })
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: [] })

    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="edit-1"]').attributes('disabled')).toBeUndefined()
  })

  it('lets a technology owner edit and approve its approved transaction', async () => {
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: ['6208'] })
    arrangeApi({ items: [
      { ...fixtureRow, issue_status: '无需处理', issue_type: '合理差异', review_status: '待审核' },
      { ...fixtureRow, id: 2, issue_key: 'TRAN|6208|第二个字段', issue_status: '无需处理', issue_type: '合理差异', review_status: '已审核' },
    ] })
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['审核甲'] }, reviewableTransactionCodes: ['6208'] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(wrapper.get('[data-testid="edit-2"]').attributes('disabled')).toBeUndefined()
    await wrapper.get('[data-testid="review-1"]').trigger('click')
    await wrapper.get('[data-testid="review-reason"]').setValue('科技负责人确认')
    await wrapper.get('[data-testid="submit-review"]').trigger('click')
    await flushPromises()

    expect(approveReplayIssue).toHaveBeenCalledWith(1, '科技负责人确认')
  })

  it('deduplicates technology owners and configured reviewers in the permission hint', async () => {
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['刘六', '审核甲'] }, reviewableTransactionCodes: [] })
    arrangeApi({ items: [{ ...fixtureRow, matched_bank_owner: '刘六(c-liul6)、科技乙(c-tech2)', issue_status: '无需处理', issue_type: '合理差异', review_status: '待审核' }] })
    getReplayIssueReviewPermissions.mockResolvedValue({ reviewableGroups: [], reviewersByGroup: { 贷款组: ['刘六', '审核甲'] }, reviewableTransactionCodes: [] })

    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="review-1"]').attributes('title')).toBe('没有权限，请联系刘六、科技乙、审核甲进行审核')
  })

  it.each(Array.from({ length: 8 }, (_, value) => [Boolean(value & 1), Boolean(value & 2), Boolean(value & 4)]))(
    'combines task filters and retains all three choices on reset (%s, %s, %s)', async (unverified, related, priority) => {
      const wrapper = mount(ReplayIssuePage)
      try {
        await flushPromises()
        const keys = ['unverified-task-only', 'related-to-me-only', 'weekly-task-only']
        expect(keys.map(key => wrapper.get(`[data-testid="${key}"]`).element.checked)).toEqual([true, true, false])
        expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ unverifiedOnly: true, relatedToMe: true }))
        expect(wrapper.get('[data-testid="replay-summary-right-actions"]').findAll('label').map(label => label.text()))
          .toEqual(['仅看未验证任务', '仅看自己相关任务', '仅看优先任务'])
        for (const [index, value] of [unverified, related, priority].entries()) {
          await wrapper.get(`[data-testid="${keys[index]}"]`).setValue(value)
          await flushPromises()
        }
        const expected = { unverifiedOnly: unverified || undefined, relatedToMe: related || undefined, weeklyTask: priority || undefined }
        const assertTaskFilters = params => {
          for (const [key, value] of Object.entries(expected)) expect(params[key]).toBe(value)
        }
        assertTaskFilters(listReplayIssues.mock.calls.at(-1)[0])

        const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('交易码'))
        await header.get('.replay-header-filter-button').trigger('click')
        await flushPromises()
        assertTaskFilters(getReplayIssueHeaderFilterOptionCounts.mock.calls.at(-1)[0])
        await wrapper.find('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
        await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
        await flushPromises()
        expect(listReplayIssues.mock.calls.at(-1)[0].transactionCodes).toHaveLength(1)
        await wrapper.get('[data-testid="export-excel"]').trigger('click')
        await flushPromises()
        assertTaskFilters(exportReplayIssues.mock.calls.at(-1)[0])

        await wrapper.get('[data-testid="reset-filters"]').trigger('click')
        await flushPromises()
        expect(keys.map(key => wrapper.get(`[data-testid="${key}"]`).element.checked)).toEqual([unverified, related, priority])
        assertTaskFilters(listReplayIssues.mock.calls.at(-1)[0])
        expect(listReplayIssues.mock.calls.at(-1)[0].offset).toBe(0)
        expect(listReplayIssues.mock.calls.at(-1)[0].transactionCodes).toBeUndefined()
      } finally { wrapper.unmount() }
    },
  )

  it('highlights weekly task rows and supports token-protected batch replacement plus task-only querying', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.get('[data-testid="open-weekly-task"]').text()).toContain('配置优先任务')
    expect(wrapper.get('[data-testid="weekly-task-only"]').element.parentElement.textContent).toContain('仅看优先任务')
    expect(wrapper.get('[data-testid="replay-row"]').classes()).toContain('replay-weekly-task-row')
    expect(wrapper.get('[data-testid="weekly-task-badge"]').text()).toBe('优先任务')

    await wrapper.get('[data-testid="weekly-task-only"]').setValue(true)
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ weeklyTask: true }))

    await wrapper.get('[data-testid="open-weekly-task"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="weekly-task-modal"]').text()).toContain('配置优先任务')
    expect(wrapper.text()).not.toContain('本周任务')
    const checkboxes = wrapper.findAll('[data-testid="weekly-task-batch-option"]')
    await checkboxes[0].setValue(true)
    await checkboxes[1].setValue(false)
    await wrapper.get('[data-testid="weekly-task-token"]').setValue('secret')
    await wrapper.get('[data-testid="save-weekly-task"]').trigger('click')
    await flushPromises()
    expect(replaceReplayWeeklyTask).toHaveBeenCalledWith(['20260807-001'], 'secret')
  })

  it('keeps active header filters when weekly-task-only is toggled', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValue(countedOptions(['6208']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const transactionHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('交易码'))
    const transactionFilterButton = transactionHeader.get('.replay-header-filter-button')
    await transactionFilterButton.trigger('click')
    await flushPromises()
    await wrapper.find('[data-testid="header-filter-panel"] input[type="checkbox"]').setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    expect(transactionFilterButton.classes()).toContain('active')

    const weeklyTaskOnly = wrapper.get('[data-testid="weekly-task-only"]')
    await weeklyTaskOnly.setValue(true)
    await flushPromises()

    expect(transactionFilterButton.classes()).toContain('active')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      transactionCodes: ['6208'], weeklyTask: true, offset: 0,
    }))

    await weeklyTaskOnly.setValue(false)
    await flushPromises()

    expect(transactionFilterButton.classes()).toContain('active')
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      transactionCodes: ['6208'], offset: 0,
    }))
  })

  it('does not expose the retired daily report test import entry', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.find('[data-testid="open-daily-report-import"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="daily-report-import-modal"]').exists()).toBe(false)
  })

  it('places weekly report after daily report and filters the end batch by family and order', async () => {
    getReplayWeeklyReportOptions.mockResolvedValue({
      dailyBatches: [
        { batchNo: 'RPT20260901-01', family: 'RPT', generated: true },
        { batchNo: 'RPT20260903-01', family: 'RPT', generated: true },
        { batchNo: 'RPT20260908-01', family: 'RPT', generated: true },
        { batchNo: 'DZ20260902-01', family: 'DZ', generated: true },
        { batchNo: 'DZ20260909-01', family: 'DZ', generated: true },
      ],
      weeklyReports: [],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const actions = wrapper.find('.replay-toolbar-actions').text()
    expect(actions.indexOf('日报')).toBeLessThan(actions.indexOf('周报'))
    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="weekly-report-start-batch"]').element.value).toBe('RPT20260901-01')
    expect(wrapper.get('[data-testid="weekly-report-end-batch"]').findAll('option').map(option => option.attributes('value')))
      .toEqual(['RPT20260903-01', 'RPT20260908-01'])

    await wrapper.get('[data-testid="weekly-report-start-batch"]').setValue('DZ20260902-01')
    expect(wrapper.get('[data-testid="weekly-report-end-batch"]').findAll('option').map(option => option.attributes('value')))
      .toEqual(['DZ20260909-01'])
  })

  it('lists every generated weekly batch and restores its original daily range', async () => {
    const dailyBatches = [1, 8, 15, 22, 29].flatMap((day, index) => [
      { batchNo: `RPT202609${String(day).padStart(2, '0')}-01`, family: 'RPT', generated: true },
      ...(index === 0 ? [] : [{ batchNo: `RPT202609${String(day - 1).padStart(2, '0')}-01`, family: 'RPT', generated: true }]),
    ])
    const weeklyReports = [29, 22, 15, 8, 1].map((day, index) => ({
      startBatchNo: index === 4 ? 'RPT20260825-01' : `RPT202609${String(day - 7).padStart(2, '0')}-01`,
      endBatchNo: `RPT202609${String(day).padStart(2, '0')}-01`,
      family: 'RPT', generatedAt: `2026-09-${String(day).padStart(2, '0')}T18:00:00`,
      mailStatus: index === 0 ? 'SENT' : 'UNSENT',
    }))
    dailyBatches.unshift({ batchNo: 'RPT20260825-01', family: 'RPT', generated: true })
    getReplayWeeklyReportOptions.mockResolvedValue({ dailyBatches, weeklyReports })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()

    const history = wrapper.get('[data-testid="weekly-report-history-batch"]')
    expect(history.findAll('option').map(option => option.attributes('value')))
      .toEqual(['RPT20260929-01', 'RPT20260922-01', 'RPT20260915-01', 'RPT20260908-01', 'RPT20260901-01', ''])
    await history.setValue('RPT20260915-01')
    await flushPromises()

    expect(wrapper.get('[data-testid="weekly-report-start-batch"]').element.value).toBe('RPT20260908-01')
    expect(wrapper.get('[data-testid="weekly-report-end-batch"]').element.value).toBe('RPT20260915-01')
    expect(wrapper.get('[data-testid="weekly-report-start-batch"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="weekly-report-end-batch"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="weekly-report-generated-card"]').text())
      .toContain('当前周报批次RPT20260915-01')
    expect(wrapper.get('[data-testid="weekly-report-generated-card"]').text()).toContain('2026-09-15T18:00:00')
    expect(wrapper.get('[data-testid="weekly-report-mail-button"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="generate-weekly-report"]').text()).toContain('下载 Excel')
  })

  it('keeps permanent weekly reports selectable when daily source batches are unavailable', async () => {
    getReplayWeeklyReportOptions.mockResolvedValue({
      dailyBatches: [],
      weeklyReports: [{
        startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01', family: 'RPT',
        generatedAt: '2026-09-08T18:00:00', mailStatus: 'UNSENT',
      }],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="weekly-report-history-batch"]').element.value).toBe('RPT20260908-01')
    expect(wrapper.get('[data-testid="weekly-report-generated-card"]').text()).toContain('RPT20260908-01')
    expect(wrapper.get('[data-testid="generate-weekly-report"]').text()).toContain('下载 Excel')
  })

  it('switches from a generated weekly batch to a new range and excludes occupied endings', async () => {
    const dailyBatches = [
      { batchNo: 'RPT20260901-01', family: 'RPT', generated: true },
      { batchNo: 'RPT20260903-01', family: 'RPT', generated: true },
      { batchNo: 'RPT20260908-01', family: 'RPT', generated: true },
    ]
    getReplayWeeklyReportOptions
      .mockResolvedValueOnce({ dailyBatches, weeklyReports: [] })
      .mockResolvedValueOnce({
        dailyBatches,
        weeklyReports: [{
          startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260903-01', family: 'RPT',
          generatedAt: '2026-09-08T12:00:00', mailStatus: 'UNSENT',
        }],
      })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="generate-weekly-report"]').text()).toContain('生成 Excel')
    await wrapper.get('[data-testid="generate-weekly-report"]').trigger('click')
    await flushPromises()

    expect(downloadReplayWeeklyReport).toHaveBeenCalledWith('RPT20260901-01', 'RPT20260903-01')
    expect(wrapper.get('[data-testid="weekly-report-modal"]').text()).toContain('已生成，可直接下载')
    expect(wrapper.get('[data-testid="weekly-report-history-batch"]').element.value).toBe('RPT20260903-01')
    expect(wrapper.get('[data-testid="weekly-report-generated-card"]').text()).toContain('RPT20260903-01')
    expect(wrapper.get('[data-testid="generate-weekly-report"]').text()).toContain('下载 Excel')

    await wrapper.get('[data-testid="weekly-report-history-batch"]').setValue('')
    expect(wrapper.get('[data-testid="weekly-report-start-batch"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid="weekly-report-end-batch"]').findAll('option').map(option => option.attributes('value')))
      .toEqual(['RPT20260908-01'])
    expect(wrapper.get('[data-testid="generate-weekly-report"]').text()).toContain('生成 Excel')
  })

  it('sends an editable weekly report email with the generated workbook attachment', async () => {
    getReplayWeeklyReportOptions.mockResolvedValue({
      dailyBatches: [
        { batchNo: 'RPT20260901-01', family: 'RPT', generated: true },
        { batchNo: 'RPT20260908-01', family: 'RPT', generated: true },
      ],
      weeklyReports: [{
        startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01', family: 'RPT',
        generatedAt: '2026-09-08T12:00:00', mailStatus: 'UNSENT',
      }],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="weekly-report-mail-button"]').trigger('click')
    await flushPromises()

    expect(getReplayWeeklyReportMailConfig).toHaveBeenCalledWith('RPT20260901-01', 'RPT20260908-01')
    expect(wrapper.get('[data-testid="weekly-report-mail-modal"]').text()).toContain('RPT20260908-01周报.xlsx')
    await wrapper.get('[data-testid="weekly-report-mail-subject"]').setValue('自定义周报标题')
    await wrapper.get('[data-testid="weekly-report-mail-body"]').setValue('请查收周报')
    await wrapper.get('[data-testid="weekly-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="weekly-report-mail-submit"]').trigger('click')
    await flushPromises()

    expect(sendReplayWeeklyReportMail).toHaveBeenCalledWith({
      startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01',
      subject: '自定义周报标题', toEmails: ['owner@example.com'],
      ccEmails: ['leader@example.com'], body: '请查收周报', generatedReports: [],
    }, [], 'secret')
    expect(wrapper.find('[data-testid="weekly-report-mail-modal"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="weekly-report-modal"]').text()).toContain('已发送')
  })

  it('presents database-driven daily report generation and selects the first generatable batch', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260901-01', family: 'RPT', importedAt: '2026-09-01T10:00:00', previousBatchNo: null, canGenerate: false, generated: false, generatedAt: null },
      { batchNo: 'RPT20260902-01', family: 'RPT', importedAt: '2026-09-02T10:00:00', previousBatchNo: 'RPT20260901-01', canGenerate: true, generated: false, generatedAt: null },
      { batchNo: 'RPT20260903-01', family: 'RPT', importedAt: '2026-09-03T10:00:00', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, generatedAt: '2026-09-03T11:00:00' },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-modal"]').text()).toContain('生成日报')
    expect(wrapper.text()).toContain('实时从数据库生成')
    expect(wrapper.text()).not.toContain('导入时的快照')
    expect(wrapper.get('[data-testid="daily-report-batch"]').element.value).toBe('RPT20260902-01')
    expect(wrapper.get('[data-testid="daily-report-batch"]').text()).toContain('RPT20260901-01（批次数据不可用）')
    expect(wrapper.get('[data-testid="daily-report-batch"] option[value="RPT20260901-01"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="daily-report-batch"] option[value="RPT20260902-01"]').text()).toBe('RPT20260902-01')
    expect(wrapper.get('[data-testid="generate-daily-report"]').text()).toContain('生成 Excel')
  })

  it('selects and generates a first daily batch as the reporting baseline without requiring earlier reports', async () => {
    const firstBatch = {
      batchNo: 'RPT20260901-01', family: 'RPT', previousBatchNo: null, canGenerate: true, generated: false,
    }
    getReplayDailyReportBatches
      .mockResolvedValueOnce([firstBatch])
      .mockResolvedValueOnce([{ ...firstBatch, generated: true }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    const picker = wrapper.get('[data-testid="daily-report-batch"]')
    expect(picker.element.value).toBe('RPT20260901-01')
    expect(picker.get('option').element.disabled).toBe(false)
    expect(picker.get('option').text()).toBe('RPT20260901-01（统计起点）')
    const dailyExplanation = wrapper.get('[data-testid="daily-report-modal"] header p').text()
    expect(dailyExplanation).toContain('对比当前批次与上一批次')
    expect(dailyExplanation).toContain('数据完整时使用字段差异新算法')
    expect(dailyExplanation).toContain('历史数据沿用原算法')
    expect(dailyExplanation).toContain('成功率和比对通过率均输出数值')
    expect(dailyExplanation).toContain('没有上一批次时，以本批次为统计起点')
    expect(dailyExplanation).not.toContain('上一批次历史不完整时，从本批次开始统计')
    expect(wrapper.get('[data-testid="generate-daily-report"]').element.disabled).toBe(false)

    await wrapper.get('[data-testid="generate-daily-report"]').trigger('click')
    await flushPromises()

    expect(downloadReplayDailyReport).toHaveBeenCalledExactlyOnceWith('RPT20260901-01')
    expect(wrapper.get('[data-testid="daily-report-batch"] option').text()).toBe('RPT20260901-01（已生成）')
    expect(wrapper.get('[data-testid="generate-daily-report"]').text()).toContain('下载 Excel')
    expect(wrapper.get('[data-testid="daily-report-modal"]').text()).toContain('已生成，可直接下载')
  })

  it('only closes the daily report dialog from the top-right close button', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="daily-report-cancel"]').exists()).toBe(false)
    await wrapper.get('[data-testid="daily-report-mask"]').trigger('click')
    expect(wrapper.find('[data-testid="daily-report-modal"]').exists()).toBe(true)

    await wrapper.get('[data-testid="daily-report-close"]').trigger('click')
    expect(wrapper.find('[data-testid="daily-report-modal"]').exists()).toBe(false)
  })

  it('shows generated batches as direct downloads', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', family: 'RPT', importedAt: '2026-09-03T10:00:00', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, generatedAt: '2026-09-03T11:00:00' },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-batch"]').text()).toContain('RPT20260903-01（已生成）')
    expect(wrapper.get('[data-testid="generate-daily-report"]').text()).toContain('下载 Excel')
    expect(wrapper.get('[data-testid="daily-report-regenerate"]').text()).toContain('重新生成')
  })

  it('regenerates a daily report with a token and resets its mail projection', async () => {
    getReplayDailyReportBatches
      .mockResolvedValueOnce([{ batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'SENT' }])
      .mockResolvedValueOnce([{ batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, generatedAt: '2026-09-09T12:00:00', mailStatus: 'UNSENT' }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="daily-report-regenerate"]').trigger('click')
    expect(wrapper.get('[data-testid="daily-report-regenerate-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="daily-report-regenerate-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-regenerate-submit"]').trigger('click')
    await flushPromises()

    expect(regenerateReplayDailyReport).toHaveBeenCalledWith('RPT20260903-01', 'secret')
    expect(wrapper.find('[data-testid="daily-report-regenerate-modal"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="daily-report-mail-status"]').text()).toContain('未发送')
  })

  it('explains separate batch quantities and numeric legacy-compatible rates when regenerating the selected weekly report', async () => {
    getReplayWeeklyReportOptions
      .mockResolvedValueOnce({
        dailyBatches: [
          { batchNo: 'RPT20260901-01', family: 'RPT', generated: false },
          { batchNo: 'RPT20260908-01', family: 'RPT', generated: false },
        ],
        weeklyReports: [{ startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01', family: 'RPT', mailStatus: 'SENT' }],
      })
      .mockResolvedValueOnce({
        dailyBatches: [],
        weeklyReports: [{ startBatchNo: 'RPT20260901-01', endBatchNo: 'RPT20260908-01', family: 'RPT', generatedAt: '2026-09-09T12:00:00', mailStatus: 'UNSENT' }],
      })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="open-weekly-report"]').trigger('click')
    await flushPromises()

    const weeklyExplanation = wrapper.get('[data-testid="weekly-report-modal"] header p').text()
    expect(weeklyExplanation).toContain('存在日报数据')
    expect(weeklyExplanation).toContain('数量取各自批次，互不累加')
    expect(weeklyExplanation).toContain('字段差异数据完整时')
    expect(weeklyExplanation).toContain('同类全部批次的最新审核、修复结论')
    expect(weeklyExplanation).toContain('历史数据沿用原算法')
    expect(weeklyExplanation).toContain('成功率和比对通过率均输出数值')
    expect(weeklyExplanation).toContain('仅无法确认的明细数量留空并说明')
    expect(weeklyExplanation).not.toContain('历史数量缺失时留空并说明')
    await wrapper.get('[data-testid="weekly-report-regenerate"]').trigger('click')
    await wrapper.get('[data-testid="weekly-report-regenerate-token"]').setValue('secret')
    await wrapper.get('[data-testid="weekly-report-regenerate-submit"]').trigger('click')
    await flushPromises()

    expect(regenerateReplayWeeklyReport).toHaveBeenCalledWith(
      'RPT20260901-01', 'RPT20260908-01', 'secret')
    expect(wrapper.get('[data-testid="weekly-report-mail-status"]').text()).toContain('未发送')
  })

  it('shows mail actions only for generated reports and exposes failed status for retry', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260902-01', previousBatchNo: 'RPT20260901-01', canGenerate: true, generated: false, mailStatus: 'UNSENT' },
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'FAILED', mailFailureMessage: 'SMTP 连接失败' },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="daily-report-mail-button"]').exists()).toBe(false)

    await wrapper.get('[data-testid="daily-report-batch"]').setValue('RPT20260903-01')
    expect(wrapper.get('[data-testid="daily-report-mail-status"]').text()).toContain('发送失败')
    expect(wrapper.get('[data-testid="daily-report-mail-status"]').text()).toContain('SMTP 连接失败')
    expect(wrapper.get('[data-testid="daily-report-mail-button"]').text()).toContain('重新发送')
  })

  it('sends a generated report with editable configured defaults and refreshes its status', async () => {
    getReplayDailyReportBatches
      .mockResolvedValueOnce([
        { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
      ])
      .mockResolvedValueOnce([
        { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'SENT', mailSentAt: '2026-09-08T12:00:00' },
      ])
    let finishSend
    sendReplayDailyReportMail.mockImplementation(() => new Promise(resolve => { finishSend = resolve }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-mail-modal"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="daily-report-mail-subject"]').element.value).toBe('对公分布式核心回放问题日报-20260903')
    expect(wrapper.get('[data-testid="daily-report-mail-to-chip"]').text()).toContain('owner@example.com')
    expect(wrapper.get('[data-testid="daily-report-mail-cc-chip"]').text()).toContain('leader@example.com')
    expect(wrapper.get('[data-testid="daily-report-mail-to"]').element.value).toBe('')
    expect(wrapper.get('[data-testid="daily-report-mail-cc"]').element.value).toBe('')
    expect(wrapper.get('[data-testid="daily-report-mail-submit"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-testid="daily-report-mail-subject"]').setValue('自定义日报标题')
    await wrapper.get('[data-testid="daily-report-mail-to"]').setValue('owner@example.com；new@example.com')
    await wrapper.get('[data-testid="daily-report-mail-cc"]').setValue('copy@example.com')
    expect(wrapper.get('[data-testid="daily-report-mail-body"]').element.value).toBe('自动查询正文')
    await wrapper.get('[data-testid="daily-report-mail-body"]').setValue('各位好，请查收日报。')
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-mail-submit"]').trigger('click')

    expect(sendReplayDailyReportMail).toHaveBeenCalledWith({
      batchNo: 'RPT20260903-01', subject: '自定义日报标题',
      toEmails: ['owner@example.com', 'new@example.com'], ccEmails: ['leader@example.com', 'copy@example.com'],
      body: '各位好，请查收日报。', generatedReports: [],
    }, [], 'secret')
    expect(wrapper.get('[data-testid="daily-report-mail-submit"]').text()).toContain('发送中')

    finishSend({ status: 'SENT', sentAt: '2026-09-08T12:00:00' })
    await flushPromises()

    expect(wrapper.find('[data-testid="daily-report-mail-modal"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="daily-report-modal"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="daily-report-mail-status"]').text()).toContain('已发送')
    expect(wrapper.get('[data-testid="daily-report-mail-button"]').text()).toContain('重新发送')
  })

  it('regenerates the editable body when generated attachments change but not for local files', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayReportAttachmentOptions.mockResolvedValue({
      items: [{ period: 'DAILY', batchNo: 'DZ20260902-01', endBatchNo: 'DZ20260902-01', family: 'DZ', fileName: '账务日报-20260902.xlsx', fileSize: 2048 }],
      page: 0, size: 20, total: 1,
    })
    previewReplayReportMailBody.mockImplementation((currentReport, generatedReports) => Promise.resolve({
      body: generatedReports.length ? '自动查询和账务正文' : '自动查询正文',
    }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()
    const body = wrapper.get('[data-testid="daily-report-mail-body"]')
    expect(body.element.value).toBe('自动查询正文')
    await body.setValue('用户手工正文')

    await wrapper.get('[data-testid="mail-add-generated"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="mail-generated-option-DAILY||DZ20260902-01"]').trigger('click')
    await flushPromises()
    expect(previewReplayReportMailBody).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-testid="daily-report-mail-body"]').element.value).toBe('自动查询和账务正文')

    await wrapper.get('[data-testid="daily-report-mail-body"]').setValue('再次手工修改')
    const local = new File(['excel'], '本地补充.xlsx')
    const input = wrapper.get('[data-testid="mail-local-files"]')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [local] })
    await input.trigger('change')
    await flushPromises()
    expect(previewReplayReportMailBody).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-testid="daily-report-mail-body"]').element.value).toBe('再次手工修改')
  })

  it('keeps the last body and blocks sending when attachment body preview fails', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayReportAttachmentOptions.mockResolvedValue({
      items: [{ period: 'DAILY', batchNo: 'DZ20260902-01', endBatchNo: 'DZ20260902-01', family: 'DZ', fileName: '账务日报-20260902.xlsx', fileSize: 2048 }],
      page: 0, size: 20, total: 1,
    })
    previewReplayReportMailBody
      .mockResolvedValueOnce({ body: '自动查询正文' })
      .mockRejectedValueOnce(new Error('覆盖汇总合计不一致'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-body"]').setValue('用户保留正文')
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="mail-add-generated"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="mail-generated-option-DAILY||DZ20260902-01"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-mail-body"]').element.value).toBe('用户保留正文')
    expect(wrapper.get('[data-testid="daily-report-mail-modal"]').text()).toContain('覆盖汇总合计不一致')
    expect(wrapper.get('[data-testid="daily-report-mail-submit"]').attributes('disabled')).toBeDefined()
  })

  it('collapses blank lines when pasting and submitting a report mail body', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayDailyReportMailConfig.mockResolvedValue({
      batchNo: 'RPT20260903-01', subject: '日报标题',
      toEmails: ['owner@example.com'], ccEmails: [], body: '', status: 'UNSENT',
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    const body = wrapper.get('[data-testid="daily-report-mail-body"]')
    await body.setValue('第一行\r\n\r\n第二行\n\n\n1. 第一项\r\n2. 第二项')
    expect(body.element.value).toBe('第一行\n第二行\n1. 第一项\n2. 第二项')

    await body.setValue('第一行\n\n第二行')
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-mail-submit"]').trigger('click')
    await flushPromises()

    expect(sendReplayDailyReportMail).toHaveBeenCalledWith(expect.objectContaining({
      body: '第一行\n第二行',
    }), [], 'secret')
  })

  it('passes selected generated reports and local Excel files to daily mail sending', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayReportAttachmentOptions.mockResolvedValue({
      items: [{ batchNo: 'DZ20260902-01', family: 'DZ', fileName: 'DZ20260902-01日报.xlsx', fileSize: 2048 }],
      page: 0, size: 20, total: 1,
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="mail-add-generated"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="mail-generated-option-DAILY||DZ20260902-01"]').trigger('click')
    const local = new File(['excel'], '本地补充.xlsx')
    const input = wrapper.get('[data-testid="mail-local-files"]')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [local] })
    await input.trigger('change')
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-mail-submit"]').trigger('click')
    await flushPromises()

    expect(sendReplayDailyReportMail).toHaveBeenCalledWith(expect.objectContaining({
      batchNo: 'RPT20260903-01', generatedReports: [{
        period: 'DAILY', startBatchNo: null, endBatchNo: 'DZ20260902-01',
      }],
    }), [local], 'secret')
  })

  it('renders configured mail recipients as removable tags and accepts pasted addresses', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayDailyReportMailConfig.mockResolvedValue({
      batchNo: 'RPT20260903-01', subject: '对公分布式核心回放问题日报-20260903',
      toEmails: ['owner@example.com', 'second@example.com'], ccEmails: ['leader@example.com'],
      body: '默认正文', status: 'UNSENT',
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('[data-testid="daily-report-mail-to-chip"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="daily-report-mail-cc-chip"]')).toHaveLength(1)
    await wrapper.get('[data-testid="daily-report-mail-to"]').trigger('paste', {
      clipboardData: { getData: () => 'new@example.com；OWNER@example.com,third@example.com' },
    })
    expect(wrapper.findAll('[data-testid="daily-report-mail-to-chip"]')).toHaveLength(4)

    await wrapper.findAll('[data-testid="daily-report-mail-to-remove"]')[1].trigger('click')
    expect(wrapper.findAll('[data-testid="daily-report-mail-to-chip"]')).toHaveLength(3)
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-mail-submit"]').trigger('click')
    await flushPromises()

    expect(sendReplayDailyReportMail).toHaveBeenCalledWith(expect.objectContaining({
      toEmails: ['owner@example.com', 'new@example.com', 'third@example.com'],
      ccEmails: ['leader@example.com'],
      generatedReports: [],
    }), [], 'secret')
  })

  it('shows recipient counts and keeps large address lists in scrollable editors', async () => {
    const toEmails = Array.from({ length: 23 }, (_, index) => `recipient-${index + 1}@example.com`)
    const ccEmails = Array.from({ length: 21 }, (_, index) => `copy-${index + 1}@example.com`)
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayDailyReportMailConfig.mockResolvedValue({
      batchNo: 'RPT20260903-01', subject: '对公分布式核心回放问题日报-20260903',
      toEmails, ccEmails, body: '默认正文', status: 'UNSENT',
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-mail-to-label"]').text()).toBe('收件人（23）')
    expect(wrapper.get('[data-testid="daily-report-mail-cc-label"]').text()).toBe('抄送（21）')
    expect(wrapper.get('[data-testid="daily-report-mail-to-editor"]').classes()).toContain('replay-mail-address-editor-scrollable')
    expect(wrapper.get('[data-testid="daily-report-mail-cc-editor"]').classes()).toContain('replay-mail-address-editor-scrollable')
  })

  it('keeps the mail dialog open on backdrop clicks and closes it from cancel or the top-right button', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260903-01', previousBatchNo: 'RPT20260902-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayDailyReportMailConfig.mockResolvedValue({
      batchNo: 'RPT20260903-01', subject: '对公分布式核心回放问题日报-20260903',
      toEmails: ['owner@example.com'], ccEmails: [], body: '默认正文', status: 'UNSENT',
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="daily-report-mail-mask"]').trigger('click')
    expect(wrapper.find('[data-testid="daily-report-mail-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="daily-report-mail-cancel"]').trigger('click')
    expect(wrapper.find('[data-testid="daily-report-mail-modal"]').exists()).toBe(false)

    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-close"]').trigger('click')
    expect(wrapper.find('[data-testid="daily-report-mail-modal"]').exists()).toBe(false)
  })

  it('keeps the mail dialog open and displays a synchronous send failure', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'DZ20260908-01', previousBatchNo: 'DZ20260907-01', canGenerate: true, generated: true, mailStatus: 'UNSENT' },
    ])
    getReplayDailyReportMailConfig.mockResolvedValue({
      batchNo: 'DZ20260908-01', subject: '对公分布式核心回放问题日报-20260908',
      toEmails: ['owner@example.com'], ccEmails: [], body: '默认正文', status: 'UNSENT',
    })
    sendReplayDailyReportMail.mockRejectedValue(new Error('邮件服务器不可用'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-button"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="daily-report-mail-body"]').setValue('日报正文')
    await wrapper.get('[data-testid="daily-report-mail-token"]').setValue('secret')
    await wrapper.get('[data-testid="daily-report-mail-submit"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-mail-modal"]').text()).toContain('发送失败：邮件服务器不可用')
    expect(wrapper.get('[data-testid="daily-report-mail-body"]').element.value).toBe('日报正文')
  })

  it('shows the batch-list load error instead of the empty-data state', async () => {
    getReplayDailyReportBatches.mockRejectedValue(new Error('服务暂不可用'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()

    const modal = wrapper.get('[data-testid="daily-report-modal"]')
    expect(modal.text()).toContain('加载日报列表失败：服务暂不可用')
    expect(modal.text()).not.toContain('暂无可生成日报的批次')
  })

  it('keeps the daily report modal open when generation reports no previous batch data', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260902-01', family: 'RPT', importedAt: '2026-09-02T10:00:00', previousBatchNo: 'RPT20260901-01', canGenerate: true },
    ])
    downloadReplayDailyReport.mockRejectedValue(new Error('没有上批次数据'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="generate-daily-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-modal"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('生成失败：没有上批次数据')
  })

  it('keeps the modal open and switches to download after first generation', async () => {
    getReplayDailyReportBatches
      .mockResolvedValueOnce([
        { batchNo: 'RPT20260902-01', family: 'RPT', importedAt: '2026-09-02T10:00:00', previousBatchNo: 'RPT20260901-01', canGenerate: true, generated: false, generatedAt: null },
      ])
      .mockResolvedValueOnce([
        { batchNo: 'RPT20260902-01', family: 'RPT', importedAt: '2026-09-02T10:00:00', previousBatchNo: 'RPT20260901-01', canGenerate: true, generated: true, generatedAt: '2026-09-02T11:00:00' },
      ])
    downloadReplayDailyReport.mockResolvedValue({ fileName: 'RPT20260902-01批次日报.xlsx' })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="generate-daily-report"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="daily-report-modal"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="daily-report-modal"]').text()).toContain('已生成，可直接下载')
    expect(wrapper.get('[data-testid="daily-report-batch"]').element.value).toBe('RPT20260902-01')
    expect(wrapper.get('[data-testid="daily-report-batch"]').text()).toContain('RPT20260902-01（已生成）')
    expect(wrapper.get('[data-testid="generate-daily-report"]').text()).toContain('下载 Excel')
  })

  it('shows generation progress while the database report is being created', async () => {
    getReplayDailyReportBatches.mockResolvedValue([
      { batchNo: 'RPT20260902-01', family: 'RPT', importedAt: '2026-09-02T10:00:00', previousBatchNo: 'RPT20260901-01', canGenerate: true },
    ])
    let finishGeneration
    downloadReplayDailyReport.mockImplementation(() => new Promise((resolve) => {
      finishGeneration = resolve
    }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="open-daily-report"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="generate-daily-report"]').trigger('click')

    expect(wrapper.get('[data-testid="generate-daily-report"]').text()).toContain('生成中…')

    finishGeneration({ fileName: 'RPT20260902-01批次日报.xlsx' })
    await flushPromises()
  })

  it('opens the group summary by click and closes it only from the explicit X button', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const groupEntry = wrapper.get('[data-testid="group-summary-entry"]')
    await groupEntry.trigger('mouseenter')
    await flushPromises()
    expect(getReplayIssueGroupSummaries).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="summary-modal-mask"]').exists()).toBe(false)

    await groupEntry.trigger('click')
    await flushPromises()
    expect(getReplayIssueGroupSummaries).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-testid="summary-modal"]').attributes('aria-label')).toBe('各组问题数')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('贷款组')

    await wrapper.get('[data-testid="summary-modal-mask"]').trigger('click')
    expect(wrapper.find('[data-testid="summary-modal"]').exists()).toBe(true)

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    expect(wrapper.find('[data-testid="summary-modal"]').exists()).toBe(false)
  })

  it('keeps a minimized group summary isolated from later toolbar filters and refreshes it on restore', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="replay-type-dz-modal"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="minimize-summary-modal"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="summary-modal-mask"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="group-summary-entry"]').attributes('data-window-state')).toBe('minimized')

    await wrapper.get('[data-testid="replay-type-query-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="replay-type-dz-modal"]').attributes('aria-pressed')).toBe('true')
    expect(getReplayIssueGroupSummaries).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'DZ' })
    expect(getReplayIssueGroupSummaries).toHaveBeenCalledTimes(3)
  })

  it('switches statistics windows in sequence and can leave all three minimized', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="group-summary-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.get('[data-testid="person-ranking-entry"]').attributes('data-window-state')).toBe('open')

    await wrapper.get('[data-testid="planned-completion-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="person-ranking-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.get('[data-testid="planned-completion-entry"]').attributes('data-window-state')).toBe('open')

    await wrapper.get('[data-testid="minimize-completion-modal"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="group-summary-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.get('[data-testid="person-ranking-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.get('[data-testid="planned-completion-entry"]').attributes('data-window-state')).toBe('minimized')
    expect(wrapper.findAll('[aria-modal="true"]')).toHaveLength(0)
  })

  it('animates the dialog and backdrop in opposite directions for restore and minimize', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await wrapper.vm.$nextTick()
    await Promise.resolve()
    expect(wrapper.get('[data-testid="summary-modal"]').classes()).toContain('is-window-restoring')
    expect(wrapper.get('[data-testid="summary-modal-mask"]').classes()).toContain('is-window-backdrop-restoring')
    wrapper.get('[data-testid="summary-modal"]').element.dispatchEvent(new Event('animationend'))
    await flushPromises()

    await wrapper.get('[data-testid="minimize-summary-modal"]').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-testid="summary-modal"]').classes()).toContain('is-window-minimizing')
    expect(wrapper.get('[data-testid="summary-modal-mask"]').classes()).toContain('is-window-backdrop-minimizing')
    wrapper.get('[data-testid="summary-modal"]').element.dispatchEvent(new Event('animationend'))
    await flushPromises()

    expect(wrapper.get('[data-testid="group-summary-entry"]').attributes('data-window-state')).toBe('minimized')
  })

  it('ignores a stale summary response after X closes the window', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    let resolveFirst
    getReplayIssueGroupSummaries
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValueOnce([{ groupName: '存款组', totalCount: 2 }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await vi.waitFor(() => expect(resolveFirst).toBeTypeOf('function'))
    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    resolveFirst([{ groupName: '贷款组', totalCount: 99 }])
    await flushPromises()
    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('存款组')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).not.toContain('99')
    expect(getReplayIssueGroupSummaries).toHaveBeenCalledTimes(2)
  })

  it('keeps the last successful summary rows visible when restore refresh fails', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('贷款组')
    await wrapper.get('[data-testid="minimize-summary-modal"]').trigger('click')
    await flushPromises()
    getReplayIssueGroupSummaries.mockRejectedValueOnce(new Error('network down'))

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="summary-modal"]').text()).toContain('数据刷新失败，请稍后重试：network down')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('贷款组')
    expect(wrapper.get('[data-testid="group-summary-entry"]').attributes('data-window-state')).toBe('open')
  })

  it('opens the developer ranking by click without loading the group summary', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    expect(getReplayIssuePersonRankings).toHaveBeenCalledTimes(1)
    expect(getReplayIssueGroupSummaries).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="summary-modal"]').attributes('aria-label')).toBe('各组开发负责人问题排名')
    await wrapper.findAll('[data-testid="person-ranking-group-tab"]')[1].trigger('click')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('张三(c-zhangs3)、李四(c-lisi)')
  })

  it('shows the three-status schedule ratio and loads date counts in the ranking side panel', async () => {
    getReplayIssuePersonRankings.mockResolvedValueOnce([
      { rank: 1, groupName: '存款组', developer: '张三(c-zhangs3)', newCount: 1, openCount: 1, reopenedCount: 1, schedulePlannedCount: 2, scheduleTotalCount: 3, pendingTotalCount: 3, totalCount: 3 },
    ])
    getReplayIssuePersonSchedule.mockResolvedValueOnce({
      groupName: '存款组', developer: '张三(c-zhangs3)', scheduleTotalCount: 3,
      schedulePlannedCount: 2, scheduleUnplannedCount: 1,
      dateCounts: [
        { plannedCompletionDate: '2026-07-01', count: 1 },
        { plannedCompletionDate: '2026-07-02', count: 1 },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="person-schedule-header"]').text())
      .toContain('排期（新建+打开+重新打开）')
    expect(wrapper.get('[data-testid="person-schedule-张三(c-zhangs3)"]').text()).toBe('2 / 3')
    await wrapper.get('[data-testid="person-schedule-张三(c-zhangs3)"]').trigger('click')
    await flushPromises()

    expect(getReplayIssuePersonSchedule).toHaveBeenCalledWith({
      replayType: 'ALL', groupBy: 'issueDomain', groupName: '存款组', developer: '张三(c-zhangs3)',
    })
    const panel = wrapper.get('[data-testid="person-schedule-panel"]')
    expect(panel.text()).not.toContain('三状态总数')
    expect(panel.text()).not.toContain('已排期')
    expect(panel.text()).not.toContain('未排期')
    expect(panel.text()).toContain('按计划日期汇总')
    expect(panel.text()).toContain('2026-07-01')
    expect(panel.text()).toContain('2026-07-02')
  })

  it('defaults statistics to issue domain and keeps summary modal grouping isolated from the toolbar', async () => {
    getReplayIssueStats.mockImplementation(({ groupBy } = {}) => Promise.resolve({
      total: 2,
      groupCounts: groupBy === 'issueDomain'
        ? { 迁移组: { total: 1 }, 平台组: { total: 1 } }
        : { 公共组: { total: 1 }, 存款组: { total: 1 } },
    }))
    getReplayIssueGroupSummaries.mockImplementation(({ groupBy } = {}) => Promise.resolve(
      groupBy === 'issueDomain'
        ? [
            { groupName: '迁移组', totalCount: 1 },
            { groupName: '平台组', totalCount: 1 },
          ]
        : [{ groupName: '公共组', totalCount: 2 }],
    ))
    getReplayIssuePersonRankings.mockImplementation(({ groupBy } = {}) => Promise.resolve(
      groupBy === 'issueDomain'
        ? [{ rank: 1, groupName: '迁移组', developer: '张三(c-zhangs3)', totalCount: 1 }]
        : [{ rank: 1, groupName: '存款组', developer: '张三(c-zhangs3)', totalCount: 1 }],
    ))

    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(getReplayIssueStats).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'ALL' })
    expect(wrapper.get('[data-testid="stats-group-issue-domain-toolbar"]').attributes('aria-pressed')).toBe('true')

    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()
    expect(getReplayIssuePersonRankings).toHaveBeenLastCalledWith({ groupBy: 'issueDomain', replayType: 'ALL' })
    const statsCallsBeforeModalSwitch = getReplayIssueStats.mock.calls.length

    await wrapper.get('[data-testid="stats-group-domain-modal"]').trigger('click')
    await flushPromises()

    expect(getReplayIssueStats).toHaveBeenCalledTimes(statsCallsBeforeModalSwitch)
    expect(getReplayIssuePersonRankings).toHaveBeenLastCalledWith({ groupBy: 'domain', replayType: 'ALL' })
    expect(wrapper.get('[data-testid="stats-group-issue-domain-toolbar"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="stats-group-domain-modal"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('[data-testid="person-ranking-group-tab"]').map(tab => tab.text())).toEqual(['存款组', '贷款组', '公共组', '结算组'])
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('张三(c-zhangs3)')

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await wrapper.get('[data-testid="stats-group-domain-toolbar"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    expect(getReplayIssueStats).toHaveBeenLastCalledWith({ groupBy: 'domain', replayType: 'ALL' })
    expect(getReplayIssueGroupSummaries).toHaveBeenLastCalledWith({ groupBy: 'domain', replayType: 'ALL' })
    expect(wrapper.get('[data-testid="stats-group-domain-modal"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('公共组')
  })

  it('uses the approved pending and fixed column segments in both summary tables', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="group-summary-entry"]').trigger('click')
    await flushPromises()
    const groupHeaders = wrapper.findAll('[data-testid="summary-modal"] thead th')
    expect(groupHeaders.map(header => header.text())).toEqual([
      '分组', '新建', '打开', '重新打开', '延后修复', '修复待验证', '未修复总数', '无需处理', '已修复', '已修复总数',
    ])
    expect(groupHeaders.slice(1, 7).every(header => header.classes('is-pending-segment'))).toBe(true)
    expect(groupHeaders.slice(7).every(header => header.classes('is-fixed-segment'))).toBe(true)
    expect(groupHeaders[6].classes()).toContain('is-segment-total')
    expect(groupHeaders[9].classes()).toContain('is-segment-total')
    expect(groupHeaders.map(header => header.text())).not.toContain('总数')

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()
    const personHeaders = wrapper.findAll('[data-testid="summary-modal"] thead th')
    expect(personHeaders.map(header => header.text())).toEqual([
      '排名', '分组', '开发负责人', '排期（新建+打开+重新打开）\n已排 / 总数', '新建', '打开', '重新打开', '延后修复', '修复待验证', '未修复总数', '无需处理', '已修复', '已修复总数',
    ])
    expect(personHeaders[3].classes()).toContain('is-schedule-segment')
    expect(personHeaders.slice(4, 10).every(header => header.classes('is-pending-segment'))).toBe(true)
    expect(personHeaders.slice(10).every(header => header.classes('is-fixed-segment'))).toBe(true)
  })

  it('defaults developer rankings to deposit, switches among issue-domain groups, and resets after reopening', async () => {
    getReplayIssuePersonRankings.mockResolvedValue([
      { rank: 1, groupName: '存款组', developer: '存款负责人', newCount: 1, openCount: 2, reopenedCount: 0, deferredCount: 0, pendingVerificationCount: 0, pendingTotalCount: 3, noActionCount: 0, fixedCount: 1, fixedTotalCount: 1, totalCount: 4 },
      { rank: 1, groupName: '贷款组', developer: '贷款负责人', newCount: 2, openCount: 3, reopenedCount: 0, deferredCount: 0, pendingVerificationCount: 0, pendingTotalCount: 5, noActionCount: 0, fixedCount: 2, fixedTotalCount: 2, totalCount: 7 },
      { rank: 1, groupName: '公共组', developer: '公共负责人', newCount: 3, openCount: 4, reopenedCount: 0, deferredCount: 0, pendingVerificationCount: 0, pendingTotalCount: 7, noActionCount: 0, fixedCount: 3, fixedTotalCount: 3, totalCount: 10 },
      { rank: 1, groupName: '结算组', developer: '结算负责人', newCount: 4, openCount: 5, reopenedCount: 0, deferredCount: 0, pendingVerificationCount: 0, pendingTotalCount: 9, noActionCount: 0, fixedCount: 4, fixedTotalCount: 4, totalCount: 13 },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    const tabs = wrapper.findAll('[data-testid="person-ranking-group-tab"]')
    expect(tabs.map(tab => tab.text())).toEqual(['存款组', '贷款组', '公共组', '结算组', '迁移组', '平台组'])
    expect(tabs.map(tab => tab.attributes('data-active'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false'])
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('存款负责人')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).not.toContain('贷款负责人')

    await tabs[1].trigger('click')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('贷款负责人')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).not.toContain('存款负责人')
    expect(getReplayIssuePersonRankings).toHaveBeenCalledTimes(1)

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('[data-testid="person-ranking-group-tab"]')[0].attributes('data-active')).toBe('true')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('存款负责人')
  })

  it('preserves unresolved-first API order and renumbers rankings inside the selected group', async () => {
    getReplayIssuePersonRankings.mockResolvedValue([
      { rank: 2, groupName: '存款组', developer: '未修复较多', pendingTotalCount: 8, totalCount: 9 },
      { rank: 6, groupName: '存款组', developer: '总数较多但未修复较少', pendingTotalCount: 3, totalCount: 20 },
      { rank: 1, groupName: '贷款组', developer: '贷款负责人01', pendingTotalCount: 5, totalCount: 30 },
    ])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
    await flushPromises()

    const rows = wrapper.findAll('[data-testid="summary-modal"] tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows.map(row => row.findAll('td')[0].text())).toEqual(['1', '2'])
    expect(rows.map(row => row.findAll('td')[2].text())).toEqual(['未修复较多', '总数较多但未修复较少'])
  })

  it('copies only the selected developer-ranking group', async () => {
    getReplayIssuePersonRankings.mockResolvedValue([
      { rank: 1, groupName: '存款组', developer: '存款负责人', newCount: 1, openCount: 2, reopenedCount: 0, schedulePlannedCount: 2, scheduleTotalCount: 3, deferredCount: 0, pendingVerificationCount: 0, pendingTotalCount: 3, noActionCount: 0, fixedCount: 1, fixedTotalCount: 1, totalCount: 4 },
      { rank: 1, groupName: '贷款组', developer: '贷款负责人', newCount: 2, openCount: 3, reopenedCount: 5, schedulePlannedCount: 7, scheduleTotalCount: 10, deferredCount: 4, pendingVerificationCount: 6, pendingTotalCount: 20, noActionCount: 1, fixedCount: 7, fixedTotalCount: 8, totalCount: 28 },
    ])
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })

    try {
      const wrapper = mount(ReplayIssuePage)
      await flushPromises()
      await wrapper.get('[data-testid="person-ranking-entry"]').trigger('click')
      await flushPromises()
      await wrapper.findAll('[data-testid="person-ranking-group-tab"]')[1].trigger('click')
      await wrapper.get('[data-testid="copy-person-ranking"]').trigger('click')
      await flushPromises()

      expect(writeText).toHaveBeenCalledWith(
        '排名\t分组\t开发负责人\t排期（新建+打开+重新打开）-已排/总数\t新建\t打开\t重新打开\t延后修复\t修复待验证\t未修复总数\t无需处理\t已修复\t已修复总数\n1\t贷款组\t贷款负责人\t7 / 10\t2\t3\t5\t4\t6\t20\t1\t7\t8',
      )
      expect(writeText.mock.calls[0][0]).not.toContain('存款负责人')
    } finally {
      if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
      else delete navigator.clipboard
      if (secureContextDescriptor) Object.defineProperty(window, 'isSecureContext', secureContextDescriptor)
      else delete window.isSecureContext
    }
  })

  it('loads summary data only after a click and reloads it after closing and reopening', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(getReplayIssueGroupSummaries).not.toHaveBeenCalled()
    expect(getReplayIssuePersonRankings).not.toHaveBeenCalled()

    const groupEntry = wrapper.get('[data-testid="group-summary-entry"]')
    await groupEntry.trigger('click')
    await flushPromises()
    expect(getReplayIssueGroupSummaries).toHaveBeenCalledTimes(1)
    expect(getReplayIssuePersonRankings).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="summary-modal"] thead').text()).toContain('分组')
    expect(wrapper.get('[data-testid="summary-modal"] thead').text()).toContain('修复待验证')
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).toContain('贷款组')

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    expect(wrapper.find('[data-testid="summary-modal"]').exists()).toBe(false)
    await groupEntry.trigger('click')
    await flushPromises()
    expect(getReplayIssueGroupSummaries).toHaveBeenCalledTimes(2)
  })

  it('renders the compact four-group summary while keeping the person ranking scrollable', async () => {
    getReplayIssueGroupSummaries.mockResolvedValue([
      { groupName: '贷款组', totalCount: 30 },
      { groupName: '测试组-应忽略', totalCount: 99 },
      { groupName: '结算组', totalCount: 40 },
      { groupName: '公共组', totalCount: 10 },
      { groupName: '存款组', totalCount: 20 },
    ])
    getReplayIssuePersonRankings.mockResolvedValue(Array.from({ length: 30 }, (_, index) => ({
      rank: index + 1,
      groupName: '存款组',
      developer: `开发负责人${String(index + 1).padStart(2, '0')}(c-dev${index + 1})`,
      newCount: index + 1,
      openCount: index + 2,
      deferredCount: index + 3,
      reopenedCount: index + 4,
      pendingVerificationCount: index + 5,
      totalCount: index + 15,
    })))

    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const groupEntry = wrapper.get('[data-testid="group-summary-entry"]')
    await groupEntry.trigger('click')
    await flushPromises()
    const groupRows = wrapper.findAll('[data-testid="summary-modal"] tbody tr')
    expect(groupRows).toHaveLength(4)
    expect(groupRows.map((row) => row.find('td').text())).toEqual(['公共组', '存款组', '贷款组', '结算组'])
    expect(wrapper.get('[data-testid="summary-modal"] tbody').text()).not.toContain('测试组-应忽略')
    expect(wrapper.get('[data-testid="summary-modal"]').classes()).toContain('replay-summary-modal-group')

    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    const personEntry = wrapper.get('[data-testid="person-ranking-entry"]')
    await personEntry.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="summary-modal"] tbody tr')).toHaveLength(30)
    expect(wrapper.get('[data-testid="summary-modal"]').classes()).toContain('replay-summary-modal-person')
  })

  it('deduplicates repeated clicks while a summary request is running', async () => {
    let resolveRequest
    getReplayIssuePersonRankings.mockReturnValueOnce(new Promise((resolve) => { resolveRequest = resolve }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const entry = wrapper.get('[data-testid="person-ranking-entry"]')
    await entry.trigger('click')
    await entry.trigger('click')
    expect(getReplayIssuePersonRankings).toHaveBeenCalledTimes(1)

    resolveRequest([])
    await flushPromises()
    await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
    await entry.trigger('click')
    await flushPromises()
    expect(getReplayIssuePersonRankings).toHaveBeenCalledTimes(2)
  })

  it('copies visible modal tables as TSV including their title rows', async () => {
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })

    try {
      const wrapper = mount(ReplayIssuePage)
      await flushPromises()

      const groupEntry = wrapper.get('[data-testid="group-summary-entry"]')
      await groupEntry.trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="copy-group-summary"]').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenLastCalledWith(
        '分组\t新建\t打开\t重新打开\t延后修复\t修复待验证\t未修复总数\t无需处理\t已修复\t已修复总数\n贷款组\t1\t8\t2\t3\t1\t15\t2\t4\t6',
      )

      await wrapper.get('[data-testid="close-summary-modal"]').trigger('click')
      const personEntry = wrapper.get('[data-testid="person-ranking-entry"]')
      await personEntry.trigger('click')
      await flushPromises()
      expect(wrapper.get('[data-testid="summary-modal"]').text()).toContain('各组开发负责人问题排名')
      await wrapper.findAll('[data-testid="person-ranking-group-tab"]')[1].trigger('click')
      await wrapper.get('[data-testid="copy-person-ranking"]').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenLastCalledWith(
        '排名\t分组\t开发负责人\t排期（新建+打开+重新打开）-已排/总数\t新建\t打开\t重新打开\t延后修复\t修复待验证\t未修复总数\t无需处理\t已修复\t已修复总数\n1\t贷款组\t张三(c-zhangs3)、李四(c-lisi)\t5 / 7\t1\t5\t1\t2\t1\t10\t2\t3\t5',
      )
    } finally {
      if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
      else delete navigator.clipboard
      if (secureContextDescriptor) Object.defineProperty(window, 'isSecureContext', secureContextDescriptor)
      else delete window.isSecureContext
    }
  })

  it('exports all rows using the current filters', async () => {
    getReplayIssueHeaderFilterOptionCounts.mockResolvedValueOnce(countedOptions(['公共组']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const domainHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('领域'))
    await domainHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="export-excel"]').trigger('click')
    await flushPromises()

    expect(exportReplayIssues).toHaveBeenCalledWith(expect.objectContaining({
      groupNames: ['公共组'],
    }))
  })

  it('keeps domain and sandbox available through header filters', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    for (const label of ['领域', '是否沙箱']) {
      const header = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf(label))
      expect(header.find('.replay-header-filter-button').exists()).toBe(true)
    }
  })

  it('loads formal import metadata and exposes occurrence rounds through the header filter', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const occurrenceHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('出现批次'))
    await occurrenceHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()

    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({ field: 'occurrenceBatch' }))
    expect(getReplayImportRounds).toHaveBeenCalledTimes(1)
  })

  it('shows the batch previous noon and keeps a manual release while workbook preview is pending', async () => {
    let resolveBatch
    readImportBatch.mockImplementationOnce(()=>new Promise(resolve=>{resolveBatch=resolve}))
    const w=mount(ReplayIssuePage);await flushPromises()
    await w.get('[data-testid="open-import"]').trigger('click')
    const input=w.get('[data-testid="import-file"]')
    Object.defineProperty(input.element,'files',{value:[new File(['x'],'issues.xlsx')]})
    await input.trigger('change')
    const release=w.get('[data-testid="import-release-at"]')
    expect(release.attributes('step')).toBe('1')
    expect(w.get('[data-testid="submit-import"]').attributes('disabled')).toBeDefined()
    await release.setValue('2026-10-13T11:30:01')
    resolveBatch('RPT20261015-001');await flushPromises()
    expect(release.element.value).toBe('2026-10-13T11:30:01')
    await release.setValue('')
    expect(w.get('[data-testid="submit-import"]').attributes('disabled')).toBeDefined()
    w.unmount()
  })
  it('defaults the release input from the file batch date rather than today', async () => {
    readImportBatch.mockResolvedValueOnce('DZ20240301-001')
    const w=mount(ReplayIssuePage);await flushPromises()
    await w.get('[data-testid="open-import"]').trigger('click')
    const input=w.get('[data-testid="import-file"]')
    Object.defineProperty(input.element,'files',{value:[new File(['x'],'issues.xlsx')]})
    await input.trigger('change');await flushPromises()
    expect(w.get('[data-testid="import-release-at"]').element.value).toMatch(/^2024-02-29T12:00(?::00)?$/)
    w.unmount()
  })
  it('successful import reports counts and refreshes stats options and first page', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    const selectedFile = await openImport(wrapper)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()

    expect(importReplayIssues).toHaveBeenCalledWith(selectedFile, 'secret', 'QUERY', '2026-10-14 12:00:01')
    expect(wrapper.text()).toContain('导入完成：16 条')
    expect(wrapper.text()).toContain('新增 0 条')
    expect(wrapper.text()).toContain('忽略 0 条')
    expect(getReplayIssueStats).toHaveBeenCalledTimes(2)
    expect(getReplayIssueOptions).toHaveBeenCalledTimes(2)
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    expect(wrapper.find('[data-testid="open-import-reopen-records"]').exists()).toBe(false)
  })

  it('distinguishes inherited reopenings and opens statistics without hidden import or issue filters', async () => {
    importReplayIssues.mockResolvedValueOnce({ totalRows: 16, createdRows: 0, updatedRows: 16, ignoredRows: 0, reopenedRows: 2, inheritedReopenedRows: 5, importRoundId: 1022 })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await openImport(wrapper)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('本次新增重开 2 次')
    expect(wrapper.text()).toContain('继承重开状态 5 条（不计次）')
    await wrapper.get('[data-testid="import-type-dz"]').setValue(true)
    await wrapper.get('[data-testid="open-import-reopen-records"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.findComponent({ name: 'ReplayReopenLedgerModal' }).exists()).toBe(true))
    const ledger = wrapper.findComponent({ name: 'ReplayReopenLedgerModal' })
    expect(ledger.props('sourceRoundId')).toBeUndefined()
    expect(ledger.props('issueKey')).toBeUndefined()
    expect(ledger.attributes('source-round-id')).toBeUndefined()
    expect(ledger.attributes('issue-key')).toBeUndefined()
    expect(ledger.props('replayType')).toBe('QUERY')
    expect(wrapper.find('[data-testid="submit-import"]').exists()).toBe(false)
    await ledger.vm.$emit('close')
    await flushPromises()
    await wrapper.get('[data-testid="open-reopen-ledger"]').trigger('click')
    await flushPromises()
    const toolbarStatistics = wrapper.findComponent({ name: 'ReplayReopenLedgerModal' })
    expect(toolbarStatistics.props('sourceRoundId')).toBeUndefined()
    expect(toolbarStatistics.attributes('source-round-id')).toBeUndefined()
    await toolbarStatistics.vm.$emit('close')
    await flushPromises()
    await wrapper.get('[data-testid="reopen-count-1"]').trigger('click')
    await flushPromises()
    const rowStatistics = wrapper.findComponent({ name: 'ReplayReopenLedgerModal' })
    expect(rowStatistics.props('issueKey')).toBeUndefined()
    expect(rowStatistics.attributes('issue-key')).toBeUndefined()
    wrapper.unmount()
  })

  it('defaults formal import to query, submits dz, and has no full refresh entry', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.find('[data-testid="open-full-refresh"]').exists()).toBe(false)
    const selectedFile = await openImport(wrapper)
    expect(wrapper.get('[data-testid="import-type-query"]').element.checked).toBe(true)

    await wrapper.get('[data-testid="import-type-dz"]').setValue(true)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()

    expect(importReplayIssues).toHaveBeenCalledWith(selectedFile, 'secret', 'DZ', '2026-10-14 12:00:01')
    expect(wrapper.find('[data-testid="full-refresh-modal"]').exists()).toBe(false)
  })

  it('waits for the post-import refresh before allowing the reopen records dialog to open', async () => {
    importReplayIssues.mockResolvedValueOnce({ totalRows: 16, reopenedRows: 2, inheritedReopenedRows: 5, importRoundId: 1022 })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    let finishRefresh
    getReplayIssueOptions.mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve }))
    await openImport(wrapper)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()
    const records = wrapper.get('[data-testid="open-import-reopen-records"]')
    expect(records.attributes('disabled')).toBeDefined()
    await records.trigger('click')
    expect(wrapper.findComponent({ name: 'ReplayReopenLedgerModal' }).exists()).toBe(false)
    finishRefresh({})
    await flushPromises()
    expect(records.attributes('disabled')).toBeUndefined()
    await records.trigger('click')
    await vi.waitFor(() => expect(wrapper.findComponent({ name: 'ReplayReopenLedgerModal' }).exists()).toBe(true))
    expect(wrapper.find('[data-testid="submit-import"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('disables previous and next controls at server page boundaries', async () => {
    arrangeApi({ total: 51 })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const previous = wrapper.get('[data-testid="previous-page"]')
    const next = wrapper.get('[data-testid="next-page"]')
    expect(previous.attributes('disabled')).toBeDefined()
    expect(next.attributes('disabled')).toBeUndefined()

    await next.trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50, limit: 50 }))
    expect(wrapper.get('[data-testid="next-page"]').attributes('disabled')).toBeDefined()

    await wrapper.get('[data-testid="previous-page"]').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 50 }))
  })

  it('resets to the first page when the page size changes', async () => {
    arrangeApi({ total: 101 })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()

    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, limit: 100 }))
  })

  it('reports import failures from the API', async () => {
    importReplayIssues.mockRejectedValueOnce(new Error('口令不正确'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await openImport(wrapper)
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('导入失败：口令不正确')
  })

  it('prevents duplicate imports while an import is pending', async () => {
    let resolveImport
    importReplayIssues.mockImplementationOnce(() => new Promise((resolve) => {
      resolveImport = resolve
    }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await openImport(wrapper)

    const submit = wrapper.get('[data-testid="submit-import"]')
    await submit.trigger('click')
    await submit.trigger('click')
    expect(importReplayIssues).toHaveBeenCalledTimes(1)
    expect(submit.attributes('disabled')).toBeDefined()

    resolveImport({ totalRows: 16, sandboxRows: 8, nonSandboxRows: 8, rowsBySheet: {} })
    await flushPromises()
  })

  it('renders the requested columns in order and keeps manual content read-only', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.findAll('thead th').map((header) => header.get('span').text())).toEqual(visibleColumnLabels)
    const row = wrapper.get('[data-testid="replay-row"]')
    expect(row.find('.replay-manual-value').exists()).toBe(true)
    expect(row.find('.replay-manual-value').attributes('class')).toContain('replay-manual-value')
    expect(row.find('[data-testid="edit-1"]').exists()).toBe(true)
    expect(row.find('[data-testid="tracking-1"]').exists()).toBe(true)
    expect(row.findAll('select')).toHaveLength(1)
    expect(row.get('[data-testid="issue-domain-select-1"]').exists()).toBe(true)
  })

  it('places sortable sent transaction volume immediately before occurrence count without a new filter', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const headers = wrapper.findAll('.replay-table thead th')
    const labels = headers.map(header => header.get('span').text())
    expect(labels).toContain('发送交易量')
    const sentIndex = labels.indexOf('发送交易量')
    expect(labels[sentIndex + 1]).toBe('出现笔数')
    expect(headers[sentIndex].get('[data-testid="sent-transaction-count-sort"]').exists()).toBe(true)
    expect(headers[sentIndex].find('.replay-header-filter-button').exists()).toBe(false)
    expect(headers[sentIndex + 1].get('[data-testid="affected-transaction-count-sort"]').exists()).toBe(true)

    await wrapper.get('[data-testid="task-columns-toggle"]').trigger('click')
    const collapsedLabels = wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())
    expect(collapsedLabels.indexOf('发送交易量')).toBe(collapsedLabels.indexOf('出现笔数') - 1)
    wrapper.unmount()
  })

  it.each([
    ['0', '0'],
    [null, '-'],
    ['9223372036854775807', '9223372036854775807'],
  ])('displays sent transaction volume %s as %s without losing integer precision', async (value, expected) => {
    arrangeApi({ total: 1, items: [{ ...fixtureRow, sent_transaction_count: value }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())).toContain('发送交易量')
    const cell = wrapper.get('[data-testid="replay-row"]').findAll('td').at(visibleColumnLabels.indexOf('发送交易量'))
    expect(cell.text()).toBe(expected)
    expect(cell.attributes('title')).toBe(`点击复制：${expected}`)
    wrapper.unmount()
  })

  it.each([
    ['21', '21'],
    [null, '-'],
  ])('replaces sent transaction volume with %s after the next import refresh', async (value, expected) => {
    arrangeApi({ total: 1, items: [{ ...fixtureRow, sent_transaction_count: '120' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())).toContain('发送交易量')
    const sentCell = () => wrapper.get('[data-testid="replay-row"]').findAll('td').at(visibleColumnLabels.indexOf('发送交易量'))
    expect(sentCell().text()).toBe('120')

    await openImport(wrapper)
    listReplayIssues.mockResolvedValueOnce({ total: 1, items: [{ ...fixtureRow, sent_transaction_count: value }] })
    await wrapper.get('[data-testid="submit-import"]').trigger('click')
    await flushPromises()

    expect(sentCell().text()).toBe(expected)
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    wrapper.unmount()
  })

  it('keeps sent transaction volume read-only and excludes it from the edit payload', async () => {
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())).toContain('发送交易量')
    const cell = wrapper.get('[data-testid="replay-row"]').findAll('td').at(visibleColumnLabels.indexOf('发送交易量'))
    expect(cell.find('input, select, textarea').exists()).toBe(false)

    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="edit-modal"]').text()).not.toContain('发送交易量')
    await wrapper.get('[data-testid="edit-remark"]').setValue('人工备注更新')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(updateReplayIssue).toHaveBeenCalledWith(1, {
      issueStatus: '延后修复', issueType: '代码问题', initialAnalysis: '核对返回值',
      finalSolution: '修正映射', cooperationPersonUsername: 'sunhy1', remark: '人工备注更新',
    })
    wrapper.unmount()
  })

  it('displays developer and technology owners in separate columns', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const cells = wrapper.get('[data-testid="replay-row"]').findAll('td')
    const developerCell = cells.at(visibleColumnLabels.indexOf('开发负责人'))
    const bankOwnerCell = cells.at(visibleColumnLabels.indexOf('科技负责人'))
    expect(developerCell.text()).toBe('张三(c-zhangs3)、李四(c-lisi)')
    expect(developerCell.classes()).toContain('replay-person-cell')
    expect(developerCell.attributes('title')).toBe('张三(c-zhangs3)、李四(c-lisi)')
    expect(bankOwnerCell.text()).toBe('刘六(c-liul6)')
    expect(bankOwnerCell.classes()).toContain('replay-person-cell')
  })

  it('uses split person values in header filters and applies them as list filters', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const developerHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('开发负责人'))
    await developerHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({ field: 'developer' }))
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('张三(c-zhangs3)')
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('李四(c-lisi)')

    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(1).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()

    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      developers: ['李四(c-lisi)'],
      offset: 0,
    }))
  })

  it('supports composable domain and sandbox header filters and clears them on reset', async () => {
    getReplayIssueHeaderFilterOptionCounts
      .mockResolvedValueOnce(countedOptions(['公共组', '贷款组']))
      .mockResolvedValueOnce(countedOptions(['否', '是']))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const domainHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('领域'))
    expect(domainHeader.find('.replay-header-filter-button').exists()).toBe(true)
    await domainHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({ field: 'groupName' }))
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(0).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ groupNames: ['公共组'] }))

    const sandboxHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('是否沙箱'))
    expect(sandboxHeader.find('.replay-header-filter-button').exists()).toBe(true)
    await sandboxHeader.get('.replay-header-filter-button').trigger('click')
    await flushPromises()
    expect(getReplayIssueHeaderFilterOptionCounts).toHaveBeenLastCalledWith(expect.objectContaining({
      field: 'sandbox',
      groupNames: ['公共组'],
    }))
    await wrapper.findAll('[data-testid="header-filter-panel"] input[type="checkbox"]').at(1).setValue(true)
    await wrapper.find('[data-testid="header-filter-panel"] .replay-button-primary').trigger('click')
    await flushPromises()
    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({
      groupNames: ['公共组'],
      sandboxes: ['是'],
      offset: 0,
    }))

    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    const lastQuery = listReplayIssues.mock.calls.at(-1)[0]
    expect(lastQuery.groupNames).toBeUndefined()
    expect(lastQuery.sandboxes).toBeUndefined()
    expect(lastQuery.offset).toBe(0)
  })

  it('displays the cooperation person as real name and username', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const cooperationIndex = visibleColumnLabels.indexOf('需协同人')
    expect(wrapper.get('[data-testid="replay-row"]').findAll('td').at(cooperationIndex).text()).toBe('孙海英(sunhy1)')
  })

  it('displays a raw collaborator name when no username was matched', async () => {
    arrangeApi({ items: [{ ...fixtureRow, cooperation_person_username: '', cooperation_person_real_name: '夏燕' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const cooperationIndex = visibleColumnLabels.indexOf('需协同人')
    expect(wrapper.get('[data-testid="replay-row"]').findAll('td').at(cooperationIndex).text()).toBe('夏燕')
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    expect(wrapper.get('[data-testid="edit-collaborator"]').element.value).toBe('夏燕')
  })

  it('disables editing for fixed issues', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '已修复' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const editButton = wrapper.get('[data-testid="edit-1"]')
    expect(editButton.attributes('disabled')).toBeDefined()
    await editButton.trigger('click')
    expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
  })

  it('copies complete values only from the ten selected columns', async () => {
    const longDescription = '这是一个在表格中会被省略但复制时必须保留的完整问题描述'.repeat(8)
    arrangeApi({ items: [{ ...fixtureRow, issue_description: longDescription }] })
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })

    try {
      const wrapper = mount(ReplayIssuePage)
      await flushPromises()
      const cells = wrapper.get('[data-testid="replay-row"]').findAll('td')
      const copyableLabels = cells
        .map((cell, index) => cell.classes().includes('replay-copyable-cell') ? visibleColumnLabels[index] : null)
        .filter(Boolean)

      expect(copyableLabels).toEqual([
        '交易名称', '字段名', '问题描述', '初步问题分析', '最终处理方案', '备注', '发送交易量', 'issue_key', '流水号', '全局流水号',
      ])

      await cells.at(visibleColumnLabels.indexOf('问题描述')).trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledWith(longDescription)

      await cells.at(visibleColumnLabels.indexOf('交易码')).trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledTimes(1)
    } finally {
      if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
      else delete navigator.clipboard
      if (secureContextDescriptor) Object.defineProperty(window, 'isSecureContext', secureContextDescriptor)
      else delete window.isSecureContext
    }
  })

  it('copies exact sent transaction decimals including zero and skips the null placeholder', async () => {
    arrangeApi({ total: 3, items: [
      { ...fixtureRow, id: 1, sent_transaction_count: '9223372036854775807' },
      { ...fixtureRow, id: 2, sent_transaction_count: '0' },
      { ...fixtureRow, id: 3, sent_transaction_count: null },
    ] })
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
    const wrapper = mount(ReplayIssuePage)

    try {
      await flushPromises()
      expect(wrapper.findAll('.replay-table thead th').map(header => header.get('span').text())).toContain('发送交易量')
      const cells = wrapper.findAll('[data-testid="replay-row"]').map(row => row.findAll('td').at(visibleColumnLabels.indexOf('发送交易量')))
      await cells[0].trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenLastCalledWith('9223372036854775807')
      await cells[1].trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenLastCalledWith('0')
      await cells[2].trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledTimes(2)
      expect(wrapper.get('.replay-copy-toast').text()).toBe('暂无内容可复制')
    } finally {
      wrapper.unmount()
      if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
      else delete navigator.clipboard
      if (secureContextDescriptor) Object.defineProperty(window, 'isSecureContext', secureContextDescriptor)
      else delete window.isSecureContext
    }
  })

  it('renders five lifecycle totals with four merged group details and all statuses', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const cards = wrapper.findAll('.replay-summary-card')
    expect(cards).toHaveLength(8)
    expect(cards.map((card) => card.find('strong').text())).toEqual(['4607', '0', '1200', '0', '800', '500', '0', '2107'])
    expect(cards[0].find('.replay-summary-tooltip').text()).toContain('公共组1000')
    const statusHeader = wrapper.findAll('thead th').at(visibleColumnLabels.indexOf('问题状态'))
    expect(statusHeader.find('.replay-header-filter-button').exists()).toBe(true)
  })

  it('keeps all eight desktop summary cards in one grid row', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    expect(wrapper.findAll('.replay-summary-card')).toHaveLength(8)
    expect(wrapper.get('.replay-summary').attributes('style')).toContain('--replay-summary-columns: 8')
  })

  it('normalizes numeric and boolean is_sandbox values for the visible sandbox column', async () => {
    arrangeApi({
      total: 4,
      items: [
        { ...fixtureRow, id: 1, is_sandbox: 1 },
        { ...fixtureRow, id: 2, is_sandbox: 0 },
        { ...fixtureRow, id: 3, is_sandbox: true },
        { ...fixtureRow, id: 4, is_sandbox: false },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    const sandboxIndex = visibleColumnLabels.indexOf('是否沙箱')
    expect(wrapper.findAll('[data-testid="replay-row"]').map((row) => row.findAll('td').at(sandboxIndex).text())).toEqual(['是', '否', '是', '否'])
  })

  it('requests the mobile navigation drawer from the compact toolbar control', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="mobile-navigation-toggle"]').trigger('click')

    expect(wrapper.emitted('toggleNavigation')).toEqual([[]])
  })

  it('edits all six fields together and opens tracking from the operation column', async () => {
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow })
    searchReplayIssueUsers.mockResolvedValueOnce([{ username: 'sunhy1', realName: '孙海英', displayName: '孙海英(sunhy1)' }])
    getReplayIssueRoundTracking.mockResolvedValueOnce([{
      roundId: 2, roundCode: '20260808-001', importedAt: '2026-08-08 10:00:00', appeared: true,
      statusBefore: '延后修复', statusAfter: '重新打开', actionType: '再次出现',
      manualChangeCount: 2, finalStatus: '修复待验证',
      originalData: [
        { field: '交易码', value: '6208' },
        { field: '问题描述', value: 'Excel输入' },
      ],
      inheritedEvents: [
        { id: 3, operationType: '基础数据覆盖，人工内容继承', operationAt: '2026-08-08 10:00:00', operatorRealName: '系统', operatorUsername: 'SYSTEM', issueStatus: '打开', issueType: '代码问题', initialAnalysis: '人工分析', finalSolution: '人工方案', cooperationPersonUsername: 'alice', cooperationPersonRealName: '艾丽丝', remark: '人工备注', changes: [{ field: '问题描述', before: '旧基础数据', after: '新基础数据' }], originalData: [{ field: '问题描述', value: 'Excel输入' }], beforeSnapshot: '{"issueDescription":"旧基础数据"}', afterSnapshot: '{"issueDescription":"新基础数据"}', incomingSnapshot: '{"issueDescription":"Excel输入"}' },
      ],
      manualEvents: [
        { id: 2, operationType: '人工保存', operationAt: '2026-08-08 12:00:00', operatorRealName: '编辑人', operatorUsername: 'editor', issueStatus: '修复待验证', issueType: '代码问题', initialAnalysis: '核对返回值', finalSolution: '修正映射', cooperationPersonUsername: 'sunhy1', cooperationPersonRealName: '孙海英', changes: [{ field: '问题状态', before: '延后修复', after: '修复待验证' }], beforeSnapshot: '{}', afterSnapshot: '{}', incomingSnapshot: null },
        { id: 1, operationType: '人工保存', operationAt: '2026-08-08 11:00:00', operatorRealName: '编辑人', operatorUsername: 'editor', issueStatus: '延后修复', issueType: '代码问题', initialAnalysis: '核对返回值', finalSolution: '修正映射', cooperationPersonUsername: 'sunhy1', cooperationPersonRealName: '孙海英', changes: [{ field: '最终处理方案', before: '旧方案', after: '修正映射' }], beforeSnapshot: '{}', afterSnapshot: '{}', incomingSnapshot: null },
      ],
    }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    expect(wrapper.get('[data-testid="edit-modal"]').text()).toContain('编辑回放问题')
    expect(wrapper.get('[data-testid="edit-modal"]').text()).not.toContain(fixtureRow.issue_key)
    await wrapper.get('.replay-modal-mask').trigger('click')
    expect(wrapper.get('[data-testid="edit-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="edit-status"]').setValue('修复待验证')
    await wrapper.get('[data-testid="edit-remark"]').setValue('本批次需要联调验证')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()
    expect(updateReplayIssue).toHaveBeenCalledWith(1, expect.objectContaining({ issueStatus: '修复待验证', issueType: '代码问题', cooperationPersonUsername: 'sunhy1', remark: '本批次需要联调验证' }))

    await wrapper.get('[data-testid="tracking-1"]').trigger('click')
    await flushPromises()
    expect(getReplayIssueRoundTracking).toHaveBeenCalledWith(1)
    expect(wrapper.get('[data-testid="tracking-drawer"]').text()).toContain('20260808-001')
    expect(wrapper.get('[data-testid="tracking-drawer"]').text()).toContain('批次编号 20260808-001')
    expect(wrapper.get('[data-testid="tracking-drawer"]').text()).toContain('变更时间线')
    expect(wrapper.find('[data-testid="system-events-2"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="manual-events-2"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="tracking-round-2"]').text()).not.toContain('系统操作（')
    expect(wrapper.get('[data-testid="tracking-round-2"]').text()).not.toContain('本批次用户操作（')
    expect(wrapper.get('[data-testid="tracking-drawer"]').text()).toContain('编辑人')
    expect(wrapper.get('[data-testid="tracking-round-2"]').attributes()).toHaveProperty('open')
    expect(wrapper.get('[data-testid="tracking-round-2"]').get('summary').find('time').exists()).toBe(false)
    const timelineEvents = wrapper.findAll('[data-testid^="tracking-event-"]')
    expect(timelineEvents.map(event => event.attributes('data-testid'))).toEqual([
      'tracking-event-2',
      'tracking-event-1',
      'tracking-event-3',
    ])
    expect(wrapper.get('[data-testid="original-data-2"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="original-data-2"]').text()).not.toContain('Excel输入')
    await wrapper.get('[data-testid="original-data-toggle-2"]').trigger('click')
    expect(wrapper.get('[data-testid="original-data-2"]').text()).toContain('Excel输入')
    expect(wrapper.findAll('[data-testid="tracking-value"]').length).toBeGreaterThan(0)
    expect(wrapper.findAll('[data-testid="tracking-value"]').every(value => value.attributes('title') === undefined)).toBe(true)
    expect(wrapper.get('[data-testid="change-table-3"]').text()).toContain('旧基础数据')
    expect(wrapper.get('[data-testid="change-table-3"]').text()).toContain('新基础数据')
    expect(wrapper.get('[data-testid="change-table-2"]').text()).toContain('延后修复')
    expect(wrapper.get('[data-testid="change-table-1"]').text()).toContain('旧方案')
    expect(wrapper.get('[data-testid="tracking-drawer"]').text()).not.toContain('完整快照')
    expect(wrapper.get('.replay-drawer-mask').exists()).toBe(true)
  })

  it('keeps an unchanged import batch visible with system attribution and raw values', async () => {
    getReplayIssueRoundTracking.mockResolvedValueOnce([{
      roundId: 3,
      roundCode: '20260809-001',
      importedAt: '2026-08-09 10:00:00',
      actionType: '导入',
      originalData: [{ field: '问题描述', value: '保持不变的原始值' }],
      inheritedEvents: [],
      manualEvents: [],
    }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="tracking-1"]').trigger('click')
    await flushPromises()

    const drawer = wrapper.get('[data-testid="tracking-drawer"]')
    expect(drawer.text()).toContain('批次编号 20260809-001')
    expect(drawer.text()).toContain('系统')
    expect(drawer.text()).toContain('本次导入未产生上述字段变化')
    expect(wrapper.get('[data-testid="tracking-event-import-3"]').exists()).toBe(true)
    expect(drawer.text()).not.toContain('完整快照')
    expect(wrapper.get('[data-testid="original-data-3"]').text()).not.toContain('保持不变的原始值')

    await wrapper.get('[data-testid="original-data-toggle-3"]').trigger('click')
    expect(wrapper.get('[data-testid="original-data-3"]').text()).toContain('保持不变的原始值')
  })

  it('shows no original data when the issue key was absent from the batch', async () => {
    getReplayIssueRoundTracking.mockResolvedValueOnce([{
      roundId: 4,
      roundCode: '20260810-001',
      importedAt: '2026-08-10 10:00:00',
      appeared: false,
      actionType: '问题自动修复',
      originalData: [],
      inheritedEvents: [{ id: 4, operationType: '问题自动修复', operationAt: '2026-08-10 10:00:00', changes: [{ field: '问题状态', before: '打开', after: '已修复' }] }],
      manualEvents: [],
    }])
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="tracking-1"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="original-data-toggle-4"]').trigger('click')

    expect(wrapper.get('[data-testid="original-data-4"]').text()).toContain('无')
    expect(wrapper.get('[data-testid="original-data-4"]').text()).not.toContain('本批次没有可展示的原始数据')
  })

  it('requires an issue type before saving', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '打开' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-type"]').setValue('')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    expect(updateReplayIssue).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="edit-modal"]').text()).toContain('问题类型为必填项')
  })

  it('offers open as an editable status and excludes the legacy rule difference type', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')

    expect(wrapper.get('[data-testid="edit-status"]').findAll('option').map((option) => option.text()).slice(1))
      .toEqual(['打开', '无需处理', '延后修复', '修复待验证'])
    await wrapper.get('[data-testid="edit-status"]').setValue('打开')
    const editTypes = wrapper.get('[data-testid="edit-type"]').findAll('option').map((option) => option.text())
    expect(editTypes.slice(-5)).toEqual(['合理差异', '规则性差异问题', '外围问题', '需规问题', '其他问题'])
    expect(editTypes).not.toContain('规则差异问题')
    expect(editTypes).not.toContain('esf问题')
    expect(editTypes).not.toContain('新核心下线')
  })

  it('preserves an existing 新核心下线 classification when only the remark changes', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '打开', issue_type: '新核心下线' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    const type = wrapper.get('[data-testid="edit-type"]')
    expect(type.element.value).toBe('新核心下线')
    expect(type.findAll('option:not(:disabled)').map(option => option.element.value)).not.toContain('新核心下线')
    await wrapper.get('[data-testid="edit-remark"]').setValue('更新备注')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()
    expect(updateReplayIssue).toHaveBeenCalledWith(1, expect.objectContaining({ issueType: '新核心下线', remark: '更新备注' }))
  })

  it('does not offer open when editing a reopened issue', async () => {
    arrangeApi({ items: [{ ...fixtureRow, issue_status: '重新打开' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')

    expect(wrapper.get('[data-testid="edit-status"]').findAll('option').map((option) => option.text()).slice(1))
      .toEqual(['无需处理', '延后修复', '修复待验证'])
  })

  it('shows unsent immediately after selecting a collaborator', async () => {
    searchReplayIssueUsers.mockResolvedValueOnce([{ displayName: '张三', username: 'c-zhangs3', email: 'c-zhangs3@spdbdev.com' }])
    getReplayIssueMailStatus.mockResolvedValueOnce({
      status: 'PENDING',
      recipients: [{ displayName: '张三', username: 'c-zhangs3', email: 'c-zhangs3@spdbdev.com', role: '协同人', status: 'SENT', failureMessage: null }],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-collaborator"]').setValue('张三')
    await flushPromises()
    await wrapper.get('[data-testid="edit-collaborator"]').trigger('input')
    await wrapper.get('.replay-user-options button').trigger('click')
    expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('未发送')
  })

  it('shows one aggregated collaborator mail status and hides recipient details', async () => {
    getReplayIssueMailStatus.mockResolvedValueOnce({
      status: 'PENDING',
      recipients: [
        { displayName: '孙海英', username: 'sunhy1', email: 'sunhy1@example.com', role: '协同人', status: 'PENDING', failureMessage: null },
        { displayName: '张三', username: 'c-zhangs3', email: 'c-zhangs3@spdbdev.com', role: '开发负责人', status: 'SENT', failureMessage: null },
        { displayName: '刘六', username: 'liul6', email: 'liul6@example.com', role: '科技负责人', status: 'FAILED', failureMessage: 'SMTP 连接超时' },
      ],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="edit-send-mail"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="edit-mail-section"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toContain('发送失败')
    expect(wrapper.get('[data-testid="edit-mail-status"]').attributes('title')).toBe('SMTP 连接超时')
  })

  it('projects a sent recipient to pending when any fingerprint field changes', async () => {
    getReplayIssueMailStatus.mockResolvedValueOnce({
      status: 'SENT',
      recipients: [{ displayName: '孙海英', username: 'sunhy1', email: 'sunhy1@example.com', role: '协同人', status: 'SENT', failureMessage: null }],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toContain('已发送')
    await wrapper.get('[data-testid="edit-remark"]').setValue('内容变更')
    expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toContain('待发送（内容已经变更）')
  })

  it('hides mail status when no collaborator is selected', async () => {
    arrangeApi({ items: [{ ...fixtureRow, cooperation_person_username: '', cooperation_person_real_name: '' }] })
    getReplayIssueMailStatus.mockResolvedValueOnce({
      status: 'PENDING',
      recipients: [{ displayName: '张三', username: 'c-wangsh8', email: 'c-wangsh8@spdbdev.com', role: '协同人', status: 'PENDING', failureMessage: null }],
    })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="edit-mail-status"]').exists()).toBe(false)
  })

  it('defaults the post-save confirmation to no and does not send when confirmed', async () => {
    getReplayIssueMailStatus.mockResolvedValue({
      status: 'PENDING',
      recipients: [{ displayName: '孙海英', username: 'sunhy1', email: 'sunhy1@example.com', role: '协同人', status: 'PENDING', failureMessage: null }],
    })
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '打开' })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('issue_id 000845')
    expect(wrapper.get('[data-testid="mail-choice-no"]').element.checked).toBe(true)
    await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
    await flushPromises()
    expect(sendReplayIssueMail).not.toHaveBeenCalled()
  })

  it('sends only after choosing yes in the custom confirmation dialog', async () => {
    getReplayIssueMailStatus.mockResolvedValue({
      status: 'PENDING',
      recipients: [{ displayName: '孙海英', username: 'sunhy1', email: 'sunhy1@example.com', role: '协同人', status: 'PENDING', failureMessage: null }],
    })
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '打开' })
    sendReplayIssueMail.mockResolvedValueOnce({ status: 'SENT', recipients: [{ role: '协同人', status: 'SENT' }] })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
    await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
    await flushPromises()
    expect(sendReplayIssueMail).toHaveBeenCalledWith(1, ['sunhy1@example.com'])
  })

  it('never opens mail confirmation for repair-pending verification', async () => {
    getReplayIssueMailStatus.mockResolvedValue({
      status: 'PENDING',
      recipients: [{ displayName: '孙海英', username: 'sunhy1', email: 'sunhy1@example.com', role: '协同人', status: 'PENDING', failureMessage: null }],
    })
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '修复待验证' })
    window.confirm = vi.fn()
    const confirm = window.confirm
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-status"]').setValue('修复待验证')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(confirm).not.toHaveBeenCalled()
    expect(sendReplayIssueMail).not.toHaveBeenCalled()
  })

  it('saves a remark while keeping the editable open status', async () => {
    const openIssue = { ...fixtureRow, issue_status: '打开', remark: '原备注' }
    arrangeApi({ items: [openIssue] })
    updateReplayIssue.mockResolvedValueOnce({ ...openIssue, remark: '111' })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()

    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    expect(wrapper.get('[data-testid="edit-status"]').element.value).toBe('打开')
    await wrapper.get('[data-testid="edit-remark"]').setValue('111')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(updateReplayIssue).toHaveBeenCalledWith(1, expect.objectContaining({ issueStatus: '打开', remark: '111' }))
    expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
  })

  it('keeps the current page after saving an issue', async () => {
    arrangeApi({ total: 101 })
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-status"]').setValue('延后修复')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(listReplayIssues).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50, limit: 50 }))
    expect(wrapper.get('[data-testid="replay-row"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
  })

  it('refreshes lifecycle totals after saving a status change', async () => {
    const initialStats = {
      total: 4607,
      newTotal: 0,
      openTotal: 1200,
      processingTotal: 800,
      pendingVerificationTotal: 500,
      fixedTotal: 2107,
      groupCounts: {},
      importedAt: '2026-08-04T10:00:00',
    }
    const updatedStats = { ...initialStats, openTotal: 1199, pendingVerificationTotal: 501 }
    getReplayIssueStats.mockReset()
    getReplayIssueStats.mockResolvedValueOnce(initialStats).mockResolvedValueOnce(updatedStats)
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '修复待验证' })

    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(wrapper.findAll('.replay-summary-card')[2].find('strong').text()).toBe('1200')

    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-status"]').setValue('修复待验证')
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(getReplayIssueStats).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('.replay-summary-card')[2].find('strong').text()).toBe('1199')
    expect(wrapper.findAll('.replay-summary-card')[5].find('strong').text()).toBe('501')
  })

  it('closes the edit modal when a saved status change removes the issue from the refreshed list', async () => {
    updateReplayIssue.mockResolvedValueOnce({ ...fixtureRow, issue_status: '修复待验证' })
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-1"]').trigger('click')
    await wrapper.get('[data-testid="edit-status"]').setValue('修复待验证')
    listReplayIssues.mockResolvedValueOnce({ total: 0, items: [] })
    await wrapper.get('[data-testid="save-edit"]').trigger('click')
    await flushPromises()

    expect(updateReplayIssue).toHaveBeenCalledWith(1, expect.objectContaining({ issueStatus: '修复待验证' }))
    expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="replay-row"]').exists()).toBe(false)
  })
})


describe('reopen lifetime integration', () => {
  it('loads bulk lifetime counts independently from current status and lazily opens disabled ledger', async () => {
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(getReopenIssueCounts).toHaveBeenCalledWith([fixtureRow.issue_key])
    expect(wrapper.get('[data-testid="reopen-count-1"]').text()).toBe('3')
    expect(getReopenPermissions).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="open-reopen-ledger"]').trigger('click')
    await vi.waitFor(() => expect(getReopenPermissions).toHaveBeenCalledOnce())
    await flushPromises()
    expect(wrapper.text()).toContain('尚未启用')
    wrapper.unmount()
  })
  it('preserves original issue rows when the unopened feature is disabled', async () => {
    getReopenIssueCounts.mockRejectedValue(new Error('尚未启用'))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    expect(wrapper.findAll('[data-testid="replay-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="reopen-count-1"]').text()).toBe('—')
    expect(wrapper.text()).not.toContain('加载失败')
    wrapper.unmount()
  })
  it('ignores old lifetime count responses after pagination', async () => {
    let resolveOld
    getReopenIssueCounts.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve }))
    const wrapper = mount(ReplayIssuePage)
    await flushPromises()
    getReopenIssueCounts.mockResolvedValueOnce({ [fixtureRow.issue_key]: 9 })
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="reopen-count-1"]').text()).toBe('9')
    resolveOld({ [fixtureRow.issue_key]: 2 })
    await flushPromises()
    expect(wrapper.get('[data-testid="reopen-count-1"]').text()).toBe('9')
    wrapper.unmount()
  })

})
