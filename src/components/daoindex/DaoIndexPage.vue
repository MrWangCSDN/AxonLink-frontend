<template>
  <!--
    SQL 巡检总容器：根据 currentPage 切换具体子页。
    全局共享一个 env 状态，切子页时 env 不会被重置。
  -->
  <div class="dii-main">
    <!-- 选中的二级导航对应不同子页 -->
    <DaoDashboard
      v-show="currentPage === 'dii-dashboard'"
      :env="env"
      @update:env="env = $event"
      @goto="handleGoto"
    />
    <SlowSqlAiReport
      v-if="currentPage === 'dii-sqls'"
      :initial-filter="reportFilter"
      @update:round="reportRound = $event"
      @open-history="openHistory"
      @open-ledger="openLedger"
      @back-to-slow="openSlowRound"
    />
    <DaoSqlList
      v-if="currentPage === 'dii-inspection-sqls'"
      :env="env"
      :filter="sqlListFilter"
      @update:env="env = $event"
      @back-to-tasks="handleBackToTasks"
      @clear-todo-filter="sqlListFilter = {}"
    />
    <!-- SQL 白名单列表：复用 DaoSqlList，传 whitelistScope='wl' 切换到白名单视图。
         filter.myApprovalTodo=true 时（铃铛跳来）只显示由我审批的待审白名单 -->
    <DaoSqlList
      v-show="currentPage === 'dii-sql-whitelist'"
      :env="env"
      :whitelist-scope="'wl'"
      :filter="sqlWhitelistFilter"
      @update:env="env = $event"
      @clear-todo-filter="sqlWhitelistFilter = {}"
    />
    <DaoTaskList
      v-show="currentPage === 'dii-tasks'"
      :active="currentPage === 'dii-tasks'"
      :env="env"
      @update:env="env = $event"
      @goto-sqls="handleGotoSqlsFromTask"
      @open-task="openTaskDetail"
    />
    <!-- v4：TABLE 维度分析（DaoTableAdvice）已下线 -->
    <!-- V16+：SQL 池独立子页 DaoSqlPool 下线，导入入口集成到 DaoSqlList 头部 -->

    <!-- V19：表关系 ER 图 -->
    <DaoErDiagram
      v-show="currentPage === 'dii-er'"
      :env="env"
      @update:env="env = $event"
    />

    <!-- V20：慢SQL维度分析 -->
    <DaoSlowSqlList
      v-show="currentPage === 'dii-slow-sql'"
      :env="env"
      :filter="slowListFilter"
      @update:round="ledgerRound = $event"
      @open-ai-report="openAiReport"
      @update:env="env = $event"
      @clear-todo-filter="slowListFilter = {}"
    />

    <!-- 二级覆盖页：仅保留巡检任务详情；SQL 详情页已下线 -->
    <DaoTaskDetail
      v-if="overlay?.type === 'task-detail'"
      :task-id="overlay.id"
      @close="overlay = null"
    />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import DaoDashboard from './DaoDashboard.vue'
import DaoSqlList from './DaoSqlList.vue'
import DaoTaskList from './DaoTaskList.vue'
import DaoErDiagram from './DaoErDiagram.vue'
import DaoSlowSqlList from './DaoSlowSqlList.vue'
import SlowSqlAiReport from './SlowSqlAiReport.vue'
import DaoTaskDetail from './DaoTaskDetail.vue'

const props = defineProps({
  currentPage: { type: String, default: 'dii-dashboard' },
})

const emit = defineEmits(['navigate-page'])

const env = ref(localStorage.getItem('dii-env') || 'uat')
watch(env, (v) => localStorage.setItem('dii-env', v))

// SQL 列表筛选条件，从 Dashboard 点击"未处理 POOR"等卡片跳转时传入
const sqlListFilter = ref({})
// SQL 白名单列表筛选（铃铛「SQL巡检待办」跳来时 = 我的待审，只看由我审批的待审白名单）
const sqlWhitelistFilter = ref({})
// 慢SQL 列表筛选（铃铛「慢SQL待办」跳来时 = 我的待审）
const slowListFilter = ref({})
const reportFilter = ref({})
const ledgerRound = ref('')
const reportRound = ref('')

function openAiReport(filter) {
  reportFilter.value = filter
  emit('navigate-page', 'dii-sqls')
}

function openLedger(target) {
  slowListFilter.value = { target }
  emit('navigate-page', 'dii-slow-sql')
}

function openSlowRound(round) {
  slowListFilter.value = { round }
  emit('navigate-page', 'dii-slow-sql')
}

watch(() => props.currentPage, (page, previous) => {
  // 侧栏直切只传轮次；页面内的单条跳转已携带 SQL、分析版本等精确定位条件。
  if (previous === 'dii-slow-sql') {
    if (page === 'dii-sqls' && !reportFilter.value.round) {
      reportFilter.value = { round: ledgerRound.value }
    }
    if (Object.keys(slowListFilter.value).length) slowListFilter.value = {}
  }
  if (previous === 'dii-sqls') {
    if (page === 'dii-slow-sql' && !Object.keys(slowListFilter.value).length) {
      slowListFilter.value = { round: reportRound.value }
    }
    reportFilter.value = {}
  }
})

function openHistory() {
  sqlListFilter.value = {}
  emit('navigate-page', 'dii-inspection-sqls')
}

// 详情页"覆盖"状态（简单栈，不做 Router）
// { type: 'task-detail', id }
const overlay = ref(null)

function openTaskDetail(id) {
  overlay.value = { type: 'task-detail', id }
}

/**
 * 从巡检任务列表 [查看 SQL 列表] 按钮跳来。
 * payload: { taskId: number, taskNo: string }
 */
function handleGotoSqlsFromTask(payload) {
  if (!payload?.taskId) return
  sqlListFilter.value = { taskId: payload.taskId, taskNo: payload.taskNo }
  overlay.value = null
  emit('navigate-page', 'dii-inspection-sqls')
}

/**
 * 从 SQL 维度分析页 banner [← 返回任务列表] 跳回。
 * 同时清空 sqlListFilter，避免下次进 SQL 列表还残留 taskId 过滤。
 */
function handleBackToTasks() {
  sqlListFilter.value = {}
  overlay.value = null
  emit('navigate-page', 'dii-tasks')
}

/**
 * V16/v7：父级（TransactionAnalysis）通过 ref 调用——铃铛「SQL巡检待办」点击。
 * v7 改为跳「SQL白名单列表」页并启用「我的待审」过滤（只显示由当前用户审批且待审的白名单），
 * 而不再跳 SQL 维度分析页（那里会混入别人待审的行）。
 */
function openMyWhitelistTodo() {
  sqlWhitelistFilter.value = { myApprovalTodo: true }
  overlay.value = null
  emit('navigate-page', 'dii-sql-whitelist')
}
/** v5：铃铛「慢SQL待办」→ 打开慢SQL页 + 我的待审过滤 */
function openMySlowTodo() {
  slowListFilter.value = { myApprovalTodo: true }
  overlay.value = null
  emit('navigate-page', 'dii-slow-sql')
}
defineExpose({ openMyWhitelistTodo, openMySlowTodo })

/**
 * Dashboard 卡片 / 趋势图点击 → 跳到 SQL 列表并带上筛选
 */
function handleGoto(payload) {
  if (!payload) return
  if (payload.target === 'sqls') {
    sqlListFilter.value = payload.filter || {}
    overlay.value = null
    emit('navigate-page', 'dii-inspection-sqls')
    return
  }
  if (payload.target === 'tasks') {
    overlay.value = null
    emit('navigate-page', 'dii-tasks')
  }
  // v4：table-advice 页面已下线，对应跳转分支移除
}
</script>

<style scoped>
.dii-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  position: relative;
}
</style>
