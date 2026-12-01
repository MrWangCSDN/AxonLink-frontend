import { buildScopePreview, normalizeConditionTree, validateScopeDraft } from './replayDatabaseComparisonScope.js'

const identifier = /^[a-z_][a-z0-9_$]*$/i
const hasConnector = node => ['AND', 'OR'].includes(node?.connector)
const isCompleteCondition = condition => typeof condition?.columnName === 'string'
  && condition.columnName.trim() && condition.operator && Array.isArray(condition.values)
  && condition.values.every(value => typeof value === 'string')
const isCompleteGroup = group => hasConnector(group) && Array.isArray(group.conditions)
  && group.conditions.length > 0 && group.conditions.every(isCompleteCondition)

export const hasLegacyWhere = registration => {
  const { whereCondition, whereConditionConfigured, whereSql } = registration
  return Boolean(whereConditionConfigured || whereSql || (whereCondition && (
    !Array.isArray(whereCondition.groups) || whereCondition.groups.length
  )))
}

export const hasLegacyCompareLimit = registration => registration?.compareLimit != null

const invalidCompareLimit = reason => Object.assign(new Error(`无法转换历史行数限制：${reason}`), {
  code: 'LEGACY_COMPARE_LIMIT_INVALID',
})

const compileCompareLimit = (registration, fields, columns) => {
  if (!hasLegacyCompareLimit(registration)) return ''
  const limit = registration.compareLimit
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000000) {
    throw invalidCompareLimit('限制条数必须为 1 至 10000000 的整数，请修改 SQL 后重新解析')
  }
  const snapshot = registration.orderingPrimaryKeyNames
  const order = snapshot == null || (Array.isArray(snapshot) && !snapshot.length)
    ? registration.comparisonKey?.columnNames : snapshot
  if (!Array.isArray(order) || !order.length || order.some(name => typeof name !== 'string' || !identifier.test(name))) {
    throw invalidCompareLimit('缺少有效的历史排序字段，请在 SQL 中确认排序范围')
  }
  const normalized = order.map(name => name.toLocaleLowerCase())
  if (new Set(normalized).size !== normalized.length) throw invalidCompareLimit('历史排序字段重复')
  const available = new Set([...fields, ...(columns || [])]
    .map(column => column.columnName || column.name)
    .filter(name => typeof name === 'string').map(name => name.toLocaleLowerCase()))
  const missing = order.find(name => !available.has(name.toLocaleLowerCase()))
  if (missing) throw invalidCompareLimit(`历史排序字段 ${missing} 已不存在，请修改 SQL 后重新解析`)
  return `ORDER BY ${order.join(', ')}\nLIMIT ${limit}`
}

const invalidWhere = reason => new Error(`无法转换历史过滤条件：${reason}`)

const compileWhere = (registration, columns) => {
  if (!hasLegacyWhere(registration)) return ''

  const tree = registration.whereCondition
  if (!hasConnector(tree) || !Array.isArray(tree.groups) || !tree.groups.length
    || !tree.groups.every(isCompleteGroup)) {
    throw invalidWhere('原条件结构不完整')
  }

  const normalized = normalizeConditionTree(tree)
  const typedColumns = (columns || []).filter(column => identifier.test(column?.columnName || '')
    && typeof column.dataType === 'string' && column.dataType.trim())
  const error = validateScopeDraft(normalized, null, typedColumns, { allowBlankText: true })[0]
  if (error) throw invalidWhere(error.reason)

  return buildScopePreview(normalized, typedColumns, null)
}

export function createCustomSqlDraft(registration, columns = []) {
  if (registration.customSql) return registration

  const sourceTableName = registration.sourceTableName || registration.tableName
  if (!identifier.test(sourceTableName || '')) throw new Error('缺少有效的母库来源表，无法转换为自定义 SQL')

  const fields = [...(registration.fields || [])]
  if (fields.every(field => Number.isInteger(field.comparisonOrder) && field.comparisonOrder > 0)) {
    fields.sort((left, right) => left.comparisonOrder - right.comparisonOrder)
  }
  const names = fields.map(field => field.columnName || field.name)
  if (!names.length || names.some(name => !identifier.test(name || ''))) {
    throw new Error('请先选择有效的比对字段，再转换为自定义 SQL')
  }

  const where = compileWhere(registration, columns)
  const limit = compileCompareLimit(registration, fields, columns)
  const sql = [`SELECT ${names.join(', ')}`, `FROM ${sourceTableName}`, where, limit].filter(Boolean).join('\n')
  return { ...registration, fields, compareLimit: null, customSqlDraft: { sql, sourceTableName } }
}
