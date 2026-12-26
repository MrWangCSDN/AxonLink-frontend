import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ReplayDatabaseIssuePage from './ReplayDatabaseIssuePage.vue'
import * as api from '../../api/replayDatabaseIssues.js'
import { searchReplayIssueUsers } from '../../api/replayIssues.js'
import { copyText } from '../../utils/clipboard.js'
import { readImportBatch } from '../../utils/replayReleaseTime.js'
import { loadVersions } from '../../api/replayDatabaseComparison.js'
vi.mock('../../api/replayDatabaseIssues.js', () => ({ listDatabaseIssues:vi.fn(),getDatabaseIssueOptions:vi.fn(),getDatabaseIssueFilterOptions:vi.fn(),importDatabaseIssues:vi.fn(),getDatabaseIssueImportContext:vi.fn(),updateDatabaseIssue:vi.fn(),getDatabaseIssueMailStatus:vi.fn(),sendDatabaseIssueMail:vi.fn(),getDatabaseIssueTracking:vi.fn(),approveDatabaseIssue:vi.fn(),exportDatabaseIssues:vi.fn(),getDatabaseIssueReportOptions:vi.fn(),exportDatabaseIssueReport:vi.fn(),updateDatabaseIssuePlanDate:vi.fn(),getDatabaseIssuePlanDateChanges:vi.fn() }))
vi.mock('../../api/replayDatabaseComparison.js', () => ({loadVersions:vi.fn()}))
vi.mock('../../api/replayIssues.js', () => ({searchReplayIssueUsers:vi.fn()}))
vi.mock('../../utils/clipboard.js', () => ({copyText:vi.fn()}))
vi.mock('../../utils/replayReleaseTime.js', async importOriginal => ({
  ...await importOriginal(), readImportBatch: vi.fn().mockResolvedValue(''),
}))
const row={id:1,version:0,issueId:'koba_off_sheet_acct-dtl_sn',tableName:'koba_off_sheet_acct',tableComment:'表外账户',domain:'贷款组',owner:'张三(c-zhangs3)',technologyOwnerDisplay:'科技甲(100001)',issueLevel:'字段级',fieldName:'dtl_sn',differenceCount:2,batchNo:'DB20261012-01',issueStatus:'新建',issueType:'',cooperationPersonUsername:'',initialAnalysis:'',finalSolution:'',remark:'',canEdit:true,canReview:false}
const currentIssueTypes=['迁移数据问题','迁移规则问题','联机代码问题','设计差异问题','前序交易问题','基础参数问题','批量执行问题','非核心问题','其他问题','批量代码问题','比对主键问题']
const actionableOnlyIssueTypes=currentIssueTypes.filter(type=>type!=='设计差异问题')
const latestRegistrationVersion={versionNo:'20261105-100000',generatedName:'张三',generatedAt:'2026-11-05T10:00:00',tableCount:12,fieldCount:345,latest:true}
const oldRegistrationVersion={versionNo:'20261001-090000',generatedName:'李四',generatedAt:'2026-10-01T09:00:00',tableCount:8,fieldCount:123,latest:false}
async function selectImportFile(wrapper, batch='DB20261015-01') {
  const file=new File(['fixture'],'old.xlsx')
  const input=wrapper.get('[data-testid="import-file"]')
  Object.defineProperty(input.element,'files',{value:[file],configurable:true})
  await input.trigger('change');await flushPromises()
  await wrapper.get('[data-testid="import-batch"]').setValue(batch);await flushPromises()
  return file
}
describe('ReplayDatabaseIssuePage',()=>{
  it('distinguishes the physical table and configuration while keeping issue_id intact', async () => {
    api.listDatabaseIssues.mockResolvedValue({ items: [{ ...row, tableName: 'acct_1', sourceTableName: 'acct', configurationName: '状态一', issueId: 'acct_1-amount' }], total: 1 })
    const w = mount(ReplayDatabaseIssuePage)
    await flushPromises()
    expect(w.get('[data-testid="copy-1-tableName"]').text()).toBe('acct')
    expect(w.get('[data-testid="issue-configuration-1"]').text()).toContain('状态一')
    expect(w.get('[data-testid="issue-configuration-1"]').text()).toContain('acct_1')
    expect(w.get('[data-testid="copy-1-issueId"]').text()).toBe('acct_1-amount')
    w.unmount()
  })
  beforeEach(()=>{
    loadVersions.mockReset().mockResolvedValue({items:[latestRegistrationVersion],page:0,size:20,total:1})
    api.getDatabaseIssueImportContext.mockReset().mockImplementation(async batchNo=>({batchNo,registrationVersion:null}))
    readImportBatch.mockReset().mockResolvedValue('')
  })
  beforeEach(()=>copyText.mockReset().mockResolvedValue(true))
  beforeEach(() => {
    api.getDatabaseIssueMailStatus.mockReset().mockResolvedValue({ status: 'UNSENT', recipients: [] })
    api.sendDatabaseIssueMail.mockReset().mockResolvedValue({ status: 'SENDING', recipients: [] })
  })
  beforeEach(()=>{vi.clearAllMocks();api.getDatabaseIssueReportOptions.mockReset().mockResolvedValue({batches:['DB20261028-01','DB20261001-01']});api.exportDatabaseIssueReport.mockReset().mockResolvedValue({fileName:'回放数据库问题汇总报表.xlsx'});api.listDatabaseIssues.mockResolvedValue({items:[row],total:1,limit:50,offset:0});api.getDatabaseIssueOptions.mockResolvedValue({domains:['贷款组'],owners:['张三(c-zhangs3)'],batches:['DB20261012-01'],issueLevels:['仅ccbs','仅528','字段级'],issueTypes:currentIssueTypes,issueStatuses:['新建','打开','修复待验证','重新打开','已修复'],reviewableDomains:[]});api.getDatabaseIssueTracking.mockResolvedValue([{batchNo:row.batchNo,originalData:{issueId:row.issueId,differenceCount:2},events:[{id:1,operationType:'导入新增',operationAt:'2026-10-12 10:00:00',operatorName:'系统',operatorUsername:'SYSTEM',changes:[{field:'问题状态',before:'',after:'新建'}]}]}]);api.getDatabaseIssueFilterOptions.mockImplementation(async ({field})=>({items:(field==='issueLevel'?['仅ccbs','仅528','字段级']:field==='issueType'?['需规问题','代码问题']:['贷款组','存款组']).map(value=>({value,count:2})),candidateCount:3,matchedIssueCount:6,truncated:false}));searchReplayIssueUsers.mockResolvedValue([])})
  it('exports the latest complete report independently of list filters and pagination, keeping detail export',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[row],total:120})
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
      await w.get('.replay-header-filter-options input').setValue(true)
      await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
      await w.get('[aria-label="下一页"]').trigger('click');await flushPromises()
      await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="database-report-dialog"]').text()).toContain('完整领域汇总')
      const scope=w.get('#database-report-scope').text()
      expect(scope).toMatch(/无需处理.*审核通过/)
      expect(scope).toMatch(/所有下标.*表级.*字段级.*一致表/)
      expect(w.get('[data-testid="report-batch-select"]').element.value).toBe('')
      await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
      expect(api.exportDatabaseIssueReport).toHaveBeenCalledExactlyOnceWith({})
      expect(w.find('[data-testid="database-report-dialog"]').exists()).toBe(false)
      expect(w.get('[data-testid="export-issues"]').text()).toBe('导出 Excel')
      expect(api.exportDatabaseIssues).not.toHaveBeenCalled()
    } finally { w.unmount() }
  })
  it('offers historical imports from the report catalog rather than the current issue options',async()=>{
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
      const picker=w.get('[data-testid="report-batch-select"]')
      expect(picker.findAll('option').map(option=>option.element.value)).toEqual(['','DB20261028-01','DB20261001-01'])
      await picker.setValue('DB20261001-01')
      await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
      expect(api.exportDatabaseIssueReport).toHaveBeenCalledExactlyOnceWith({batchNo:'DB20261001-01'})
      expect(w.find('[data-testid="database-report-dialog"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it('blocks report download while loading the catalog and offers an explicit retry on failure',async()=>{
    let failCatalog
    api.getDatabaseIssueReportOptions.mockReturnValueOnce(new Promise((resolve,reject)=>{failCatalog=reject}))
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="report-options-loading"]').text()).toContain('正在读取')
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(true)
      failCatalog(new Error('批次目录暂时不可用'));await flushPromises()
      expect(w.get('[data-testid="report-options-error"]').text()).toContain('批次目录暂时不可用')
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(true)
      expect(api.exportDatabaseIssueReport).not.toHaveBeenCalled()
      await w.get('[data-testid="report-options-retry"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="report-batch-select"]').findAll('option')).toHaveLength(3)
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(false)
    } finally { w.unmount() }
  })
  it('keeps a selected batch after export failure and prevents duplicate submissions while downloading',async()=>{
    let failDownload
    api.exportDatabaseIssueReport.mockReturnValueOnce(new Promise((resolve,reject)=>{failDownload=reject}))
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
      await w.get('[data-testid="report-batch-select"]').setValue('DB20261001-01')
      await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(true)
      expect(w.get('[data-testid="report-batch-select"]').element.disabled).toBe(true)
      expect(w.get('[aria-label="关闭导出报表"]').element.disabled).toBe(true)
      await w.get('[data-testid="database-report-dialog"] form').trigger('submit')
      expect(api.exportDatabaseIssueReport).toHaveBeenCalledTimes(1)
      failDownload(new Error('报表生成失败，请重试'));await flushPromises()
      expect(w.get('[data-testid="report-export-error"]').text()).toContain('报表生成失败，请重试')
      expect(w.get('[data-testid="report-batch-select"]').element.value).toBe('DB20261001-01')
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(false)
      await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
      expect(api.exportDatabaseIssueReport).toHaveBeenLastCalledWith({batchNo:'DB20261001-01'})
      expect(w.find('[data-testid="database-report-dialog"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it('allows the empty catalog to export a zero report using the latest-batch default',async()=>{
    api.getDatabaseIssueReportOptions.mockResolvedValue({batches:[]})
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="report-batch-select"]').findAll('option')).toHaveLength(1)
      expect(w.get('[data-testid="submit-report-export"]').element.disabled).toBe(false)
      await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
      expect(api.exportDatabaseIssueReport).toHaveBeenCalledExactlyOnceWith({})
    } finally { w.unmount() }
  })
  it('closes the report with Escape and does not leak a late catalog failure into the next dialog',async()=>{
    let failCatalog
    api.getDatabaseIssueReportOptions.mockReturnValueOnce(new Promise((resolve,reject)=>{failCatalog=reject}))
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    try {
      const trigger=w.get('[data-testid="export-report"]')
      trigger.element.focus()
      await trigger.trigger('click');await flushPromises()
      await w.get('[data-testid="database-report-dialog"]').trigger('keydown',{key:'Escape'})
      expect(w.find('[data-testid="database-report-dialog"]').exists()).toBe(false)
      expect(document.activeElement).toBe(trigger.element)
      failCatalog(new Error('已关闭窗口的旧请求'));await flushPromises()
      await trigger.trigger('click');await flushPromises()
      expect(w.find('[data-testid="report-options-error"]').exists()).toBe(false)
      expect(w.get('[data-testid="report-batch-select"]').findAll('option')).toHaveLength(3)
    } finally { w.unmount() }
  })
  it('ignores a late export completion after the page is unmounted',async()=>{
    let finishDownload
    api.exportDatabaseIssueReport.mockReturnValueOnce(new Promise(resolve=>{finishDownload=resolve}))
    const w=mount(ReplayDatabaseIssuePage,{attachTo:document.body});await flushPromises()
    await w.get('[data-testid="export-report"]').trigger('click');await flushPromises()
    const dialog=w.getComponent({name:'ReplayDatabaseIssueReportDialog'})
    await w.get('[data-testid="submit-report-export"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssueReport).toHaveBeenCalledExactlyOnceWith({})
    w.unmount();finishDownload({fileName:'report.xlsx'});await flushPromises()
    expect(dialog.emitted('close')).toBeUndefined()
  })
  it('edits plan date and refreshes the count, version and history',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,firstOccurredDate:'2026-10-12',canEditPlanDate:true,plannedCompletionDate:'',plannedCompletionDateChangeCount:0}],total:1})
    api.updateDatabaseIssuePlanDate.mockResolvedValue({version:1,plannedCompletionDate:'2026-10-19',plannedCompletionDateChangeCount:1})
    api.getDatabaseIssuePlanDateChanges.mockResolvedValue({changeCount:1,items:[{plannedCompletionDate:'2026-10-19',operatorUsername:'editor',operatorRealName:'编辑人',changedAt:'2026-10-12 10:00:00'}]})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await w.get('[data-testid="plan-date-input-1"]').setValue('2026-10-19')
    await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter');await flushPromises()
    expect(api.updateDatabaseIssuePlanDate).toHaveBeenCalledWith(1,'2026-10-19',0)
    expect(w.get('[data-testid="plan-date-value-1"]').text()).toBe('2026-10-19')
    await w.get('[data-testid="plan-date-change-count-1"]').trigger('mouseenter');await flushPromises()
    expect(w.get('[data-testid="plan-date-change-history-1"]').text()).toContain('编辑人（editor）')
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await w.get('[data-testid="plan-date-input-1"]').setValue('2026-10-18')
    await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter');await flushPromises()
    expect(api.updateDatabaseIssuePlanDate).toHaveBeenLastCalledWith(1,'2026-10-18',1);w.unmount()
  })
  it('rejects invalid and later dates, allows cancel and does not save unchanged values',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,firstOccurredDate:'2026-10-12',canEditPlanDate:true,plannedCompletionDate:'2026-10-18'}],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await w.get('[data-testid="plan-date-input-1"]').trigger('blur');await flushPromises()
    expect(api.updateDatabaseIssuePlanDate).not.toHaveBeenCalled()
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click')
    await w.get('[data-testid="plan-date-input-1"]').setValue('2026-02-30');await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter')
    expect(w.get('[data-testid="plan-date-error"]').text()).toContain('日期格式不合法')
    await w.get('[data-testid="plan-date-input-1"]').setValue('2026-10-20');await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter')
    expect(w.get('[data-testid="plan-date-error"]').text()).toContain('最晚 2026-10-19')
    expect(api.updateDatabaseIssuePlanDate).not.toHaveBeenCalled()
    await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.esc')
    expect(w.find('[data-testid="plan-date-input-1"]').exists()).toBe(false);w.unmount()
  })
  it('locks repaired rows and respects backend edit permission',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,canEditPlanDate:true,defectRepairDate:'2026-10-12',plannedCompletionDate:'2026-10-19'},{...row,id:2,canEditPlanDate:false}],total:2})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.find('[data-testid="plan-date-edit-1"]').exists()).toBe(false)
    expect(w.find('[data-testid="plan-date-edit-2"]').exists()).toBe(false)
    expect(w.get('[data-testid="plan-date-display-1"]').attributes('title')).toContain('不可修改');w.unmount()
  })
  it('allows advanced date boundary bypass and records clearing as null',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,canEditPlanDate:true,canBypassPlanDateLimit:true,plannedCompletionDate:''}],total:1})
    api.updateDatabaseIssuePlanDate.mockResolvedValueOnce({version:1,plannedCompletionDate:'2027-01-01',plannedCompletionDateChangeCount:1}).mockResolvedValueOnce({version:2,plannedCompletionDate:'',plannedCompletionDateChangeCount:2})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click');await w.get('[data-testid="plan-date-input-1"]').setValue('2027-01-01');await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter');await flushPromises()
    expect(api.updateDatabaseIssuePlanDate).toHaveBeenLastCalledWith(1,'2027-01-01',0)
    await w.get('[data-testid="plan-date-edit-1"]').trigger('click');await w.get('[data-testid="plan-date-input-1"]').setValue('');await w.get('[data-testid="plan-date-input-1"]').trigger('keydown.enter');await flushPromises()
    expect(api.updateDatabaseIssuePlanDate).toHaveBeenLastCalledWith(1,null,1)
    expect(w.get('[data-testid="plan-date-change-count-1"]').text()).toContain('2');w.unmount()
  })
  it('renders independent level and issue type columns with owner and batch',async()=>{const w=mount(ReplayDatabaseIssuePage);await flushPromises();expect(w.text()).toContain('回放数据库问题清单');expect(w.text()).toContain('表外账户');expect(w.text()).toContain('字段级');expect(w.text()).toContain('DB20261012-01');expect(w.findAll('th').map(h=>h.text())).toEqual(expect.arrayContaining(['issue_id','问题级别','问题类型','开发负责人','差异笔数','出现批次']))})
  it('combines English and Chinese table names and keeps repair date next to difference count',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.findAll('th').map(h=>h.text())).toEqual(['表英文名/中文名','领域','开发负责人','科技负责人','问题级别','528总量','ccbs总量','仅528存在数量','仅ccbs存在数量','字段英文名','差异笔数','计划验证日期','缺陷修复日期','issue_id','操作','问题状态','审核状态','问题类型','需协同人','初步问题分析','最终处理方案','备注','出现批次'])
    const cells=w.findAll('tbody tr')[0].findAll('td')
    const tableCell=cells[0]
    expect(cells[3].text()).toBe(row.technologyOwnerDisplay)
    expect(cells[3].get('.cell-text').attributes('title')).toContain(row.technologyOwnerDisplay)
    expect(tableCell.get('.table-name-english').text()).toBe(row.tableName)
    expect(tableCell.get('.table-name-chinese').text()).toBe(row.tableComment)
    expect(w.text()).not.toContain('责任人取报表修订人');expect(w.find('.summary-line').exists()).toBe(false)
    w.unmount()
  })
  it('shows all appearance batches and filters by a historical batch while retaining legacy fallback',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,occurrenceBatches:['DB20261012-01','DB20261008-01']},{...row,id:2}],total:2})
    api.getDatabaseIssueFilterOptions.mockResolvedValue({items:[{value:'DB20261008-01',count:1}],candidateCount:1,matchedIssueCount:1,truncated:false})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    const cells=w.findAll('tbody tr').map(tr=>tr.findAll('td').at(-1))
    expect(cells[0].text()).toBe('DB20261012-01、DB20261008-01');expect(cells[0].get('.cell-text').attributes('title')).toContain(cells[0].text())
    expect(cells[1].text()).toBe(row.batchNo)
    await w.get('[data-testid="header-filter-batchNo"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({batchNos:['DB20261008-01'],offset:0,limit:50});w.unmount()
  })
  it('sorts difference counts across the full list, retaining filters and resetting the page and export order',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[row],total:100})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.find('[data-testid="header-filter-differenceCount"]').exists()).toBe(false)
    const sort=w.get('[data-testid="difference-count-sort"]')
    expect(sort.attributes('data-sort')).toBe('default')
    await w.get('[aria-label="下一页"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({offset:50,limit:50})
    await sort.trigger('click');await flushPromises()
    expect(sort.attributes('data-sort')).toBe('asc')
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({differenceCountOrder:'ASC',offset:0,limit:50})
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    await w.get('[aria-label="下一页"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],differenceCountOrder:'ASC',offset:50,limit:50})
    await sort.trigger('click');await flushPromises()
    expect(sort.attributes('data-sort')).toBe('desc')
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],differenceCountOrder:'DESC',offset:0,limit:50})
    await w.get('[data-testid="export-issues"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],differenceCountOrder:'DESC'})
    await sort.trigger('click');await flushPromises()
    expect(sort.attributes('data-sort')).toBe('default')
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],offset:0,limit:50})
    await sort.trigger('click');await flushPromises()
    await w.get('[data-testid="reset-filters"]').trigger('click');await flushPromises()
    expect(sort.attributes('data-sort')).toBe('default')
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({offset:0,limit:50});w.unmount()
  })
  it('only offers edit and tracking actions even for authorized reviewed or pending issues',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'无需处理',reviewStatus:'待审核',canReview:true},{...row,id:2,issueStatus:'无需处理',reviewStatus:'已审核',canReview:true}],total:2})
    api.getDatabaseIssueOptions.mockResolvedValue({issueTypes:['设计差异问题'],reviewableDomains:['贷款组']})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.findAll('th').map(h=>h.text())).toContain('审核状态')
    for(const tr of w.findAll('tbody tr')) expect(tr.find('.row-actions').findAll('button').map(button=>button.text())).toEqual(['编辑','问题跟踪'])
    expect(w.find('.review-dialog').exists()).toBe(false);w.unmount()
  })
  it('requires a reason when the table technology owner clicks the review status and handles denied saves',async()=>{
    const pending={...row,issueStatus:'无需处理',issueType:'设计差异问题',reviewStatus:'待审核',canReview:true,technologyOwnerDisplay:'科技甲(100001)'}
    api.listDatabaseIssues.mockResolvedValue({items:[pending],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.get('[data-testid="review-1"]').element.tagName).toBe('BUTTON')
    await w.get('[data-testid="review-1"]').trigger('click')
    await w.get('[data-testid="review-reason"]').setValue('  ')
    await w.get('[data-testid="submit-review"]').trigger('click')
    expect(api.approveDatabaseIssue).not.toHaveBeenCalled();expect(w.get('[data-testid="review-error"]').text()).toBe('请填写审核原因')
    await w.get('[data-testid="review-reason"]').setValue('  已核实计息规则差异  ')
    api.approveDatabaseIssue.mockRejectedValueOnce(new Error('科技负责人已更换，请刷新'))
    await w.get('[data-testid="submit-review"]').trigger('click');await flushPromises()
    expect(w.get('[data-testid="review-modal"]').text()).toContain('科技负责人已更换')
    api.approveDatabaseIssue.mockResolvedValueOnce({...pending,reviewStatus:'已审核',reviewReason:'已核实计息规则差异'})
    await w.get('[data-testid="submit-review"]').trigger('click');await flushPromises()
    expect(api.approveDatabaseIssue).toHaveBeenLastCalledWith(1,{version:0,reason:'已核实计息规则差异'})
    expect(w.find('[data-testid="review-modal"]').exists()).toBe(false);w.unmount()
  })
  it('uses row permissions and distinguishes legacy blank reasons without granting a whole domain review access',async()=>{
    api.getDatabaseIssueOptions.mockResolvedValue({reviewableDomains:['贷款组']})
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'无需处理',reviewStatus:'待审核',canReview:false,technologyOwnerDisplay:'科技乙(100002)'},{...row,id:2,issueStatus:'无需处理',reviewStatus:'已审核',reviewReason:'',canReview:true},{...row,id:3,issueStatus:'无需处理',reviewStatus:'已审核',reviewReason:'已有依据',canReview:true}],total:3})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.get('[data-testid="review-1"]').element.tagName).toBe('SPAN')
    expect(w.get('[data-testid="review-1"]').attributes('title')).toContain('科技乙(100002)')
    expect(w.get('[data-testid="review-2"]').text()).toBe('已审核（未填写原因）')
    expect(w.get('[data-testid="review-3"]').text()).toBe('已审核（已填写原因）')
    await w.get('[data-testid="review-2"]').trigger('click');expect(w.get('[data-testid="review-modal"]').text()).toContain('补充审核原因')
    await w.get('[aria-label="关闭审核窗口"]').trigger('click')
    await w.get('[data-testid="review-3"]').trigger('click');expect(w.get('[data-testid="review-reason"]').element.value).toBe('已有依据')
    expect(w.get('[data-testid="review-modal"]').text()).toContain('更新审核原因');w.unmount()
  })
  it('applies review display selections to the full list and export',async()=>{
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'已审核（未填写原因）',count:2}],candidateCount:1,matchedIssueCount:2,truncated:false})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="header-filter-reviewStatus"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({reviewStatuses:['已审核（未填写原因）'],offset:0,limit:50})
    await w.get('[data-testid="export-issues"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenLastCalledWith({reviewStatuses:['已审核（未填写原因）']});w.unmount()
  })
  it('filters repair dates including blanks while retaining other filters and difference-count sorting',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'',count:5},{value:'2026-10-11',count:2}],candidateCount:2,matchedIssueCount:7,truncated:false})
    await w.get('[data-testid="header-filter-defectRepairDate"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'defectRepairDate',domains:['贷款组']})
    expect(w.get('.replay-header-filter-options').text()).toContain('（空白）')
    for(const checkbox of w.findAll('.replay-header-filter-options input'))await checkbox.setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],defectRepairDates:['','2026-10-11'],offset:0,limit:50})
    await w.get('[data-testid="difference-count-sort"]').trigger('click');await flushPromises()
    await w.get('[data-testid="export-issues"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],defectRepairDates:['','2026-10-11'],differenceCountOrder:'ASC'})
    await w.get('[data-testid="header-filter-defectRepairDate"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'defectRepairDate',domains:['贷款组']})
    await w.get('[data-testid="clear-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],differenceCountOrder:'ASC',offset:0,limit:50});w.unmount()
  })
  it('searches technology owner candidates by name and account fragments and applies full display values or blanks', async () => {
    const owner = '科技甲(100001)、科技乙(100002)'
    const named = { value: owner, count: 3 }
    const blank = { value: '', count: 1 }
    api.getDatabaseIssueFilterOptions
      .mockResolvedValueOnce({ items: [blank, named], candidateCount: 2, matchedIssueCount: 4, truncated: false })
      .mockResolvedValue({ items: [named], candidateCount: 1, matchedIssueCount: 3, truncated: false })
    const wrapper = mount(ReplayDatabaseIssuePage)
    await flushPromises()
    api.listDatabaseIssues.mockClear()

    const header = wrapper.get('[data-testid="header-filter-technologyOwnerDisplay"]')
    await header.trigger('click')
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'technologyOwnerDisplay' })
    expect(header.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('[data-testid="header-filter-panel"]').attributes('aria-label')).toBe('筛选科技负责人')
    expect(wrapper.get('.replay-header-filter-options').text()).toContain('（空白）')
    await wrapper.get('.replay-header-filter-options input[value=""]').setValue(true)

    const search = wrapper.get('[data-testid="header-filter-search"]')
    await search.setValue('科技甲')
    await search.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'technologyOwnerDisplay', keyword: '科技甲' })
    expect(wrapper.get('.replay-header-filter-options').text()).toContain(owner)
    await wrapper.get('.replay-header-filter-options input').setValue(true)

    await search.setValue('10000')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'technologyOwnerDisplay', keyword: '10000' })
    expect(wrapper.get('.replay-header-filter-options input').element.checked).toBe(true)
    expect(api.listDatabaseIssues).not.toHaveBeenCalled()

    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenCalledExactlyOnceWith({ technologyOwners: ['', owner], offset: 0, limit: 50 })
    expect(header.classes()).toContain('active')

    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({ offset: 0, limit: 50 })
    expect(header.classes()).not.toContain('active')
    wrapper.unmount()
  })

  it('uses technology owner filters in other columns, pagination and detail export and clears only that column', async () => {
    const owner = row.technologyOwnerDisplay
    const domain = { items: [{ value: '贷款组', count: 100 }], candidateCount: 1, matchedIssueCount: 100, truncated: false }
    const technology = { items: [{ value: owner, count: 100 }], candidateCount: 1, matchedIssueCount: 100, truncated: false }
    api.getDatabaseIssueFilterOptions.mockImplementation(async ({ field }) => field === 'domain' ? domain : technology)
    api.listDatabaseIssues.mockResolvedValue({ items: [row], total: 100, limit: 50, offset: 0 })
    const wrapper = mount(ReplayDatabaseIssuePage)
    await flushPromises()

    const domainHeader = wrapper.get('[data-testid="header-filter-domain"]')
    const technologyHeader = wrapper.get('[data-testid="header-filter-technologyOwnerDisplay"]')
    const nextPage = wrapper.get('[aria-label="下一页"]')
    await domainHeader.trigger('click')
    await flushPromises()
    await wrapper.get('.replay-header-filter-options input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    await nextPage.trigger('click')
    await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({ domains: ['贷款组'], offset: 50, limit: 50 })

    await technologyHeader.trigger('click')
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'technologyOwnerDisplay', domains: ['贷款组'] })
    await wrapper.get('.replay-header-filter-options input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    const criteria = { domains: ['贷款组'], technologyOwners: [owner] }
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({ ...criteria, offset: 0, limit: 50 })

    await nextPage.trigger('click')
    await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({ ...criteria, offset: 50, limit: 50 })
    await wrapper.get('[data-testid="export-issues"]').trigger('click')
    await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenCalledExactlyOnceWith(criteria)

    await domainHeader.trigger('click')
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'domain', technologyOwners: [owner] })
    await technologyHeader.trigger('click')
    await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({ field: 'technologyOwnerDisplay', domains: ['贷款组'] })
    expect(wrapper.get('.replay-header-filter-options input').element.checked).toBe(true)
    await wrapper.get('[data-testid="clear-header-filter"]').trigger('click')
    await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({ domains: ['贷款组'], offset: 0, limit: 50 })
    expect(domainHeader.classes()).toContain('active')
    expect(technologyHeader.classes()).not.toContain('active')
    wrapper.unmount()
  })

  it('filters collaborators by full display values or blanks and shares selections with export',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'',count:1},{value:'孙海英(sunhy1)',count:3}],candidateCount:2,matchedIssueCount:4,truncated:false})
    await w.get('[data-testid="header-filter-cooperationPerson"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'cooperationPerson',domains:['贷款组']})
    expect(w.get('.replay-header-filter-options').text()).toContain('（空白）')
    expect(w.get('.replay-header-filter-options').text()).toContain('孙海英(sunhy1)')
    for(const checkbox of w.findAll('.replay-header-filter-options input'))await checkbox.setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],cooperationPersons:['','孙海英(sunhy1)'],offset:0,limit:50})
    await w.get('[data-testid="difference-count-sort"]').trigger('click');await flushPromises()
    await w.get('[data-testid="export-issues"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],cooperationPersons:['','孙海英(sunhy1)'],differenceCountOrder:'ASC'})
    await w.get('[data-testid="header-filter-cooperationPerson"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'cooperationPerson',domains:['贷款组']})
    await w.get('[data-testid="header-filter-search"]').setValue('sunhy1')
    await w.get('[data-testid="header-filter-search"]').trigger('keydown',{key:'Enter'});await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'cooperationPerson',domains:['贷款组'],keyword:'sunhy1'})
    await w.get('[data-testid="clear-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({domains:['贷款组'],differenceCountOrder:'ASC',offset:0,limit:50});w.unmount()
  })
  it('displays merged table option labels but applies the English name as the filter value',async()=>{
    api.getDatabaseIssueFilterOptions.mockResolvedValue({items:[{value:row.tableName,label:`${row.tableName}\n${row.tableComment}`,count:2}],candidateCount:1,matchedIssueCount:2,truncated:false})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="header-filter-tableName"]').trigger('click');await flushPromises()
    expect(w.get('.replay-header-filter-options').text()).toContain(row.tableComment)
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({tableNames:[row.tableName],offset:0,limit:50});w.unmount()
  })
  it('replaces the query panel with independent header multi-select filters',async()=>{
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:['仅ccbs','仅528','字段级'].map(value=>({value,count:2})),candidateCount:3,matchedIssueCount:6,truncated:false})
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'基础参数问题',count:2}],candidateCount:1,matchedIssueCount:2,truncated:false})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    expect(w.find('[data-testid="query"]').exists()).toBe(false)
    await w.get('[data-testid="header-filter-issueLevel"]').trigger('click');await flushPromises()
    const checks=w.findAll('.replay-header-filter-options input')
    await checks[0].setValue(true);await checks[2].setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    await w.get('[data-testid="header-filter-issueType"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'issueType',issueLevels:['仅ccbs','字段级']})
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({issueLevels:['仅ccbs','字段级'],issueTypes:['基础参数问题'],offset:0,limit:50})
    expect(w.get('[data-testid="header-filter-issueLevel"]').classes()).toContain('active')
    await w.get('[data-testid="export-issues"]').trigger('click');await flushPromises()
    expect(api.exportDatabaseIssues).toHaveBeenLastCalledWith({issueLevels:['仅ccbs','字段级'],issueTypes:['基础参数问题']})
    await w.get('[data-testid="reset-filters"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({offset:0,limit:50})
    expect(w.get('[data-testid="header-filter-issueLevel"]').classes()).not.toContain('active');w.unmount()
  })
  it('filters by the merged design category using the current server results',async()=>{
    api.getDatabaseIssueFilterOptions.mockResolvedValue({items:currentIssueTypes.map(value=>({value,count:2})),candidateCount:currentIssueTypes.length,matchedIssueCount:2*currentIssueTypes.length,truncated:false})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="header-filter-issueType"]').trigger('click');await flushPromises()
      const choices=w.findAll('.replay-header-filter-options input')
      expect(choices).toHaveLength(currentIssueTypes.length)
      const labels=w.get('.replay-header-filter-options').text()
      for(const retired of ['不参与比对','修改比对规则','合理差异','外围问题'])expect(labels).not.toContain(retired)
      await w.get('.replay-header-filter-options input[value="设计差异问题"]').setValue(true)
      await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
      expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({issueTypes:['设计差异问题'],offset:0,limit:50})
    } finally {w.unmount()}
  })
  it('loads full candidate counts excluding its own column and preserves draft choices during search',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'domain'})
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'存款组',count:100}],candidateCount:1,matchedIssueCount:100,truncated:false})
    await w.get('[data-testid="header-filter-search"]').setValue('存款')
    await w.get('[data-testid="header-filter-search"]').trigger('keydown',{key:'Enter'});await flushPromises()
    expect(api.getDatabaseIssueFilterOptions).toHaveBeenLastCalledWith({field:'domain',keyword:'存款'})
    expect(w.get('[data-testid="header-filter-panel"]').text()).toContain('计数（100）')
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith(expect.objectContaining({domains:['贷款组','存款组']}))
    w.unmount()
  })
  it('keeps existing filters on cancel and clears only the active column',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    for(const key of ['domain','issueLevel']){
      await w.get(`[data-testid="header-filter-${key}"]`).trigger('click');await flushPromises()
      await w.get('.replay-header-filter-options input').setValue(true)
      await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    }
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(false)
    await w.get('[aria-label="关闭筛选"]').trigger('click')
    expect(w.get('[data-testid="header-filter-domain"]').classes()).toContain('active')
    await w.get('[data-testid="header-filter-domain"]').trigger('click');await flushPromises()
    await w.get('[data-testid="clear-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues).toHaveBeenLastCalledWith({issueLevels:['仅ccbs'],offset:0,limit:50});w.unmount()
  })
  it('keeps the popup and applied filters when hidden selections exceed 500',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:Array.from({length:500},(_,i)=>({value:`table_${i}`,count:1})),candidateCount:501,matchedIssueCount:501,truncated:true})
    await w.get('[data-testid="header-filter-tableName"]').trigger('click');await flushPromises()
    await w.findAll('.replay-header-filter-actions button')[0].trigger('click')
    api.getDatabaseIssueFilterOptions.mockResolvedValueOnce({items:[{value:'table_500',count:1}],candidateCount:1,matchedIssueCount:1,truncated:false})
    await w.get('[data-testid="header-filter-search"]').setValue('table_500')
    await w.get('[data-testid="header-filter-search"]').trigger('keydown',{key:'Enter'});await flushPromises()
    await w.get('.replay-header-filter-options input').setValue(true)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(w.find('[data-testid="header-filter-panel"]').exists()).toBe(true)
    expect(w.text()).toContain('最多选择 500 项')
    expect(api.listDatabaseIssues).toHaveBeenCalledTimes(1)
    await w.get('.replay-header-filter-options input').setValue(false)
    await w.get('[data-testid="apply-header-filter"]').trigger('click');await flushPromises()
    expect(api.listDatabaseIssues.mock.calls.at(-1)[0].tableNames).toHaveLength(500);w.unmount()
  })
  it('waits for the type catalog before editing and preserves a valid existing type',async()=>{
    let finishOptions
    api.getDatabaseIssueOptions.mockReturnValueOnce(new Promise(resolve=>{finishOptions=resolve}))
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'打开',issueType:'联机代码问题'}],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      expect(w.get('[data-testid="edit-1"]').element.disabled).toBe(true)
      await w.get('[data-testid="edit-1"]').trigger('click')
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
      finishOptions({issueTypes:currentIssueTypes});await flushPromises()
      expect(w.get('[data-testid="edit-1"]').element.disabled).toBe(false)
      await w.get('[data-testid="edit-1"]').trigger('click')
      expect(w.get('[data-testid="edit-type"]').element.value).toBe('联机代码问题')
      expect(w.find('[data-testid="edit-modal"] [role="alert"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it('keeps editing disabled after catalog failure and enables it after a successful refresh',async()=>{
    api.getDatabaseIssueOptions.mockRejectedValueOnce(new Error('问题类型读取失败，请刷新重试'))
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'无需处理',issueType:'设计差异问题'}],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      expect(w.get('[data-testid="edit-1"]').element.disabled).toBe(true)
      expect(w.get('[role="alert"]').text()).toContain('问题类型读取失败')
      api.getDatabaseIssueOptions.mockResolvedValue({issueTypes:currentIssueTypes})
      await w.get('[aria-label="刷新清单"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="edit-1"]').element.disabled).toBe(false)
      await w.get('[data-testid="edit-1"]').trigger('click')
      expect(w.get('[data-testid="edit-type"]').element.value).toBe('设计差异问题')
    } finally { w.unmount() }
  })
  it.each(['新建','打开','重新打开','延后修复','修复待验证'])('saves the parameter issue type from the catalog for %s issues',async(issueStatus)=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus}],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...row,issueStatus,issueType:'基础参数问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.findAll('option').map(option=>option.element.value)).toContain('基础参数问题')
      await picker.setValue('基础参数问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType:'基础参数问题'}))
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it.each(currentIssueTypes.flatMap(issueType=>['打开','延后修复','修复待验证'].map(issueStatus=>({issueType,issueStatus}))))('saves catalog type $issueType for manually selected $issueStatus issues',async({issueType,issueStatus})=>{
    api.updateDatabaseIssue.mockResolvedValue({...row,issueStatus,issueType,version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      await w.get('[data-testid="edit-status"]').setValue(issueStatus)
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.findAll('option').map(option=>option.element.value)).toEqual(['',...currentIssueTypes])
      await picker.setValue(issueType)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType}))
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it.each(['不参与比对','修改比对规则','合理差异'].flatMap(issueType=>['新建','打开','重新打开','延后修复','修复待验证','无需处理'].map(issueStatus=>({issueType,issueStatus}))))('requires reselecting merged type $issueType for $issueStatus even with an old backend catalog',async({issueType,issueStatus})=>{
    const existing={...row,issueStatus,issueType,initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    api.getDatabaseIssueOptions.mockResolvedValue({issueTypes:['不参与比对','修改比对规则','合理差异','外围问题',...currentIssueTypes]})
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,issueType:'设计差异问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.element.value).toBe('')
      const choices=picker.findAll('option').map(option=>option.element.value)
      for(const retired of ['不参与比对','修改比对规则','合理差异','外围问题'])expect(choices).not.toContain(retired)
      expect(choices).toContain('设计差异问题')
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain(issueType)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.get('[data-testid="edit-analysis"]').element.value).toBe('保留初步分析')
      await picker.setValue('设计差异问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType:'设计差异问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it.each(['新建','打开','重新打开','延后修复','修复待验证'])('saves the non-core category for existing %s issues without changing human fields',async(issueStatus)=>{
    const existing={...row,issueStatus,issueType:'联机代码问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,issueType:'非核心问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.findAll('option').map(option=>option.element.value)).toContain('非核心问题')
      expect(picker.findAll('option').map(option=>option.element.value)).not.toContain('外围问题')
      await picker.setValue('非核心问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType:'非核心问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally {w.unmount()}
  })
  it.each(['新建','打开','重新打开','延后修复','修复待验证','无需处理'])('requires reselecting the retired peripheral category for %s even with an old backend catalog',async(issueStatus)=>{
    const existing={...row,issueStatus,issueType:'外围问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    const selectedType=issueStatus==='无需处理'?'设计差异问题':'非核心问题'
    api.getDatabaseIssueOptions.mockResolvedValue({issueTypes:['外围问题',...currentIssueTypes]})
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,issueType:selectedType,version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.element.value).toBe('')
      expect(picker.findAll('option').map(option=>option.element.value)).not.toContain('外围问题')
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain('外围问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.get('[data-testid="edit-analysis"]').element.value).toBe('保留初步分析')
      await picker.setValue(selectedType)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType:selectedType,initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
    } finally {w.unmount()}
  })
  it('only offers the design difference for no-action issues and requires an explicit selection',async()=>{
    api.updateDatabaseIssue.mockResolvedValue({...row,issueStatus:'无需处理',issueType:'设计差异问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      await w.get('[data-testid="edit-status"]').setValue('无需处理')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.findAll('option').map(o=>o.element.value)).toEqual(['','设计差异问题'])
      expect(picker.element.value).toBe('')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toBe('无需处理的问题类型请选择：设计差异问题')
      await picker.setValue('设计差异问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({issueStatus:'无需处理',issueType:'设计差异问题'}))
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally { w.unmount() }
  })
  it.each(['合理差异问题','规则性差异问题','规则性差异','规则差异','外围问题'])('requires reselecting incompatible no-action type %s without losing human fields',async(issueType)=>{
    const legacy={...row,issueStatus:'无需处理',issueType,initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    api.listDatabaseIssues.mockResolvedValue({items:[legacy],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...legacy,issueType:'设计差异问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      expect(w.get('[data-testid="edit-type"]').element.value).toBe('')
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain(issueType)
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain('无需处理的问题类型请选择：设计差异问题')
      await w.get('[data-testid="save-edit"]').trigger('click')
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.get('[data-testid="edit-analysis"]').element.value).toBe('保留初步分析')
      await w.get('[data-testid="edit-type"]').setValue('设计差异问题')
      expect(w.find('[data-testid="edit-modal"] [role="alert"]').exists()).toBe(false)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({issueStatus:'无需处理',issueType:'设计差异问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
    } finally { w.unmount() }
  })
  it('retains a design difference across every manually selected status and saves the final draft',async()=>{
    const existing={...row,issueStatus:'打开',issueType:'设计差异问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,issueStatus:'修复待验证',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]'),status=w.get('[data-testid="edit-status"]')
      expect(picker.element.value).toBe('设计差异问题')
      for(const issueStatus of ['无需处理','打开','延后修复','修复待验证']){
        await status.setValue(issueStatus)
        expect(picker.element.value).toBe('设计差异问题')
      }
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus:'修复待验证',issueType:'设计差异问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
    } finally { w.unmount() }
  })
  it.each(['新建','打开','重新打开','延后修复','修复待验证','无需处理'])('retains and saves the design difference for existing %s status',async(issueStatus)=>{
    const existing={...row,issueStatus,issueType:'设计差异问题'}
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.element.value).toBe('设计差异问题')
      expect(picker.findAll('option').map(option=>option.element.value)).toEqual(issueStatus==='无需处理'
        ? ['','设计差异问题']
        : ['',...currentIssueTypes])
      expect(w.find('[data-testid="edit-modal"] [role="alert"]').exists()).toBe(false)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus,issueType:'设计差异问题'}))
    } finally { w.unmount() }
  })
  it('does not invent a no-action type absent from the backend catalog',async()=>{
    api.getDatabaseIssueOptions.mockResolvedValue({issueTypes:['迁移数据问题','合理差异','不参与比对']})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      await w.get('[data-testid="edit-status"]').setValue('无需处理')
      expect(w.get('[data-testid="edit-type"]').findAll('option').map(option=>option.element.value)).toEqual([''])
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.find('[data-testid="edit-modal"]').exists()).toBe(true)
    } finally { w.unmount() }
  })
  it.each(['修改迁移规则','修改代码','前后交易差异','参数问题','迁移问题','新老批量执行差异','528生产版本差异','数据问题','规则差异','规则性差异'])('requires reselecting retired actionable type %s without losing human fields',async(issueType)=>{
    const existing={...row,issueStatus:'打开',issueType,initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}
    api.listDatabaseIssues.mockResolvedValue({items:[existing],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...existing,issueType:'迁移数据问题',version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]')
      expect(picker.element.value).toBe('')
      expect(picker.findAll('option').map(option=>option.element.value)).not.toContain(issueType)
      expect(w.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain(issueType)
      await w.get('[data-testid="save-edit"]').trigger('click')
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      expect(w.get('[data-testid="edit-analysis"]').element.value).toBe('保留初步分析')
      await picker.setValue('迁移数据问题')
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({version:0,issueStatus:'打开',issueType:'迁移数据问题',initialAnalysis:'保留初步分析',finalSolution:'保留最终方案',remark:'保留备注'}))
    } finally { w.unmount() }
  })
  it.each(actionableOnlyIssueTypes)('clears incompatible choices when switching status and retains actionable type %s for deferred fixes',async(issueType)=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'打开',issueType}],total:1})
    api.updateDatabaseIssue.mockResolvedValue({...row,issueStatus:'延后修复',issueType,version:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="edit-1"]').trigger('click')
      const picker=w.get('[data-testid="edit-type"]'),status=w.get('[data-testid="edit-status"]')
      await status.setValue('无需处理')
      expect(picker.element.value).toBe('')
      expect(picker.findAll('option').map(option=>option.element.value)).toEqual(['','设计差异问题'])
      await picker.setValue('设计差异问题')
      await status.setValue('打开')
      expect(picker.element.value).toBe('设计差异问题')
      expect(picker.findAll('option').map(o=>o.element.value)).toEqual(['',...currentIssueTypes])
      await picker.setValue(issueType)
      await status.setValue('延后修复')
      expect(picker.element.disabled).toBe(false)
      expect(picker.element.value).toBe(issueType)
      await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises()
      expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1,expect.objectContaining({issueStatus:'延后修复',issueType}))
    } finally { w.unmount() }
  })
  it.each(['backdrop', 'Escape'])('keeps the database edit dialog and its draft after %s', async closeAttempt => {
    const wrapper = mount(ReplayDatabaseIssuePage, { attachTo: document.body })
    try {
      await flushPromises()
      await wrapper.get('[data-testid="edit-1"]').trigger('click')
      await wrapper.get('[data-testid="edit-analysis"]').setValue('未保存的分析')
      await wrapper.get('[data-testid="edit-remark"]').setValue('未保存的备注')

      if (closeAttempt === 'backdrop') await wrapper.get('.modal-mask').trigger('click')
      else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await flushPromises()

      expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(true)
      expect(wrapper.get('[data-testid="edit-analysis"]').element.value).toBe('未保存的分析')
      expect(wrapper.get('[data-testid="edit-remark"]').element.value).toBe('未保存的备注')
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
    } finally { wrapper.unmount() }
  })

  it('offers the X button as the explicit edit-close action and saves from the footer', async () => {
    const wrapper = mount(ReplayDatabaseIssuePage)
    try {
      await flushPromises()
      await wrapper.get('[data-testid="edit-1"]').trigger('click')
      expect(wrapper.get('[data-testid="edit-modal"]').findAll('footer button').map(button => button.text()))
        .toEqual(['保存'])

      await wrapper.get('[aria-label="关闭编辑"]').trigger('click')

      expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
    } finally { wrapper.unmount() }
  })

  it('protects the pending save and lets X close the retained draft after a save failure', async () => {
    let rejectSave
    api.updateDatabaseIssue.mockImplementationOnce(() => new Promise((resolve, reject) => { rejectSave = reject }))
    const wrapper = mount(ReplayDatabaseIssuePage, { attachTo: document.body })
    try {
      await flushPromises()
      await wrapper.get('[data-testid="edit-1"]').trigger('click')
      await wrapper.get('[data-testid="edit-type"]').setValue('设计差异问题')
      await wrapper.get('[data-testid="edit-analysis"]').setValue('提交中的分析')
      await wrapper.get('[data-testid="save-edit"]').trigger('click')
      expect(wrapper.get('[aria-label="关闭编辑"]').element.disabled).toBe(true)
      await wrapper.get('[aria-label="关闭编辑"]').trigger('click')
      await wrapper.get('.modal-mask').trigger('click')
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await flushPromises()
      expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(true)
      expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)

      rejectSave(new Error('保存失败，请重试'))
      await flushPromises()
      expect(wrapper.get('[data-testid="edit-analysis"]').element.value).toBe('提交中的分析')
      expect(wrapper.get('[data-testid="edit-modal"] [role="alert"]').text()).toContain('保存失败')
      expect(wrapper.get('[aria-label="关闭编辑"]').element.disabled).toBe(false)
      await wrapper.get('[aria-label="关闭编辑"]').trigger('click')
      expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
    } finally { wrapper.unmount() }
  })

  it('continues closing the tracking drawer with Escape', async () => {
    const wrapper = mount(ReplayDatabaseIssuePage, { attachTo: document.body })
    try {
      await flushPromises()
      await wrapper.get('[data-testid="tracking-1"]').trigger('click')
      await flushPromises()
      expect(wrapper.find('[data-testid="tracking-drawer"]').exists()).toBe(true)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await flushPromises()
      expect(wrapper.find('[data-testid="tracking-drawer"]').exists()).toBe(false)
    } finally { wrapper.unmount() }
  })

  it('saves valid human fields with optimistic version and retains level',async()=>{api.updateDatabaseIssue.mockResolvedValue({...row,issueStatus:'打开',issueType:'设计差异问题',version:1});const w=mount(ReplayDatabaseIssuePage);await flushPromises();await w.get('[data-testid="edit-1"]').trigger('click');await w.get('[data-testid="edit-status"]').setValue('打开');await w.get('[data-testid="edit-type"]').setValue('设计差异问题');await w.get('[data-testid="edit-analysis"]').setValue('人工分析');await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises();expect(api.updateDatabaseIssue).toHaveBeenCalledWith(1,expect.objectContaining({version:0,issueStatus:'打开',issueType:'设计差异问题',initialAnalysis:'人工分析'}));expect(w.find('[data-testid="edit-modal"]').exists()).toBe(false)})
  it('validates required problem type and keeps failed saves open',async()=>{const w=mount(ReplayDatabaseIssuePage);await flushPromises();await w.get('[data-testid="edit-1"]').trigger('click');await w.get('[data-testid="save-edit"]').trigger('click');expect(api.updateDatabaseIssue).not.toHaveBeenCalled();expect(w.get('[data-testid="edit-modal"]').text()).toContain('请选择问题类型');await w.get('[data-testid="edit-type"]').setValue('设计差异问题');api.updateDatabaseIssue.mockRejectedValue(new Error('记录已更新，请刷新后重新编辑'));await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises();expect(w.get('[data-testid="edit-modal"]').text()).toContain('记录已更新')})
  it('groups tracking by batch with source values and chronological events',async()=>{const w=mount(ReplayDatabaseIssuePage);await flushPromises();await w.get('[data-testid="tracking-1"]').trigger('click');await flushPromises();expect(w.get('[data-testid="tracking-drawer"]').text()).toContain('DB20261012-01');expect(w.get('[data-testid="tracking-drawer"]').text()).toContain('导入新增');await w.get('[data-testid="original-data-toggle"]').trigger('click');expect(w.get('[data-testid="tracking-drawer"]').text()).toContain(row.issueId)})
  it('does not enable edits for fixed or approved unauthorized issues',async()=>{api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'已修复',canEdit:false},{...row,id:2,issueStatus:'无需处理',reviewStatus:'已审核',canEdit:false}],total:2});const w=mount(ReplayDatabaseIssuePage);await flushPromises();expect(w.get('[data-testid="edit-1"]').attributes('disabled')).toBeDefined();expect(w.get('[data-testid="edit-2"]').attributes('disabled')).toBeDefined()})
  it('uses the workbook batch default, but ignores stale file reads and preserves manual overrides', async () => {
    let resolveOld
    readImportBatch.mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve}))
      .mockResolvedValueOnce('DB20260101-01')
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="open-import"]').trigger('click')
    const input=w.get('[data-testid="import-file"]')
    Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['x'],'old.xlsx')]})
    await input.trigger('change')
    expect(w.get('[data-testid="submit-import"]').attributes('disabled')).toBeDefined()
    Object.defineProperty(input.element,'files',{configurable:true,value:[new File(['x'],'new.xlsx')]})
    await input.trigger('change');await flushPromises()
    expect(w.get('[data-testid="import-batch"]').element.value).toBe('DB20260101-01')
    expect(w.get('[data-testid="import-release-at"]').element.value).toMatch(/^2025-12-31T12:00(?::00)?$/)
    await w.get('[data-testid="import-release-at"]').setValue('2025-12-30T11:30:01')
    resolveOld('DB20261015-01');await flushPromises()
    expect(w.get('[data-testid="import-batch"]').element.value).toBe('DB20260101-01')
    expect(w.get('[data-testid="import-release-at"]').element.value).toBe('2025-12-30T11:30:01')
    w.unmount()
  })
  it('defaults release time from the entered batch and submits a manual second precision override', async () => {
    api.importDatabaseIssues.mockResolvedValue({batchNo:'DB20261015-01',createdRows:0,updatedRows:1,autoRepairedRows:0})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="open-import"]').trigger('click')
    const file=new File(['fixture'],'old.xlsx')
    Object.defineProperty(w.get('[data-testid="import-file"]').element,'files',{value:[file]})
    await w.get('[data-testid="import-file"]').trigger('change');await flushPromises()
    await w.get('[data-testid="import-batch"]').setValue('DB20261015-01')
    const release=w.get('[data-testid="import-release-at"]')
    expect(release.attributes('type')).toBe('datetime-local');expect(release.attributes('step')).toBe('1')
    expect(release.element.value).toMatch(/^2026-10-14T12:00(?::00)?$/)
    await release.setValue('2026-10-14T11:30:01')
    await w.get('[data-testid="import-batch"]').setValue('DB20261015-02')
    expect(release.element.value).toBe('2026-10-14T11:30:01')
    await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
    expect(api.importDatabaseIssues).toHaveBeenCalledWith(file,'DB20261015-02','2026-10-14 11:30:01','',latestRegistrationVersion.versionNo)
    w.unmount()
  })
  it('imports revised files with the same name into the original batch and registration version',async()=>{
    const batch='DB20261012-01'
    readImportBatch.mockResolvedValue(batch)
    api.getDatabaseIssueImportContext.mockResolvedValue({batchNo:batch,registrationVersion:oldRegistrationVersion})
    api.importDatabaseIssues.mockReset().mockResolvedValue({batchNo:batch,createdRows:0,updatedRows:1,autoRepairedRows:0})
    const w=mount(ReplayDatabaseIssuePage)
    try {
      await flushPromises()
      await w.get('[data-testid="open-import"]').trigger('click')
      await flushPromises()
      const input=w.get('[data-testid="import-file"]')
      const resetSelection=vi.spyOn(input.element,'value','set')
      const files=[new File(['original'],'核对结果.xlsx'),new File(['revised'],'核对结果.xlsx')]
      await w.get('[data-testid="import-token"]').setValue('test-import-token')
      for(const [index,file] of files.entries()){
        Object.defineProperty(input.element,'files',{value:[file],configurable:true})
        await input.trigger('change');await flushPromises()
        expect(resetSelection).toHaveBeenCalledWith('')
        expect(w.get('[data-testid="import-batch"]').element.value).toBe(batch)
        expect(w.get('[data-testid="import-registration-version"]').element.value).toBe(oldRegistrationVersion.versionNo)
        expect(w.text()).toContain(file.name)
        await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
        expect(api.importDatabaseIssues).toHaveBeenNthCalledWith(index+1,file,batch,'2026-10-11 12:00:00','test-import-token',oldRegistrationVersion.versionNo)
      }
      expect(resetSelection).toHaveBeenCalledTimes(2)
    } finally {w.unmount()}
  })
  it('imports an old report with an explicit batch and displays merge results',async()=>{api.importDatabaseIssues.mockResolvedValue({batchNo:'DB20261012-01',createdRows:3,updatedRows:1,autoRepairedRows:2});const w=mount(ReplayDatabaseIssuePage);await flushPromises();await w.get('[data-testid="open-import"]').trigger('click');const file=new File(['fixture'],'旧报表.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});Object.defineProperty(w.get('[data-testid="import-file"]').element,'files',{value:[file]});await w.get('[data-testid="import-file"]').trigger('change');await flushPromises();await w.get('[data-testid="import-batch"]').setValue('DB20261012-01');await w.get('[data-testid="import-token"]').setValue('test-import-token');expect(w.find('[data-testid="import-mode"]').exists()).toBe(false);await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises();expect(api.importDatabaseIssues).toHaveBeenCalledWith(file,'DB20261012-01','2026-10-11 12:00:00','test-import-token',latestRegistrationVersion.versionNo);expect(w.text()).toContain('新增 3，更新 1，自动修复 2');w.unmount()})
  it('defaults to the latest registration version and submits a selected historical page',async()=>{
    loadVersions.mockResolvedValueOnce({items:[latestRegistrationVersion],page:0,size:20,total:2})
      .mockResolvedValueOnce({items:[oldRegistrationVersion],page:1,size:20,total:2})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="import-registration-version"]').element.value).toBe(latestRegistrationVersion.versionNo)
      expect(w.text()).toContain('345')
      const file=await selectImportFile(w)
      await w.get('[data-testid="import-version-more"]').trigger('click');await flushPromises()
      expect(loadVersions).toHaveBeenLastCalledWith(1,20)
      await w.get('[data-testid="import-registration-version"]').setValue(oldRegistrationVersion.versionNo)
      await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
      expect(api.importDatabaseIssues).toHaveBeenCalledWith(file,'DB20261015-01','2026-10-14 12:00:00','',oldRegistrationVersion.versionNo)
    } finally {w.unmount()}
  })
  it('locks an existing batch to its bound version even when it is outside the loaded history page',async()=>{
    api.getDatabaseIssueImportContext.mockResolvedValue({batchNo:'DB20261015-01',registrationVersion:oldRegistrationVersion})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      const file=await selectImportFile(w)
      const selector=w.get('[data-testid="import-registration-version"]')
      expect(selector.element.value).toBe(oldRegistrationVersion.versionNo)
      expect(selector.element.disabled).toBe(true)
      expect(w.text()).toContain('本批次已关联')
      await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
      expect(api.importDatabaseIssues).toHaveBeenCalledWith(file,'DB20261015-01','2026-10-14 12:00:00','',oldRegistrationVersion.versionNo)
    } finally {w.unmount()}
  })
  it('requires an available version and retries a failed version catalog before importing',async()=>{
    loadVersions.mockRejectedValueOnce(new Error('版本目录读取失败')).mockResolvedValueOnce({items:[],page:0,size:20,total:0})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await selectImportFile(w)
      expect(w.text()).toContain('版本目录读取失败')
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(true)
      await w.get('[data-testid="import-versions-retry"]').trigger('click');await flushPromises()
      expect(w.text()).toContain('请先生成登记历史版本')
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(true)
      expect(api.importDatabaseIssues).not.toHaveBeenCalled()
    } finally {w.unmount()}
  })
  it('locks the newly imported batch after its registration binding has been saved',async()=>{
    api.getDatabaseIssueImportContext.mockResolvedValueOnce({batchNo:'DB20261015-01',registrationVersion:null})
      .mockResolvedValueOnce({batchNo:'DB20261015-01',registrationVersion:latestRegistrationVersion})
    api.importDatabaseIssues.mockResolvedValueOnce({batchNo:'DB20261015-01',createdRows:1,updatedRows:0,autoRepairedRows:0})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await selectImportFile(w)
      await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="import-registration-version"]').element.disabled).toBe(true)
      expect(w.text()).toContain('本批次已关联')
    } finally {w.unmount()}
  })
  it('blocks import until the batch binding lookup succeeds and offers a retry',async()=>{
    api.getDatabaseIssueImportContext.mockRejectedValueOnce(new Error('批次关联读取失败'))
      .mockResolvedValueOnce({batchNo:'DB20261015-01',registrationVersion:null})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await selectImportFile(w)
      expect(w.text()).toContain('批次关联读取失败')
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(true)
      await w.get('[data-testid="import-context-retry"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(false)
    } finally {w.unmount()}
  })
  it('ignores a late binding response after the user selects another batch',async()=>{
    let finishOld
    api.getDatabaseIssueImportContext.mockImplementation(batchNo=>batchNo==='DB20261015-01'
      ? new Promise(resolve=>{finishOld=resolve}) : Promise.resolve({batchNo,registrationVersion:null}))
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await selectImportFile(w)
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(true)
      await w.get('[data-testid="import-batch"]').setValue('DB20261016-01');await flushPromises()
      finishOld({batchNo:'DB20261015-01',registrationVersion:oldRegistrationVersion});await flushPromises()
      const selector=w.get('[data-testid="import-registration-version"]')
      expect(selector.element.value).toBe(latestRegistrationVersion.versionNo)
      expect(selector.element.disabled).toBe(false)
      expect(w.get('[data-testid="submit-import"]').element.disabled).toBe(false)
    } finally {w.unmount()}
  })
  it('ignores a late version page after closing and reopening the import dialog',async()=>{
    let finishOld
    loadVersions.mockReturnValueOnce(new Promise(resolve=>{finishOld=resolve}))
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await w.get('[aria-label="关闭导入"]').trigger('click')
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      finishOld({items:[oldRegistrationVersion],page:0,size:20,total:1});await flushPromises()
      expect(w.get('[data-testid="import-registration-version"]').element.value).toBe(latestRegistrationVersion.versionNo)
    } finally {w.unmount()}
  })
  it('keeps the selected version and shows the backend version conflict when importing fails',async()=>{
    api.importDatabaseIssues.mockRejectedValueOnce(new Error('本批次已关联其他登记历史版本'))
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    try {
      await w.get('[data-testid="open-import"]').trigger('click');await flushPromises()
      await selectImportFile(w)
      await w.get('[data-testid="submit-import"]').trigger('click');await flushPromises()
      expect(w.text()).toContain('本批次已关联其他登记历史版本')
      expect(w.get('[data-testid="import-registration-version"]').element.value).toBe(latestRegistrationVersion.versionNo)
    } finally {w.unmount()}
  })
  it('requires choosing a collaborator search result before saving its username',async()=>{const w=mount(ReplayDatabaseIssuePage);await flushPromises();await w.get('[data-testid="edit-1"]').trigger('click');await w.get('[data-testid="edit-type"]').setValue('设计差异问题');searchReplayIssueUsers.mockResolvedValue([{username:'c-wangsh8',realName:'王山河'}]);vi.useFakeTimers();try{await w.get('[data-testid="edit-collaborator"]').setValue('王山河');await w.get('[data-testid="save-edit"]').trigger('click');expect(api.updateDatabaseIssue).not.toHaveBeenCalled();expect(w.text()).toContain('请从搜索结果中选择需协同人');await vi.advanceTimersByTimeAsync(250);await flushPromises();await w.get('.user-options button').trigger('click');await w.get('[data-testid="save-edit"]').trigger('click');await flushPromises();expect(api.updateDatabaseIssue).toHaveBeenCalledWith(1,expect.objectContaining({cooperationPersonUsername:'c-wangsh8'}))}finally{vi.useRealTimers();w.unmount()}})
  it('copies every populated field in full, including separate table names and all occurrence batches',async()=>{
    const filled={...row,tableName:'koba_transaction_account_balance_comparison_detail_history',tableComment:'交易账户余额核对明细历史信息表',differenceCount:123456,defectRepairDate:'2026-10-14',issueStatus:'无需处理',reviewStatus:'待审核',issueType:'设计差异问题',cooperationPerson:'李四(c-lisi4)',initialAnalysis:'第一行分析\n第二行完整分析',finalSolution:'完整处理方案',remark:'保留全部备注',occurrenceBatches:['DB20261012-01','DB20261013-01']}
    api.listDatabaseIssues.mockResolvedValue({items:[filled],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    const values={...Object.fromEntries(['tableName','tableComment','domain','owner','technologyOwnerDisplay','issueLevel','fieldName','differenceCount','defectRepairDate','issueId','issueStatus','reviewStatus','issueType','cooperationPerson','initialAnalysis','finalSolution','remark'].map(key=>[key,String(filled[key])])),batchNo:'DB20261012-01、DB20261013-01'}
    for(const [key,value] of Object.entries(values)){
      const target=w.get(`[data-testid="copy-1-${key}"]`)
      expect(target.element.tagName).toBe('BUTTON')
      expect(target.attributes('type')).toBe('button')
      await target.trigger('click');await flushPromises()
      expect(copyText).toHaveBeenLastCalledWith(value)
    }
    expect(w.get('[data-testid="copy-feedback"]').text()).toBe('已复制：出现批次')
    w.unmount()
  })
  it('copies zero but disables empty placeholders',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,differenceCount:0,fieldName:'',tableComment:null,remark:'  '}],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="copy-1-differenceCount"]').trigger('click');await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('0')
    copyText.mockClear()
    for(const key of ['fieldName','tableComment','remark']){
      expect(w.get(`[data-testid="copy-1-${key}"]`).attributes('disabled')).toBeDefined()
      await w.get(`[data-testid="copy-1-${key}"]`).trigger('click')
    }
    expect(copyText).not.toHaveBeenCalled();w.unmount()
  })
  it('keeps review and row actions separate from copying the review status',async()=>{
    api.listDatabaseIssues.mockResolvedValue({items:[{...row,issueStatus:'无需处理',reviewStatus:'待审核',canReview:true}],total:1})
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    await w.get('[data-testid="copy-1-reviewStatus"]').trigger('click');await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('待审核')
    expect(w.find('[data-testid="review-modal"]').exists()).toBe(false)
    expect(api.approveDatabaseIssue).not.toHaveBeenCalled()
    copyText.mockClear()
    await w.get('[data-testid="review-1"]').trigger('click')
    expect(w.find('[data-testid="review-modal"]').exists()).toBe(true)
    await w.get('[aria-label="关闭审核窗口"]').trigger('click')
    await w.get('[data-testid="edit-1"]').trigger('click')
    expect(w.find('[data-testid="edit-modal"]').exists()).toBe(true)
    expect(copyText).not.toHaveBeenCalled();w.unmount()
  })
  it('reports copy failure and clears feedback after a later successful copy',async()=>{
    const w=mount(ReplayDatabaseIssuePage);await flushPromises()
    vi.useFakeTimers()
    try{
      copyText.mockResolvedValueOnce(false)
      await w.get('[data-testid="copy-1-issueId"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="copy-feedback"]').text()).toContain('复制失败')
      expect(w.get('[data-testid="copy-feedback"]').attributes('role')).toBe('alert')
      await w.get('[data-testid="copy-1-issueId"]').trigger('click');await flushPromises()
      expect(w.get('[data-testid="copy-feedback"]').text()).toBe('已复制：issue_id')
      expect(w.get('[data-testid="copy-feedback"]').attributes('role')).toBe('status')
      await vi.advanceTimersByTimeAsync(1700)
      expect(w.find('[data-testid="copy-feedback"]').exists()).toBe(false)
    }finally{w.unmount();vi.useRealTimers()}
  })

  describe('collaborator mail', () => {
    const collaborator = { displayName: '协同甲', username: 'helper', email: 'helper@example.com', role: '协同人', status: 'UNSENT', sentAt: null, failureMessage: null }
    const mailRow = { ...row, issueStatus: '打开', issueType: '设计差异问题', cooperationPersonUsername: 'helper', cooperationPerson: '协同甲(helper)' }
    beforeEach(() => {
      api.listDatabaseIssues.mockResolvedValue({ items: [mailRow], total: 1 })
      api.updateDatabaseIssue.mockReset().mockResolvedValue({ ...mailRow, version: 1 })
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'UNSENT', sentAt: null, recipients: [collaborator] })
    })

    it('shows the aggregate status and projects edited sent content to pending', async () => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'SENT', sentAt: '2026-11-11T10:00:00', recipients: [{ ...collaborator, status: 'SENT', sentAt: '2026-11-11T10:00:00' }] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('已发送')
        await wrapper.get('[data-testid="edit-remark"]').setValue('更新后的备注')
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('待发送（内容已经变更）')
        await wrapper.get('[data-testid="edit-remark"]').setValue('')
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('已发送')
      } finally { wrapper.unmount() }
    })

    it('aggregates recipient failures and hides status after removing the collaborator', async () => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'FAILED', recipients: [collaborator, { ...collaborator, role: '科技负责人', status: 'FAILED', failureMessage: 'SMTP 连接超时' }] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('发送失败')
        expect(wrapper.get('[data-testid="edit-mail-status"]').attributes('title')).toContain('SMTP 连接超时')
        await wrapper.get('[data-testid="edit-collaborator"]').setValue('')
        expect(wrapper.find('[data-testid="edit-mail-status"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it('shows unsent immediately after choosing a different collaborator', async () => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'SENT', sentAt: '2026-11-11T10:00:00', recipients: [{ ...collaborator, status: 'SENT', sentAt: '2026-11-11T10:00:00' }] })
      searchReplayIssueUsers.mockResolvedValue([{ username: 'helper2', realName: '协同乙', displayName: '协同乙(helper2)' }])
      const wrapper = mount(ReplayDatabaseIssuePage)
      await flushPromises()
      vi.useFakeTimers()
      try {
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="edit-collaborator"]').setValue('协同乙')
        await vi.advanceTimersByTimeAsync(250)
        await flushPromises()
        await wrapper.get('.user-options button').trigger('click')
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('未发送')
      } finally { wrapper.unmount(); vi.useRealTimers() }
    })

    it('retries an initial status error while retaining the current editable draft', async () => {
      api.getDatabaseIssueMailStatus.mockRejectedValueOnce(new Error('邮件状态暂时不可用'))
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="edit-remark"]').setValue('继续编辑的备注')
        expect(wrapper.get('[data-testid="edit-mail-error"]').text()).toContain('邮件状态暂时不可用')
        await wrapper.get('[data-testid="edit-mail-retry"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="edit-mail-error"]').exists()).toBe(false)
        expect(wrapper.get('[data-testid="edit-remark"]').element.value).toBe('继续编辑的备注')
        expect(api.updateDatabaseIssue).not.toHaveBeenCalled()
      } finally { wrapper.unmount() }
    })

    it('defaults the saved issue confirmation to no and completes without sending', async () => {
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain(mailRow.issueId)
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('helper@example.com')
        expect(wrapper.get('[data-testid="mail-choice-no"]').element.checked).toBe(true)
        expect(wrapper.get('[data-testid="save-edit"]').element.disabled).toBe(true)
        expect(wrapper.get('[aria-label="关闭编辑"]').element.disabled).toBe(true)
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.updateDatabaseIssue).toHaveBeenCalledExactlyOnceWith(1, expect.objectContaining({ version: 0 }))
        expect(api.sendDatabaseIssueMail).not.toHaveBeenCalled()
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it('sends all eligible current recipients only after choosing yes and prevents duplicate sends', async () => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'UNSENT', recipients: [
        collaborator,
        { ...collaborator, email: 'owner@example.com', role: '开发负责人', status: 'FAILED' },
        { ...collaborator, email: 'sent@example.com', role: '科技负责人', status: 'SENT', sentAt: '2026-11-11T10:00:00' },
        { ...collaborator, email: 'sending@example.com', role: '科技负责人', status: 'SENDING' },
        { ...collaborator, email: '', role: '开发负责人' },
      ] })
      let finishSend
      api.sendDatabaseIssueMail.mockImplementationOnce(() => new Promise(resolve => { finishSend = resolve }))
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(api.sendDatabaseIssueMail).not.toHaveBeenCalled()
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledExactlyOnceWith(1, ['helper@example.com', 'owner@example.com'])
        expect(wrapper.get('[data-testid="mail-confirm-submit"]').element.disabled).toBe(true)
        finishSend({ status: 'SENDING', recipients: [{ ...collaborator, status: 'SENDING' }] })
        await flushPromises()
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it.each(['修复待验证', '无需处理'])('saves %s without a collaborator mail prompt', async issueStatus => {
      const issueType = '设计差异问题'
      api.updateDatabaseIssue.mockResolvedValue({ ...mailRow, issueStatus, issueType, version: 1 })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="edit-status"]').setValue(issueStatus)
        await wrapper.get('[data-testid="edit-type"]').setValue(issueType)
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
        expect(api.getDatabaseIssueMailStatus).toHaveBeenCalledTimes(1)
        expect(api.sendDatabaseIssueMail).not.toHaveBeenCalled()
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it.each(['SENT', 'SENDING'])('does not prompt when the saved collaborator is already %s', async status => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status, sentAt: '2026-11-11T10:00:00', recipients: [{ ...collaborator, status, sentAt: '2026-11-11T10:00:00' }] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
        expect(api.sendDatabaseIssueMail).not.toHaveBeenCalled()
      } finally { wrapper.unmount() }
    })

    it.each(['SENT', 'SENDING'])('offers the remaining recipients when the collaborator is already %s', async status => {
      api.getDatabaseIssueMailStatus.mockResolvedValue({ status: 'FAILED', recipients: [
        { ...collaborator, status, sentAt: status === 'SENT' ? '2026-11-11T10:00:00' : null },
        { ...collaborator, username: 'developer', email: 'developer@example.com', role: '开发负责人', status: 'FAILED', failureMessage: '上次发送失败' },
      ] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(true)
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('developer@example.com')
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).not.toContain('helper@example.com')
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledExactlyOnceWith(1, ['developer@example.com'])
        expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
      } finally { wrapper.unmount() }
    })

    it('retains a saved issue after mail status failure and retries status without another patch', async () => {
      api.getDatabaseIssueMailStatus
        .mockResolvedValueOnce({ status: 'UNSENT', recipients: [collaborator] })
        .mockRejectedValueOnce(new Error('状态服务暂时不可用'))
        .mockResolvedValueOnce({ status: 'UNSENT', recipients: [collaborator] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('问题已保存')
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('状态服务暂时不可用')
        expect(wrapper.get('[data-testid="mail-choice-yes"]').element.disabled).toBe(true)
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await wrapper.get('[data-testid="mail-confirm-retry"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="mail-choice-yes"]').element.disabled).toBe(false)
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
        expect(api.getDatabaseIssueMailStatus).toHaveBeenCalledTimes(3)
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledExactlyOnceWith(1, ['helper@example.com'])
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it('retains the confirmation for a send retry without saving again', async () => {
      api.sendDatabaseIssueMail.mockRejectedValueOnce(new Error('邮件服务器不可用'))
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('邮件服务器不可用')
        expect(wrapper.get('[data-testid="mail-confirm-submit"]').element.disabled).toBe(false)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledTimes(2)
        expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it('keeps a failed HTTP 200 send response open and retries without another save', async () => {
      api.sendDatabaseIssueMail.mockResolvedValueOnce({ status: 'FAILED', failureMessage: '邮件执行器已满', recipients: [{ ...collaborator, status: 'FAILED', failureMessage: '邮件执行器已满' }] })
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(true)
        expect(wrapper.get('[data-testid="mail-confirm-modal"]').text()).toContain('邮件执行器已满')
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledTimes(2)
        expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
        expect(wrapper.find('[data-testid="edit-modal"]').exists()).toBe(false)
      } finally { wrapper.unmount() }
    })

    it('ignores a late status from an edit that was closed and reopened', async () => {
      let finishOldStatus
      api.getDatabaseIssueMailStatus.mockImplementationOnce(() => new Promise(resolve => { finishOldStatus = resolve }))
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await wrapper.get('[aria-label="关闭编辑"]').trigger('click')
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await flushPromises()
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('未发送')
        finishOldStatus({ status: 'FAILED', recipients: [{ ...collaborator, status: 'FAILED', failureMessage: '旧请求失败' }] })
        await flushPromises()
        expect(wrapper.get('[data-testid="edit-mail-status"]').text()).toBe('未发送')
        expect(wrapper.text()).not.toContain('旧请求失败')
      } finally { wrapper.unmount() }
    })

    it('ignores a pre-save status result after the saved status has loaded', async () => {
      let finishOldStatus
      api.getDatabaseIssueMailStatus.mockImplementationOnce(() => new Promise(resolve => { finishOldStatus = resolve }))
      const wrapper = mount(ReplayDatabaseIssuePage)
      try {
        await flushPromises()
        await wrapper.get('[data-testid="edit-1"]').trigger('click')
        await wrapper.get('[data-testid="save-edit"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="mail-confirm-modal"]').exists()).toBe(true)
        finishOldStatus({ status: 'SENT', recipients: [{ ...collaborator, email: 'old@example.com', status: 'SENT', sentAt: '2026-11-11T10:00:00' }] })
        await flushPromises()
        await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
        await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
        await flushPromises()
        expect(api.sendDatabaseIssueMail).toHaveBeenCalledExactlyOnceWith(1, ['helper@example.com'])
      } finally { wrapper.unmount() }
    })

    it('does not request saved mail status after unmounting an in-flight save', async () => {
      let finishSave
      api.updateDatabaseIssue.mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve }))
      const wrapper = mount(ReplayDatabaseIssuePage)
      await flushPromises()
      await wrapper.get('[data-testid="edit-1"]').trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="save-edit"]').trigger('click')
      await wrapper.get('[data-testid="save-edit"]').trigger('click')
      expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
      wrapper.unmount()
      finishSave({ ...mailRow, version: 1 })
      await flushPromises()
      expect(api.getDatabaseIssueMailStatus).toHaveBeenCalledTimes(1)
      expect(api.sendDatabaseIssueMail).not.toHaveBeenCalled()
    })

    it('does not refresh the list after unmounting an in-flight send', async () => {
      let finishSend
      api.sendDatabaseIssueMail.mockImplementationOnce(() => new Promise(resolve => { finishSend = resolve }))
      const wrapper = mount(ReplayDatabaseIssuePage)
      await flushPromises()
      await wrapper.get('[data-testid="edit-1"]').trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="save-edit"]').trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="mail-choice-yes"]').setValue(true)
      await wrapper.get('[data-testid="mail-confirm-submit"]').trigger('click')
      wrapper.unmount()
      finishSend({ status: 'SENDING', recipients: [{ ...collaborator, status: 'SENDING' }] })
      await flushPromises()
      expect(api.listDatabaseIssues).toHaveBeenCalledTimes(1)
      expect(api.updateDatabaseIssue).toHaveBeenCalledTimes(1)
    })
  })
})
