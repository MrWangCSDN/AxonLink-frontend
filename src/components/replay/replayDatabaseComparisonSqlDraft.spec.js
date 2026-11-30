import { describe, expect, it } from 'vitest'
import { createCustomSqlDraft } from './replayDatabaseComparisonSqlDraft.js'

const registration = {
  id: 21,
  version: 5,
  tableName: 'acct_1',
  comparisonCode: 'acct_1',
  sourceTableName: 'acct',
  configurationName: '存款账户',
  fields: [{ name: 'id', comparisonOrder: 2 }, { name: 'amount', comparisonOrder: 1 }],
  comparisonKey: { indexName: 'acct_uq', indexType: 'UNIQUE_INDEX', columnNames: ['amount', 'id'] },
  compareLimit: 1000,
  sampleLimit: 0,
  partitionNum: 8,
  maxPartitionNum: 128,
}
const whereCondition = {
  connector: 'OR',
  groups: [
    { connector: 'AND', conditions: [
      { columnName: 'owner_name', operator: 'EQ', values: ["O'Connor"] },
      { columnName: 'ratio', operator: 'BETWEEN', values: ['1.25', '10.8'] },
      { columnName: 'active', operator: 'EQ', values: ['false'] },
    ] },
    { connector: 'OR', conditions: [
      { columnName: 'posting_date', operator: 'IN', values: ['2026-01-01', '2026-11-30'] },
      { columnName: 'updated_at', operator: 'GE', values: ['2026-11-30T10:11:12'] },
    ] },
  ],
}
const columns = [
  { columnName: 'owner_name', dataType: 'VARCHAR' },
  { columnName: 'ratio', dataType: 'NUMERIC' },
  { columnName: 'active', dataType: 'BOOLEAN' },
  { columnName: 'posting_date', dataType: 'DATE' },
  { columnName: 'updated_at', dataType: 'TIMESTAMP' },
]

describe('ordinary registration to custom SQL draft', () => {
  it('uses comparison order and the physical source while preserving identity and parameters outside the SQL', () => {
    const draft = createCustomSqlDraft(registration)

    expect(draft).toEqual({
      ...registration,
      fields: [{ name: 'amount', comparisonOrder: 1 }, { name: 'id', comparisonOrder: 2 }],
      customSqlDraft: { sourceTableName: 'acct', sql: 'SELECT amount, id\nFROM acct' },
    })
    expect(registration.fields.map(field => field.name)).toEqual(['id', 'amount'])
  })

  it('compiles nested conditions using the types of BASE columns outside the projection', () => {
    const draft = createCustomSqlDraft({ ...registration, whereCondition }, columns)

    expect(draft.customSqlDraft.sql).toBe("SELECT amount, id\nFROM acct\nwhere (owner_name = 'O''Connor' and ratio between 1.25 and 10.8 and active = FALSE) or (posting_date in ('2026-01-01', '2026-11-30') or updated_at >= '2026-11-30 10:11:12')")
  })

  it('preserves historical text literals containing an empty value, spaces, backslashes, and quotes', () => {
    const condition = { connector: 'AND', groups: [{ connector: 'AND', conditions: [
      { columnName: 'owner_name', operator: 'IN', values: ['', '  ', "C:\\notes\\O'Connor"] },
    ] }] }
    const draft = createCustomSqlDraft({ ...registration, whereCondition: condition }, columns)

    expect(draft.customSqlDraft.sql).toBe("SELECT amount, id\nFROM acct\nwhere owner_name in ('', '  ', 'C:\\notes\\O''Connor')")
  })

  it('keeps the saved SQL definition and formatting intact', () => {
    const saved = { ...registration, customSql: { sourceTableName: 'acct', sql: '  select id\nfrom acct  ' } }
    expect(createCustomSqlDraft(saved)).toBe(saved)
  })

  it('rejects a historical condition when its BASE column or type is unavailable', () => {
    expect(() => createCustomSqlDraft({ ...registration, whereCondition }, columns.slice(1)))
      .toThrow('条件字段 owner_name')
    expect(() => createCustomSqlDraft({ ...registration, whereCondition }, [{ columnName: 'owner_name' }, ...columns.slice(1)]))
      .toThrow('条件字段 owner_name')
  })

  it('rejects a partial or malformed condition instead of dropping the invalid clause', () => {
    const invalid = { connector: 'AND', groups: [whereCondition.groups[0], { connector: 'OR', conditions: [{}] }] }
    expect(() => createCustomSqlDraft({ ...registration, whereCondition: invalid }, columns)).toThrow('历史过滤条件')
    expect(() => createCustomSqlDraft({ ...registration, whereConditionConfigured: true })).toThrow('历史过滤条件')
    expect(() => createCustomSqlDraft({ ...registration, whereCondition: { connector: 'AND', groups: [{ connector: 'AND', conditions: [
      { columnName: 'owner_name', operator: 'EQ', values: [null] },
    ] }] } }, columns)).toThrow('历史过滤条件')
  })
})
