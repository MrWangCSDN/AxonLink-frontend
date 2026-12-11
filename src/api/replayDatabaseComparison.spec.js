import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./index.js', () => ({ request: vi.fn(), download: vi.fn() }))

import { download, request } from './index.js'
import * as comparisonApi from './replayDatabaseComparison.js'
import {
  createRegistration,
  deleteRegistration,
  generateVersion,
  generateVersionConfigScript,
  importInitialExcel,
  loadAuditDetails,
  loadBaseColumns,
  loadBaseKeys,
  loadHeaderFilterOptions,
  loadRegistration,
  loadRegistrationAudits,
  loadOptions,
  loadLatestVersion,
  loadVersions,
  loadVersionHeaderFilterOptions,
  loadVersionConfigScriptStatus,
  reregisterRegistration,
  searchAudits,
  searchGroupedAudits,
  searchBaseTables,
  searchTechnologyOwners,
  searchRegistrations,
  searchVersionSnapshot,
  downloadVersionConfigScript,
  synchronizePrimaryKeys,
  updateRegistration,
} from './replayDatabaseComparison.js'

describe('replayDatabaseComparison api', () => {
  beforeEach(() => {
    request.mockReset()
    download.mockReset()
    global.fetch = vi.fn()
  })

  it('uploads a BD backfill script through the authenticated form-data request', async () => {
    const file = new File(['-- BD TSS BACKFILL V1'], 'tss.sql')
    await comparisonApi.backfillBdConfigurations(file)
    const [url, options] = request.mock.calls[0]
    expect(url).toBe('/ai/parallel-replay/database-comparison-fields/bd-backfill')
    expect(options.method).toBe('POST')
    expect(options.body.get('file')).toBe(file)
  })

  it('manages named configurations through independent routes and downloads a fixed revision', async () => {
    for (const name of ['listScriptConfigurations', 'getScriptConfiguration', 'createScriptConfiguration', 'updateScriptConfiguration', 'importScriptConfigurationTables', 'downloadScriptConfiguration']) {
      expect(comparisonApi[name], name).toBeTypeOf('function')
    }
    const body = { name: '平台全量', revision: 3, globalIgnoredFields: ['updated_at'], tables: [] }
    await comparisonApi.listScriptConfigurations()
    await comparisonApi.getScriptConfiguration('id/1')
    await comparisonApi.createScriptConfiguration(body)
    await comparisonApi.updateScriptConfiguration('id/1', body)
    const file = new File(['tables'], 'tables.xlsx')
    await comparisonApi.importScriptConfigurationTables(file)
    const prefix = '/ai/parallel-replay/database-comparison-fields/script-configs'
    expect(request.mock.calls.slice(0, 4)).toEqual([
      [prefix], [`${prefix}/id%2F1`],
      [prefix, { method: 'POST', body: JSON.stringify(body) }],
      [`${prefix}/id%2F1`, { method: 'PUT', body: JSON.stringify(body) }],
    ])
    const [url, options] = request.mock.calls[4]
    expect(url).toBe(`${prefix}/import-tables`)
    expect(options.method).toBe('POST')
    expect(options.body).toBeInstanceOf(FormData)
    expect(options.body.get('file')).toBe(file)
    expect(options.headers).toBeUndefined()
    await comparisonApi.downloadScriptConfiguration('id/1', 3)
    expect(download).toHaveBeenCalledWith(`${prefix}/id%2F1/download?revision=3`, expect.stringMatching(/\.sql$/))
  })

  it('sends script source credentials and revision in the preview request bodies', async () => {
    const connection = { mode: 'CUSTOM', host: 'migration.example.test', port: 5432, database: 'migration', schema: 'staging', username: 'reader', password: '  example  ' }
    const context = { connection, configurationId: 12, revision: 3 }
    const file = new File(['tables'], 'tables.xlsx')
    const prefix = '/ai/parallel-replay/database-comparison-fields/script-configs'
    await comparisonApi.importScriptConfigurationTables(file, context)
    const [url, options] = request.mock.calls[0]
    expect(url).toBe(`${prefix}/import-tables`)
    expect(options.body.get('file')).toBe(file)
    expect(options.body.get('connection')).toBe(JSON.stringify(connection))
    expect(options.body.get('configurationId')).toBe('12')
    expect(options.body.get('revision')).toBe('3')

    const body = { ...context, tables: [{ tableName: 'acct', domainName: '平台组', maxPartitionNum: 64, ignoredFields: [] }] }
    await comparisonApi.previewScriptConfigurationMetadata(body)
    expect(request).toHaveBeenLastCalledWith(`${prefix}/preview-metadata`, { method: 'POST', body: JSON.stringify(body) })
  })

  it('analyzes and saves custom SQL registrations through their dedicated routes', async () => {
    expect(comparisonApi.analyzeCustomSql).toBeTypeOf('function')
    const sql = 'select account_id, sum(amount) as total_amt from account group by account_id'
    const body = { displayName: '账户金额汇总', sourceTableName: 'account', sql,
      fieldNames: ['account_id', 'total_amt'], resultKeyColumns: ['account_id'], version: 3 }
    await comparisonApi.analyzeCustomSql(sql)
    await comparisonApi.createCustomSqlRegistration(body)
    await comparisonApi.updateCustomSqlRegistration(7, body)
    expect(request.mock.calls).toEqual([
      ['/ai/parallel-replay/database-comparison-fields/custom-sql/analyze', { method: 'POST', body: JSON.stringify({ sql }) }],
      ['/ai/parallel-replay/database-comparison-fields/custom-sql', { method: 'POST', body: JSON.stringify(body) }],
      ['/ai/parallel-replay/database-comparison-fields/custom-sql/7', { method: 'PUT', body: JSON.stringify(body) }],
    ])
  })

  it('sends both queries for dual analysis and same-table candidates', async () => {
    const sql = 'select id from source_table'
    const targetSql = 'select id from target_table'
    await comparisonApi.analyzeCustomSql(sql, targetSql)
    await comparisonApi.loadCustomSqlConfigurations(sql, targetSql)
    expect(request.mock.calls).toEqual(['analyze', 'configurations'].map(route => [
      `/ai/parallel-replay/database-comparison-fields/custom-sql/${route}`,
      { method: 'POST', body: JSON.stringify({ sql, targetSql }) },
    ]))
  })

  it('loads every configuration for the analyzed SQL source through the dedicated route', async () => {
    const sql = "select id from acct where status = 'A'"
    expect(comparisonApi.loadCustomSqlConfigurations).toBeTypeOf('function')
    await comparisonApi.loadCustomSqlConfigurations(sql)
    expect(request).toHaveBeenCalledExactlyOnceWith(
      '/ai/parallel-replay/database-comparison-fields/custom-sql/configurations',
      { method: 'POST', body: JSON.stringify({ sql }) },
    )
  })

  it('prepares a legacy SQL range without saving the registration', async () => {
    const body = { sql: 'SELECT id AS "ID" FROM acct ORDER BY id DESC', compareLimit: 50,
      resultKeyColumns: ['id'], resultColumns: [{ columnName: 'id', columnLabel: 'ID' }] }
    expect(comparisonApi.prepareCustomSqlDraft).toBeTypeOf('function')
    await comparisonApi.prepareCustomSqlDraft(body)
    expect(request).toHaveBeenCalledExactlyOnceWith(
      '/ai/parallel-replay/database-comparison-fields/custom-sql/prepare-draft',
      { method: 'POST', body: JSON.stringify(body) },
    )
  })

  it('uses the employee-only technology owner search without changing collaborator lookup', async () => {
    await searchTechnologyOwners('100101', 100);
    expect(request).toHaveBeenCalledWith('/ai/parallel-replay/database-comparison-fields/technology-owners?keyword=100101&limit=50')
  })

  it('loads complete comparison key candidates and preserves the chosen key in every save route', async () => {
    await loadBaseKeys('acct/name')
    const body = { comparisonKeyName: 'acct_uq', fieldNames: ['tenant', 'code'] }
    await createRegistration(body)
    await updateRegistration(7, body)
    await reregisterRegistration(7, body)
    expect(request.mock.calls).toEqual([
      ['/ai/parallel-replay/database-comparison-fields/metadata/tables/acct%2Fname/keys'],
      ['/ai/parallel-replay/database-comparison-fields', { method: 'POST', body: JSON.stringify(body) }],
      ['/ai/parallel-replay/database-comparison-fields/7', { method: 'PUT', body: JSON.stringify(body) }],
      ['/ai/parallel-replay/database-comparison-fields/7/reregister', { method: 'POST', body: JSON.stringify(body) }],
    ])
  })

  it('uses exact JSON API paths and bodies', async () => {
    await searchRegistrations({ page: 0, size: 50, tableKeyword: '', metadataStatuses: ['MISSING_FIELDS'] })
    await loadRegistration(7)
    await loadHeaderFilterOptions({ targetColumn: 'domainName', keyword: '存' })
    await searchBaseTables('账户', 20)
    await loadBaseColumns('KDPA ACCT', 'acct')
    await createRegistration({ tableName: 'acct' })
    await updateRegistration(7, { version: 1 })
    await deleteRegistration(7, { version: 2, reason: '删除' })
    await reregisterRegistration(7, { version: 3, fieldNames: ['acct_no'] })
    await searchAudits({ page: 0, size: 50, tableKeyword: 'kdpa' })
    await searchGroupedAudits({ page: 0, size: 20, tableKeyword: '账户' })
    await loadAuditDetails(99)
    await loadRegistrationAudits(7, 1, 20)
    await loadOptions()
    await synchronizePrimaryKeys()
    await loadLatestVersion()
    await loadVersions(1, 20)
    await searchVersionSnapshot('20260914-142530', { page: 0, size: 50 })
    await loadVersionHeaderFilterOptions('20260914-142530', { targetColumn: 'domainName' })
    await loadVersionConfigScriptStatus('20260914-142530')

    expect(request.mock.calls).toEqual([
      ['/ai/parallel-replay/database-comparison-fields/search', { method: 'POST', body: JSON.stringify({ page: 0, size: 50, tableKeyword: '', metadataStatuses: ['MISSING_FIELDS'] }) }],
      ['/ai/parallel-replay/database-comparison-fields/7'],
      ['/ai/parallel-replay/database-comparison-fields/header-filter-options', { method: 'POST', body: JSON.stringify({ targetColumn: 'domainName', keyword: '存' }) }],
      ['/ai/parallel-replay/database-comparison-fields/metadata/tables?keyword=%E8%B4%A6%E6%88%B7&limit=20'],
      ['/ai/parallel-replay/database-comparison-fields/metadata/tables/KDPA%20ACCT/columns?keyword=acct'],
      ['/ai/parallel-replay/database-comparison-fields', { method: 'POST', body: JSON.stringify({ tableName: 'acct' }) }],
      ['/ai/parallel-replay/database-comparison-fields/7', { method: 'PUT', body: JSON.stringify({ version: 1 }) }],
      ['/ai/parallel-replay/database-comparison-fields/7', { method: 'DELETE', body: JSON.stringify({ version: 2, reason: '删除' }) }],
      ['/ai/parallel-replay/database-comparison-fields/7/reregister', { method: 'POST', body: JSON.stringify({ version: 3, fieldNames: ['acct_no'] }) }],
      ['/ai/parallel-replay/database-comparison-fields/audits/search', { method: 'POST', body: JSON.stringify({ page: 0, size: 50, tableKeyword: 'kdpa' }) }],
      ['/ai/parallel-replay/database-comparison-fields/audits/grouped-search', { method: 'POST', body: JSON.stringify({ page: 0, size: 20, tableKeyword: '账户' }) }],
      ['/ai/parallel-replay/database-comparison-fields/audits/99/details'],
      ['/ai/parallel-replay/database-comparison-fields/7/audits?page=1&size=20'],
      ['/ai/parallel-replay/database-comparison-fields/options'],
      ['/ai/parallel-replay/database-comparison-fields/metadata/primary-keys/sync', { method: 'POST', body: '{}' }],
      ['/ai/parallel-replay/database-comparison-fields/versions/latest'],
      ['/ai/parallel-replay/database-comparison-fields/versions?page=1&size=20'],
      ['/ai/parallel-replay/database-comparison-fields/versions/20260914-142530/search', { method: 'POST', body: JSON.stringify({ page: 0, size: 50 }) }],
      ['/ai/parallel-replay/database-comparison-fields/versions/20260914-142530/header-filter-options', { method: 'POST', body: JSON.stringify({ targetColumn: 'domainName' }) }],
      ['/ai/parallel-replay/database-comparison-fields/versions/20260914-142530/config-script'],
    ])
  })

  it('generates or downloads the selected immutable version script without a token', async () => {
    download.mockResolvedValue({ fileName: 'replay-db-compare-config-20260914-172637.sql' })

    await generateVersionConfigScript('20260914-172637')
    await downloadVersionConfigScript('20260914-172637')

    expect(download.mock.calls).toEqual([
      [
        '/ai/parallel-replay/database-comparison-fields/versions/20260914-172637/config-script?targetVersion=NEW',
        'replay-db-compare-config-20260914-172637-new.sql',
        { method: 'POST' },
      ],
      [
        '/ai/parallel-replay/database-comparison-fields/versions/20260914-172637/config-script/download?targetVersion=NEW',
        'replay-db-compare-config-20260914-172637-new.sql',
      ],
    ])
  })

  it('sends the NEW target and a distinct fallback filename', async () => {
    await generateVersionConfigScript('V1', 'NEW')
    await downloadVersionConfigScript('V1', 'NEW')
    expect(download.mock.calls).toEqual([
      ['/ai/parallel-replay/database-comparison-fields/versions/V1/config-script?targetVersion=NEW', 'replay-db-compare-config-V1-new.sql', { method: 'POST' }],
      ['/ai/parallel-replay/database-comparison-fields/versions/V1/config-script/download?targetVersion=NEW', 'replay-db-compare-config-V1-new.sql'],
    ])
  })

  it('keeps explicit legacy requests distinct from the new backend default', async () => {
    await generateVersionConfigScript('V1', 'LEGACY')
    await downloadVersionConfigScript('V1', 'LEGACY')
    expect(download.mock.calls).toEqual([
      ['/ai/parallel-replay/database-comparison-fields/versions/V1/config-script?targetVersion=LEGACY', 'replay-db-compare-config-V1.sql', { method: 'POST' }],
      ['/ai/parallel-replay/database-comparison-fields/versions/V1/config-script/download?targetVersion=LEGACY', 'replay-db-compare-config-V1.sql'],
    ])
  })

  it.each(['', 'profile:7', 'new', null])('rejects unknown script targets without downloading (%s)', target => {
    expect(() => generateVersionConfigScript('V1', target)).toThrow()
    expect(() => downloadVersionConfigScript('V1', target)).toThrow()
    expect(download).not.toHaveBeenCalled()
  })

  it('generates a version with the trigger token and preserves gate details', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ code: 200, data: { versionNo: '20260914-142530' } }),
    })

    await expect(generateVersion('secret')).resolves.toEqual({ versionNo: '20260914-142530' })
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/ai/parallel-replay/database-comparison-fields/versions/generate',
      { method: 'POST', credentials: 'same-origin', headers: { 'X-DII-Trigger-Token': 'secret' } },
    )

    fetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({
        code: 422,
        message: '1 张表未通过版本生成门禁',
        data: {
          errorCode: 'VERSION_GATE_BLOCKED',
          errors: [{ tableName: 'acct_master', missingFieldNames: ['legacy_id'] }],
        },
      }),
    })

    const error = await generateVersion('secret').catch(cause => cause)
    expect(error.code).toBe('VERSION_GATE_BLOCKED')
    expect(error.data.errors[0].missingFieldNames).toEqual(['legacy_id'])
  })

  it('uploads Excel with browser boundary and trigger token', async () => {
    const file = new File(['test'], 'fields.xlsx')
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 200, data: { success: true } }),
    })

    await importInitialExcel(file, 'secret')

    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/api/ai/parallel-replay/database-comparison-fields/import')
    expect(options.method).toBe('POST')
    expect(options.credentials).toBe('same-origin')
    expect(options.headers).toEqual({ 'X-DII-Trigger-Token': 'secret' })
    expect(options.body).toBeInstanceOf(FormData)
    expect(options.body.get('file')).toBe(file)
  })

  it('preserves complete import validation data on failure', async () => {
    const file = new File(['test'], 'fields.xlsx')
    fetch.mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({
        code: 422,
        message: '初始化导入校验失败，未写入任何数据',
        data: { errors: [{ sheetName: '存款', rowNumber: 2, tableName: 'acct', fieldName: 'bad', reviserInput: '张三', reason: '字段不存在' }] },
      }),
    })

    const error = await importInitialExcel(file, 'secret').catch(cause => cause)

    expect(error.message).toBe('初始化导入校验失败，未写入任何数据')
    expect(error.code).toBe(422)
    expect(error.data.errors[0]).toEqual(expect.objectContaining({
      sheetName: '存款', rowNumber: 2, reviserInput: '张三', reason: '字段不存在',
    }))
  })
})
