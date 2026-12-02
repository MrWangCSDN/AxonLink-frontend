<template>
  <section class="report">
    <header>
      <div class="heading">
        <h2>AI-SQL 分析</h2>
        <button type="button" @click="emit('back-to-slow', round)">{{ initialFilter.round ? '返回慢 SQL 台账' : '慢 SQL 台账' }}</button>
        <button type="button" @click="emit('open-history')">巡检 SQL 记录</button>
      </div>
      <nav aria-label="报告视图">
        <button type="button" :aria-pressed="!weekly" @click="switchView(false)">轮次分析</button>
        <button type="button" :aria-pressed="weekly" @click="switchView(true)">管理周报</button>
      </nav>
      <div class="filters">
        <label v-if="weekly">报告周（周一）
          <input type="date" :value="week" @change="chooseWeek($event.target.value)" />
        </label>
        <label>慢 SQL 轮次
          <select :value="round" @change="chooseRound($event.target.value)">
            <option v-if="weekly || !rounds.length" value="">{{ weekly ? '本周全部轮次' : '暂无轮次' }}</option>
            <option v-for="name in rounds" :key="name" :value="name">{{ name }}</option>
          </select>
        </label>
        <label v-if="round && versions.length">分析版本
          <select v-model="runId" @change="firstPage">
            <option value="">{{ weekly ? '最新版本' : '当前批次' }}</option>
            <option v-for="v in versions" :key="v.runId" :value="v.runId">
              #{{ v.runId }} · 输入 v{{ v.sourceVersion }} · 分析 v{{ v.analysisRevision }} · {{ v.skillVersion }}
            </option>
          </select>
        </label>
        <button v-if="focus" type="button" @click="clearFocus">{{ focus.serviceName || '未记录服务名' }} · 取消单条定位</button>
        <button type="button" class="refresh" :disabled="busy" @click="reload(true)">刷新</button>
      </div>
      <p v-if="!weekly && catalogError" class="history" role="alert">轮次列表暂时无法更新。{{ catalogError }}</p>
      <p v-if="!busy && !error && report.total" class="counts" aria-live="polite">
        <strong>{{ count(report.total) }} 条 SQL</strong>
        <template v-if="showAnalysisColumns">
          <span v-for="(label, key) in countLabels" :key="key">{{ label }} {{ count(report.summary?.[key]) }}</span>
        </template>
        <span>执行 {{ count(report.summary?.execCount) }} 次</span>
      </p>
      <p v-if="!busy && !error && !report.observationsOnly && selectedVersion?.currentSource === false" class="history">
        该轮台账已重新导入。以下结论对应旧输入快照，请使用当前轮次重新分析。
      </p>
      <p v-if="!busy && !error && report.analysisError" class="history" role="alert">
        AI 分析结果暂时无法读取，当前显示本轮采集明细。{{ report.analysisError }}
      </p>
    </header>
    <div ref="scrollArea" class="results" :aria-busy="busy">
      <p v-if="busy" class="state" role="status">正在读取{{ weekly ? '周报' : '轮次分析' }}…</p>
      <div v-else-if="error" class="state" role="alert">
        <p>{{ error }}</p><button type="button" @click="reload(true)">重新加载</button>
      </div>
      <div v-else-if="!report.items.length" class="state">
        <p>{{ emptyTitle }}</p>
      </div>
      <table v-else>
        <thead>
          <tr>
            <th>慢 SQL 与采集指标</th>
            <template v-if="showAnalysisColumns">
              <th>分析状态</th><th>{{ weekly ? '逐条周报' : '诊断与建议' }}</th>
            </template>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in report.items" :key="report.observationsOnly ? item.observationId : item.targetId">
            <td :colspan="showAnalysisColumns && !showAnalysis(item) ? 3 : 1">
              <strong>{{ item.serviceName || '未记录服务名' }}</strong>
              <p class="meta">
                {{ item.round }}
                <template v-if="item.environment"> · {{ item.environment }}</template>
                <template v-if="showAnalysis(item) && item.weekStart"> · {{ item.weekStart }}</template>
              </p>
              <details :open="!!focus">
                <summary :title="item.abstractSql">{{ item.abstractSql || '查看 SQL' }}</summary>
                <pre>{{ item.abstractSql }}</pre>
                <p v-if="item.sourceLocation">来源文件　{{ item.sourceLocation }}</p>
                <p>SQL 指纹　<code>{{ item.abstractHash }}</code></p>
              </details>
              <p class="meta">最大耗时 {{ count(item.maxTimeMs) }} ms · 执行 {{ count(item.execCount) }} 次</p>
              <button v-if="showAnalysis(item) && item.currentSource === true" type="button" @click="openLedger(item)">查看对应台账</button>
            </td>
            <td v-if="showAnalysis(item)">
              <span class="status" :class="item.status">{{ statusLabels[item.status] || item.status }}</span>
              <p class="meta">版本 #{{ item.runId }} · {{ item.skillVersion }}</p>
              <p class="meta">输入 v{{ item.sourceVersion }} · 分析 v{{ item.analysisRevision }}</p>
              <p v-if="item.currentSource === false" class="history">历史快照 · 台账已重导</p>
            </td>
            <td v-if="showAnalysis(item)">
              <template v-if="item.status === 'PENDING'">等待 Agent 上传本条分析结果。</template>
              <template v-else>
                <p class="conclusion">{{ weekly ? item.weeklyNote : item.summary }}</p>
                <details :open="!!focus">
                  <summary>{{ weekly ? '查看依据和优化建议' : '查看证据、验收条件与周报' }}</summary>
                  <dl>
                    <template v-for="field in detailFields(weekly)" :key="field.key">
                      <template v-if="item[field.key]">
                        <dt>{{ field.label }}</dt><dd>{{ item[field.key] }}</dd>
                      </template>
                    </template>
                  </dl>
                </details>
                <p v-if="!weekly && item.recommendation" class="advice">{{ item.recommendation }}</p>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <footer v-if="!busy && !error && report.total">
      <span>第 {{ page }} / {{ pages }} 页</span>
      <button type="button" :disabled="page === 1" @click="go(page - 1)">上一页</button>
      <button type="button" :disabled="page >= pages" @click="go(page + 1)">下一页</button>
    </footer>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getSlowSqlAiReport, getSlowSqlRoundObservations, listSlowSqlRounds } from '../../api/daoIndex.js'

const props = defineProps({ initialFilter: { type: Object, default: () => ({}) } })
const emit = defineEmits(['open-history', 'back-to-slow', 'open-ledger', 'update:round'])
const countLabels = { pending: '待回传', analyzed: '已分析', needsEvidence: '待补证', unusable: '无法分析' }
const statusLabels = { PENDING: '待回传', ANALYZED: '已分析', NEEDS_EVIDENCE: '待补证', UNUSABLE: '无法分析' }
const fields = [
  { key: 'summary', label: '诊断' }, { key: 'evidence', label: '分析证据' },
  { key: 'recommendation', label: '优化建议' }, { key: 'acceptance', label: '验收条件' },
  { key: 'weeklyNote', label: '周报内容' },
]
function detailFields(isWeekly) {
  return fields.filter(({ key }) => isWeekly ? key !== 'weeklyNote' : !['summary', 'recommendation'].includes(key))
}

const weekly = ref(!!props.initialFilter.weekly)
const week = ref(props.initialFilter.weekStart || '')
const round = ref(props.initialFilter.round || '')
watch(round, value => emit('update:round', value), { immediate: true })
const runId = ref(props.initialFilter.runId || '')
const focus = ref(props.initialFilter.abstractHash ? props.initialFilter : null)
const catalog = ref([])
const catalogError = ref('')
const report = ref({ items: [], total: 0 })
function showAnalysis(item) {
  return weekly.value || Boolean(item.status && item.status !== 'PENDING')
}
const showAnalysisColumns = computed(() => report.value.items.some(showAnalysis))
const rounds = computed(() => {
  const available = weekly.value ? report.value.rounds || [] : catalog.value
  return round.value && !available.includes(round.value) ? [round.value, ...available] : available
})
const versions = computed(() => (report.value.versions || []).filter(v => v.round === round.value))
const selectedVersion = computed(() => runId.value
  ? versions.value.find(v => v.runId === runId.value)
  : versions.value[0])
const page = ref(1)
const size = 50
const pages = computed(() => Math.max(1, Math.ceil(report.value.total / size)))
const busy = ref(true)
const error = ref('')
const scrollArea = ref(null)
const emptyTitle = computed(() => {
  if (weekly.value) return '所选报告周和筛选条件下暂无周报记录。'
  if (!runId.value && round.value) return focus.value ? '本轮导入未找到这条慢 SQL。' : '该轮次没有符合慢 SQL 清单展示条件的记录。'
  if (focus.value) return '本轮当前筛选版本尚无这条慢 SQL 的分析记录。'
  if (round.value) return '该轮次尚无 Agent 分析记录。'
  return '暂无慢 SQL 轮次。可先在慢 SQL 台账导入采集明细。'
})

function count(value) {
  return value == null ? '—' : Number(value).toLocaleString('zh-CN')
}
function openLedger(item) {
  if (item.currentSource !== true) return
  emit('open-ledger', {
    round: item.round, serviceName: item.serviceName ?? '', abstractHash: item.abstractHash,
    expectedSourceVersion: item.sourceVersion, runId: item.runId, weekStart: item.weekStart, weekly: weekly.value,
  })
}
function chooseRound(value) {
  round.value = value
  runId.value = ''
  focus.value = null
  firstPage()
}
function chooseWeek(value) {
  if (value) {
    const monday = new Date(value + 'T00:00:00Z')
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
    week.value = monday.toISOString().slice(0, 10)
  } else {
    week.value = ''
  }
  chooseRound('')
}
function switchView(next) {
  if (weekly.value === next) return
  weekly.value = next
  if (next) {
    const source = report.value.items[0] || versions.value[0]
    week.value = source?.weekStart || ''
    if (!focus.value && !runId.value) round.value = ''
  } else if (!round.value) {
    round.value = catalog.value[0] || ''
  }
  firstPage()
}
function clearFocus() {
  focus.value = null
  firstPage()
}
function go(value) {
  page.value = value
  reload()
}
function firstPage() { go(1) }

let serial = 0
onBeforeUnmount(() => { serial++ })

async function loadReport(params, currentBatch, id) {
  let analysis
  let analysisError = ''
  try {
    analysis = await getSlowSqlAiReport(params)
    if (!Array.isArray(analysis?.items) || !Array.isArray(analysis.versions)) throw new Error('接口未返回报告明细')
    // 当期快照已包含本轮所有 SQL，包括 Agent 尚未回传的目标。
    if (!currentBatch || analysis.versions[0]?.currentSource === true) return analysis
  } catch (err) {
    if (!currentBatch) throw err
    analysisError = err?.message || String(err)
  }
  if (id !== serial) return
  const { round, serviceName, abstractHash, page, size } = params
  const rows = await getSlowSqlRoundObservations({ round, serviceName, abstractHash, page, size })
  if (!Array.isArray(rows?.items)) throw new Error('接口未返回采集明细')
  return { ...rows, observationsOnly: true, analysisError, versions: analysis?.versions || [] }
}

async function reload(refreshCatalog = false) {
  const id = ++serial
  busy.value = true
  error.value = ''
  try {
    if (!weekly.value && (refreshCatalog || !catalog.value.length)) {
      try {
        const names = await listSlowSqlRounds()
        if (id !== serial) return
        catalog.value = [...names].reverse()
        catalogError.value = ''
      } catch (err) {
        if (id !== serial) return
        if (!round.value) throw err
        catalogError.value = err?.message || String(err)
      }
      if (!round.value) round.value = catalog.value[0] || ''
    }
    if (!weekly.value && !round.value) {
      report.value = { items: [], total: 0 }
      return
    }
    const currentBatch = !weekly.value && !runId.value
    const result = await loadReport({
      round: round.value, weekStart: weekly.value ? week.value : '', runId: runId.value, ledgerView: currentBatch || undefined,
      serviceName: focus.value?.serviceName, abstractHash: focus.value?.abstractHash, page: page.value, size,
    }, currentBatch, id)
    if (id !== serial) return
    report.value = result
    if (page.value > pages.value) {
      go(pages.value)
      return
    }
    if (weekly.value && !week.value) week.value = result.weekStart || result.items[0]?.weekStart || ''
    if (scrollArea.value) scrollArea.value.scrollTop = 0
  } catch (err) {
    if (id === serial) {
      const subject = weekly.value ? '管理周报' : runId.value ? '所选分析版本' : round.value ? '本轮慢 SQL 明细' : '慢 SQL 轮次'
      error.value = `读取${subject}失败：${err?.message || err}`
    }
  } finally {
    if (id === serial) busy.value = false
  }
}
onMounted(reload)
</script>

<style scoped>
.report { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; color: var(--text-primary); font-size: 13px; }
header, footer { padding: 16px 22px; background: var(--bg-card); }
header, th, td { border-bottom: 1px solid var(--border-subtle, #dce1e6); }
.heading, nav, .filters, .counts, footer { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; }
h2 { margin: 0 auto 0 0; font-size: 19px; }
nav { margin: 16px 0; border-bottom: 1px solid var(--border-subtle, #dce1e6); }
button, select, input { font: inherit; color: inherit; background: var(--bg-card, var(--bg-panel)); border: 1px solid var(--border-subtle, #c4cbd2); border-radius: 5px; padding: 5px 10px; }
button, select, summary { cursor: pointer; }
button:hover:not(:disabled), summary:hover { color: var(--text-link, #1765bd); }
button:disabled { opacity: .55; cursor: default; }
button:focus-visible, select:focus-visible, input:focus-visible, summary:focus-visible { outline: 2px solid var(--text-link, #1765bd); outline-offset: 2px; }
nav button { border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: transparent; padding: 7px 1px; }
nav button[aria-pressed="true"] { color: var(--text-link, #1765bd); border-bottom-color: currentColor; font-weight: 600; }
label { display: flex; align-items: center; gap: 6px; }
select { max-width: 360px; }
.counts { margin: 12px 0 0; }
.counts, .meta, dt { color: var(--text-secondary, #536074); }
.counts strong { color: var(--text-primary); }
.refresh { margin-left: auto; }
.results { flex: 1; min-height: 0; overflow: auto; padding: 0 22px; }
.state { padding: 24px 0; }
table { width: 100%; min-width: 680px; border-spacing: 0; table-layout: fixed; }
th, td { padding: 12px 12px 12px 0; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { position: sticky; top: 0; background: var(--bg-card, var(--bg-panel, #fff)); }
th:first-child { width: 36%; } th:nth-child(2) { width: 17%; }
th:only-child { width: auto; }
.meta, .history { margin: 4px 0; font-size: 12px; }
.history, .NEEDS_EVIDENCE, .UNUSABLE { color: var(--c-rating-poor); }
.ANALYZED { color: var(--build-sync-success-color); }
.status { font-weight: 600; }
details { margin: 6px 0; }
summary { color: var(--text-link, #1765bd); }
td:first-child summary { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: monospace; }
pre, dd, .advice, .conclusion { white-space: pre-wrap; overflow-wrap: anywhere; }
pre { padding: 8px; background: var(--bg-domain-hover, #edf1f5); }
.conclusion { margin: 0 0 6px; font-weight: 600; }
.advice, dl { margin: 8px 0 0; }
dd { margin: 2px 0 7px; }
footer { justify-content: flex-end; border-top: 1px solid var(--border-subtle, #dce1e6); }
@media (max-width: 760px) {
  header, footer, .results { padding-inline: 10px; }
  .heading, .filters { gap: 8px; }
  select { max-width: 62vw; }
}
</style>
