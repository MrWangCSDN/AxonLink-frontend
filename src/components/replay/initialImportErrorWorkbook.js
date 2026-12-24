const headers = ['Sheet', '行号', '表英文名', '字段英文名', '负责人', '原因']

const pad = value => String(value).padStart(2, '0')

const timestamp = date => [
  date.getFullYear(),
  pad(date.getMonth() + 1),
  pad(date.getDate()),
  '-',
  pad(date.getHours()),
  pad(date.getMinutes()),
  pad(date.getSeconds()),
].join('')

const writeErrors = async (data, title, now, widths) => {
  const XLSX = await import('xlsx')
  const worksheet = XLSX.utils.aoa_to_sheet(data)
  if (widths) {
    worksheet['!cols'] = widths.map(wch => ({ wch }))
    worksheet['!autofilter'] = { ref: worksheet['!ref'] }
  }
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, '错误清单')
  XLSX.writeFile(workbook, `${title}-${timestamp(now)}.xlsx`)
}

export const exportBdBackfillErrors = (errors, now = new Date()) => {
  const rows = errors.map(item => [
    item.lineNumber ?? '',
    item.sourceTableName || '',
    item.comparisonCode || '',
    item.message || '',
  ])
  return writeErrors([['脚本行号', '来源表', '配置标识', '失败原因'], ...rows],
    'BD回补错误清单', now, [14, 32, 36, 90])
}

export const exportInitialImportErrors = (errors, now = new Date()) => {
  const rows = errors.map(error => [
    error.sheetName || '',
    error.rowNumber ?? '',
    error.tableName || '',
    error.fieldName || '',
    error.reviserInput || '',
    error.reason || '',
  ])
  return writeErrors([headers, ...rows], '初始化导入错误清单', now)
}
