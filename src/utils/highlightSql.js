/* ───────── SQL 语法高亮（轻量 tokenizer，无依赖） ─────────
   一次扫描，按优先级匹配：注释 / 字符串 / 数字 / 标识符 / 占位符 ?
   匹配命中后区分 SQL 关键字 vs 内置函数；剩余文本直接 HTML 转义。
   颜色由 CSS 控制，light/dark 主题各一套。 */
const SQL_KEYWORDS = new Set([
  'SELECT','FROM','WHERE','AND','OR','NOT','IN','LIKE','BETWEEN','EXISTS','IS','NULL','AS','ON',
  'INSERT','INTO','VALUES','UPDATE','SET','DELETE','CREATE','TABLE','INDEX','UNIQUE','DROP','ALTER','ADD',
  'JOIN','LEFT','RIGHT','INNER','OUTER','FULL','CROSS','UNION','DISTINCT','ALL',
  'GROUP','BY','ORDER','ASC','DESC','LIMIT','OFFSET','HAVING',
  'CASE','WHEN','THEN','ELSE','END','IF','TRUE','FALSE',
  'PRIMARY','KEY','FOREIGN','REFERENCES','DEFAULT','AUTO_INCREMENT',
  'VARCHAR','INT','BIGINT','DECIMAL','TEXT','DATE','DATETIME','TIMESTAMP',
  'BEGIN','COMMIT','ROLLBACK','TRANSACTION','START','SAVEPOINT','INTERVAL', 'DAY','MONTH','YEAR','HOUR',
])
const SQL_FUNCS = new Set([
  'NOW','COUNT','SUM','AVG','MIN','MAX','DATE_SUB','DATE_ADD',
  'CONCAT','SUBSTRING','LENGTH','TRIM','UPPER','LOWER',
  'COALESCE','IFNULL','CAST','CONVERT','ROUND','ABS',
])

function escapeHtml(s) {
  return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
}

export function highlightSql(text) {
  if (!text) return ''
  // 优先级：注释 > 字符串 > 数字 > 标识符 > 占位符
  const re = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\?)/g
  let out = ''
  let last = 0
  let m
  while ((m = re.exec(text)) !== null) {
    out += escapeHtml(text.slice(last, m.index))
    const [full, comment, str, num, ident, ph] = m
    if (comment) {
      out += `<span class="sql-comment">${escapeHtml(comment)}</span>`
    } else if (str) {
      out += `<span class="sql-str">${escapeHtml(str)}</span>`
    } else if (num) {
      out += `<span class="sql-num">${escapeHtml(num)}</span>`
    } else if (ident) {
      const upper = ident.toUpperCase()
      if (SQL_KEYWORDS.has(upper)) {
        out += `<span class="sql-kw">${escapeHtml(ident)}</span>`
      } else if (SQL_FUNCS.has(upper)) {
        out += `<span class="sql-fn">${escapeHtml(ident)}</span>`
      } else {
        out += escapeHtml(ident)
      }
    } else if (ph) {
      out += `<span class="sql-placeholder">?</span>`
    }
    last = m.index + full.length
  }
  out += escapeHtml(text.slice(last))
  return out
}
