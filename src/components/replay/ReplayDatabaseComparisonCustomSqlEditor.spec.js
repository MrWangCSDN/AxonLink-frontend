import { enableAutoUnmount, flushPromises, mount as mountVue } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CustomSqlEditor from './ReplayDatabaseComparisonCustomSqlEditor.vue'
import { copyText } from '../../utils/clipboard.js'
vi.mock('../../utils/clipboard.js', () => ({ copyText: vi.fn() }))

enableAutoUnmount(afterEach)
const sql = 'select currency, sum(amount) as total_amt from acct group by currency'
const columns = [
  { columnName: 'currency', columnLabel: 'currency', dataType: 'VARCHAR', ordinalPosition: 1 },
  { columnName: 'total_amt', columnLabel: 'TOTAL_AMT', dataType: 'DECIMAL', ordinalPosition: 2 },
]
const primary = { indexType: 'PRIMARY_KEY', indexName: 'acct_pk', columnNames: ['currency'] }
const alternate = { indexType: 'UNIQUE_INDEX', indexName: 'acct_uq', columnNames: ['total_amt', 'currency'] }
const analysis = { sql, sourceTableName: 'acct', sourceTableComment: '账户表', resultColumns: columns, candidateKeyColumns: ['currency'], keyOptions: [primary], domainName: '存款组', reviserName: '张三', groupOwnerName: '李经理' }
const draftSql = 'SELECT currency, total_amt\nFROM acct'
const filteredDraftSql = `${draftSql}\nWHERE currency = 'CNY'`
const analyze = vi.fn()
// Use the real editor/selector and replace only remote metadata dependencies.
const mount = (component, options = {}) => {
  const initial = options.props?.initialRegistration
  return mountVue(component, { ...options, props: {
    loadConfigurations: vi.fn(async () => initial?.id != null && !initial.deleted ? [{ ...initial, sourceTableName: initial.sourceTableName || initial.customSql?.sourceTableName || initial.customSqlDraft?.sourceTableName || initial.tableName }] : []),
    loadColumns: vi.fn(async () => columns),
    ...options.props,
  } })
}
const existingConfigurations = [
  { id: 21, version: 8, tableName: 'acct', sourceTableName: 'acct', comparisonCode: 'acct', configurationName: '全量账户', fields: columns, sampleLimit: 0, partitionNum: 12 },
  { id: 22, version: 9, tableName: 'acct_1', sourceTableName: 'acct', comparisonCode: 'acct_1', configurationName: '有效账户', fields: columns, sampleLimit: -1, partitionNum: 16,
    customSql: { sql: "SELECT currency, total_amt FROM acct WHERE enabled = '1'", sourceTableName: 'acct' } },
]

const parse = async wrapper => {
  await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql)
  await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
  await flushPromises()
}

describe('custom SQL registration editor', () => {
  const targetSql = sql.replace('sum(amount)', 'sum(balance)')
  const dualAnalysis = { ...analysis, targetSql, targetTableName: 'acct', targetResultColumns: columns }
  const dualRegistration = { ...existingConfigurations[1], customSql: dualAnalysis, comparisonKey: primary }
  const toggleTarget = wrapper => wrapper.get('[data-testid="separate-target-sql"]')
  const targetInput = wrapper => wrapper.get('[data-testid="custom-sql-target-text"]')
  const analyzeButton = wrapper => wrapper.get('[data-testid="analyze-custom-sql"]')
  const saveButton = wrapper => wrapper.get('[data-testid="save-custom-sql"]')

  it('registers a main-table field while using a join and EXISTS to filter rows', async () => {
    const joined = 'SELECT a.id, a.name AS account_name FROM account a JOIN branch b ON b.id = a.branch_id'
      + ' WHERE EXISTS (SELECT 1 FROM account_tag t JOIN tag_rule r ON r.id = t.rule_id WHERE t.account_id = a.id)'
    const resultKey = { indexType: 'PRIMARY_KEY', indexName: 'account_pk', columnNames: ['id'] }
    analyze.mockResolvedValue({ sql: joined, sourceTableName: 'account', domainName: '存款组',
      keyOptions: [resultKey], resultColumns: [
        { columnName: 'id', dataType: 'BIGINT' }, { columnName: 'account_name', dataType: 'VARCHAR' },
      ] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    expect(wrapper.text()).toContain('外层 FROM 的第一张表')
    expect(wrapper.text()).toContain('先按关联键 GROUP BY')
    expect(wrapper.text()).toContain('a.amount + COALESCE(g.delta, 0) AS amount')
    expect(wrapper.text()).not.toContain('查询结果只允许引用主表字段')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(joined)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('account')
    expect(wrapper.get('.source-metadata').text()).toContain('存款组')
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ sql: joined, sourceTableName: 'account',
      fieldNames: ['id', 'account_name'], resultKeyColumns: ['id'] })
  })

  it('explains and preserves the numbered subquery and its first-row filter when editing', async () => {
    const query = 'SELECT tmp.id, tmp.seq FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY id ORDER BY seq DESC) AS seq FROM loans) tmp WHERE seq = 1'
    analyze.mockResolvedValue({ sql: query, sourceTableName: 'loans',
      keyOptions: [{ indexType: 'PRIMARY_KEY', indexName: 'loans_pk', columnNames: ['id', 'seq'] }],
      resultColumns: ['id', 'seq'].map(columnName => ({ columnName, dataType: 'BIGINT' })) })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    const help = wrapper.get('details.help').text()
    expect(help).toContain('ROW_NUMBER() OVER')
    expect(help).toContain('WHERE rn = 1')
    expect(help).not.toContain('以子查询作为外层首表')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(query)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ sql: query, sourceTableName: 'loans', resultKeyColumns: ['id', 'seq'] })
  })

  it('explains and submits parallel NOT EXISTS predicates with date lookups', async () => {
    const excluded = days => "NOT EXISTS (SELECT 1 FROM loans d WHERE d.id=a.id"
      + ` AND d.due_date=(SELECT business_date - INTERVAL '${days} days' FROM calendar))`
    const query = `SELECT a.id, a.amount FROM loans a WHERE ${excluded(90)} AND ${excluded(91)}`
    analyze.mockResolvedValue({ sql: query, sourceTableName: 'loans',
      keyOptions: [{ indexType: 'PRIMARY_KEY', indexName: 'loans_pk', columnNames: ['id'] }],
      resultColumns: ['id', 'amount'].map(columnName => ({ columnName, dataType: 'NUMERIC' })) })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    const help = wrapper.get('details.help').text()
    expect(help).toContain('多个并列的 EXISTS / NOT EXISTS')
    expect(help).toContain("INTERVAL '90 days'")
    expect(help).toContain('最多返回一行')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(query)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({
      sql: query, sourceTableName: 'loans', fieldNames: ['id', 'amount'], resultKeyColumns: ['id'],
    })
  })

  it('submits the full composite key when an aggregate supplies one of its result labels', async () => {
    const query = 'SELECT account_id, MAX(period) AS period, SUM(amount) AS total FROM bills GROUP BY account_id'
    analyze.mockResolvedValue({ sql: query, sourceTableName: 'bills',
      keyOptions: [{ indexType: 'PRIMARY_KEY', indexName: 'bills_pk', columnNames: ['account_id', 'period'] }],
      resultColumns: ['account_id', 'period', 'total'].map(columnName => ({ columnName, dataType: 'NUMERIC' })) })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(query)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({
      sql: query, fieldNames: ['account_id', 'period', 'total'], resultKeyColumns: ['account_id', 'period'],
    })
  })

  it('starts with shared SQL and seeds a separate target once, restoring its draft on subsequent toggles', async () => {
    analyze.mockResolvedValue(dualAnalysis)
    const loadConfigurations = vi.fn().mockResolvedValue([])
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadConfigurations } })
    expect(wrapper.find('[data-testid="custom-sql-target-text"]').exists()).toBe(false)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql)
    await toggleTarget(wrapper).setValue(true)
    expect(targetInput(wrapper).element.value).toBe(sql)
    await targetInput(wrapper).setValue(targetSql)
    await toggleTarget(wrapper).setValue(false)
    await toggleTarget(wrapper).setValue(true)
    expect(targetInput(wrapper).element.value).toBe(targetSql)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(analyze).toHaveBeenCalledExactlyOnceWith(sql, targetSql)
    expect(loadConfigurations).toHaveBeenCalledExactlyOnceWith(sql, targetSql)
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('acct')
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ sql, targetSql, sourceTableName: 'acct', createAdditionalConfiguration: true })
  })

  const extraColumn = { columnName: 'note', dataType: 'VARCHAR' }
  const pairWithChoices = { ...dualAnalysis, resultColumns: [...columns, extraColumn], keyOptions: [primary, alternate] }
  const savedChoices = { ...dualRegistration, customSql: pairWithChoices,
    fields: [columns[1], columns[0]], comparisonKey: { indexType: 'RESULT_KEY', columnNames: alternate.columnNames } }

  it.each(['source', 'target', 'both-to-shared', 'shared-to-both'])('retains the selected subset, order, and unique result key on %s edits', async change => {
    const shared = change === 'shared-to-both'
    const initialRegistration = shared ? { ...savedChoices, customSql: { ...pairWithChoices, targetSql: null } } : savedChoices
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration } })
    if (change === 'source') await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql + ' ORDER BY currency')
    if (change === 'target') await targetInput(wrapper).setValue(targetSql + ' ORDER BY currency')
    if (change.includes('to-')) await toggleTarget(wrapper).setValue(shared)
    analyze.mockResolvedValue({ ...pairWithChoices, targetSql: change === 'both-to-shared' ? null : targetSql })
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe(alternate.indexName)
    expect(wrapper.get('[data-testid="sql-select-note"]').element.checked).toBe(false)
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0].fieldNames).toEqual(['total_amt', 'currency'])
  })

  it('keeps an edited pair blocked when its manually selected key disappears and reports excluded fields until restored', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: dualRegistration } })
    analyze.mockResolvedValueOnce(pairWithChoices)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="sql-source-index"]').setValue(alternate.indexName)
    await wrapper.get('[data-testid="sql-select-note"]').setValue(true)
    await wrapper.get('[data-testid="sql-move-up-note"]').trigger('click')
    await targetInput(wrapper).setValue(targetSql + ' ORDER BY currency')
    analyze.mockResolvedValue({ ...dualAnalysis, resultColumns: [columns[0]], keyOptions: [primary] })
    for (let attempt = 0; attempt < 2; attempt++) {
      await analyzeButton(wrapper).trigger('click')
      await flushPromises()
      expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
      expect(saveButton(wrapper).element.disabled).toBe(true)
      expect(wrapper.get('.validation-message').text()).toContain('请重新选择比对键')
      expect(wrapper.get('[data-testid="sql-removed-fields"]').text()).toContain('note')
    }
    await wrapper.get('[data-testid="sql-source-index"]').setValue(primary.indexName)
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0].fieldNames).toEqual(['currency'])
    await targetInput(wrapper).setValue(targetSql)
    analyze.mockResolvedValue(pairWithChoices)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="sql-removed-fields"]').exists()).toBe(false)
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].fieldNames).toEqual(['currency', 'note', 'total_amt'])
  })

  it('restores a saved pair and explicitly clears an override when saving in shared mode', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: dualRegistration } })
    expect(toggleTarget(wrapper).element.checked).toBe(true)
    expect(targetInput(wrapper).element.value).toBe(targetSql)
    await toggleTarget(wrapper).setValue(false)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(analyze).toHaveBeenCalledExactlyOnceWith(sql)
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ id: 22, version: 9, sql, targetSql: null })
  })

  it('previews both queries on the overwrite candidate and explicitly removes its override on shared overwrite', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue([dualRegistration]) } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-configuration-22"]').text()).toContain(targetSql)
    await wrapper.get('[data-testid="copy-target-sql-22"]').trigger('click')
    expect(copyText).toHaveBeenCalledWith(targetSql)
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ id: 22, sql, targetSql: null })
  })

  it('discards in-flight results after target edits and disallows empty or unverified target SQL', async () => {
    let finishAnalysis
    analyze.mockImplementationOnce(() => new Promise(resolve => { finishAnalysis = resolve }))
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: dualRegistration } })
    await analyzeButton(wrapper).trigger('click')
    await targetInput(wrapper).setValue(' ')
    finishAnalysis(dualAnalysis)
    await flushPromises()
    expect(analyzeButton(wrapper).element.disabled).toBe(true)
    expect(saveButton(wrapper).element.disabled).toBe(true)
    expect(wrapper.find('[data-testid="sql-source-index"]').exists()).toBe(false)
    await targetInput(wrapper).setValue(targetSql)
    analyze.mockResolvedValue(analysis)
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-error"]').text()).toContain('目标库 SQL')
    expect(saveButton(wrapper).element.disabled).toBe(true)
  })

  it('discards same-table candidates if the mode changes while they are loading', async () => {
    let finishLookup
    const loadConfigurations = vi.fn(() => new Promise(resolve => { finishLookup = resolve }))
    analyze.mockResolvedValue(dualAnalysis)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadConfigurations, initialRegistration: dualRegistration } })
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="sql-configurations-loading"]').exists()).toBe(true)
    await toggleTarget(wrapper).setValue(false)
    finishLookup([dualRegistration])
    await flushPromises()
    expect(wrapper.find('[data-testid="sql-save-options"]').exists()).toBe(false)
    expect(saveButton(wrapper).element.disabled).toBe(true)
  })

  it('requires confirmation of both SQL scopes when a saved pair carries a legacy row limit', async () => {
    analyze.mockResolvedValue(dualAnalysis)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      initialRegistration: { ...dualRegistration, compareLimit: 10 } } })
    await analyzeButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="restore-legacy-sql-limit"]').exists()).toBe(false)
    expect(saveButton(wrapper).element.disabled).toBe(true)
    await wrapper.get('[data-testid="use-current-sql-range"]').trigger('click')
    await saveButton(wrapper).trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ targetSql, compareLimit: null })
  })

  it('uses SQL LIMIT for the input range while keeping sample and partition controls', async () => {
    const limitedSql = `${sql} ORDER BY currency LIMIT 25`
    analyze.mockResolvedValue({ ...analysis, sql: limitedSql })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, canConfigurePartitions: true } })
    expect(wrapper.find('[data-testid="custom-sql-limit"]').exists()).toBe(false)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(limitedSql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="custom-sql-sample"]').setValue('0')
    await wrapper.get('[data-testid="custom-sql-max-partition"]').setValue('32')
    await wrapper.get('[data-testid="custom-sql-partition"]').setValue('2')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ sql: limitedSql, compareLimit: null, sampleLimit: 0, maxPartitionNum: 32, partitionNum: 2 })
  })

  it('keeps a failed legacy conversion pending, then restores its range and reanalyzes without losing the draft', async () => {
    const preparedSql = `${sql} ORDER BY currency LIMIT 12`
    const initial = { ...existingConfigurations[0], compareLimit: 12, pendingLegacyLimit: 12,
      legacyLimitError: '旧范围转换失败', customSql: { ...analysis }, comparisonKey: primary }
    const prepareDraft = vi.fn().mockRejectedValueOnce(new Error('暂时无法转换')).mockResolvedValueOnce({ sql: preparedSql, sourceTableName: 'acct' })
    analyze.mockResolvedValueOnce(analysis).mockResolvedValueOnce({ ...analysis, sql: preparedSql })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, prepareDraft } })
    await parse(wrapper)
    await wrapper.get('[data-testid="custom-sql-name"]').setValue('保留当前名称')
    await wrapper.get('[data-testid="sql-move-up-total_amt"]').trigger('click')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="legacy-sql-limit"]').text()).toContain('暂时无法转换')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    await flushPromises()
    expect(prepareDraft).toHaveBeenLastCalledWith({ sql, compareLimit: 12, resultKeyColumns: ['currency'], resultColumns: columns })
    expect(analyze).toHaveBeenLastCalledWith(preparedSql)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(preparedSql)
    expect(wrapper.find('[data-testid="legacy-sql-limit"]').exists()).toBe(false)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 21, version: 8, displayName: '保留当前名称', sql: preparedSql,
      fieldNames: ['total_amt', 'currency'], resultKeyColumns: ['currency'], compareLimit: null })
  })

  it('requires an explicit current-range choice before replacing an unconvertible legacy limit', async () => {
    const initial = { ...existingConfigurations[0], compareLimit: 0, pendingLegacyLimit: 0,
      customSql: { ...analysis }, comparisonKey: primary }
    const prepareDraft = vi.fn()
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, prepareDraft } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="use-current-sql-range"]').trigger('click')
    expect(prepareDraft).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ sql, compareLimit: null })
  })

  it('does not apply a delayed range conversion after the SQL draft changes', async () => {
    let resolvePrepare
    const prepareDraft = vi.fn(() => new Promise(resolve => { resolvePrepare = resolve }))
    const initial = { ...existingConfigurations[0], compareLimit: 12, pendingLegacyLimit: 12, customSql: { ...analysis }, comparisonKey: primary }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, prepareDraft } })
    await parse(wrapper)
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql + ' ')
    resolvePrepare({ sql: sql + ' LIMIT 12', sourceTableName: 'acct' })
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql + ' ')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.find('[data-testid="legacy-sql-limit"]').exists()).toBe(true)
  })

  it('preserves the chosen overwrite target and a 409 reselection requirement during range preparation', async () => {
    let resolvePrepare
    const preparedSql = `${sql} ORDER BY currency LIMIT 12`
    const prepareDraft = vi.fn(() => new Promise(resolve => { resolvePrepare = resolve }))
    const initial = { ...existingConfigurations[0], compareLimit: 12, customSql: { ...analysis }, comparisonKey: primary }
    analyze.mockResolvedValueOnce(analysis).mockResolvedValueOnce({ ...analysis, sql: preparedSql })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, prepareDraft,
      loadConfigurations: vi.fn(async () => existingConfigurations) } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.disabled).toBe(true)
    await wrapper.setProps({ saveError: { status: 409, message: '版本已变化' } })
    resolvePrepare({ sql: preparedSql, sourceTableName: 'acct' })
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('.selection-message').text()).toContain('重新选择')
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 22, version: 9, sql: preparedSql, compareLimit: null })
  })

  it('ignores a pending legacy conversion after closing the editor', async () => {
    let resolvePrepare
    const prepareDraft = vi.fn(() => new Promise(resolve => { resolvePrepare = resolve }))
    const initial = { ...existingConfigurations[0], compareLimit: 12, customSql: { ...analysis }, comparisonKey: primary }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, prepareDraft } })
    await parse(wrapper)
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    await wrapper.get('[data-testid="close-custom-sql"]').trigger('click')
    resolvePrepare({ sql: `${sql} LIMIT 12`, sourceTableName: 'acct' })
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(wrapper.emitted('save')).toBeUndefined()
  })

  it('opens an unpersisted conversion as a new registration and requires fresh SQL analysis', async () => {
    const initial = { sourceTableName: 'acct', fields: columns, configurationName: '当前草稿',
      customSqlDraft: { sql, sourceTableName: 'acct' }, metadataValidation: { status: 'VALID' }, sampleLimit: -1, partitionNum: 16 }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    expect(wrapper.get('h3').text()).toBe('自定义 SQL 登记')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.value).toBe('LIMITED')
    expect(wrapper.get('[data-testid="custom-sql-sample"]').element.value).toBe('100')
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.value).toBe('1')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toEqual({ displayName: '当前草稿', createAdditionalConfiguration: true, sourceTableName: 'acct', sql,
      fieldNames: ['currency', 'total_amt'], resultKeyColumns: ['currency'], compareLimit: null, maxPartitionNum: 64 })
  })

  it('restores the explicitly selected ordinary unique index even when a primary key has the same columns', async () => {
    const selected = { ...primary, indexName: 'currency_uq', indexType: 'UNIQUE_INDEX' }
    const initial = { id: 2, version: 7, customSqlDraft: { sql, sourceTableName: 'acct' },
      fields: [...columns].reverse(), comparisonKey: selected }
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary, selected] })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('currency_uq')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 2, version: 7, fieldNames: ['total_amt', 'currency'] })
  })

  it('requires a new selection when the converted ordinary key no longer exists', async () => {
    const initial = { id: 2, version: 7, customSqlDraft: { sql, sourceTableName: 'acct' }, fields: columns,
      comparisonKey: { ...primary, indexName: 'removed_uq', indexType: 'UNIQUE_INDEX' } }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-source-index"]').setValue(primary.indexName)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it.each([
    { origin: 'saved', identity: { id: 2, version: 7 }, createAdditionalConfiguration: false },
    { origin: 'unsaved', identity: { id: null, version: null }, createAdditionalConfiguration: false },
    { origin: 'copied', identity: { id: 2, version: 7 }, createAdditionalConfiguration: true },
  ])('keeps the ordinary key when WHERE is added before first analysis ($origin)', async ({ identity, createAdditionalConfiguration }) => {
    const initial = { ...identity, fields: columns, comparisonKey: alternate,
      customSqlDraft: { sql: draftSql, sourceTableName: 'acct' } }
    analyze.mockResolvedValue({ ...analysis, sql: filteredDraftSql, keyOptions: [primary, alternate] })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, createAdditionalConfiguration } })

    await wrapper.get('[data-testid="custom-sql-text"]').setValue(filteredDraftSql)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe(alternate.indexName)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ sql: filteredDraftSql, resultKeyColumns: ['total_amt', 'currency'] })
  })

  it('keeps a newly selected key when editing WHERE after analysis of a conversion', async () => {
    const initial = { id: 2, version: 7, fields: columns, comparisonKey: primary,
      customSqlDraft: { sql: draftSql, sourceTableName: 'acct' } }
    analyze.mockResolvedValueOnce({ ...analysis, sql: draftSql, keyOptions: [primary, alternate] })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="sql-source-index"]').setValue(alternate.indexName)

    analyze.mockResolvedValueOnce({ ...analysis, sql: filteredDraftSql, keyOptions: [primary, alternate] })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(filteredDraftSql)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe(alternate.indexName)
  })

  it('requires a new key when the projection removes a column from the selected conversion key', async () => {
    const initial = { id: 2, version: 7, fields: columns, comparisonKey: alternate,
      customSqlDraft: { sql: draftSql, sourceTableName: 'acct' } }
    analyze.mockResolvedValueOnce({ ...analysis, sql: draftSql, keyOptions: [primary, alternate] })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()

    const reducedSql = 'SELECT currency\nFROM acct'
    analyze.mockResolvedValueOnce({ ...analysis, sql: reducedSql, resultColumns: [columns[0]] })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(reducedSql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
    expect(wrapper.get('.validation-message').text()).toContain('请选择来源比对键')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-source-index"]').setValue(primary.indexName)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('copies a SQL configuration into a new named registration without its original identity', async () => {
    const preparedSql = `${sql} ORDER BY currency LIMIT 22`
    const initial = { id: 11, version: 4, tableName: 'acct_1', sourceTableName: 'acct', configurationName: '汇总一',
      sampleLimit: -1, partitionNum: 8, maxPartitionNum: 128, compareLimit: 22,
      customSql: { sql, sourceTableName: 'acct', resultColumns: columns },
      fields: [{ columnName: 'currency' }, { columnName: 'total_amt' }], comparisonKey: { columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial,
      prepareDraft: vi.fn(async () => ({ sql: preparedSql, sourceTableName: 'acct' })),
      analyzeSql: analyze, createAdditionalConfiguration: true, canConfigurePartitions: true } })
    await parse(wrapper)
    analyze.mockResolvedValueOnce({ ...analysis, sql: preparedSql })
    await wrapper.get('[data-testid="restore-legacy-sql-limit"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-name"]').attributes('maxlength')).toBe('200')
    await wrapper.get('[data-testid="custom-sql-name"]').setValue('汇总二')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    const payload = wrapper.emitted('save').at(-1)[0]
    expect(payload).toMatchObject({ sourceTableName: 'acct', displayName: '汇总二', createAdditionalConfiguration: true, sql: preparedSql,
      fieldNames: ['currency', 'total_amt'], resultKeyColumns: ['currency'], sampleLimit: -1, partitionNum: 8, maxPartitionNum: 128, compareLimit: null })
    expect(payload).not.toHaveProperty('id')
    expect(payload).not.toHaveProperty('version')
  })

  it.each([[primary, alternate], [alternate, primary]])('requires a choice among complete keys before saving (%j)', async (...options) => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: options })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    const picker = wrapper.get('[data-testid="sql-source-index"]')
    expect(picker.text()).toContain('acct_pk')
    expect(picker.text()).toContain('acct_uq')
    expect(picker.text()).toContain('total_amt, currency')
    expect(picker.element.value).toBe('')
    expect(saveButton(wrapper).element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="sql-key-currency"]').element.checked).toBe(false)
    await wrapper.get('[data-testid="sql-select-total_amt"]').setValue(false)
    await picker.setValue(alternate.indexName)
    expect(wrapper.get('[data-testid="sql-select-total_amt"]').element.checked).toBe(true)
    expect(wrapper.get('[data-testid="sql-key-total_amt"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].resultKeyColumns).toEqual(alternate.columnNames)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('acct_uq')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql + ' ')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
    await wrapper.get('[data-testid="sql-source-index"]').setValue(primary.indexName)
    expect(saveButton(wrapper).element.disabled).toBe(false)
  })

  it.each([
    [{ indexType: 'INDEX', indexName: 'ordinary_idx', columnNames: ['currency'] }],
    [{ indexType: 'UNIQUE_INDEX', indexName: 'incomplete_uq', columnNames: ['currency', 'missing_column'] }],
  ])('blocks save when only an ordinary index or an incomplete unique index is returned (%j)', async option => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [option] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-source-index"]').find(`option[value="${option.indexName}"]`).exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('.validation-message').text()).toContain('完整主键或唯一索引')
  })

  it('excludes ordinary indexes while retaining a usable unique index', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [
      { indexType: 'INDEX', indexName: 'ordinary_idx', columnNames: ['currency'] }, alternate,
    ] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    const picker = wrapper.get('[data-testid="sql-source-index"]')
    expect(picker.text()).not.toContain('ordinary_idx')
    expect(picker.element.value).toBe('acct_uq')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].resultKeyColumns).toEqual(['total_amt', 'currency'])
  })

  it('requires an explicit selection when multiple unique indexes match without a primary key', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [
      { indexType: 'UNIQUE_INDEX', indexName: 'currency_uq', columnNames: ['currency'] }, alternate,
    ] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-source-index"]').setValue('currency_uq')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('preserves a previously saved valid unique key when opening an existing configuration', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary, alternate] })
    const initial = { customSql: analysis, fields: columns, comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['total_amt', 'currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('acct_uq')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('acct_uq')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].resultKeyColumns).toEqual(['total_amt', 'currency'])
  })

  it('keeps a selected unique key when SQL analysis fails and is retried without changing SQL', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary, alternate] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-source-index"]').setValue('acct_uq')
    analyze.mockRejectedValueOnce(new Error('metadata unavailable'))
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('acct_uq')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].resultKeyColumns).toEqual(['total_amt', 'currency'])
  })

  it('keeps an invalidated selected unique key blocked across repeated analysis until a new key is chosen', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary, alternate] })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-source-index"]').setValue('acct_uq')
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary] })
    for (let attempt = 0; attempt < 2; attempt++) {
      await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
      await flushPromises()
      expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
      expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    }
    await wrapper.get('[data-testid="sql-source-index"]').setValue('acct_pk')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('requires selecting a new key when the saved result key no longer matches any complete index', async () => {
    analyze.mockResolvedValue({ ...analysis, keyOptions: [primary, alternate] })
    const initial = { customSql: analysis, fields: columns, comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['total_amt'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe('')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-source-index"]').setValue('acct_pk')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it.each([[[], '完整'], [undefined, '服务版本']])('keeps analyzed fields but blocks save without current index options', async (keyOptions, message) => {
    analyze.mockResolvedValue({ ...analysis, keyOptions })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-select-currency"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('.validation-message').text()).toContain(message)
  })

  it('resolves saved keys after fresh analysis and prefers the primary key when equivalent indexes match', async () => {
    const initial = { customSql: analysis, fields: [{ columnName: 'currency' }], comparisonKey: { columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    analyze.mockResolvedValueOnce({ ...analysis, keyOptions: [alternate, primary] })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe(primary.indexName)
    const duplicate = { ...primary, indexName: 'also_currency', indexType: 'UNIQUE_INDEX' }
    analyze.mockResolvedValueOnce({ ...analysis, keyOptions: [primary, duplicate] })
    await parse(wrapper)
    const picker = wrapper.get('[data-testid="sql-source-index"]')
    expect(picker.element.value).toBe(primary.indexName)
    expect(picker.text()).toContain('also_currency')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    await picker.setValue(duplicate.indexName)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    analyze.mockResolvedValueOnce({ ...analysis, keyOptions: [] })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-key-currency"]').element.checked).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
  })

  it('defaults to a new configuration after parsing and displays every same-table SQL', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    expect(wrapper.find('[data-testid="sql-save-options"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="custom-sql-additional"]').exists()).toBe(false)
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.checked).toBe(true)
    expect(wrapper.get('[data-testid="sql-configuration-21"]').text()).toContain('SELECT currency, total_amt')
    expect(wrapper.get('[data-testid="sql-configuration-22"]').text()).toContain("WHERE enabled = '1'")
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ displayName: '默认配置', createAdditionalConfiguration: true })
    expect(wrapper.emitted('save').at(-1)[0]).not.toHaveProperty('id')
  })

  it('overwrites one selected target in place without replacing the SQL, ordered fields or name draft', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations), canConfigurePartitions: true } })
    await parse(wrapper)
    await wrapper.get('[data-testid="custom-sql-name"]').setValue('当前新草稿')
    await wrapper.get('[data-testid="sql-move-up-total_amt"]').trigger('click')
    await wrapper.get('[data-testid="custom-sql-sample"]').setValue('27')
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    expect(wrapper.get('[data-testid="sql-save-target-21"]').element.checked).toBe(false)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(wrapper.get('[data-testid="custom-sql-name"]').element.value).toBe('当前新草稿')
    expect(wrapper.get('[data-testid="save-custom-sql"]').text()).toContain('acct_1')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 22, version: 9, sql,
      displayName: '当前新草稿', fieldNames: ['total_amt', 'currency'], sampleLimit: 27 })
    expect(wrapper.emitted('save').at(-1)[0]).not.toHaveProperty('createAdditionalConfiguration')
  })

  it('shows protected parameters from each overwrite target and actual creation defaults when adding', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    expect(wrapper.get('[data-testid="custom-sql-sample"]').element.value).toBe('0')
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.value).toBe('12')
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.value).toBe('ALL')
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.value).toBe('16')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).not.toHaveProperty('sampleLimit')
    expect(wrapper.emitted('save').at(-1)[0]).not.toHaveProperty('partitionNum')
    await wrapper.get('[data-testid="sql-save-target-new"]').setValue()
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.value).toBe('LIMITED')
    expect(wrapper.get('[data-testid="custom-sql-sample"]').element.value).toBe('100')
    expect(wrapper.get('[data-testid="custom-sql-partition"]').element.value).toBe('1')
  })

  it('uses the queried target version for explicit editing and blocks a missing active original target', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      initialRegistration: { ...existingConfigurations[1], version: 3 },
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-save-target-22"]').element.checked).toBe(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 22, version: 9 })

    const missing = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      initialRegistration: existingConfigurations[1], loadConfigurations: vi.fn().mockResolvedValue([]) } })
    await parse(missing)
    expect(missing.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(missing.text()).toContain('重新选择')
    await missing.get('[data-testid="sql-save-target-new"]').setValue()
    expect(missing.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('retains an explicit deleted original as a separate reregistration target', async () => {
    const initial = { ...existingConfigurations[1], deleted: true, fields: [], version: 12 }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-save-target-22"]').element.checked).toBe(true)
    expect(wrapper.get('[data-testid="sql-configuration-22"]').text()).toContain('重新登记')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 22, version: 12 })
  })

  it('rejects an explicitly deleted original from a different known schema', async () => {
    const initial = { ...existingConfigurations[1], schemaName: 'old_base', deleted: true, version: 12 }
    analyze.mockResolvedValue({ ...analysis, schemaName: 'current_base' })
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.find('[data-testid="sql-configuration-22"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.text()).toContain('目标已不可用')
    await wrapper.get('[data-testid="sql-save-target-new"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it.each([false, true])('requires a fresh explicit choice when another operator has restored the deleted original (after conflict: %s)', async afterConflict => {
    const initial = { ...existingConfigurations[1], id: 11, version: 4, deleted: true, fields: [] }
    const restored = { ...existingConfigurations[1], id: 11, version: 5, deleted: false }
    const loadConfigurations = vi.fn().mockResolvedValue([restored])
    if (afterConflict) loadConfigurations.mockResolvedValueOnce([])
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze, loadConfigurations } })
    await parse(wrapper)
    if (afterConflict) {
      await wrapper.setProps({ saveError: { status: 409, message: '配置版本已变化' } })
      await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
      await flushPromises()
    }
    expect(wrapper.findAll('[data-testid="sql-configuration-11"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="sql-save-target-11"]').element.checked).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.text()).toContain('已变化')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    await wrapper.get('[data-testid="sql-save-target-11"]').setValue()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 11, version: 5, sql })
  })

  it('disables saving while candidates load and supports retry without losing the analyzed draft', async () => {
    let finish
    const loadConfigurations = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
      .mockRejectedValueOnce(new Error('配置查询失败')).mockResolvedValueOnce(existingConfigurations)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadConfigurations } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    finish(existingConfigurations)
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="sql-configurations-error"]').text()).toContain('配置查询失败')
    await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
  })

  it('discards a candidate response arriving after the SQL draft changes', async () => {
    let finish
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockImplementation(() => new Promise(resolve => { finish = resolve })) } })
    await parse(wrapper)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('SELECT id FROM other_table')
    finish(existingConfigurations)
    await flushPromises()
    expect(wrapper.find('[data-testid="sql-save-options"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
  })

  it('keeps the draft after a 409 and requires a refreshed explicit save choice', async () => {
    const loadConfigurations = vi.fn().mockResolvedValue(existingConfigurations)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadConfigurations } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    await wrapper.setProps({ saveError: { status: 409, message: '配置已变化' } })
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    expect(wrapper.find('[data-testid="open-existing-custom-sql"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-save-target-22"]').element.checked).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('keeps a broken ordinary preview selectable while loading shared metadata only once', async () => {
    const bad = { ...existingConfigurations[0], whereConditionConfigured: true, whereCondition: null }
    const good = { ...existingConfigurations[0], id: 23, comparisonCode: 'acct_2', fields: [{ columnName: 'currency' }],
      whereConditionConfigured: true, whereCondition: { connector: 'AND', groups: [{ connector: 'AND', conditions: [{ columnName: 'currency', operator: 'EQ', values: ['CNY'] }] }] } }
    const loadColumns = vi.fn().mockResolvedValue(columns)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadColumns,
      loadConfigurations: vi.fn().mockResolvedValue([bad, good]) } })
    await parse(wrapper)
    expect(loadColumns).toHaveBeenCalledExactlyOnceWith('acct')
    expect(wrapper.get('[data-testid="sql-configuration-21"]').text()).toContain('无法')
    expect(wrapper.get('[data-testid="sql-configuration-23"]').text()).toContain("where currency = 'CNY'")
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('copies the full SQL preview and expands long queries without mutating the SQL draft', async () => {
    const longSql = `SELECT currency, total_amt FROM acct\n${Array.from({ length: 10 }, (_, i) => `-- row ${i}`).join('\n')}`
    copyText.mockResolvedValue(true)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue([{ ...existingConfigurations[1], customSql: { sql: longSql, sourceTableName: 'acct' } }]) } })
    await parse(wrapper)
    await wrapper.get('[data-testid="expand-sql-22"]').trigger('click')
    expect(wrapper.get('[data-testid="sql-preview-22"]').text()).toContain('-- row 9')
    await wrapper.get('[data-testid="copy-sql-22"]').trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenCalledWith(longSql)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
  })
  it('rejects malformed candidate responses and never treats them as an empty complete list', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue({ items: [] }) } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-configurations-error"]').text()).toContain('响应格式')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.disabled).toBe(true)
  })

  it('excludes deleted, other physical tables and other schemas without guessing from fixed codes', async () => {
    analyze.mockResolvedValue({ ...analysis, schemaName: 'base_schema' })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadConfigurations: vi.fn().mockResolvedValue([
      { ...existingConfigurations[0], schemaName: 'base_schema' },
      { ...existingConfigurations[1], schemaName: 'base_schema' },
      { ...existingConfigurations[1], id: 23, schemaName: 'other_schema' },
      { ...existingConfigurations[1], id: 24, sourceTableName: 'acct_1', schemaName: 'base_schema' },
      { ...existingConfigurations[1], id: 25, deleted: true },
    ]) } })
    await parse(wrapper)
    expect(wrapper.find('[data-testid="sql-configuration-21"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="sql-configuration-22"]').exists()).toBe(true)
    for (const id of [23, 24, 25]) expect(wrapper.find(`[data-testid="sql-configuration-${id}"]`).exists()).toBe(false)
  })

  it('matches schema names using the backend normalized case while retaining the original edit target', async () => {
    analyze.mockResolvedValue({ ...analysis, schemaName: ' CCBS_BASE ' })
    const initial = { ...existingConfigurations[1], schemaName: 'ccbs_base' }
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: initial, analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue([
        initial,
        { ...existingConfigurations[0], schemaName: 'ccbs_base' },
        { ...existingConfigurations[1], id: 23, schemaName: 'another_base' },
      ]) } })
    await parse(wrapper)
    expect(wrapper.find('[data-testid="sql-configuration-21"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="sql-save-target-22"]').element.checked).toBe(true)
    expect(wrapper.find('[data-testid="sql-configuration-23"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ id: 22, version: 9 })
  })

  it('requires the conflict list refresh before a new or overwrite choice can be made', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    await parse(wrapper)
    await wrapper.setProps({ saveError: { status: 409, message: '目标已变化' } })
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="reload-sql-configurations"]').element.disabled).toBe(false)
    await wrapper.get('[data-testid="reload-sql-configurations"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.checked).toBe(false)
    await wrapper.get('[data-testid="sql-save-target-new"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('returns a new-entry draft to default add mode after SQL changes instead of reusing a former manual overwrite', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-save-target-22"]').setValue()
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(`${sql} `)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-save-target-new"]').element.checked).toBe(true)
  })

  it('validates all ordinary projections once and preserves invalid historical SQL beside its missing-field warning', async () => {
    const bad = { ...existingConfigurations[0], fields: [{ columnName: 'currency' }, { columnName: 'removed_amount' }] }
    const good = { ...existingConfigurations[0], id: 23, comparisonCode: 'acct_2' }
    const loadColumns = vi.fn().mockResolvedValue(columns)
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, loadColumns,
      loadConfigurations: vi.fn().mockResolvedValue([bad, good, existingConfigurations[1]]) } })
    await parse(wrapper)
    expect(loadColumns).toHaveBeenCalledExactlyOnceWith('acct')
    expect(wrapper.get('[data-testid="sql-configuration-21"]').text()).toContain('来源表中不存在')
    expect(wrapper.get('[data-testid="sql-preview-21"]').text()).toContain('SELECT currency, removed_amount')
    expect(wrapper.get('[data-testid="sql-preview-23"]').text()).toContain('SELECT currency, total_amt')
    expect(wrapper.get('[data-testid="sql-preview-22"]').text()).toContain('WHERE enabled')
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('reports unavailable metadata for unfiltered TABLE previews while retaining their historical SQL and repair target', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadColumns: vi.fn().mockRejectedValue(new Error('母库字段暂不可用')),
      loadConfigurations: vi.fn().mockResolvedValue(existingConfigurations) } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-configuration-21"]').text()).toContain('母库字段暂不可用')
    expect(wrapper.get('[data-testid="sql-preview-21"]').text()).toContain('SELECT currency, total_amt')
    expect(wrapper.get('[data-testid="sql-preview-22"]').text()).toContain('WHERE enabled')
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('keeps SQL targets available when shared ordinary preview metadata cannot be loaded', async () => {
    const ordinary = { ...existingConfigurations[0], whereConditionConfigured: true }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze,
      loadConfigurations: vi.fn().mockResolvedValue([ordinary, existingConfigurations[1]]),
      loadColumns: vi.fn().mockRejectedValue(new Error('字段元数据暂不可用')) } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="sql-configuration-21"]').text()).toContain('字段元数据暂不可用')
    expect(wrapper.get('[data-testid="sql-configuration-22"]').text()).toContain('WHERE enabled')
    await wrapper.get('[data-testid="sql-save-target-21"]').setValue()
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  beforeEach(() => { analyze.mockReset(); analyze.mockResolvedValue(analysis) })

  it('analyzes SQL, shows read-only source metadata and saves ordered fields with selected result keys', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="custom-sql-name"]').element.value).toBe('默认配置')
    await parse(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('acct')
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('账户表')
    expect(wrapper.text()).toContain('存款组')
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('DECIMAL')
    expect(wrapper.get('[data-testid="sql-select-currency"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="sql-move-up-total_amt"]').trigger('click')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save')[0][0]).toEqual({ displayName: '默认配置', createAdditionalConfiguration: true, sourceTableName: 'acct', sql, fieldNames: ['total_amt', 'currency'], resultKeyColumns: ['currency'], compareLimit: null, maxPartitionNum: 64 })
  })

  it('invalidates parsed fields when SQL changes and ignores stale analysis responses', async () => {
    let finishAnalysis
    analyze.mockImplementationOnce(() => new Promise(resolve => { finishAnalysis = resolve }))
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('select id from acct')
    finishAnalysis(analysis)
    await flushPromises()
    expect(wrapper.find('[data-testid="sql-select-currency"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="sql-source-index"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(sql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(`${sql} having sum(amount) > 0`)
    expect(wrapper.find('[data-testid="sql-select-currency"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="sql-source-index"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
  })

  it('retains invalid SQL on analysis failure and obtains table metadata after retry', async () => {
    analyze.mockRejectedValueOnce(new Error('结果字段未覆盖来源表的完整主键或唯一索引，请修改 SQL'))
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-error"]').text()).toContain('请修改 SQL')
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.value).toBe(sql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('账户表')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('locks the saved source and keeps the optimistic version when editing', async () => {
    const initial = { id: 11, version: 4, tableName: 'sql_one', tableComment: '汇总', customSql: { sql, sourceTableName: 'acct', resultColumns: columns },
      fields: [{ columnName: 'currency' }, { columnName: 'total_amt' }], comparisonKey: { indexType: 'RESULT_KEY', columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ id: 11, version: 4, sourceTableName: 'acct' })
    analyze.mockResolvedValueOnce({ ...analysis, sourceTableName: 'other_table' })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('select currency from other_table')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-error"]').text()).toContain('登记表')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
  })

  it('allows tables without a database comment and keeps the comment read-only', async () => {
    analyze.mockResolvedValue({ ...analysis, sourceTableComment: '' })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('-')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('clears the old registration comment when analysis returns a null database comment', async () => {
    analyze.mockResolvedValue({ ...analysis, sourceTableComment: null })
    const initial = { id: 18, version: 6, tableName: 'acct', tableComment: '旧账户表',
      fields: [{ columnName: 'currency' }], comparisonKey: { indexType: 'PRIMARY_KEY', columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('旧账户表')
    await parse(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-table-comment"]').text()).toBe('-')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(false)
  })

  it('locks an existing ordinary registration to its table when configuring custom SQL', async () => {
    const initial = { id: 18, version: 6, tableName: 'acct', tableComment: '账户表',
      fields: [{ columnName: 'currency' }], comparisonKey: { indexType: 'PRIMARY_KEY', columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial } })
    expect(wrapper.get('[data-testid="custom-sql-table-name"]').text()).toBe('acct')
    await parse(wrapper)
    await wrapper.get('[data-testid="sql-select-total_amt"]').setValue(true)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save')[0][0]).toEqual({ displayName: '默认配置', id: 18, version: 6, sourceTableName: 'acct', sql,
      fieldNames: ['currency', 'total_amt'], resultKeyColumns: ['currency'], compareLimit: null, maxPartitionNum: 64 })
    analyze.mockResolvedValue({ ...analysis, sourceTableName: 'another_table' })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue('select currency from another_table')
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="custom-sql-error"]').text()).toContain('acct')
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
  })

  it('requires a selected key and keeps permission-controlled settings with SQL LIMIT', async () => {
    const limitedSql = `${sql} ORDER BY currency LIMIT 25`
    analyze.mockResolvedValue({ ...analysis, sql: limitedSql })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, canConfigurePartitions: true } })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(limitedSql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="sql-source-index"]').element.value).toBe(primary.indexName)
    expect(wrapper.get('[data-testid="sql-key-currency"]').element.disabled).toBe(true)
    await wrapper.get('[data-testid="custom-sql-sample"]').setValue('0')
    await wrapper.get('[data-testid="custom-sql-partition"]').setValue('2')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save')[0][0]).toMatchObject({ sql: limitedSql, compareLimit: null, sampleLimit: 0, partitionNum: 2 })
  })

  it('blocks edits and duplicate saves while persistence is pending', async () => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze } })
    await parse(wrapper)
    await wrapper.setProps({ saving: true })
    expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="custom-sql-text"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="close-custom-sql"]').element.disabled).toBe(true)
    expect(wrapper.get('[data-testid="custom-sql-max-partition"]').element.disabled).toBe(true)
  })

  it('saves all custom SQL differences while preserving the source result limit and quantity draft', async () => {
    const limitedSql = `${sql} ORDER BY currency LIMIT 25`
    analyze.mockResolvedValue({ ...analysis, sql: limitedSql })
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, canConfigurePartitions: true } })
    await wrapper.get('[data-testid="custom-sql-text"]').setValue(limitedSql)
    await wrapper.get('[data-testid="analyze-custom-sql"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="custom-sql-sample"]').setValue('900')
    await wrapper.get('[data-testid="custom-sql-sample-mode"]').setValue('ALL')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0]).toMatchObject({ sql: limitedSql, sampleLimit: -1, compareLimit: null })
    await wrapper.get('[data-testid="custom-sql-sample-mode"]').setValue('LIMITED')
    expect(wrapper.get('[data-testid="custom-sql-sample"]').element.value).toBe('900')
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    expect(wrapper.emitted('save').at(-1)[0].sampleLimit).toBe(900)
  })

  it.each([false, true])('loads full custom SQL settings and enforces permission (%s)', async allowed => {
    const initial = { id: 11, version: 4, tableName: 'acct', sampleLimit: -1,
      customSql: { sql, sourceTableName: 'acct', resultColumns: columns },
      fields: [{ columnName: 'currency' }], comparisonKey: { columnNames: ['currency'] } }
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, initialRegistration: initial, canConfigurePartitions: allowed } })
    await parse(wrapper)
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.value).toBe('ALL')
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.disabled).toBe(!allowed)
    await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
    if (allowed) expect(wrapper.emitted('save').at(-1)[0].sampleLimit).toBe(-1)
    else expect(wrapper.emitted('save').at(-1)[0]).not.toHaveProperty('sampleLimit')
    await wrapper.setProps({ saving: true })
    expect(wrapper.get('[data-testid="custom-sql-sample-mode"]').element.disabled).toBe(true)
  })

  it.each([false, true])('allows maximum partitions without elevated sample permission (%s)', async allowed => {
    const wrapper = mount(CustomSqlEditor, { props: { analyzeSql: analyze, canConfigurePartitions: allowed } })
    await parse(wrapper)
    const input = wrapper.get('[data-testid="custom-sql-max-partition"]')
    expect(input.element.value).toBe('64')
    expect(input.element.disabled).toBe(false)
    for (const value of ['100', '1', '256']) {
      await input.setValue(value)
      await wrapper.get('[data-testid="save-custom-sql"]').trigger('click')
      expect(wrapper.emitted('save').at(-1)[0].maxPartitionNum).toBe(Number(value))
    }
    if (!allowed) expect(wrapper.emitted('save')[0][0]).not.toHaveProperty('partitionNum')
    for (const value of ['', '0', '257', '1.5']) {
      await input.setValue(value)
      expect(wrapper.get('[data-testid="save-custom-sql"]').element.disabled).toBe(true)
      expect(wrapper.get('.validation-message').text()).toContain('最大hash分区数')
    }
  })

  it.each([100, undefined, null])('restores maximum partitions while editing (%s)', value => {
    const wrapper = mount(CustomSqlEditor, { props: { initialRegistration: { maxPartitionNum: value } } })
    expect(wrapper.get('[data-testid="custom-sql-max-partition"]').element.value).toBe(value === 100 ? '100' : '64')
  })
})
