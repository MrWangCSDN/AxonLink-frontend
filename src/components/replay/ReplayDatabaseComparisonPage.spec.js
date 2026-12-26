import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

enableAutoUnmount(afterEach)
afterEach(() => vi.unstubAllEnvs())

vi.mock('../../api/replayDatabaseComparison.js', () => ({
  analyzeCustomSql: vi.fn(),
  prepareCustomSqlDraft: vi.fn(),
  loadCustomSqlConfigurations: vi.fn(),
  createCustomSqlRegistration: vi.fn(),
  updateCustomSqlRegistration: vi.fn(),
  createRegistration: vi.fn(),
  deleteRegistration: vi.fn(),
  generateVersion: vi.fn(),
  loadAuditDetails: vi.fn(),
  loadBaseColumns: vi.fn(),
  loadBaseKeys: vi.fn(),
  loadHeaderFilterOptions: vi.fn(),
  loadOptions: vi.fn(),
  loadLatestVersion: vi.fn(),
  loadVersions: vi.fn(),
  loadVersionHeaderFilterOptions: vi.fn(),
  importInitialExcel: vi.fn(),
  backfillBdConfigurations: vi.fn(),
  loadRegistration: vi.fn(),
  loadRegistrationAudits: vi.fn(),
  reregisterRegistration: vi.fn(),
  searchAudits: vi.fn(),
  searchGroupedAudits: vi.fn(),
  searchBaseTables: vi.fn(),
  searchTechnologyOwners: vi.fn(),
  searchRegistrations: vi.fn(),
  searchVersionSnapshot: vi.fn(),
  synchronizePrimaryKeys: vi.fn(),
  updateRegistration: vi.fn(),
}))

vi.mock('./initialImportErrorWorkbook.js', () => ({
  exportBdBackfillErrors: vi.fn(),
  exportInitialImportErrors: vi.fn(),
}))

import * as comparisonApi from '../../api/replayDatabaseComparison.js'
import { exportBdBackfillErrors, exportInitialImportErrors } from './initialImportErrorWorkbook.js'
import ReplayDatabaseComparisonPage from './ReplayDatabaseComparisonPage.vue'
import ReplayDatabaseComparisonEditor from './ReplayDatabaseComparisonEditor.vue'
import CustomSqlEditor from './ReplayDatabaseComparisonCustomSqlEditor.vue'

describe('ReplayDatabaseComparisonPage', () => {

  const useRealMode = (items = [], totals = {}) => {
    comparisonApi.synchronizePrimaryKeys.mockResolvedValue({})
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({
      items,
      page: 0,
      size: 50,
      total: items.length,
      globalTableCount: totals.globalTableCount ?? items.length,
      globalFieldCount: totals.globalFieldCount ?? items.reduce((count, item) => count + Number(item.fieldCount || 0), 0),
    })
  }

  it('submits the selected BD file once, shows skipped identities and reloads changed registrations', async () => {
    useRealMode()
    comparisonApi.backfillBdConfigurations.mockResolvedValue({
      updated: 1, unchanged: 2, skipped: 1,
      items: [{ sourceTableName: 'acct', comparisonCode: 'acct_3', status: 'SKIPPED', message: '未匹配' }],
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const searchCalls = comparisonApi.searchRegistrations.mock.calls.length
    await wrapper.get('[data-testid="open-bd-backfill"]').trigger('click')
    const submit = wrapper.get('[data-testid="submit-bd-backfill"]')
    expect(submit.element.disabled).toBe(true)
    const file = new File(['-- BD TSS BACKFILL V1'], 'tss.sql')
    const input = wrapper.get('[data-testid="bd-backfill-file"]')
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')
    await submit.trigger('click')
    await flushPromises()
    expect(comparisonApi.backfillBdConfigurations).toHaveBeenCalledWith(file)
    expect(wrapper.get('[role="status"]').text()).toContain('已更新 1 项，相同 2 项，跳过 1 项')
    expect(wrapper.get('.backfill-skipped').text()).toContain('acct_3')
    expect(wrapper.get('[role="status"]').text()).not.toContain('undefined')
    expect(wrapper.find('[data-testid="export-bd-backfill-errors"]').exists()).toBe(false)
    expect(submit.element.disabled).toBe(true)
    expect(comparisonApi.searchRegistrations.mock.calls.length).toBe(searchCalls + 1)
  })

  it('shows line-specific failures separately, downloads only failures and clears results on the next selection', async () => {
    useRealMode()
    const bad = { lineNumber: 5, sourceTableName: 'klnb_extd', comparisonCode: 'klnb_extd_2', status: 'FAILED', message: '目标库 SQL：缺少完整键' }
    const malformed = { lineNumber: 8, status: 'FAILED', message: '配置行格式无效' }
    comparisonApi.backfillBdConfigurations.mockResolvedValueOnce({
      updated: 1, unchanged: 0, skipped: 1, failed: 2,
      items: [
        { lineNumber: 2, sourceTableName: 'acct', comparisonCode: 'acct', status: 'UPDATED' },
        bad,
        { lineNumber: 6, sourceTableName: 'deleted', comparisonCode: 'deleted_1', status: 'SKIPPED', message: '未匹配' },
        malformed,
      ],
    }).mockResolvedValueOnce({ updated: 0, unchanged: 1, skipped: 0, failed: 0, items: [] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const searches = comparisonApi.searchRegistrations.mock.calls.length
    await wrapper.get('[data-testid="open-bd-backfill"]').trigger('click')
    const select = async name => {
      const input = wrapper.get('[data-testid="bd-backfill-file"]')
      Object.defineProperty(input.element, 'files', { configurable: true, value: [new File(['test'], name)] })
      await input.trigger('change')
    }
    await select('bd.sql')
    await wrapper.get('[data-testid="submit-bd-backfill"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('已更新 1 项，相同 0 项，跳过 1 项，失败 2 项')
    const rows = wrapper.findAll('[data-testid="bd-backfill-error-row"]')
    expect(rows).toHaveLength(2)
    expect(rows[0].findAll('td').map(td => td.text())).toEqual(['5', 'klnb_extd', 'klnb_extd_2', bad.message])
    expect(rows[1].findAll('td').map(td => td.text())).toEqual(['8', '—', '—', malformed.message])
    expect(wrapper.get('.backfill-skipped').text()).toContain('deleted_1')
    expect(wrapper.get('.backfill-skipped').text()).not.toContain('klnb_extd')
    const download = wrapper.get('[data-testid="export-bd-backfill-errors"]')
    exportBdBackfillErrors.mockRejectedValueOnce(new Error('导出失败'))
    await download.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('导出失败')
    await download.trigger('click')
    await flushPromises()
    expect(exportBdBackfillErrors).toHaveBeenLastCalledWith([bad, malformed])
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(comparisonApi.searchRegistrations.mock.calls.length).toBe(searches + 1)
    await select('bd.sql')
    expect(wrapper.find('[data-testid="bd-backfill-error-row"]').exists()).toBe(false)
    await wrapper.get('[data-testid="submit-bd-backfill"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toContain('相同 1 项')
    expect(comparisonApi.searchRegistrations.mock.calls.length).toBe(searches + 1)
    expect(wrapper.find('[data-testid="export-bd-backfill-errors"]').exists()).toBe(false)
  })

  it('keeps the error list visible when every row fails and does not reload unchanged data', async () => {
    useRealMode()
    comparisonApi.backfillBdConfigurations.mockResolvedValue({
      updated: 0, unchanged: 0, skipped: 0, failed: 1,
      items: [{ lineNumber: 3, status: 'FAILED', message: '无权配置分区数或样本数' }],
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const searches = comparisonApi.searchRegistrations.mock.calls.length
    await wrapper.get('[data-testid="open-bd-backfill"]').trigger('click')
    const input = wrapper.get('[data-testid="bd-backfill-file"]')
    Object.defineProperty(input.element, 'files', { value: [new File(['test'], 'bd.sql')] })
    await input.trigger('change')
    await wrapper.get('[data-testid="submit-bd-backfill"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="bd-backfill-error-row"]').text()).toContain('无权配置')
    expect(wrapper.find('.backfill-skipped').exists()).toBe(false)
    expect(comparisonApi.searchRegistrations.mock.calls.length).toBe(searches)
    await wrapper.get('[aria-label="关闭回补窗口"]').trigger('click')
    await wrapper.get('[data-testid="open-bd-backfill"]').trigger('click')
    expect(wrapper.find('[data-testid="bd-backfill-error-row"]').exists()).toBe(false)
  })

  it('keeps file-level errors separate and lets the user select a corrected script', async () => {
    useRealMode()
    comparisonApi.backfillBdConfigurations.mockRejectedValueOnce(new Error('文件头无效'))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="open-bd-backfill"]').trigger('click')
    const input = wrapper.get('[data-testid="bd-backfill-file"]')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [new File(['test'], 'bd.sql')] })
    await input.trigger('change')
    await wrapper.get('[data-testid="submit-bd-backfill"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('文件头无效')
    expect(wrapper.find('[data-testid="export-bd-backfill-errors"]').exists()).toBe(false)
    Object.defineProperty(input.element, 'files', { configurable: true, value: [] })
    await input.trigger('change')
    expect(wrapper.get('[data-testid="submit-bd-backfill"]').element.disabled).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('shows all technology owners from the personnel list without appending employee numbers',async()=>{
    const owners='杨慧(yangh15)、于耀望(yuyc2)、刁海强(diaohq)'
    useRealMode([{id:1,tableName:'ktxl_bsjs',domainName:'公共组',groupOwnerName:owners,groupOwnerEmpNo:'11077712、11078361、11079999',fields:[]}])
    const wrapper=mount(ReplayDatabaseComparisonPage);await flushPromises()
    const cell=wrapper.get('[data-testid="copy-group-owner-ktxl_bsjs"]').element.parentElement
    expect(cell.textContent).toContain(owners);expect(cell.textContent).not.toContain('11077712');expect(cell.getAttribute('title')).toBe(owners)
  })
  beforeEach(() => {
    Object.values(comparisonApi).forEach(value => value?.mockReset?.())
    exportInitialImportErrors.mockReset()
    exportBdBackfillErrors.mockReset()
    exportInitialImportErrors.mockResolvedValue(undefined)
    comparisonApi.loadCustomSqlConfigurations.mockImplementation(async () => {
      const detail = await comparisonApi.loadRegistration.mock.results.at(-1)?.value
      return detail && !detail.deleted ? [detail] : []
    })
    comparisonApi.loadLatestVersion.mockResolvedValue(null)
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({ options: [], matchedRegistrationCount: 0 })
    comparisonApi.synchronizePrimaryKeys.mockResolvedValue({})
    comparisonApi.searchTechnologyOwners.mockResolvedValue([])
    comparisonApi.loadBaseKeys.mockImplementation(async () => {
      const columns = await comparisonApi.loadBaseColumns.mock.results.at(-1)?.value || []
      const names = [...columns].filter(column => column.primaryKey)
        .sort((left, right) => (left.primaryKeyOrder ?? left.ordinalPosition ?? 0) - (right.primaryKeyOrder ?? right.ordinalPosition ?? 0))
        .map(column => column.columnName)
      return names.length ? [{ indexName: 'PRIMARY', indexType: 'PRIMARY_KEY', columnNames: names }] : []
    })
  })

  const pkOption = (name = 'id') => ({ indexType: 'PRIMARY_KEY', indexName: 'acct_pk', columnNames: [name] })
  const reanalyzeSavedSql = async (wrapper, registration) => {
    comparisonApi.analyzeCustomSql.mockResolvedValueOnce({
      ...registration.customSql, keyOptions: [pkOption(registration.comparisonKey.columnNames[0])],
    })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
  }

  const registrationRow = { id: 3, tableName: 'acct', tableComment: '账户表', version: 7,
    domainName: '存款组', partitionNum: 16, sampleLimit: 0, maxPartitionNum: 100, fieldPreview: ['id(编号)'], fieldCount: 1 }

  const confirmEdit = async wrapper => {
    await flushPromises()
    await wrapper.get('[data-testid="confirm-tss-edit"]').trigger('click')
    await flushPromises()
  }

  it('asks before saving ordinary field edits, preserves the draft on cancel and submits only once', async () => {
    const detail = { ...registrationRow, fields: [{ columnName: 'id', primaryKey: true }] }
    useRealMode([detail])
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    comparisonApi.loadBaseColumns.mockResolvedValue([...detail.fields, { columnName: 'status' }])
    const wrapper = mount(ReplayDatabaseComparisonPage, { attachTo: document.body })
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="available-field-status"]').setValue(true)
    await wrapper.get('[data-testid="move-fields-right"]').trigger('click')
    const save = wrapper.get('[data-testid="submit-registration"]')
    await save.trigger('click')
    await flushPromises()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    const dialog = wrapper.get('[data-testid="tss-edit-confirmation"]')
    expect(dialog.attributes('role')).toBe('alertdialog')
    expect(dialog.text()).toContain('acct')
    expect(dialog.text()).toContain('孤岛 TSS 系统的 SQL 会回补到智能中心，可能会覆盖你编辑的 SQL。请确认本次修改是否会受影响。')
    expect(wrapper.get('[data-testid="comparison-editor-backdrop"]').attributes('inert')).toBeDefined()
    const cancel = dialog.get('[data-testid="cancel-tss-edit"]')
    const confirm = dialog.get('[data-testid="confirm-tss-edit"]')
    expect(document.activeElement).toBe(cancel.element)
    await cancel.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(confirm.element)
    await confirm.trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(document.activeElement).toBe(save.element)
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="comparison-editor-backdrop"]').attributes('inert')).toBeUndefined()
    expect(wrapper.findAll('[data-testid="selected-field-row"]')).toHaveLength(2)
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()

    await wrapper.get('[data-testid="configuration-name"]').setValue('状态配置')
    await save.trigger('click')
    await flushPromises()
    const retry = wrapper.get('[data-testid="confirm-tss-edit"]')
    await Promise.all([retry.trigger('click'), retry.trigger('click')])
    await flushPromises()
    expect(comparisonApi.updateRegistration).toHaveBeenCalledExactlyOnceWith(3, expect.objectContaining({
      version: 7, fieldNames: ['id', 'status'], configurationName: '状态配置',
    }))
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
  })

  it('shows no edit confirmation if the metadata check fails before saving', async () => {
    const detail = { ...registrationRow, fields: [{ columnName: 'id', primaryKey: true }] }
    useRealMode([detail])
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    comparisonApi.loadBaseColumns.mockResolvedValueOnce(detail.fields).mockRejectedValueOnce(new Error('母库暂不可用'))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="submit-registration"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('母库暂不可用')
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
  })

  const filteredRegistration = {
    ...registrationRow, tableName: 'acct_1', sourceTableName: 'acct', comparisonCode: 'acct_1', configurationName: '旧过滤配置',
    fields: [{ columnName: 'id', primaryKey: true, comparisonOrder: 2 }, { columnName: 'amount', comparisonOrder: 1 }],
    comparisonKey: { indexType: 'UNIQUE_INDEX', indexName: 'acct_uq', columnNames: ['amount'] },
    whereCondition: { connector: 'AND', groups: [{ connector: 'AND', conditions: [
      { columnName: 'region_id', operator: 'GE', values: ['12'] },
    ] }] },
    whereSql: null, compareLimit: 1000,
  }
  const filterBaseColumns = [...filteredRegistration.fields, { columnName: 'region_id', dataType: 'BIGINT' }]
  const filteredDraftSql = 'SELECT amount, id\nFROM acct\nwhere region_id >= 12\nORDER BY amount\nLIMIT 1000'

  it.each([false, true])('prepares a legacy SQL limit without changing persistence (copy=%s)', async copy => {
    const registration = { ...registrationRow, tableName: 'acct_1', sourceTableName: 'acct', comparisonCode: 'acct_1',
      configurationName: '限量配置', compareLimit: 25, fields: [{ columnName: 'id' }],
      comparisonKey: pkOption(), customSql: { sql: 'SELECT id FROM acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id', columnLabel: 'ID' }] } }
    const sql = 'SELECT id FROM acct ORDER BY id LIMIT 25'
    useRealMode([registration])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.prepareCustomSqlDraft.mockResolvedValue({ sql, sourceTableName: 'acct' })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get(`[data-testid="${copy ? 'copy-configuration' : 'edit-registration'}-acct_1"]`).trigger('click')
    await flushPromises()

    expect(comparisonApi.prepareCustomSqlDraft).toHaveBeenCalledExactlyOnceWith({
      sql: 'SELECT id FROM acct', compareLimit: 25, resultKeyColumns: ['id'],
      resultColumns: [{ columnName: 'id', columnLabel: 'ID' }],
    })
    expect(comparisonApi.loadBaseColumns).not.toHaveBeenCalled()
    const editor = wrapper.getComponent(CustomSqlEditor)
    expect(editor.props('initialRegistration')).toMatchObject({ id: 3, version: 7, comparisonCode: 'acct_1', compareLimit: null,
      customSql: { sql, sourceTableName: 'acct' } })
    expect(editor.props('createAdditionalConfiguration')).toBe(copy)
    expect(editor.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(registration.compareLimit).toBe(25)
    expect(registration.customSql.sql).toBe('SELECT id FROM acct')
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    await reanalyzeSavedSql(editor, { ...registration, customSql: { ...registration.customSql, sql } })
    await editor.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    if (!copy) await confirmEdit(wrapper)
    if (copy) {
      expect(comparisonApi.createCustomSqlRegistration).toHaveBeenCalledWith(expect.objectContaining({ sql, compareLimit: null, createAdditionalConfiguration: true }))
      expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    } else {
      expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(3, expect.objectContaining({ version: 7, sql, compareLimit: null }))
      expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    }
  })

  it.each(['request failure', 'changed source', 'empty SQL'])('keeps legacy SQL editable and pending after %s', async failure => {
    const registration = { ...registrationRow, compareLimit: 20, fields: [{ columnName: 'id' }], comparisonKey: pkOption(),
      customSql: { sql: 'SELECT id FROM acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] } }
    useRealMode([registration])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    if (failure === 'request failure') comparisonApi.prepareCustomSqlDraft.mockRejectedValue(new Error('历史排序字段不可用'))
    else comparisonApi.prepareCustomSqlDraft.mockResolvedValue({ sql: failure === 'empty SQL' ? '' : 'SELECT id FROM other', sourceTableName: failure === 'changed source' ? 'other' : 'acct' })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()

    const editor = wrapper.getComponent(CustomSqlEditor)
    expect(editor.props('initialRegistration')).toMatchObject({ compareLimit: 20, pendingLegacyLimit: 20,
      customSql: { sql: 'SELECT id FROM acct', sourceTableName: 'acct' } })
    expect(editor.props('initialRegistration').legacyLimitError).toBeTruthy()
    expect(editor.get('[data-testid="custom-sql-text"]').element.value).toBe('SELECT id FROM acct')
    expect(editor.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await editor.get('[data-testid="close-custom-sql"]').trigger('click')
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    expect(registration).not.toHaveProperty('pendingLegacyLimit')
  })

  it('loads source columns when copying a limited ordinary configuration without a WHERE', async () => {
    const registration = { ...registrationRow, tableName: 'acct_1', sourceTableName: 'acct', compareLimit: 10,
      fields: [{ columnName: 'amount' }], comparisonKey: pkOption('amount'), orderingPrimaryKeyNames: ['id'] }
    useRealMode([registration])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'id' }, { columnName: 'amount' }])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="copy-configuration-acct_1"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    const editor = wrapper.getComponent(CustomSqlEditor)
    expect(editor.props('createAdditionalConfiguration')).toBe(true)
    expect(editor.props('initialRegistration')).toMatchObject({ id: 3, version: 7, compareLimit: null })
    expect(editor.get('[data-testid="custom-sql-text"]').element.value).toBe('SELECT amount\nFROM acct\nORDER BY id\nLIMIT 10')
  })

  it.each([0, 20])('opens a pending ordinary SQL draft when legacy range %s cannot be restored', async compareLimit => {
    const registration = { ...registrationRow, compareLimit, fields: [{ columnName: 'id' }],
      comparisonKey: pkOption(), orderingPrimaryKeyNames: ['deleted_id'] }
    useRealMode([registration])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'id' }])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="configure-custom-sql-acct"]').trigger('click')
    await flushPromises()
    const editor = wrapper.getComponent(CustomSqlEditor)
    expect(editor.props('initialRegistration')).toMatchObject({ id: 3, version: 7, pendingLegacyLimit: compareLimit,
      customSqlDraft: { sql: 'SELECT id\nFROM acct' } })
    expect(editor.props('initialRegistration').legacyLimitError).toBeTruthy()
    expect(editor.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(registration.compareLimit).toBe(compareLimit)
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
  })

  it.each(['success', 'failure'])('ignores a late legacy SQL preparation %s after another row opens', async outcome => {
    const first = { ...registrationRow, tableName: 'acct_1', sourceTableName: 'acct', compareLimit: 20,
      customSql: { sql: 'SELECT id FROM acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] }, comparisonKey: pkOption() }
    const second = { ...first, id: 8, version: 4, tableName: 'acct_2', compareLimit: null }
    useRealMode([first, second])
    comparisonApi.loadRegistration.mockImplementation(async id => id === 3 ? first : second)
    let finishPreparation
    let failPreparation
    comparisonApi.prepareCustomSqlDraft.mockReturnValue(new Promise((resolve, reject) => { finishPreparation = resolve; failPreparation = reject }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct_1"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.prepareCustomSqlDraft).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-testid="edit-registration-acct_2"]').trigger('click')
    await flushPromises()
    if (outcome === 'success') finishPreparation({ sql: 'SELECT id FROM acct LIMIT 20', sourceTableName: 'acct' })
    else failPreparation(new Error('旧请求失败'))
    await flushPromises()
    expect(wrapper.getComponent(CustomSqlEditor).props('initialRegistration')).toMatchObject({ id: 8, version: 4, tableName: 'acct_2' })
    expect(wrapper.find('[data-testid="page-api-error"]').exists()).toBe(false)
  })

  it('keeps an invalid legacy WHERE visible as a conversion error instead of dropping it with the limit', async () => {
    const registration = { ...filteredRegistration, compareLimit: 0,
      whereCondition: { connector: 'AND', groups: [{ connector: 'AND', conditions: [{}] }] } }
    useRealMode([registration])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.loadBaseColumns.mockResolvedValue(filterBaseColumns)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="configure-custom-sql-acct_1"]').trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(CustomSqlEditor).exists()).toBe(false)
    expect(wrapper.get('[data-testid="page-api-error"]').text()).toContain('历史过滤条件')
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
  })

  it('always clears the separate comparison limit at the SQL persistence boundary', async () => {
    useRealMode()
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="open-custom-sql"]').trigger('click')
    wrapper.getComponent(CustomSqlEditor).vm.$emit('save', {
      sourceTableName: 'acct', sql: 'SELECT id FROM acct LIMIT 10', displayName: 'SQL限量',
      fieldNames: ['id'], resultKeyColumns: ['id'], compareLimit: 500, maxPartitionNum: 64,
    })
    await flushPromises()
    expect(comparisonApi.createCustomSqlRegistration).toHaveBeenCalledExactlyOnceWith({
      sourceTableName: 'acct', sql: 'SELECT id FROM acct LIMIT 10', displayName: 'SQL限量',
      fieldNames: ['id'], resultKeyColumns: ['id'], compareLimit: null, maxPartitionNum: 64,
    })
  })

  it.each([[false, true], [true, true], [true, false], [false, false]])('carries a historical filter into SQL (copy=%s, canConfigure=%s)', async (copy, allowed) => {
    useRealMode([filteredRegistration])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: allowed })
    comparisonApi.loadRegistration.mockResolvedValue(filteredRegistration)
    comparisonApi.loadBaseColumns.mockResolvedValue(filterBaseColumns)
    comparisonApi.analyzeCustomSql.mockResolvedValue({ sql: filteredDraftSql, sourceTableName: 'acct',
      resultColumns: filteredRegistration.fields, keyOptions: [pkOption(), filteredRegistration.comparisonKey] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get(`[data-testid="${copy ? 'copy-configuration' : 'configure-custom-sql'}-acct_1"]`).trigger('click')
    await flushPromises()

    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')
    const sqlEditor = wrapper.getComponent(CustomSqlEditor)
    expect(sqlEditor.get('h3').text()).toBe(copy ? '自定义 SQL 登记' : '编辑自定义 SQL')
    expect(sqlEditor.get('[data-testid="custom-sql-text"]').element.value).toBe(filteredDraftSql)
    const sample = sqlEditor.get('[data-testid="custom-sql-sample"]')
    const partition = sqlEditor.get('[data-testid="custom-sql-partition"]')
    expect(sample.element.value).toBe(copy && !allowed ? '100' : '0')
    expect(partition.element.value).toBe(copy && !allowed ? '1' : '16')
    expect(sample.element.disabled).toBe(!allowed)
    expect(partition.element.disabled).toBe(!allowed)
    expect(sqlEditor.get('[data-testid="custom-sql-max-partition"]').element.value).toBe('100')
    if (copy && !allowed) expect(sqlEditor.text()).toContain('新增使用默认样本数 100 和读取分区数 1')
    expect(sqlEditor.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(comparisonApi.createRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    await sqlEditor.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(sqlEditor.get('[data-testid="sql-source-index"]').element.value).toBe('acct_uq')
    await sqlEditor.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    if (!copy) await confirmEdit(wrapper)
    const body = { displayName: '旧过滤配置', sourceTableName: 'acct', sql: filteredDraftSql,
      fieldNames: ['amount', 'id'], resultKeyColumns: ['amount'], compareLimit: null,
      maxPartitionNum: 100, ...(allowed ? { sampleLimit: 0, partitionNum: 16 } : {}) }
    if (copy) {
      expect(comparisonApi.createCustomSqlRegistration).toHaveBeenCalledExactlyOnceWith({ ...body, createAdditionalConfiguration: true })
      expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    } else {
      expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledExactlyOnceWith(3, { ...body, version: 7 })
      expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    }
  })

  it('keeps the current ordinary form after metadata failure and reuses loaded columns on retry', async () => {
    useRealMode()
    comparisonApi.loadBaseColumns.mockRejectedValueOnce(new Error('母库连接暂不可用'))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    const ordinary = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    const registration = { ...filteredRegistration, configurationName: '当前草稿名称' }

    ordinary.vm.$emit('edit-custom-sql', registration, false)
    await flushPromises()
    expect(ordinary.get('[data-testid="registration-save-error"]').text()).toContain('母库连接暂不可用')
    expect(wrapper.findComponent(CustomSqlEditor).exists()).toBe(false)

    ordinary.vm.$emit('edit-custom-sql', registration, false, filterBaseColumns)
    await flushPromises()
    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledTimes(1)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    const sqlEditor = wrapper.getComponent(CustomSqlEditor)
    expect(sqlEditor.get('[data-testid="custom-sql-name"]').element.value).toBe('当前草稿名称')
    expect(sqlEditor.get('[data-testid="custom-sql-text"]').element.value).toBe(filteredDraftSql)
    await sqlEditor.get('[data-testid="close-custom-sql"]').trigger('click')
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
  })

  it('uses current ordinary edits when opening SQL and keeps an existing WHERE field outside the projection', async () => {
    useRealMode([filteredRegistration])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: true })
    comparisonApi.loadRegistration.mockResolvedValue({ ...filteredRegistration, comparisonKey: pkOption() })
    comparisonApi.loadBaseColumns.mockResolvedValue(filterBaseColumns)
    comparisonApi.loadBaseKeys.mockResolvedValue([pkOption(), filteredRegistration.comparisonKey])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct_1"]').trigger('click')
    await flushPromises()
    const ordinary = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    await ordinary.get('[data-testid="configuration-name"]').setValue('未保存名称')
    await ordinary.get('[data-testid="editor-sample-limit"]').setValue('7')
    await ordinary.get('[data-testid="editor-max-partition-num"]').setValue('96')
    await ordinary.get('[data-testid="move-selected-up-amount"]').trigger('click')
    await ordinary.get('[data-testid="use-custom-sql-filter"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')
    const sqlEditor = wrapper.getComponent(CustomSqlEditor)
    expect(sqlEditor.get('[data-testid="custom-sql-text"]').element.value).toBe('SELECT amount, id\nFROM acct\nwhere region_id >= 12\nORDER BY id\nLIMIT 1000')
    expect(sqlEditor.get('[data-testid="custom-sql-name"]').element.value).toBe('未保存名称')
    expect(sqlEditor.find('[data-testid="custom-sql-limit"]').exists()).toBe(false)
    expect(sqlEditor.get('[data-testid="custom-sql-sample"]').element.value).toBe('7')
    expect(sqlEditor.get('[data-testid="custom-sql-max-partition"]').element.value).toBe('96')
    expect(sqlEditor.text()).toContain('固定标识：acct_1')
  })

  it('ignores metadata returned for a registration after opening another row', async () => {
    const other = { ...registrationRow, id: 88, tableName: 'loan', fields: [{ columnName: 'id' }] }
    useRealMode([filteredRegistration, other])
    comparisonApi.loadRegistration.mockImplementation(async id => id === 3 ? filteredRegistration : other)
    let finishMetadata
    comparisonApi.loadBaseColumns.mockReturnValueOnce(new Promise(resolve => { finishMetadata = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="configure-custom-sql-acct_1"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')
    await wrapper.get('[data-testid="configure-custom-sql-loan"]').trigger('click')
    await flushPromises()
    finishMetadata(filterBaseColumns)
    await flushPromises()

    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe('SELECT id\nFROM loan')
  })

  it.each([
    ['view-registration-loan', 'registration-detail-dialog'],
    ['delete-registration-loan', 'list-delete-confirmation'],
    ['open-version-history', 'version-history-list'],
    ['audit-registration-loan', 'registration-audit-dialog'],
    ['global-audit-query', 'registration-audit-dialog'],
    ['open-initial-import', 'initial-import-dialog'],
    ['generate-version', 'generation-backdrop'],
  ])('keeps %s open when older SQL metadata arrives', async (action, dialog) => {
    const other = { ...registrationRow, id: 88, tableName: 'loan', fields: [{ columnName: 'loan_id' }] }
    useRealMode([filteredRegistration, other])
    comparisonApi.loadRegistration.mockImplementation(async id => id === 3 ? filteredRegistration : other)
    comparisonApi.loadVersions.mockResolvedValue({ items: [], page: 0, size: 20, total: 0 })
    comparisonApi.loadRegistrationAudits.mockResolvedValue({ items: [] })
    comparisonApi.searchGroupedAudits.mockResolvedValue({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    let finishMetadata
    comparisonApi.loadBaseColumns.mockReturnValueOnce(new Promise(resolve => { finishMetadata = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="configure-custom-sql-acct_1"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')

    await wrapper.get(`[data-testid="${action}"]`).trigger('click')
    await flushPromises()
    finishMetadata(filterBaseColumns)
    await flushPromises()

    expect(wrapper.find(`[data-testid="${dialog}"]`).exists()).toBe(true)
    expect(wrapper.findComponent(CustomSqlEditor).exists()).toBe(false)
  })

  it.each([
    ['open-custom-sql', 'custom-sql-dialog'],
    ['edit-registration-loan', 'selected-table'],
  ])('ignores an older registration detail response after %s', async (action, dialog) => {
    const other = { ...registrationRow, id: 88, tableName: 'loan', fields: [{ columnName: 'loan_id', primaryKey: true }] }
    useRealMode([filteredRegistration, other])
    let finishDetail
    comparisonApi.loadRegistration.mockReturnValueOnce(new Promise(resolve => { finishDetail = resolve })).mockResolvedValue(other)
    comparisonApi.loadBaseColumns.mockResolvedValue(other.fields)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="view-registration-acct_1"]').trigger('click')
    expect(comparisonApi.loadRegistration).toHaveBeenCalledExactlyOnceWith(3)

    await wrapper.get(`[data-testid="${action}"]`).trigger('click')
    await flushPromises()
    finishDetail(filteredRegistration)
    await flushPromises()

    expect(wrapper.find(`[data-testid="${dialog}"]`).exists()).toBe(true)
    expect(wrapper.find('[data-testid="registration-detail-dialog"]').exists()).toBe(false)
  })

  it.each(['close', 'change-table'])('ignores a pending ordinary conversion after %s', async canceledBy => {
    useRealMode()
    let finishMetadata
    comparisonApi.loadBaseColumns.mockReturnValueOnce(new Promise(resolve => { finishMetadata = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    const ordinary = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    ordinary.vm.$emit('edit-custom-sql', filteredRegistration, true)
    await flushPromises()
    expect(comparisonApi.loadBaseColumns).toHaveBeenCalledExactlyOnceWith('acct')
    ordinary.vm.$emit(canceledBy)
    finishMetadata(filterBaseColumns)
    await flushPromises()

    expect(wrapper.findComponent(CustomSqlEditor).exists()).toBe(false)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(canceledBy === 'change-table')
  })

  it.each(['add', 'edit', 'reregister'])('locks the ordinary %s request until persistence settles and permits retry after failure', async mode => {
    useRealMode()
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    const editor = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    const api = mode === 'add' ? comparisonApi.createRegistration : mode === 'edit' ? comparisonApi.updateRegistration : comparisonApi.reregisterRegistration
    let rejectSave
    api.mockReturnValueOnce(new Promise((resolve, reject) => { rejectSave = reject }))
    const payload = { mode, id: 3, version: 7, tableName: 'acct', fieldNames: ['id'], configurationName: '配置二', createAdditionalConfiguration: mode === 'add' }
    editor.vm.$emit('save', payload)
    editor.vm.$emit('save', payload)
    await flushPromises()
    if (mode === 'edit') await confirmEdit(wrapper)
    expect(api).toHaveBeenCalledTimes(1)
    expect(editor.props('saving')).toBe(true)
    expect(editor.get('[data-testid="submit-registration"]').element.disabled).toBe(true)
    expect(editor.get('[aria-label="关闭新增登记"]').element.disabled).toBe(true)
    expect(editor.get('.editor-footer-actions button').element.disabled).toBe(true)
    editor.vm.$emit('close')
    await flushPromises()
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(true)
    rejectSave(new Error('保存失败，可重试'))
    await flushPromises()
    expect(editor.props('saving')).toBe(false)
    expect(editor.get('[aria-label="关闭新增登记"]').element.disabled).toBe(false)
    api.mockResolvedValueOnce({})
    editor.vm.$emit('save', payload)
    await flushPromises()
    if (mode === 'edit') await confirmEdit(wrapper)
    expect(api).toHaveBeenCalledTimes(2)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
  })

  it('ignores a second save click while an additional ordinary configuration is being persisted', async () => {
    const detail = { ...registrationRow, fields: [{ columnName: 'id', primaryKey: true }] }
    useRealMode([detail])
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    comparisonApi.loadBaseColumns.mockResolvedValue(detail.fields)
    let finishSave
    comparisonApi.createRegistration.mockReturnValueOnce(new Promise(resolve => { finishSave = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="copy-configuration-acct"]').trigger('click')
    await flushPromises()
    const saveButton = wrapper.get('[data-testid="submit-registration"]')
    await saveButton.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    expect(comparisonApi.createRegistration).toHaveBeenCalledTimes(1)
    expect(saveButton.element.disabled).toBe(true)
    await saveButton.trigger('click')
    await flushPromises()
    expect(comparisonApi.createRegistration).toHaveBeenCalledTimes(1)
    finishSave({})
    await flushPromises()
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
  })

  it('creates an ordinary configuration when search finds a table registered only with custom SQL', async () => {
    const registration = { id: 21, version: 5, tableName: 'acct', sourceTableName: 'acct', configurationName: '汇总',
      customSql: { sql: 'select id from acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] },
      fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['id'] } }
    useRealMode([registration])
    comparisonApi.searchBaseTables.mockResolvedValue([{ tableName: 'acct', registrationStatus: 'ACTIVE', registrationId: 21, registrationVersion: 5 }])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'id', primaryKey: true }, { columnName: 'amount', dataType: 'DECIMAL' }])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    await wrapper.get('[data-testid="table-search-input"]').setValue('acct')
    await new Promise(resolve => setTimeout(resolve, 275))
    await flushPromises()
    await wrapper.get('[data-testid="new-table-configuration"]').trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(CustomSqlEditor).exists()).toBe(false)
    const editor = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    expect(editor.get('[data-testid="editor-title"]').text()).toBe('新增同表配置')
    await editor.get('[data-testid="submit-registration"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.createRegistration).toHaveBeenCalledWith(expect.objectContaining({ tableName: 'acct', createAdditionalConfiguration: true, comparisonKeyName: 'PRIMARY', fieldNames: ['id'] }))
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
  })

  it.each([false, true])('copies a configuration into the correct create endpoint (SQL=%s)', async custom => {
    const detail = { ...registrationRow, tableName: 'acct_1', sourceTableName: 'acct', configurationName: '状态一',
      fields: [{ columnName: 'id', primaryKey: true }, { columnName: 'amount' }],
      ...(custom ? { customSql: { sourceTableName: 'acct', sql: 'select id, amount from acct', resultColumns: [{ columnName: 'id' }, { columnName: 'amount' }] }, comparisonKey: { columnNames: ['id'] } } : {}) }
    useRealMode([detail])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: true })
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    comparisonApi.loadBaseColumns.mockResolvedValue(detail.fields)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const row = wrapper.get('[data-row-table="acct_1"]')
    expect(row.text()).toContain('状态一')
    expect(row.get('[data-testid="configuration-code-acct_1"]').text()).toBe('acct_1')
    await row.get('[data-testid="copy-configuration-acct_1"]').trigger('click')
    await flushPromises()
    const editor = wrapper.getComponent(custom ? CustomSqlEditor : ReplayDatabaseComparisonEditor)
    expect(editor.props('createAdditionalConfiguration')).toBe(true)
    expect(editor.props('initialRegistration')).toMatchObject({ sourceTableName: 'acct', configurationName: '状态一' })
    await editor.get(custom ? '[data-testid="custom-sql-name"]' : '[data-testid="configuration-name"]').setValue('状态二')
    if (custom) await reanalyzeSavedSql(editor, detail)
    await editor.get(custom ? '[data-testid="save-custom-sql"]' : '[data-testid="submit-registration"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    const create = custom ? comparisonApi.createCustomSqlRegistration : comparisonApi.createRegistration
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0]).toMatchObject({ createAdditionalConfiguration: true, sampleLimit: 0, partitionNum: 16,
      ...(custom ? { sourceTableName: 'acct', displayName: '状态二' } : { tableName: 'acct', configurationName: '状态二' }) })
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
  })

  it('keeps field, condition and clipboard state separate for configurations of the same source', async () => {
    const fields = Array.from({ length: 8 }, (_, index) => ({ columnName: `f${index}` }))
    const whereCondition = { connector: 'AND', groups: [{ connector: 'AND', conditions: [{ columnName: 'f1', operator: 'EQ', values: ['1'] }] }] }
    useRealMode([{ ...registrationRow, fields, whereCondition }, { ...registrationRow, id: 4, tableName: 'acct_1', sourceTableName: 'acct', fields, whereCondition }])
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue() } })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="expand-fields-acct_1"]').trigger('click')
    expect(wrapper.get('[data-testid="expand-fields-acct_1"]').text()).toBe('收起')
    expect(wrapper.get('[data-testid="expand-fields-acct"]').text()).toBe('展开')
    await wrapper.get('[data-testid="expand-query-condition-acct_1"]').trigger('click')
    expect(wrapper.get('[data-testid="expand-query-condition-acct"]').text()).toBe('展开')
    await wrapper.get('[data-testid="copy-fields-acct_1"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="copy-fields-acct_1"]').text()).toBe('已复制')
    expect(wrapper.find('[data-testid="copy-fields-acct"]').exists()).toBe(false)
  })

  it.each(['add', 'edit', 'reregister'])('passes the comparison key name through the %s save route', async mode => {
    useRealMode()
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    wrapper.getComponent(ReplayDatabaseComparisonEditor).vm.$emit('save', {
      mode, id: 3, tableName: 'acct', comparisonKeyName: 'acct_uq', fieldNames: ['code', 'tenant'],
      domain: '存款组', groupOwnerUsername: '101', maxPartitionNum: 100,
    })
    await flushPromises()
    if (mode === 'edit') await confirmEdit(wrapper)
    const api = mode === 'add' ? comparisonApi.createRegistration : mode === 'edit' ? comparisonApi.updateRegistration : comparisonApi.reregisterRegistration
    expect(api.mock.calls.at(-1).at(-1)).toMatchObject({ comparisonKeyName: 'acct_uq', fieldNames: ['code', 'tenant'], maxPartitionNum: 100 })
  })

  it('displays the saved comparison index and uses its ordered columns in the scope preview', async () => {
    const comparisonKey = { indexName: 'acct_uq', indexType: 'UNIQUE_INDEX', columnNames: ['code', 'tenant'] }
    const detail = { ...registrationRow, comparisonKey, compareLimit: 10, fields: [
      { columnName: 'id', primaryKey: true }, { columnName: 'tenant' }, { columnName: 'code' },
    ] }
    useRealMode([detail])
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    comparisonApi.loadBaseColumns.mockResolvedValue(detail.fields)
    comparisonApi.loadBaseKeys.mockResolvedValue([comparisonKey])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="detail-comparison-key"]').text()).toBe('唯一索引 · acct_uq · code、tenant')
    expect(wrapper.get('[data-testid="detail-field-code"]').text()).toContain('唯一索引')
    expect(wrapper.get('[data-testid="detail-field-id"]').text()).not.toContain('主键')
    expect(wrapper.get('[data-testid="detail-field-id"]').text()).not.toContain('比对键')
    expect(wrapper.get('[data-testid="query-condition-acct"] .query-condition-content').text()).toBe('order by code,tenant\nlimit 10')
    await wrapper.get('[data-testid="close-registration-detail"]').trigger('click')
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadBaseKeys).toHaveBeenCalledWith('acct')
    expect(wrapper.getComponent(ReplayDatabaseComparisonEditor).props('initialRegistration').comparisonKey).toEqual(comparisonKey)
  })

  it('shows a first-load backend failure without preview rows and clears it after a successful retry', async () => {
    useRealMode([registrationRow])
    comparisonApi.searchRegistrations.mockRejectedValueOnce(Object.assign(new Error('HTTP 503'), { code: 503 }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(wrapper.get('[data-testid="page-api-error"]').text()).toBe('HTTP 503')
    expect(wrapper.get('[data-testid="page-api-error"]').attributes('role')).toBe('alert')
    expect(wrapper.findAll('[data-testid="registration-row"]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('Mock 数据')
    expect(wrapper.text()).not.toContain('kdpa_cb_acct_fzn_cntl_inf')

    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-testid="page-api-error"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="registration-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="table-name-acct"]').text()).toContain('账户表')
  })

  it('clears stale filter candidates and blocks confirmation after a backend failure until retry succeeds', async () => {
    useRealMode([registrationRow])
    const options = { options: [{ value: '存款组', label: '存款组', count: 1 }], matchedRegistrationCount: 1 }
    comparisonApi.loadHeaderFilterOptions
      .mockResolvedValueOnce(options)
      .mockRejectedValueOnce(Object.assign(new Error('筛选服务不可用 HTTP 503'), { code: 503 }))
      .mockResolvedValueOnce(options)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-filter-key="domain"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="header-filter-search"]').setValue('存款')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()

    const panel = wrapper.get('[data-testid="header-filter-panel"]')
    expect(panel.get('[role="alert"]').text()).toContain('HTTP 503')
    expect(wrapper.findAll('[data-testid="header-filter-option"]')).toHaveLength(0)
    expect(wrapper.get('[data-testid="apply-header-filter"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()
    expect(wrapper.get('[data-testid="table-name-acct"]').exists()).toBe(true)

    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(panel.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="apply-header-filter"]').element.disabled).toBe(false)
    expect(wrapper.findAll('[data-testid="header-filter-option"]')).toHaveLength(1)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ domains: ['存款组'] }))
  })

  it.each(['view', 'edit'])('keeps a failed %s request closed and loads the saved registration on retry', async action => {
    useRealMode([registrationRow])
    comparisonApi.loadRegistration
      .mockRejectedValueOnce(Object.assign(new Error('登记详情 HTTP 503'), { code: 503 }))
      .mockResolvedValueOnce({
        ...registrationRow, groupOwnerEmpNo: '100101', groupOwnerName: '孙海英',
        fields: [{ columnName: 'id', columnComment: '编号', primaryKey: true, existsInBase: true }],
      })
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'id', columnComment: '编号', primaryKey: true }])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get(`[data-testid="${action}-registration-acct"]`).trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="page-api-error"]').text()).toContain('HTTP 503')
    expect(wrapper.find('[data-testid="registration-detail-dialog"]').exists()).toBe(false)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    expect(comparisonApi.createRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="table-name-acct"]').exists()).toBe(true)

    await wrapper.get(`[data-testid="${action}-registration-acct"]`).trigger('click')
    await flushPromises()
    expect(comparisonApi.loadRegistration).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-testid="page-api-error"]').exists()).toBe(false)
    if (action === 'view') {
      expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).toContain('id(编号)')
    } else {
      const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
      expect(editor.get('[data-testid="editor-title"]').text()).toBe('编辑登记')
      expect(editor.props('initialRegistration')).toMatchObject({ id: 3, version: 7, tableName: 'acct' })
    }
  })

  it('retains the row and deletion confirmation after rejection and reloads only after successful retry', async () => {
    useRealMode([registrationRow])
    comparisonApi.deleteRegistration
      .mockRejectedValueOnce(Object.assign(new Error('删除 HTTP 503'), { code: 503 }))
      .mockResolvedValueOnce({})
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-testid="delete-registration-acct"]').trigger('click')
    await wrapper.get('[data-testid="confirm-list-delete"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="page-api-error"]').text()).toContain('HTTP 503')
    expect(wrapper.get('[data-testid="list-delete-confirmation"]').text()).toContain('删除 HTTP 503')
    expect(wrapper.get('[data-testid="table-name-acct"]').exists()).toBe(true)
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()

    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    await wrapper.get('[data-testid="confirm-list-delete"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.deleteRegistration).toHaveBeenCalledTimes(2)
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-testid="list-delete-confirmation"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="page-api-error"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="table-name-acct"]').exists()).toBe(false)
  })

  it('loads only API data even if the removed preview environment flag remains set', async () => {
    vi.stubEnv('VITE_REPLAY_DB_COMPARE_MOCK', 'true')
    useRealMode([registrationRow])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()
    expect(wrapper.findAll('[data-testid="registration-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="table-name-acct"]').text()).toContain('账户表')
    expect(wrapper.text()).not.toContain('Mock 数据')
    expect(wrapper.text()).not.toContain('kdpa_cb_acct_fzn_cntl_inf')
    wrapper.unmount()
    vi.unstubAllEnvs()
  })

  it('requests server pages and resets the offset when page size changes', async () => {
    useRealMode([registrationRow])
    comparisonApi.searchRegistrations
      .mockResolvedValueOnce({ items: [registrationRow], page: 0, size: 50, total: 125 })
      .mockResolvedValueOnce({ items: [{ ...registrationRow, id: 4, tableName: 'loan' }], page: 1, size: 50, total: 125 })
      .mockResolvedValueOnce({ items: [registrationRow], page: 0, size: 100, total: 125 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(wrapper.get('[data-testid="page-summary"]').text()).toContain('第 1 / 3 页')
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, size: 50 }))
    expect(wrapper.find('[data-testid="table-name-acct"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="table-name-loan"]').exists()).toBe(true)

    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0, size: 100 }))
    expect(wrapper.get('[data-testid="page-summary"]').text()).toContain('第 1 / 2 页')
    wrapper.unmount()
  })

  it('confirms list deletion, sends the saved version, and reloads the backend result', async () => {
    useRealMode([registrationRow])
    comparisonApi.deleteRegistration.mockResolvedValue({})
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-testid="delete-registration-acct"]').trigger('click')
    expect(wrapper.get('[data-testid="list-delete-confirmation"]').text()).toContain('acct')
    expect(comparisonApi.deleteRegistration).not.toHaveBeenCalled()
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    await wrapper.get('[data-testid="confirm-list-delete"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.deleteRegistration).toHaveBeenCalledWith(3, expect.objectContaining({ version: 7 }))
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-testid="table-name-acct"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="page-summary"]').text()).toContain('共 0 条')
    wrapper.unmount()
  })

  it('shows backend metadata drift and preserves historical fields in the detail response', async () => {
    const missingFields = {
      ...registrationRow,
      metadataValidation: { status: 'MISSING_FIELDS', missingFieldNames: ['legacy'] },
      fieldPreview: ['id(编号)', 'legacy(历史字段)'],
    }
    const missingTable = {
      ...registrationRow, id: 4, tableName: 'removed_table',
      metadataValidation: { status: 'TABLE_MISSING', missingFieldNames: [] },
      fieldPreview: ['historical_id(历史主键)'],
    }
    useRealMode([missingFields, missingTable])
    comparisonApi.loadRegistration.mockResolvedValue({
      ...missingTable,
      fields: [{ columnName: 'historical_id', columnComment: '历史主键', primaryKey: true, existsInBase: false }],
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(wrapper.get('[data-testid="table-name-acct"]').text()).toContain('比对字段母库中不存在')
    expect(wrapper.get('[data-testid="list-field-acct-legacy"]').classes()).toContain('is-missing-in-base-preview')
    expect(wrapper.get('[data-testid="table-name-removed_table"]').text()).toContain('母库表已删除')
    await wrapper.get('[data-testid="view-registration-removed_table"]').trigger('click')
    await flushPromises()
    const detail = wrapper.get('[data-testid="registration-detail-dialog"]')
    expect(detail.get('[data-testid="detail-table-missing-warning"]').text()).toContain('当前展示的是历史登记快照')
    expect(detail.text()).toContain('historical_id(历史主键)')
    expect(detail.findAll('.is-missing-in-base')).toHaveLength(0)
    wrapper.unmount()
  })
  it('shows the effective BD field settings in registration details', async () => {
    useRealMode([registrationRow])
    comparisonApi.loadRegistration.mockResolvedValue({ ...registrationRow,
      fields: [{ columnName: 'ID', comparisonOrder: 1 }],
      bdTssOverrides: { fields: { id: { type: '2', oldIndex: { baseline: 2, value: 4 }, newIndex: { baseline: 1, value: null } } } },
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    const field = wrapper.get('[data-testid="detail-field-ID"]').text()
    expect(field).toContain('类型 数值')
    expect(field).toContain('目标位置 未设置')
    expect(field).not.toContain('源位置')
    wrapper.unmount()
  })

  it('shows sample limit after query condition and in details without partition controls', async () => {
    useRealMode([registrationRow])
    comparisonApi.loadRegistration.mockResolvedValue({ ...registrationRow, fields: [] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const headers = wrapper.findAll('thead th').map(h => h.text())
    expect(headers.indexOf('分区数')).toBe(-1)
    expect(headers.indexOf('样本数')).toBe(headers.indexOf('查询条件') + 1)
    expect(headers.indexOf('最大hash分区数')).toBe(headers.indexOf('样本数') + 1)
    expect(wrapper.get('[data-testid="sample-limit-acct"]').text()).toBe('0')
    expect(wrapper.get('[data-testid="max-partition-num-acct"]').text()).toBe('100')
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="detail-sample-limit"]').text()).toBe('0')
    expect(wrapper.get('[data-testid="detail-max-partition-num"]').text()).toBe('100')
    wrapper.unmount()
  })

  it('displays all differences in the registration list and detail', async () => {
    const row = { ...registrationRow, sampleLimit: -1 }
    useRealMode([row])
    comparisonApi.loadRegistration.mockResolvedValue({ ...row, fields: [] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    expect(wrapper.get('[data-testid="sample-limit-acct"]').text()).toBe('全量')
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="detail-sample-limit"]').text()).toBe('全量')
    wrapper.unmount()
  })

  it.each([undefined, null])('shows a maximum of 64 for old registrations (%s)', async maxPartitionNum => {
    const row = { ...registrationRow, maxPartitionNum }
    useRealMode([row])
    comparisonApi.loadRegistration.mockResolvedValue({ ...row, fields: [] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    expect(wrapper.get('[data-testid="max-partition-num-acct"]').text()).toBe('64')
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="detail-max-partition-num"]').text()).toBe('64')
  })

  it('filters maximum partitions with numeric values and the matching facet target', async () => {
    useRealMode([registrationRow])
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [{ value: '100', label: '100', count: 1 }], matchedRegistrationCount: 1,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-filter-key="maxPartitionNum"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadHeaderFilterOptions).toHaveBeenLastCalledWith(expect.objectContaining({ targetColumn: 'maxPartitionNum' }))
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ maxPartitionNums: [100] }))
  })

  it('filters sample limits with numeric values including all differences and zero', async () => {
    useRealMode([registrationRow])
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [
        { value: '-1', label: '全量', count: 1 },
        { value: '0', label: '0', count: 1 },
        { value: '100', label: '100', count: 1 },
        { value: '1000', label: '1000', count: 1 },
      ], matchedRegistrationCount: 4,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-filter-key="sampleLimit"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadHeaderFilterOptions).toHaveBeenLastCalledWith(expect.objectContaining({
      targetColumn: 'sampleLimit',
    }))
    expect(wrapper.get('[data-testid="header-filter-panel"]').text()).toContain('全量')
    for (const option of wrapper.findAll('[data-testid="header-filter-option"]')) {
      await option.get('input').setValue(true)
    }
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      sampleLimits: [-1, 0, 100, 1000],
    }))
    expect(wrapper.get('[data-filter-key="sampleLimit"]').classes()).toContain('active')

    await wrapper.get('[data-filter-key="sampleLimit"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-search"]').setValue('全量')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadHeaderFilterOptions).toHaveBeenLastCalledWith(expect.objectContaining({
      targetColumn: 'sampleLimit', keyword: '全量', sampleLimits: [-1, 0, 100, 1000],
    }))
    expect(wrapper.findAll('[data-testid="header-filter-option"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="header-filter-option"]').text()).toContain('全量')
  })

  it('preserves sample filters with other columns and paging and clears only the chosen column', async () => {
    useRealMode([registrationRow])
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [registrationRow], total: 125 })
    comparisonApi.loadHeaderFilterOptions.mockImplementation(async ({ targetColumn }) => ({
      options: targetColumn === 'sampleLimit'
        ? [{ value: '0', label: '0', count: 125 }]
        : [{ value: '存款组', label: '存款组', count: 125 }],
      matchedRegistrationCount: 125,
    }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    for (const key of ['sampleLimit', 'domain']) {
      await wrapper.get(`[data-filter-key="${key}"]`).trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
      await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
      await flushPromises()
    }
    expect(comparisonApi.loadHeaderFilterOptions).toHaveBeenLastCalledWith(expect.objectContaining({
      targetColumn: 'domainName', sampleLimits: [0],
    }))
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 0, sampleLimits: [0], domains: ['存款组'],
    }))
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, sampleLimits: [0], domains: ['存款组'],
    }))
    await wrapper.get('[data-testid="page-size"]').setValue('100')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 0, size: 100, sampleLimits: [0], domains: ['存款组'],
    }))

    await wrapper.get('[data-filter-key="sampleLimit"]').trigger('click')
    await flushPromises()
    const clear = wrapper.findAll('button').find(button => button.text() === '清空筛选')
    await clear.trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations.mock.lastCall[0]).not.toHaveProperty('sampleLimits')
    expect(comparisonApi.searchRegistrations.mock.lastCall[0].domains).toEqual(['存款组'])
    expect(wrapper.get('[data-filter-key="sampleLimit"]').classes()).not.toContain('active')
    await wrapper.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations.mock.lastCall[0].domains).toEqual([])
    expect(comparisonApi.searchRegistrations.mock.lastCall[0]).not.toHaveProperty('sampleLimits')
  })

  it.each([false, true])('maps the existing permission to sample limit editing and ignores partition input (%s)', async allowed => {
    useRealMode([registrationRow])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: allowed })
    comparisonApi.loadRegistration.mockResolvedValue({ ...registrationRow, fields: [{ columnName: 'id', primaryKey: true }], groupOwnerEmpNo: '101' })
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'id', primaryKey: true }])
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
    expect(editor.props('canConfigureSampleLimit')).toBe(allowed)
    expect(editor.find('[data-testid="editor-partition-count"]').exists()).toBe(false)
    expect(editor.props('initialRegistration').maxPartitionNum).toBe(100)
    editor.vm.$emit('save', { mode: 'edit', id: 3, version: 7, tableName: 'acct', fieldNames: ['id'], domain: '存款组', groupOwnerEmpNo: '101', partitionNum: 32, sampleLimit: 500, maxPartitionNum: 100 })
    await confirmEdit(wrapper)
    const body = comparisonApi.updateRegistration.mock.calls[0][1]
    expect(body).not.toHaveProperty('partitionNum')
    expect(body.maxPartitionNum).toBe(100)
    if (allowed) expect(body.sampleLimit).toBe(500)
    else expect(body).not.toHaveProperty('sampleLimit')
    wrapper.unmount()
  })

  it.each(['add', 'reregister'])('submits sample limit for authorized %s requests', async mode => {
    useRealMode([])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: true })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    wrapper.findComponent(ReplayDatabaseComparisonEditor).vm.$emit('save', {
      mode, id: 3, tableName: 'acct', fieldNames: ['id'], domain: '存款组',
      groupOwnerEmpNo: '101', sampleLimit: 0,
    })
    await flushPromises()
    if (mode === 'add') expect(comparisonApi.createRegistration).toHaveBeenCalledWith(expect.objectContaining({ sampleLimit: 0 }))
    else expect(comparisonApi.reregisterRegistration).toHaveBeenCalledWith(3, expect.objectContaining({ sampleLimit: 0 }))
    wrapper.unmount()
  })

  it.each([undefined, false, true, 'true', 1])('omits the removed partition configuration action for every permission value (%s)', async permission => {
    useRealMode([registrationRow])
    comparisonApi.loadOptions.mockResolvedValue({ canConfigurePartitions: permission })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    expect(wrapper.find('[data-testid="configure-partitions-acct"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('读取配置')
    expect(wrapper.find('[data-testid="partition-dialog"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps edited fields and shows a save failure instead of throwing the event handler error', async () => {
    const row = {
      id: 3, tableName: 'kapb_busi_log', tableComment: '业务日志', domainName: '平台组',
      groupOwnerEmpNo: '101', groupOwnerName: '负责人', version: 1, partitionNum: 32,
      fields: [{ columnName: 'id', columnComment: '编号', primaryKey: true, comparisonOrder: 1 }],
    }
    useRealMode([row])
    comparisonApi.loadRegistration.mockResolvedValue(row)
    comparisonApi.loadBaseColumns.mockResolvedValue([
      { columnName: 'id', columnComment: '编号', primaryKey: true, ordinalPosition: 1 },
    ])
    comparisonApi.updateRegistration.mockRejectedValue(Object.assign(new Error('用户未登录'), { code: 401 }))
    const errorHandler = vi.fn()
    const wrapper = mount(ReplayDatabaseComparisonPage, { global: { config: { errorHandler } } })
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-kapb_busi_log"]').trigger('click')
    await flushPromises()
    const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
    editor.vm.$emit('save', { mode: 'edit', id: 3, version: 1, tableName: 'kapb_busi_log',
      fieldNames: ['id'], domain: '平台组', groupOwnerEmpNo: '101' })
    await confirmEdit(wrapper)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(true)
    expect(editor.get('[data-testid="registration-save-error"]').text()).toContain('用户未登录')
    expect(editor.findAll('[data-testid="selected-field-row"]')).toHaveLength(1)
    expect(editor.text()).not.toContain('读取分区数')
    expect(comparisonApi.updateRegistration.mock.calls[0][1]).not.toHaveProperty('partitionNum')
    expect(errorHandler).not.toHaveBeenCalled()
    comparisonApi.updateRegistration.mockResolvedValue(row)
    editor.vm.$emit('save', { mode: 'edit', id: 3, version: 1, tableName: 'kapb_busi_log',
      fieldNames: ['id'], domain: '平台组', groupOwnerEmpNo: '101' })
    await confirmEdit(wrapper)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps the read-only filter visible when the ordinary save reports condition and limit errors', async () => {
    const row = {
      id: 3, tableName: 'kapb_busi_log', tableComment: '业务日志', domainName: '平台组',
      groupOwnerEmpNo: '101', groupOwnerName: '负责人', version: 1,
      whereCondition: { connector: 'AND', groups: [{ connector: 'AND', conditions: [
        { columnName: 'status', operator: 'EQ', values: ['1'] },
      ] }] },
      compareLimit: 1000,
      fields: [{ columnName: 'id', columnComment: '编号', primaryKey: true, comparisonOrder: 1 }],
    }
    useRealMode([row])
    comparisonApi.loadRegistration.mockResolvedValue(row)
    comparisonApi.loadBaseColumns.mockResolvedValue([
      { columnName: 'id', columnComment: '编号', dataType: 'bigint', primaryKey: true, primaryKeyOrder: 1, ordinalPosition: 1 },
      { columnName: 'status', columnComment: '状态', dataType: 'varchar', primaryKey: false, ordinalPosition: 2 },
    ])
    comparisonApi.updateRegistration.mockRejectedValue(Object.assign(new Error('比对范围配置存在问题'), {
      code: 'COMPARISON_SCOPE_INVALID',
      data: { errors: [
        { path: 'whereCondition.groups[0].conditions[0]', reason: '条件值无效' },
        { path: 'compareLimit', reason: '比对条数无效' },
      ] },
    }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-kapb_busi_log"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="submit-registration"]').trigger('click')
    await confirmEdit(wrapper)

    expect(comparisonApi.updateRegistration).toHaveBeenCalledExactlyOnceWith(3, expect.objectContaining({
      whereCondition: row.whereCondition, compareLimit: 1000,
    }))
    const editor = wrapper.getComponent(ReplayDatabaseComparisonEditor)
    expect(editor.get('[data-testid="legacy-where-preview"]').text()).toContain("where status = '1'")
    expect(editor.get('[data-testid="legacy-limit-preview"]').text()).toContain('LIMIT 1000')
    expect(editor.get('.scope-block [role="alert"]').text()).toContain('条件值无效；比对条数无效')
  })

  it('keeps the editor and displays a failed delete without losing the registration', async () => {
    const row = {
      id: 3, tableName: 'kapb_busi_log', tableComment: '业务日志', domainName: '平台组',
      groupOwnerEmpNo: '101', groupOwnerName: '负责人', version: 1,
      fields: [{ columnName: 'id', columnComment: '编号', primaryKey: true, comparisonOrder: 1 }],
    }
    useRealMode([row])
    comparisonApi.loadRegistration.mockResolvedValue(row)
    comparisonApi.loadBaseColumns.mockResolvedValue([
      { columnName: 'id', columnComment: '编号', primaryKey: true, ordinalPosition: 1 },
    ])
    comparisonApi.deleteRegistration.mockRejectedValue(Object.assign(new Error('用户未登录'), { code: 401 }))
    const errorHandler = vi.fn()
    const wrapper = mount(ReplayDatabaseComparisonPage, { global: { config: { errorHandler } } })
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-kapb_busi_log"]').trigger('click')
    await flushPromises()
    const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
    editor.vm.$emit('delete', { mode: 'edit', id: 3, version: 1, tableName: 'kapb_busi_log',
      fieldNames: ['id'], domain: '平台组', groupOwnerEmpNo: '101' })
    await flushPromises()
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(true)
    expect(editor.get('[data-testid="registration-save-error"]').text()).toContain('用户未登录')
    expect(editor.findAll('[data-testid="selected-field-row"]')).toHaveLength(1)
    expect(errorHandler).not.toHaveBeenCalled()
    comparisonApi.deleteRegistration.mockResolvedValue(row)
    editor.vm.$emit('delete', { mode: 'edit', id: 3, version: 1, tableName: 'kapb_busi_log',
      fieldNames: ['id'], domain: '平台组', groupOwnerEmpNo: '101' })
    await flushPromises()
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the latest generated version in the page title', async () => {
    comparisonApi.loadLatestVersion.mockResolvedValue({ versionNo: '20260914-142530' })

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(wrapper.get('h2').text()).toBe('回放数据库比对字段登记（版本：20260914-142530）')
  })

  it('opens and closes immutable version history without changing the current page', async () => {
    comparisonApi.loadVersions.mockResolvedValue({
      items: [
        { versionNo: '20260914-150101', generatedName: '张三', generatedAt: '2026-09-14T15:01:01', tableCount: 2, fieldCount: 4, latest: true },
        { versionNo: '20260913-120000', generatedName: '李四', generatedAt: '2026-09-13T12:00:00', tableCount: 1, fieldCount: 1, latest: false },
      ],
      page: 0, size: 20, total: 2,
    })
    comparisonApi.searchVersionSnapshot.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="next-page"]').trigger('click')
    const currentPageSummary = wrapper.get('[data-testid="page-summary"]').text()

    await wrapper.get('[data-testid="open-version-history"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="version-item-20260913-120000"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="close-version-history"]').trigger('click')

    expect(wrapper.find('[data-testid="version-history-list"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="page-summary"]').text()).toBe(currentPageSummary)
  })

  it('generates a version through a password dialog and refreshes the title', async () => {
    useRealMode()
    comparisonApi.generateVersion.mockResolvedValue({
      versionNo: '20260914-150101', tableCount: 200, fieldCount: 1426,
    })

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="generate-version"]').trigger('click')
    await wrapper.get('[data-testid="generation-token"]').setValue('secret')
    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.generateVersion).toHaveBeenCalledWith('secret')
    expect(wrapper.get('h2').text()).toContain('20260914-150101')
    expect(wrapper.text()).toContain('已生成版本，共 200 条配置、1426 个字段')
    expect(wrapper.find('[data-testid="generation-dialog"]').exists()).toBe(false)
  })

  it('keeps registration writes available while version generation is pending', async () => {
    useRealMode([{
      id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
      fieldPreview: ['acct_no(账号)'], reviserName: '张三', groupOwnerName: '赵经理',
      registeredDate: '2026-09-12', version: 1,
    }])
    let finishGeneration
    comparisonApi.generateVersion.mockReturnValue(new Promise(resolve => { finishGeneration = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="generate-version"]').trigger('click')
    await wrapper.get('[data-testid="generation-token"]').setValue('secret')
    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')

    expect(wrapper.get('[data-testid="add-registration"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid="open-initial-import"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid^="edit-registration-"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid^="delete-registration-"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid="global-audit-query"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-testid="confirm-generate-version"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[aria-label="关闭生成版本"]').attributes('disabled')).toBeDefined()

    finishGeneration({ versionNo: '20260914-150101', tableCount: 1, fieldCount: 2 })
    await flushPromises()
  })

  it('keeps and displays the complete strict-gate failure list', async () => {
    useRealMode()
    const error = new Error('2 张表未通过版本生成门禁')
    error.code = 'VERSION_GATE_BLOCKED'
    error.data = { errors: [
      { tableName: 'acct_master', tableComment: '账户主表', reviserName: '张三', groupOwnerName: '李经理', status: 'MISSING_FIELDS', missingFieldNames: ['legacy_id'], reason: '比对字段母库中不存在：legacy_id' },
      { tableName: 'removed_table', tableComment: null, reviserName: null, groupOwnerName: null, status: 'TABLE_MISSING', missingFieldNames: [], reason: '母库表已删除' },
    ] }
    comparisonApi.generateVersion.mockRejectedValue(error)

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="generate-version"]').trigger('click')
    await wrapper.get('[data-testid="generation-token"]').setValue('secret')
    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('[data-testid="generation-gate-error-row"]')).toHaveLength(2)
    expect(wrapper.get('[data-testid="generation-gate-errors"]').text()).toContain('legacy_id')
    expect(wrapper.get('[data-testid="generation-gate-errors"]').text()).toContain('母库表已删除')
    expect(wrapper.get('[data-testid="generation-dialog"]').exists()).toBe(true)
  })

  it('shows missing domain mappings before generation and clears the gate errors on a successful retry', async () => {
    useRealMode([registrationRow])
    comparisonApi.loadLatestVersion.mockResolvedValue({
      versionNo: '20260914-120000', tableCount: 1, fieldCount: 1,
    })
    const error = new Error('2 张表未通过版本生成门禁')
    error.code = 'VERSION_GATE_BLOCKED'
    error.data = { errors: [
      { tableName: 'acct_master', tableComment: '账户主表', reviserName: '张三', groupOwnerName: '李经理', status: 'DOMAIN_MAPPING_MISSING', missingFieldNames: [], reason: '领域无法映射：未配置领域一' },
      { tableName: 'loan_master', tableComment: '贷款主表', reviserName: '李四', groupOwnerName: '赵经理', status: 'DOMAIN_MAPPING_MISSING', missingFieldNames: [], reason: '领域无法映射：未配置领域二' },
    ] }
    let finishGeneration
    comparisonApi.generateVersion
      .mockRejectedValueOnce(error)
      .mockImplementationOnce(() => new Promise(resolve => { finishGeneration = resolve }))

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="generate-version"]').trigger('click')
    await wrapper.get('[data-testid="generation-token"]').setValue('secret')
    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')
    await flushPromises()

    const errors = wrapper.findAll('[data-testid="generation-gate-error-row"]')
    expect(errors).toHaveLength(2)
    expect(errors[0].text()).toContain('acct_master')
    expect(errors[0].text()).toContain('领域无法映射：未配置领域一')
    expect(errors[1].text()).toContain('loan_master')
    expect(errors[1].text()).toContain('领域无法映射：未配置领域二')
    expect(errors.map(row => row.get('.gate-status').text())).toEqual(['领域缺少映射', '领域缺少映射'])
    expect(wrapper.get('[data-testid="generation-dialog"]').exists()).toBe(true)
    expect(wrapper.get('h2').text()).toContain('20260914-120000')
    expect(wrapper.text()).not.toContain('已生成版本')
    expect(wrapper.get('[data-testid="table-name-acct"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="confirm-generate-version"]').element.disabled).toBe(false)

    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')
    expect(wrapper.find('[data-testid="generation-gate-errors"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="generation-error"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="generation-dialog"]').exists()).toBe(true)

    finishGeneration({ versionNo: '20260914-150101', tableCount: 1, fieldCount: 1 })
    await flushPromises()

    expect(wrapper.get('h2').text()).toContain('20260914-150101')
    expect(wrapper.text()).toContain('已生成版本，共 1 条配置、1 个字段')
    expect(wrapper.find('[data-testid="generation-dialog"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('未配置领域')
  })

  it('shows invalid custom SQL with a readable gate status and the affected registration', async () => {
    useRealMode()
    comparisonApi.generateVersion.mockRejectedValue(Object.assign(new Error('1 个比对项未通过版本生成门禁'), {
      code: 'VERSION_GATE_BLOCKED',
      data: { errors: [{ tableName: 'sql_aggregate', tableComment: '金额汇总', status: 'CUSTOM_SQL_INVALID',
        missingFieldNames: [], reason: 'SQL 输出列 total_amt 已失效' }] },
    }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="generate-version"]').trigger('click')
    await wrapper.get('[data-testid="generation-token"]').setValue('secret')
    await wrapper.get('[data-testid="confirm-generate-version"]').trigger('click')
    await flushPromises()
    const row = wrapper.get('[data-testid="generation-gate-error-row"]')
    expect(row.get('.gate-status').text()).toBe('自定义 SQL 无效')
    expect(row.text()).toContain('sql_aggregate')
    expect(row.text()).toContain('金额汇总')
    expect(row.text()).toContain('SQL 输出列 total_amt 已失效')
    expect(wrapper.find('[data-testid="generation-dialog"]').exists()).toBe(true)
  })

  it('opens custom SQL registration before version history and keeps same-source SQL items independent', async () => {
    const targetSql = 'select id, sum(total) as total_amt from ledger group by id'
    const customSql = { targetSql, sql: 'select id, sum(amount) as total_amt from acct group by id', sourceTableName: 'acct',
      resultColumns: [{ columnName: 'id', dataType: 'VARCHAR', ordinalPosition: 1 }, { columnName: 'total_amt', dataType: 'DECIMAL', ordinalPosition: 2 }] }
    const items = [
      { id: 11, tableName: 'sql_one', tableComment: '金额汇总', customSql, fieldPreview: ['id', 'total_amt'], version: 2 },
      { id: 12, tableName: 'sql_two', tableComment: '金额复核', customSql: { ...customSql, sql: customSql.sql.replace('amount', 'balance') }, fieldPreview: ['id', 'total_amt'], version: 3 },
    ]
    useRealMode(items, { globalTableCount: 3, globalFieldCount: 5 })
    comparisonApi.searchRegistrations.mockResolvedValue({ items, total: 2, globalTableCount: 3, globalFieldCount: 5, globalCustomSqlCount: 2 })
    comparisonApi.loadRegistration.mockImplementation(async id => ({ ...items.find(item => item.id === id),
      fields: [{ columnName: 'id' }, { columnName: 'total_amt' }], comparisonKey: { indexType: 'RESULT_KEY', indexName: 'SQL_RESULT_KEY', columnNames: ['id'] } }))
    comparisonApi.loadRegistrationAudits.mockResolvedValue({ items: [] })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const buttons = wrapper.findAll('.toolbar-actions > button')
    expect(buttons[0].attributes('data-testid')).toBe('open-custom-sql')
    expect(wrapper.get('header').text()).toContain('普通表登记 1')
    expect(wrapper.get('header').text()).toContain('SQL 登记 2')
    expect(wrapper.get('header').text()).toContain('共 3 条配置')
    expect(wrapper.get('[data-testid="table-name-sql_one"]').text()).toContain('金额汇总')
    expect(wrapper.get('[data-testid="table-name-sql_one"]').text()).toContain('acct')
    expect(wrapper.get('[data-testid="table-name-sql_one"]').text()).toContain('SQL')
    expect(wrapper.get('[data-testid="table-name-sql_one"] strong').text()).toBe('acct')
    expect(wrapper.get('[data-testid="table-name-sql_one"]').text()).toContain('sql_one')
    await wrapper.get('[data-testid="expand-query-condition-sql_one"]').trigger('click')
    expect(wrapper.get('[data-testid="query-condition-sql_one"]').text()).toContain('sum(amount)')
    expect(wrapper.get('[data-testid="query-condition-sql_one"]').text()).toContain(targetSql)
    expect(wrapper.get('[data-testid="query-condition-sql_two"]').text()).not.toContain('sum(balance)')
    await wrapper.get('[data-testid="view-registration-sql_one"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).toContain(customSql.sql)
    expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).toContain(targetSql)
    expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).not.toContain('比对编号')
    expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).toContain('sql_one')
    expect(wrapper.get('[data-testid="detail-comparison-key"]').text()).toContain('结果比对键')
    await wrapper.get('[data-testid="close-registration-detail"]').trigger('click')
    await wrapper.get('[data-testid="edit-registration-sql_two"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('acct')
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('金额复核')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toContain('sum(balance)')
    await wrapper.get('[data-testid="close-custom-sql"]').trigger('click')
    await wrapper.get('[data-testid="audit-registration-sql_two"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadRegistrationAudits).toHaveBeenCalledWith(12, 0, 50)
    await wrapper.get('[data-testid="close-audit-dialog"]').trigger('click')
    await wrapper.get('[data-testid="delete-registration-sql_one"]').trigger('click')
    expect(wrapper.get('[data-testid="list-delete-confirmation"]').text()).toContain('acct')
    expect(wrapper.get('[data-testid="list-delete-confirmation"]').text()).toContain('sql_one')
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    await wrapper.get('[data-testid="confirm-list-delete"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.deleteRegistration).toHaveBeenCalledWith(11, { version: 2, reason: '删除登记' })
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
  })

  it('retains custom SQL input after save failure and uses dedicated create and update routes', async () => {
    useRealMode()
    comparisonApi.analyzeCustomSql.mockResolvedValue({ sql: 'select id from acct', sourceTableName: 'acct',
      resultColumns: [{ columnName: 'id', columnLabel: 'id', dataType: 'VARCHAR', ordinalPosition: 1 }], candidateKeyColumns: ['id'], keyOptions: [pkOption()] })
    comparisonApi.createCustomSqlRegistration.mockRejectedValueOnce(new Error('表 acct 已登记，请进入原登记后编辑')).mockResolvedValueOnce({ id: 11 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="open-custom-sql"]').trigger('click')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('select id from acct')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="custom-sql-error"]').text()).toContain('表 acct 已登记')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe('select id from acct')
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.createCustomSqlRegistration).toHaveBeenLastCalledWith({ displayName: '默认配置', createAdditionalConfiguration: true, sourceTableName: 'acct', sql: 'select id from acct', fieldNames: ['id'], resultKeyColumns: ['id'], compareLimit: null, maxPartitionNum: 64 })
    expect(wrapper.find('[data-testid="custom-sql-dialog"]').exists()).toBe(false)
  })

  it('lists same-table configurations after analysis and overwrites the selected target with the current draft', async () => {
    useRealMode()
    const draftSql = "select id from acct where status = 'NEW'"
    const configurations = [
      { id: 35, version: 12, schemaName: 'base', sourceTableName: 'acct', tableName: 'acct', comparisonCode: 'acct',
        configurationName: '原默认', fields: [{ columnName: 'id' }], sampleLimit: 8, partitionNum: 4 },
      { id: 36, version: 9, schemaName: 'base', sourceTableName: 'acct', tableName: 'acct_1', comparisonCode: 'acct_1',
        configurationName: '第二配置', fields: [{ columnName: 'id' }], sampleLimit: -1, partitionNum: 16,
        customSql: { sql: "select id from acct where status = 'OLD'", sourceTableName: 'acct' } },
    ]
    comparisonApi.loadCustomSqlConfigurations.mockResolvedValue(configurations)
    comparisonApi.analyzeCustomSql.mockResolvedValue({ sql: draftSql, schemaName: 'base', sourceTableName: 'acct',
      resultColumns: [{ columnName: 'id' }], keyOptions: [pkOption()] })
    comparisonApi.updateCustomSqlRegistration.mockResolvedValue({ id: 36 })
    const wrapper = mount(ReplayDatabaseComparisonPage, { attachTo: document.body })
    await flushPromises()
    await wrapper.get('[data-testid="open-custom-sql"]').trigger('click')
    expect(wrapper.find('[data-testid="custom-sql-additional"]').exists()).toBe(false)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(draftSql)
    await wrapper.get('[data-testid="custom-sql-name"]').setValue('当前草稿名称')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadCustomSqlConfigurations).toHaveBeenCalledExactlyOnceWith(draftSql)
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.checked).toBe(true)
    expect(wrapper.get('[data-testid="sql-configuration-36"]').text()).toContain("status = 'OLD'")
    await wrapper.get('[data-testid="sql-save-target-36"]').setValue(true)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(draftSql)
    expect(wrapper.get('[data-testid="custom-sql-name"]').element.value).toBe('当前草稿名称')
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.value).toBe('ALL')
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.value).toBe('16')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="tss-edit-confirmation"]').text()).toContain('acct_1')
    await wrapper.get('[data-testid="cancel-tss-edit"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="save-custom-sql"]').element)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(draftSql)
    expect(wrapper.get('[data-testid="sql-save-target-36"]').element.checked).toBe(true)
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledExactlyOnceWith(36, {
      version: 9, displayName: '当前草稿名称', sourceTableName: 'acct', sql: draftSql,
      fieldNames: ['id'], resultKeyColumns: ['id'], compareLimit: null, maxPartitionNum: 64,
    })
    expect(comparisonApi.loadRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
  })

  it('drops a cancelled overwrite when the SQL editor switches to creating a configuration', async () => {
    const customSql = { sql: 'select id from acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] }
    const detail = { ...registrationRow, customSql, comparisonKey: pkOption(), fields: customSql.resultColumns }
    useRealMode([detail])
    comparisonApi.loadRegistration.mockResolvedValue(detail)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    await reanalyzeSavedSql(wrapper, detail)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await wrapper.get('[data-testid="cancel-tss-edit"]').trigger('click')
    await wrapper.get('[data-testid="sql-save-target-new"]').setValue(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="tss-edit-confirmation"]').exists()).toBe(false)
    expect(comparisonApi.updateCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.createCustomSqlRegistration).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      sql: customSql.sql, createAdditionalConfiguration: true,
    }))
  })

  it('keeps the SQL draft on a version conflict and requires refreshing and selecting the target again', async () => {
    useRealMode()
    const draftSql = 'select id from acct'
    const target = { id: 35, version: 12, sourceTableName: 'acct', tableName: 'acct_1', fields: [{ columnName: 'id' }] }
    comparisonApi.loadCustomSqlConfigurations.mockResolvedValueOnce([target]).mockResolvedValueOnce([{ ...target, version: 13 }])
    comparisonApi.analyzeCustomSql.mockResolvedValue({ sql: draftSql, sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }], keyOptions: [pkOption()] })
    comparisonApi.updateCustomSqlRegistration.mockRejectedValueOnce(Object.assign(new Error('配置已被其他人修改，请刷新后重试'), {
      status: 409, code: 'VERSION_CONFLICT',
    })).mockResolvedValueOnce({ id: 35 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="open-custom-sql"]').trigger('click')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(draftSql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="sql-save-target-35"]').setValue(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(draftSql)
    expect(wrapper.find('[data-testid="open-existing-custom-sql"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-save-target-35"]').setValue(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledTimes(1)
    await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenLastCalledWith(35, expect.objectContaining({ version: 13, sql: draftSql }))
    expect(comparisonApi.loadRegistration).not.toHaveBeenCalled()
  })

  it.each([
    { deleted: false, listed: false },
    { deleted: true, listed: false },
    { deleted: false, listed: true },
  ])('routes a selected custom SQL table to its own editor ($deleted, $listed)', async ({ deleted, listed }) => {
    const savedSql = 'select id from acct'
    const registration = { id: 36, version: 9, tableName: 'acct', tableComment: '账户表', deleted,
      customSql: { sql: savedSql, sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] },
      fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['id'] } }
    useRealMode(listed ? [{ ...registration, version: 3, fields: [], fieldPreview: ['id'] }] : [])
    comparisonApi.searchBaseTables.mockResolvedValue([{ tableName: 'acct', tableComment: '账户表',
      registrationStatus: deleted ? 'DELETED' : 'ACTIVE', registrationId: 36, registrationVersion: 9 }])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.updateCustomSqlRegistration.mockResolvedValue(registration)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="add-registration"]').trigger('click')
    await wrapper.get('[data-testid="table-search-input"]').setValue('acct')
    await new Promise(resolve => setTimeout(resolve, 275))
    await flushPromises()
    await wrapper.get('[data-testid="table-search-result"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadRegistration).toHaveBeenCalledWith(36)
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    expect(wrapper.get('[data-testid="custom-sql-dialog"] h3').text()).toBe(deleted ? '重新登记自定义 SQL' : '编辑自定义 SQL')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(savedSql)
    expect(comparisonApi.loadBaseColumns).not.toHaveBeenCalled()
    await reanalyzeSavedSql(wrapper, registration)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await flushPromises()
    if (!deleted) await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(36, expect.objectContaining({ version: 9, sql: savedSql }))
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.reregisterRegistration).not.toHaveBeenCalled()
  })

  it('updates custom SQL by registration ID and version without using the physical-table save route', async () => {
    const registration = { id: 21, version: 5, schemaName: 'ccbs_base', tableName: 'sql_saved', tableComment: '原汇总名称',
      customSql: { sql: 'select id from acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id', ordinalPosition: 1, dataType: 'VARCHAR' }] },
      fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['id'] }, partitionNum: 4, sampleLimit: 500, maxPartitionNum: 100 }
    useRealMode([{ ...registration, fieldPreview: ['id'] }])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.updateCustomSqlRegistration.mockResolvedValue(registration)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-sql_saved"]').trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(CustomSqlEditor).props('initialRegistration').schemaName).toBe('ccbs_base')
    expect(wrapper.get('[data-testid="custom-sql-sample"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="custom-sql-max-partition"]').element.disabled).toBe(false)
    await reanalyzeSavedSql(wrapper, registration)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(21, {
      version: 5, displayName: '默认配置', sourceTableName: 'acct', sql: 'select id from acct',
      fieldNames: ['id'], resultKeyColumns: ['id'], compareLimit: null, maxPartitionNum: 100,
    })
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="custom-sql-dialog"]').exists()).toBe(false)
  })

  it('submits the target SQL when editing a saved pair and preserves a historical range for explicit review', async () => {
    const sql = 'select id from acct'
    const targetSql = 'select id from cust_acct'
    const customSql = { sql, targetSql, sourceTableName: 'acct', targetTableName: 'cust_acct', resultColumns: [{ columnName: 'id' }] }
    const registration = { id: 21, version: 5, tableName: 'acct', customSql, compareLimit: 25,
      fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['id'] } }
    useRealMode([{ ...registration, fieldPreview: ['id'] }])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.loadCustomSqlConfigurations.mockResolvedValue([registration])
    comparisonApi.analyzeCustomSql.mockResolvedValue({ ...customSql, keyOptions: [pkOption()] })
    comparisonApi.updateCustomSqlRegistration.mockResolvedValue(registration)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.prepareCustomSqlDraft).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="use-current-sql-range"]').trigger('click')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(21,
      expect.objectContaining({ version: 5, sql, targetSql, compareLimit: null }))
  })

  it('configures custom SQL on an existing ordinary table through its registration ID', async () => {
    const registration = { id: 21, version: 5, tableName: 'acct', tableComment: '账户表',
      fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'PRIMARY_KEY', columnNames: ['id'] } }
    useRealMode([{ ...registration, fieldPreview: ['id'] }])
    comparisonApi.loadRegistration.mockResolvedValue(registration)
    comparisonApi.analyzeCustomSql.mockResolvedValue({ sql: 'select id from acct', sourceTableName: 'acct',
      sourceTableComment: '账户表', resultColumns: [{ columnName: 'id' }], candidateKeyColumns: ['id'], keyOptions: [pkOption()] })
    comparisonApi.updateCustomSqlRegistration.mockResolvedValue(registration)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-testid="configure-custom-sql-acct"]').trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor).exists()).toBe(false)
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('acct')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('select id from acct')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)

    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(21, {
      version: 5, displayName: '默认配置', sourceTableName: 'acct', sql: 'select id from acct', fieldNames: ['id'],
      resultKeyColumns: ['id'], compareLimit: null, maxPartitionNum: 64,
    })
    expect(comparisonApi.createCustomSqlRegistration).not.toHaveBeenCalled()
    expect(comparisonApi.updateRegistration).not.toHaveBeenCalled()
  })

  it('copies the physical table name for historical custom SQL registrations', async () => {
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    try {
      useRealMode([{ id: 11, tableName: 'sql_legacy', tableComment: '账户表',
        customSql: { sql: 'select id from acct', sourceTableName: 'acct' }, fieldPreview: ['id'] }])
      const wrapper = mount(ReplayDatabaseComparisonPage)
      await flushPromises()
      await wrapper.get('[data-testid="copy-table-name-sql_legacy"]').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledWith('acct / 账户表')
    } finally {
      if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
      else delete navigator.clipboard
    }
  })

  it('keeps the latest SQL editor selection when two same-source details finish loading', async () => {
    const first = { id: 31, version: 1, tableName: 'sql_first', tableComment: '第一个汇总', customSql: { sql: 'select id from acct', sourceTableName: 'acct', resultColumns: [{ columnName: 'id' }] }, fields: [{ columnName: 'id' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['id'] } }
    const second = { ...first, id: 32, version: 2, tableName: 'sql_second', tableComment: '第二个汇总' }
    useRealMode([first, second])
    let finishFirst
    let finishSecond
    comparisonApi.loadRegistration
      .mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve }))
      .mockImplementationOnce(() => new Promise(resolve => { finishSecond = resolve }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-sql_first"]').trigger('click')
    await wrapper.get('[data-testid="edit-registration-sql_second"]').trigger('click')
    finishFirst(first)
    await flushPromises()
    finishSecond(second)
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('第二个汇总')
    await reanalyzeSavedSql(wrapper, second)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    await confirmEdit(wrapper)
    expect(comparisonApi.updateCustomSqlRegistration).toHaveBeenCalledWith(32, expect.objectContaining({ version: 2 }))
  })

  it('keeps the custom SQL filter distinct from the existing full-table sentinel', async () => {
    useRealMode()
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({ options: [
      { value: '__CUSTOM_SQL__', label: '自定义 SQL', count: 2 },
      { value: '__FULL_TABLE__', label: '全表', count: 1 },
    ], matchedRegistrationCount: 3 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-filter-key="queryCondition"]').trigger('click')
    await flushPromises()
    await wrapper.get('input[value="__CUSTOM_SQL__"]').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({ whereConditionValues: ['__CUSTOM_SQL__'] }))
  })

  it('loads the first real list without waiting for primary-key synchronization and refreshes after changes', async () => {
    let finishSynchronization
    comparisonApi.synchronizePrimaryKeys.mockReturnValue(new Promise(resolve => { finishSynchronization = resolve }))
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })

    mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(comparisonApi.synchronizePrimaryKeys).toHaveBeenCalledOnce()
    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()

    finishSynchronization({ scannedCount: 1, updatedCount: 1, addedFieldCount: 1, conflictCount: 0 })
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenCalledTimes(2)
  })

  it('does not refresh the real list when background primary-key synchronization finds no changes', async () => {
    useRealMode()
    comparisonApi.synchronizePrimaryKeys.mockResolvedValue({
      scannedCount: 166,
      updatedCount: 0,
      addedFieldCount: 0,
      conflictCount: 0,
    })

    mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()
  })

  it('still loads the real list when primary-key synchronization is unavailable', async () => {
    comparisonApi.synchronizePrimaryKeys.mockRejectedValue(new Error('BASE unavailable'))
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })

    mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenCalledOnce()
  })

  it('loads server pages and details through the backend API', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({
      items: [{
        id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
        fieldCount: 2, fieldPreview: ['acct_no(账号)', 'status_cd(状态)'], reviserEmpNo: '001',
        reviserName: '张三', groupOwnerEmpNo: '101', groupOwnerName: '赵经理',
        registeredDate: '2026-09-12', version: 3,
      }],
      page: 0, size: 50, total: 125, globalTableCount: 166, globalFieldCount: 271,
    })
    comparisonApi.loadRegistration.mockResolvedValue({
      id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
      reviserEmpNo: '001', reviserName: '张三', groupOwnerEmpNo: '101', groupOwnerName: '赵经理',
      registeredDate: '2026-09-12', version: 3,
      fields: [{ columnName: 'acct_no', columnComment: '账号', primaryKey: true, comparisonOrder: 1, existsInBase: true }],
      metadataValidation: { status: 'VALID', missingFieldNames: [] },
    })
    comparisonApi.loadBaseColumns.mockResolvedValue([{ columnName: 'acct_no', columnComment: '账号' }])

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 50 }))
    expect(wrapper.get('[data-testid="page-summary"]').text()).toContain('共 125 条')
    expect(wrapper.text()).toContain('共 166 条配置 · 共 271 个比对字段')
    expect(wrapper.text()).not.toContain('当前页 2 个比对字段')
    expect(wrapper.text()).not.toContain('Mock 数据')
    await wrapper.get('[data-testid="view-registration-acct_master"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.loadRegistration).toHaveBeenCalledWith(7)
    expect(comparisonApi.loadBaseColumns).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="registration-detail-dialog"]').text()).toContain('acct_no(账号)')
  })

  it('shows combined table field and reviser labels while submitting stable filter values', async () => {
    useRealMode([{
      id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
      fieldCount: 1, fieldPreview: ['acct_no(账号)'], reviserEmpNo: '001',
      reviserUsername: 'c-zhangs', reviserName: '张三', groupOwnerEmpNo: '101', groupOwnerName: '赵经理',
      registeredDate: '2026-09-12', version: 3,
    }])
    comparisonApi.loadHeaderFilterOptions.mockImplementation(async ({ targetColumn }) => ({
      options: {
        tableName: [{ value: 'acct_master', label: 'acct_master(账户主表)', count: 1 }],
        fieldName: [{ value: 'acct_no', label: 'acct_no(账号)', count: 1 }],
        reviser: [{ value: '001', label: '张三(c-zhangs)', count: 1 }],
      }[targetColumn] || [],
      matchedRegistrationCount: 1,
    }))

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    expect(wrapper.get('[data-testid="table-name-acct_master"]').text()).toContain('acct_master')
    expect(wrapper.get('[data-testid="table-name-acct_master"]').text()).toContain('账户主表')
    expect(wrapper.get('[data-testid="fields-acct_master"]').text()).toContain('acct_no(账号)')
    expect(wrapper.get('[data-testid="reviser-acct_master"]').text()).toContain('张三(c-zhangs)')

    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    const tableOption = wrapper.get('[data-testid="header-filter-option"]')
    expect(tableOption.text()).toContain('acct_master(账户主表)')
    await tableOption.get('input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      tableNames: ['acct_master'],
    }))

    await wrapper.get('[data-filter-key="fields"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="header-filter-option"]').text()).toContain('acct_no(账号)')
    await wrapper.get('[aria-label="关闭筛选"]').trigger('click')

    await wrapper.get('[data-filter-key="reviser"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="header-filter-option"]').text()).toContain('张三(c-zhangs)')
  })

  it('submits every selected value and searches labels including usernames and empty values', async () => {
    useRealMode()
    const options = {
      tableName: [
        { value: 'acct_master', label: 'acct_master(账户主表)', count: 1 },
        { value: 'loan_master', label: 'loan_master(贷款主表)', count: 1 },
      ],
      fieldName: [
        { value: 'acct_no', label: 'acct_no(账号)', count: 1 },
        { value: 'customer_no', label: 'customer_no(客户号)', count: 1 },
      ],
      whereCondition: [
        { value: '__FULL_TABLE__', label: '全表', count: 1 },
        { value: '{"connector":"AND","groups":[]}', label: "(status_cd = '1')", count: 1 },
      ],
      domainName: [
        { value: '存款组', label: '存款组', count: 1 },
        { value: '贷款组', label: '贷款组', count: 1 },
      ],
      reviser: [
        { value: '001', label: '张三(c-zhangs)', count: 1 },
        { value: '__EMPTY__', label: '空', count: 1 },
      ],
      groupOwner: [
        { value: '101', label: '李经理(c-lijingli)', count: 1 },
        { value: '__EMPTY__', label: '空', count: 1 },
      ],
      registeredDate: [
        { value: '2026-09-14', label: '2026-09-14', count: 1 },
        { value: '2026-09-15', label: '2026-09-15', count: 1 },
      ],
    }
    comparisonApi.loadHeaderFilterOptions.mockImplementation(async ({ targetColumn }) => ({
      options: options[targetColumn] || [], matchedRegistrationCount: 2,
    }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    const chooseAll = async key => {
      await wrapper.get(`[data-filter-key="${key}"]`).trigger('click')
      await flushPromises()
      for (const option of wrapper.findAll('[data-testid="header-filter-option"]')) {
        await option.get('input').setValue(true)
      }
      await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
      await flushPromises()
    }
    await chooseAll('tableName')
    await chooseAll('domain')
    await chooseAll('fields')
    await chooseAll('queryCondition')
    await chooseAll('reviser')
    await chooseAll('groupOwner')
    await chooseAll('date')

    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      tableNames: ['acct_master', 'loan_master'],
      fieldNames: ['acct_no', 'customer_no'],
      whereConditionValues: ['__FULL_TABLE__', '{"connector":"AND","groups":[]}'],
      domains: ['存款组', '贷款组'],
      reviserEmpNos: ['001', '__EMPTY__'],
      groupOwnerEmpNos: ['101', '__EMPTY__'],
      registeredDates: ['2026-09-14', '2026-09-15'],
    }))

    await wrapper.get('[data-filter-key="reviser"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-search"]').setValue('c-zhang')
    await wrapper.get('[aria-label="查询筛选选项"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="header-filter-option"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="header-filter-option"]').text()).toContain('张三(c-zhangs)')
    expect(wrapper.get('[data-testid="header-filter-panel"]').html()).not.toContain('（')
    expect(wrapper.get('[data-testid="header-filter-panel"]').html()).not.toContain('）')
  })

  it('keeps the initial import dialog open and renders the complete error list', async () => {
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await wrapper.get('[data-testid="open-initial-import"]').trigger('click')

    const dialog = wrapper.get('[data-testid="initial-import-dialog"]')
    expect(dialog.text()).toContain('存款、贷款、公共、结算')
    expect(dialog.text()).toContain('C 列：表英文名')
    expect(dialog.text()).toContain('E 列：字段英文名')
    expect(dialog.text()).toContain('领域和负责人以数据库表人员清单为准')

    await wrapper.get('[data-testid="initial-import-backdrop"]').trigger('click')
    expect(wrapper.find('[data-testid="initial-import-dialog"]').exists()).toBe(true)

    const file = new File(['excel'], '初始化.xlsx')
    const input = wrapper.get('[data-testid="initial-import-file"]')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    await wrapper.get('[data-testid="initial-import-token"]').setValue('secret')
    const errors = [
      { sheetName: '存款', rowNumber: 2, tableName: 'acct_master', fieldName: 'bad_field', reviserInput: '张三', reason: '字段不存在' },
      { sheetName: '贷款', rowNumber: 5, tableName: 'loan_master', fieldName: 'loan_no', reviserInput: '李四（c-lisi）', reason: '人员不存在' },
    ]
    const importError = Object.assign(new Error('初始化导入校验失败，未写入任何数据'), {
      code: 422,
      data: { errors },
    })
    comparisonApi.importInitialExcel.mockRejectedValue(importError)

    await wrapper.get('[data-testid="submit-initial-import"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.importInitialExcel).toHaveBeenCalledWith(file, 'secret')
    expect(wrapper.find('[data-testid="initial-import-dialog"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="initial-import-error-header"]').map(header => header.text()))
      .toEqual(['Sheet', '行号', '表英文名', '字段英文名', '负责人', '原因'])
    expect(wrapper.findAll('[data-testid="initial-import-error-row"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="initial-import-error-row"]')[0].text())
      .toContain('存款2acct_masterbad_field张三字段不存在')
    await wrapper.get('[data-testid="export-initial-import-errors"]').trigger('click')
    await flushPromises()
    expect(exportInitialImportErrors).toHaveBeenCalledWith(errors)

    await wrapper.get('[data-testid="cancel-initial-import"]').trigger('click')
    expect(wrapper.find('[data-testid="initial-import-dialog"]').exists()).toBe(false)
  })

  it('opens the Excel chooser from the full-width upload control and shows the selected filename', async () => {
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await wrapper.get('[data-testid="open-initial-import"]').trigger('click')
    const input = wrapper.get('[data-testid="initial-import-file"]')
    const click = vi.spyOn(input.element, 'click').mockImplementation(() => {})

    await wrapper.get('[data-testid="initial-import-file-trigger"]').trigger('click')

    expect(click).toHaveBeenCalledOnce()
    const file = new File(['excel'], '母库初始化登记.xlsx')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    expect(wrapper.get('[data-testid="initial-import-file-name"]').text()).toBe('母库初始化登记.xlsx')
  })

  it('keeps the real-data filter panel anchored after loading options asynchronously', async () => {
    useRealMode()
    let finishLoading
    comparisonApi.loadHeaderFilterOptions.mockImplementation(() => new Promise(resolve => {
      finishLoading = () => resolve({ options: [], matchedRegistrationCount: 0 })
    }))
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    const filterButton = wrapper.get('[data-filter-key="tableName"]')
    vi.spyOn(filterButton.element, 'getBoundingClientRect').mockReturnValue({
      left: 420, right: 438, top: 100, bottom: 118, width: 18, height: 18,
    })

    await filterButton.trigger('click')

    const panelStyle = wrapper.get('[data-testid="header-filter-panel"]').attributes('style')
    expect(panelStyle).toContain('left: 420px')
    expect(panelStyle).toContain('top: 124px')
    finishLoading()
    await flushPromises()
  })

  it('uses complete registration details when list preview contains only three fields', async () => {
    useRealMode([{
      id: 7, tableName: 'kapb_txn_log', tableComment: '交易日志表', domainName: '平台组',
      fieldCount: 5, fieldPreview: ['bkgrd_seqnum(后台流水号)', 'txn_dt(交易日期)', 'lglpern_cd(法人代码)'],
      reviserName: '王山河', groupOwnerEmpNo: 'c-wangsh8', groupOwnerName: '王山河',
      registeredDate: '2026-09-15', version: 1,
      metadataValidation: { status: 'VALID', primaryKeyChanged: false },
    }])
    const fields = [
      { columnName: 'bkgrd_seqnum', columnComment: '后台流水号', primaryKey: true, primaryKeyOrder: 1, comparisonOrder: 1 },
      { columnName: 'txn_dt', columnComment: '交易日期', primaryKey: true, primaryKeyOrder: 2, comparisonOrder: 2 },
      { columnName: 'lglpern_cd', columnComment: '法人代码', primaryKey: true, primaryKeyOrder: 3, comparisonOrder: 3 },
      { columnName: 'glbl_seqnum', columnComment: '全局流水号', primaryKey: false, comparisonOrder: 4 },
      { columnName: 'core_txn_cd', columnComment: '核心交易码', primaryKey: false, comparisonOrder: 5 },
    ]
    comparisonApi.loadRegistration.mockResolvedValue({
      id: 7, tableName: 'kapb_txn_log', tableComment: '交易日志表', domainName: '平台组',
      groupOwnerEmpNo: 'c-wangsh8', groupOwnerName: '王山河', version: 1, fields,
      metadataValidation: { status: 'VALID', primaryKeyChanged: false },
    })
    comparisonApi.loadBaseColumns.mockResolvedValue(fields)

    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-kapb_txn_log"]').trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(ReplayDatabaseComparisonEditor)
      .findAll('[data-testid="selected-field-row"]')).toHaveLength(5)
  })

  it('loads and pages global audit logs by table', async () => {
    useRealMode()
    comparisonApi.searchGroupedAudits.mockResolvedValue({
      content: [{
        schemaName: 'CCBS_BASE', tableName: 'acct_master', tableComment: '账户主表',
        matchedEventCount: 1, latestOperatorName: '张三', latestOperatedAt: '2026-09-15 10:00:00',
        events: [{ id: 1, tableName: 'acct_master', operation: 'CREATE', operatorName: '张三', operatedAt: '2026-09-15 10:00:00', changeCount: 1, details: [] }],
      }],
      page: 0, size: 20, totalElements: 21, totalPages: 2,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-testid="global-audit-query"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.searchGroupedAudits).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 20 }))
    expect(wrapper.text()).toContain('acct_master / 账户主表')
    await wrapper.get('[data-testid="audit-next-page"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchGroupedAudits).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, size: 20 }))
  })

  it('maps the synthetic table option to metadata status for real searches', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [{
        value: '比对字段母库中不存在',
        label: '比对字段母库中不存在',
        count: 3,
        metadataStatus: 'MISSING_FIELDS',
      }],
      matchedRegistrationCount: 3,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      tableKeyword: '',
      metadataStatuses: ['MISSING_FIELDS'],
    }))
  })

  it('filters invalid custom SQL by metadata status instead of a physical table name', async () => {
    useRealMode()
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({ options: [{
      value: '自定义 SQL 无效', label: '自定义 SQL 无效', count: 1, metadataStatus: 'CUSTOM_SQL_INVALID',
    }], matchedRegistrationCount: 1 })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()
    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      metadataStatuses: ['CUSTOM_SQL_INVALID'], tableNames: [],
    }))
  })

  it('shows invalid custom SQL in the list and preserves its saved definition in details', async () => {
    const invalid = { ...registrationRow, customSql: { sql: 'select id from source_table', sourceTableName: 'source_table', resultColumns: [] },
      sourceTableName: 'source_table', fields: [{ columnName: 'id' }],
      metadataValidation: { status: 'CUSTOM_SQL_INVALID', missingFieldNames: [] } }
    useRealMode([invalid])
    comparisonApi.loadRegistration.mockResolvedValue(invalid)
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    expect(wrapper.get('[data-testid="table-name-acct"]').text()).toContain('自定义 SQL 无效')
    await wrapper.get('[data-testid="view-registration-acct"]').trigger('click')
    await flushPromises()
    const detail = wrapper.get('[data-testid="registration-detail-dialog"]')
    expect(detail.text()).toContain('自定义 SQL 无效')
    expect(detail.text()).toContain('select id from source_table')
  })

  it('maps the missing-condition-field option to its independent metadata filter', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [{
        value: '条件字段母库中不存在',
        label: '条件字段母库中不存在',
        count: 1,
        metadataStatus: 'MISSING_CONDITION_FIELDS',
      }],
      matchedRegistrationCount: 1,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      metadataStatuses: ['MISSING_CONDITION_FIELDS'],
    }))
  })

  it('maps the missing-table option to TABLE_MISSING for real searches', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [{ value: '母库表已删除', label: '母库表已删除', count: 2, metadataStatus: 'TABLE_MISSING' }],
      matchedRegistrationCount: 2,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="header-filter-option"] input').setValue(true)
    await wrapper.get('[data-testid="apply-header-filter"]').trigger('click')
    await flushPromises()

    expect(comparisonApi.searchRegistrations).toHaveBeenLastCalledWith(expect.objectContaining({
      tableKeyword: '',
      metadataStatuses: ['TABLE_MISSING'],
    }))
  })

  it('discards obsolete primary-key drift options returned by the server', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({ items: [], page: 0, size: 50, total: 0 })
    comparisonApi.loadHeaderFilterOptions.mockResolvedValue({
      options: [{ value: '母库主键已变更', label: '母库主键已变更', count: 2, metadataStatus: 'PRIMARY_KEY_CHANGED' }],
      matchedRegistrationCount: 2,
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()

    await wrapper.get('[data-filter-key="tableName"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="header-filter-option"]')
      .some(option => option.text().includes('母库主键已变更'))).toBe(false)
  })

  it('keeps the editor open and requires index reselection after the selected primary key changes', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({
      items: [{
        id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
        fieldPreview: ['a(主键A)', 'd(普通字段D)'], reviserEmpNo: '001', reviserName: '张三',
        groupOwnerEmpNo: '101', groupOwnerName: '赵经理', registeredDate: '2026-09-12', version: 3,
        metadataValidation: { status: 'VALID', primaryKeyChanged: false },
      }],
      page: 0, size: 50, total: 1,
    })
    comparisonApi.loadRegistration.mockResolvedValue({
      id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
      groupOwnerEmpNo: '101', groupOwnerName: '赵经理', registeredDate: '2026-09-12', version: 3,
      fields: [
        { columnName: 'a', columnComment: '主键A', primaryKey: true, comparisonOrder: 1, existsInBase: true },
        { columnName: 'd', columnComment: '普通字段D', primaryKey: false, comparisonOrder: 2, existsInBase: true },
      ],
      metadataValidation: { status: 'VALID', primaryKeyChanged: false },
    })
    comparisonApi.loadBaseColumns
      .mockResolvedValueOnce([
        { columnName: 'a', columnComment: '主键A', primaryKey: true, primaryKeyOrder: 1, ordinalPosition: 1 },
        { columnName: 'd', columnComment: '普通字段D', primaryKey: false, ordinalPosition: 2 },
      ])
      .mockResolvedValue([
        { columnName: 'a', columnComment: '主键A', primaryKey: true, primaryKeyOrder: 1, ordinalPosition: 1 },
        { columnName: 'd', columnComment: '普通字段D', primaryKey: false, ordinalPosition: 2 },
        { columnName: 'f', columnComment: '新增主键F', primaryKey: true, primaryKeyOrder: 2, ordinalPosition: 3 },
      ])
    comparisonApi.updateRegistration.mockRejectedValue({
      code: 'BASE_PRIMARY_KEYS_REQUIRED',
      data: { missingPrimaryKeyNames: ['f'] },
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct_master"]').trigger('click')
    await flushPromises()

    wrapper.findComponent(ReplayDatabaseComparisonEditor).vm.$emit('save', {
      mode: 'edit', id: 7, version: 3, tableName: 'acct_master', fieldNames: ['a', 'd'],
      domain: '存款组', groupOwnerUsername: '101', groupOwnerName: '赵经理',
    })
    await confirmEdit(wrapper)

    const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
    expect(editor.exists()).toBe(true)
    expect(editor.findAll('[data-testid="selected-field-row"]')
      .map(row => row.get('strong').text().replace(/^\d+\.\s*/, ''))).toEqual(['a', 'd'])
    expect(editor.get('[data-testid="comparison-key-error"]').text()).toContain('已删除或发生变化')
    expect(editor.get('[data-testid="submit-registration"]').element.disabled).toBe(true)
    expect(editor.find('[data-testid="primary-key-drift-warning"]').exists()).toBe(false)
  })

  it('keeps the editor open and blocks saving after a missing-primary-key response', async () => {
    comparisonApi.loadOptions.mockResolvedValue({ domains: ['存款组'], canImport: false })
    comparisonApi.searchRegistrations.mockResolvedValue({
      items: [{
        id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
        fieldPreview: ['acct_no(账号)', 'status(状态)'], reviserEmpNo: '001', reviserName: '张三',
        groupOwnerEmpNo: '101', groupOwnerName: '赵经理', registeredDate: '2026-09-12', version: 3,
        metadataValidation: { status: 'VALID', primaryKeyChanged: false },
      }],
      page: 0, size: 50, total: 1,
    })
    comparisonApi.loadRegistration.mockResolvedValue({
      id: 7, tableName: 'acct_master', tableComment: '账户主表', domainName: '存款组',
      groupOwnerEmpNo: '101', groupOwnerName: '赵经理', registeredDate: '2026-09-12', version: 3,
      fields: [
        { columnName: 'acct_no', columnComment: '账号', primaryKey: true, comparisonOrder: 1, existsInBase: true },
        { columnName: 'status', columnComment: '状态', primaryKey: false, comparisonOrder: 2, existsInBase: true },
      ],
      metadataValidation: { status: 'VALID', primaryKeyChanged: false },
    })
    comparisonApi.loadBaseColumns
      .mockResolvedValueOnce([
        { columnName: 'acct_no', columnComment: '账号', primaryKey: true, ordinalPosition: 1 },
        { columnName: 'status', columnComment: '状态', primaryKey: false, ordinalPosition: 2 },
      ])
      .mockResolvedValue([
        { columnName: 'acct_no', columnComment: '账号', primaryKey: false, ordinalPosition: 1 },
        { columnName: 'status', columnComment: '状态', primaryKey: false, ordinalPosition: 2 },
      ])
    comparisonApi.updateRegistration.mockRejectedValue({
      code: 'BASE_PRIMARY_KEY_MISSING', data: { tableName: 'acct_master' },
    })
    const wrapper = mount(ReplayDatabaseComparisonPage)
    await flushPromises()
    await wrapper.get('[data-testid="edit-registration-acct_master"]').trigger('click')
    await flushPromises()

    wrapper.findComponent(ReplayDatabaseComparisonEditor).vm.$emit('save', {
      mode: 'edit', id: 7, version: 3, tableName: 'acct_master', fieldNames: ['acct_no', 'status'],
      domain: '存款组', groupOwnerUsername: '101', groupOwnerName: '赵经理',
    })
    await confirmEdit(wrapper)

    const editor = wrapper.findComponent(ReplayDatabaseComparisonEditor)
    expect(editor.exists()).toBe(true)
    expect(editor.get('[data-testid="primary-key-missing-warning"]').text())
      .toContain('该表没有主键或唯一索引，请联系 DBA 创建可用索引')
    expect(editor.findAll('[data-testid="selected-field-row"]')
      .map(row => row.get('strong').text().replace(/^\d+\.\s*/, ''))).toEqual(['acct_no', 'status'])
    expect(editor.get('[data-testid="submit-registration"]').attributes('disabled')).toBeDefined()
  })

})
