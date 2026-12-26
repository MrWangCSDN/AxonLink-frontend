<template>
  <div class="custom-sql-backdrop">
    <section class="custom-sql-dialog" role="dialog" aria-modal="true" aria-labelledby="custom-sql-title" data-testid="custom-sql-dialog">
      <header>
        <div><h3 id="custom-sql-title">{{ isReregistering ? '重新登记自定义 SQL' : hasSavedRegistration && !createAdditionalConfiguration ? '编辑自定义 SQL' : '自定义 SQL 登记' }}</h3><p>{{ separateTarget ? '源库和目标库分别使用各自的 SELECT。' : '两侧默认共用一条 SELECT，支持计算列和聚合。' }}</p></div>
        <button type="button" aria-label="关闭自定义 SQL" data-testid="close-custom-sql" :disabled="saving" @click="close">×</button>
      </header>
      <div class="custom-sql-body">
        <label>配置名称<input v-model="displayName" data-testid="custom-sql-name" maxlength="200" :disabled="saving" placeholder="默认配置" /></label>
        <p v-if="selectedTarget" class="help">{{ isReregistering ? '重新登记固定标识' : '覆盖固定标识' }}：{{ targetCode }}</p>
        <label>{{ separateTarget ? '源库 SQL' : 'SQL' }}<textarea v-model="sql" data-testid="custom-sql-text" rows="10" spellcheck="false" :disabled="saving" placeholder="SELECT id, SUM(amount) AS total_amt FROM account GROUP BY id" /></label>
        <label class="target-toggle"><input type="checkbox" data-testid="separate-target-sql" :checked="separateTarget" :disabled="saving || preparingDraft" @change="setSeparateTarget($event.target.checked)" />为目标库单独设置 SQL</label>
        <template v-if="separateTarget">
          <label>目标库 SQL<textarea v-model="targetDraft" data-testid="custom-sql-target-text" rows="8" spellcheck="false" :disabled="saving" /></label>
          <p class="help">两侧 SQL 必须归属同一张主表，全部结果列名要一一对应且类型兼容，列顺序可不同。普通字段可用 AS 对齐，例如 old_amt AS balance 和 new_amt AS balance。</p>
        </template>
        <p class="help">外层 FROM 的第一张表决定登记表、领域和报表归属。使用 ROW_NUMBER 分组取首行时，以内层基础表为准。JOIN 和 EXISTS 可筛选记录，分组汇总列可与主表字段共同计算。所有 SQL 都须通过 BASE 母库的 EXPLAIN 校验。</p>
        <details class="help"><summary>结果比对键、关联查询和行数范围</summary>
          <p>按最终结果列名匹配主表的完整主键或唯一索引，忽略大小写。普通索引不支持。例如主键是 <code>(account_id, period)</code>，返回 <code>account_id, MAX(period) AS period</code> 可覆盖整组，改成 <code>AS last_period</code> 就会缺少 <code>period</code>。BD 归一化后的组合键 JSON 最长为 1000 个字符。</p>
          <p>表名不带 schema，涉及的基础表都须在同一 BASE schema 可见。外层 WHERE 支持多个并列的 EXISTS / NOT EXISTS，可用 AND、OR、NOT 组合。内层可用 SELECT 1 或 SELECT * 关联多张表。</p>
          <p>每个 EXISTS 内的 WHERE 都可比较日期，例如 <code>d.due_date = (SELECT business_date - INTERVAL '90 days' FROM calendar)</code>。取日期时只查一张表的一列，可用 WHERE 筛选。请确保两侧每次查询最多返回一行，多行会导致执行报错。</p>
          <p>汇总明细时，在 LEFT JOIN 或 INNER JOIN 右侧的单表子查询中先按关联键 GROUP BY，给 SUM、COUNT、AVG、MIN 或 MAX 设置别名，再用 ON 关联。外层示例为 <code>a.amount + COALESCE(g.delta, 0) AS amount</code>。不能直接输出关联表字段或单独的汇总列。</p>
          <p>每组只取第一行时，FROM 可使用一层带别名的单表子查询。内层用 <code>ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY seq DESC) AS rn</code> 编号，外层用 <code>WHERE rn = 1</code> 筛选。其余字段直接选取并保留原名。若排序值可能相同，请补充能区分记录的排序字段。</p>
          <p>计算列需设置唯一英文别名。限制行数时，在外层使用 LIMIT（1–10000000 的整数），建议配合稳定的 ORDER BY。当前不支持 OFFSET / FETCH、WITH、UNION，以及投影、HAVING、ORDER BY 中的子查询。</p>
        </details>
        <section v-if="hasPendingLegacyLimit" class="legacy-range" data-testid="legacy-sql-limit" role="status">
          <p>历史范围尚未带入：按已保存结果键排序后 LIMIT {{ pendingLegacyLimit }}。请先校验 SQL，再选择如何处理历史范围。</p>
          <p v-if="separateTarget" class="help">请分别在源库和目标库 SQL 中确认排序与 LIMIT，再选择“改用当前 SQL 范围”。</p>
          <p v-if="legacyLimitError">{{ legacyLimitError }}</p>
          <p class="help">“改用当前 SQL 范围”会移除旧独立条数限制，执行范围以当前 SQL 为准；点击后仍需保存配置才会生效。</p>
          <div><button v-if="!separateTarget" type="button" data-testid="restore-legacy-sql-limit" :disabled="!canResolveLegacyLimit" @click="restoreLegacyLimit">{{ preparingDraft ? '带入中…' : '重新带入历史范围' }}</button> <button type="button" data-testid="use-current-sql-range" :disabled="!canResolveLegacyLimit" @click="useCurrentSqlRange">改用当前 SQL 范围</button></div>
        </section>
        <button type="button" class="analyze-button" data-testid="analyze-custom-sql" :disabled="!sql.trim() || (separateTarget && !targetDraft?.trim()) || analyzing || saving || preparingDraft" @click="analyze">{{ analyzing ? '解析中…' : '校验并解析结果字段' }}</button>
        <dl v-if="analysis || lockedSource" class="source-metadata">
          <dt>登记表英文名</dt><dd><span data-testid="custom-sql-table-name">{{ registeredTableName }}</span><small v-if="lockedSource">登记表在创建后固定</small></dd>
          <template v-if="separateTarget && analysis?.targetTableName"><dt>目标库首表</dt><dd>{{ analysis.targetTableName }}</dd></template>
          <dt>表中文名</dt><dd data-testid="custom-sql-table-comment">{{ registeredTableComment || '-' }}</dd>
          <dt>领域</dt><dd>{{ analysis?.domainName || initialRegistration?.domainName || initialRegistration?.domain || '-' }}</dd>
          <dt>开发负责人</dt><dd>{{ analysis?.reviserName || initialRegistration?.reviserName || initialRegistration?.reviser || '-' }}</dd>
          <dt>科技负责人</dt><dd>{{ analysis?.groupOwnerName || initialRegistration?.groupOwnerName || initialRegistration?.groupOwner || '-' }}</dd>
        </dl>
        <ReplayDatabaseComparisonSqlSaveTarget
          v-if="analysis"
          :items="configurations"
          :model-value="saveTargetId"
          :loading="configurationsLoading"
          :error="configurationsError"
          :disabled="saving || preparingDraft"
          :selection-disabled="!configurationsReady"
          @update:model-value="selectSaveTarget"
          @reload="reloadConfigurations"
        />
        <p v-if="selectionMessage" class="selection-message" role="status">{{ selectionMessage }}</p>
        <section v-if="analysis" class="result-columns">
          <h4>选择并排序结果字段</h4>
          <p v-if="removedFields.length" class="selection-message" data-testid="sql-removed-fields" role="status">此前选择的字段 {{ removedFields.join('、') }} 已从本次比对中移除。请核对查询后重新解析，或按当前字段保存。</p>
          <label>{{ separateTarget ? '两侧结果比对键' : '来源比对键' }}
            <select data-testid="sql-source-index" :value="selectedIndexName" :disabled="saving || preparingDraft || !keyOptions.length" @change="selectIndex($event.target.value)">
              <option value="" disabled>请选择来源表主键或唯一索引</option>
              <option v-for="option in keyOptions" :key="option.indexName" :value="option.indexName">{{ option.indexType === 'PRIMARY_KEY' ? '主键' : '唯一索引' }} · {{ option.indexName }}（{{ option.columnNames.join(', ') }}）</option>
            </select>
          </label>
          <p class="help">按最终结果列名（含 AS 别名）匹配完整主键或唯一索引。只有一组时自动勾选，多组时请选择一组。</p>
          <p class="help">使用计算列或一对多关联时，请确认键值在两侧稳定、唯一且非空。逐笔比对请将明细表放在 FROM 首位，只需筛选可用 EXISTS。</p>
          <div class="columns-scroll"><table>
            <thead><tr><th>参与比对</th><th>结果字段</th><th>类型</th><th>结果比对键</th></tr></thead>
            <tbody><tr v-for="column in analysis.resultColumns" :key="column.columnName">
              <td><input type="checkbox" :aria-label="`参与比对 ${column.columnName}`" :data-testid="`sql-select-${column.columnName}`" :checked="selectedNames.includes(column.columnName)" :disabled="saving || preparingDraft || keyNames.includes(column.columnName)" @change="toggleField(column.columnName, $event.target.checked)" /></td>
              <td>{{ column.columnName }}<small v-if="column.columnLabel && column.columnLabel !== column.columnName">{{ column.columnLabel }}</small></td>
              <td>{{ column.dataType || '-' }}</td>
              <td><input type="checkbox" :aria-label="`结果比对键 ${column.columnName}`" :data-testid="`sql-key-${column.columnName}`" :checked="keyNames.includes(column.columnName)" disabled /></td>
            </tr></tbody>
          </table></div>
          <h4>输出顺序</h4>
          <ol class="output-order"><li v-for="(name, index) in selectedNames" :key="name"><span>{{ name }} <b v-if="keyNames.includes(name)">结果比对键</b></span><button type="button" :data-testid="`sql-move-up-${name}`" :aria-label="`上移 ${name}`" :disabled="saving || preparingDraft || index === 0" @click="moveField(index, -1)">↑</button><button type="button" :aria-label="`下移 ${name}`" :disabled="saving || preparingDraft || index === selectedNames.length - 1" @click="moveField(index, 1)">↓</button></li></ol>
        </section>
        <p v-else class="help">点击“校验并解析结果字段”，按最终结果列名（含 AS 别名）匹配主表完整主键或唯一索引。普通索引不支持。</p>
        <div class="limits">
          <label>样本数<select :value="visibleSampleLimitMode" data-testid="custom-sql-sample-mode" :disabled="saving || !canConfigurePartitions" @change="sampleLimitMode = $event.target.value"><option value="LIMITED">指定数量</option><option value="ALL">全量</option></select></label>
          <label v-show="visibleSampleLimitMode === 'LIMITED'">指定样本数<input :value="visibleSampleLimit" type="number" min="0" max="10000" step="1" data-testid="custom-sql-sample" :disabled="visibleSampleLimitMode === 'ALL' || saving || !canConfigurePartitions" @input="sampleLimit = $event.target.value === '' ? '' : $event.target.valueAsNumber" /></label>
          <label>最大hash分区数<input v-model.number="maxPartitionNum" type="number" min="1" max="256" step="1" data-testid="custom-sql-max-partition" :disabled="saving" /></label>
          <label>读取分区数<input :value="visiblePartitionNum" type="number" min="1" max="256" data-testid="custom-sql-partition" :disabled="saving || !canConfigurePartitions" @input="partitionNum = $event.target.value === '' ? '' : $event.target.valueAsNumber" /></label>
        </div>
        <p class="help">最大hash分区数为 1–256 的整数，默认 64。指定样本数为 0–10000，默认 100；0 表示仅汇总。全量保存比对范围内的全部差异行，字段值展示长度沿用现有限制。<template v-if="useDefaultCreationParameters">无参数配置权限，新增使用默认样本数 {{ DEFAULT_SAMPLE_LIMIT }} 和读取分区数 {{ DEFAULT_PARTITION_NUM }}。</template><template v-else>样本数与读取分区数由有配置权限的人员修改。</template></p>
        <p v-if="validationMessage" class="validation-message" role="status">{{ validationMessage }}</p>
        <div v-if="errorMessage" class="sql-error" data-testid="custom-sql-error" role="alert"><p>{{ errorMessage }}</p><ul v-if="saveError?.data?.errors?.length"><li v-for="(item, index) in saveError.data.errors" :key="index">{{ item.fieldName || item.path || '' }} {{ item.reason }}</li></ul></div>
      </div>
      <footer><button type="button" :disabled="saving" @click="close">取消</button><button type="button" class="primary" ref="saveButton" data-testid="save-custom-sql" :disabled="!canSave" @click="save">{{ saving ? '保存中…' : isReregistering ? `重新登记 ${targetCode}` : selectedTarget ? `覆盖 ${targetCode}` : '新增配置' }}</button></footer>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { analyzeCustomSql, loadCustomSqlConfigurations, loadBaseColumns, prepareCustomSqlDraft } from '../../api/replayDatabaseComparison.js'
import ReplayDatabaseComparisonSqlSaveTarget from './ReplayDatabaseComparisonSqlSaveTarget.vue'
import { createCustomSqlDraft, hasLegacyWhere } from './replayDatabaseComparisonSqlDraft.js'

const DEFAULT_SAMPLE_LIMIT = 100
const DEFAULT_PARTITION_NUM = 1

const props = defineProps({
  initialRegistration: { type: Object, default: null },
  analyzeSql: { type: Function, default: analyzeCustomSql },
  loadConfigurations: { type: Function, default: loadCustomSqlConfigurations },
  loadColumns: { type: Function, default: loadBaseColumns },
  prepareDraft: { type: Function, default: prepareCustomSqlDraft },
  canConfigurePartitions: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  saveError: { type: Object, default: null },
  createAdditionalConfiguration: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'save', 'clear-error'])
const saveButton = ref(null)
defineExpose({ focusSave: () => saveButton.value?.focus({ preventScroll: true }) })
const initial = props.initialRegistration
const hasSavedRegistration = initial?.id != null
const saveTargetId = ref(hasSavedRegistration && !props.createAdditionalConfiguration ? String(initial.id) : 'new')
const configurations = ref([])
const configurationsLoading = ref(false)
const configurationsError = ref('')
const configurationsReady = ref(false)
const requiresReselection = ref(false)
let configurationsSequence = 0
const selectedTarget = computed(() => configurations.value.find(item => String(item.id) === saveTargetId.value)
  || (!configurationsReady.value && !requiresReselection.value && initial?.id != null && saveTargetId.value === String(initial.id) ? initial : null))
const targetCode = computed(() => selectedTarget.value?.comparisonCode || selectedTarget.value?.tableName || '')
const isReregistering = computed(() => Boolean(selectedTarget.value?.deleted))
const selectionMessage = computed(() => !analysis.value ? '' : requiresReselection.value
  ? '配置已变化，请刷新同表配置后重新选择新增或覆盖目标。'
  : configurationsReady.value && saveTargetId.value !== 'new' && !selectedTarget.value
    ? '原覆盖目标已不可用，请重新选择新增或其它同表配置。' : '')
const displayName = ref(initial?.configurationName || initial?.displayName || '默认配置')
const initialSql = initial?.customSql ?? initial?.customSqlDraft
const lockedSource = initialSql?.sourceTableName || initial?.sourceTableName || initial?.tableName || ''
const sql = ref(initialSql?.sql ?? '')
const targetDraft = ref(initialSql?.targetSql ?? null)
const separateTarget = ref(Boolean(initialSql?.targetSql))
// The target draft survives switching back to shared SQL until the dialog closes.
const hasPairDraft = computed(() => targetDraft.value != null)
const targetSql = computed(() => separateTarget.value ? targetDraft.value : null)
const setSeparateTarget = enabled => {
  if (enabled && targetDraft.value == null) targetDraft.value = sql.value
  separateTarget.value = enabled
}
const pendingLegacyLimit = ref(initial?.pendingLegacyLimit ?? initial?.compareLimit ?? null)
const legacyLimitError = ref(initial?.legacyLimitError || '')
const hasPendingLegacyLimit = computed(() => pendingLegacyLimit.value != null)
const preparingDraft = ref(false)
let prepareSequence = 0
let applyingPreparedSql = false
const sampleLimitMode = ref(initial?.sampleLimit === -1 ? 'ALL' : 'LIMITED')
const sampleLimit = ref(initial?.sampleLimit === -1 ? DEFAULT_SAMPLE_LIMIT : initial?.sampleLimit ?? DEFAULT_SAMPLE_LIMIT)
const partitionNum = ref(initial?.partitionNum ?? DEFAULT_PARTITION_NUM)
const useDefaultCreationParameters = computed(() => !props.canConfigurePartitions && !selectedTarget.value)
const protectedSampleLimit = computed(() => selectedTarget.value?.sampleLimit ?? DEFAULT_SAMPLE_LIMIT)
const visibleSampleLimitMode = computed(() => props.canConfigurePartitions ? sampleLimitMode.value : protectedSampleLimit.value === -1 ? 'ALL' : 'LIMITED')
const visibleSampleLimit = computed(() => props.canConfigurePartitions ? sampleLimit.value : protectedSampleLimit.value === -1 ? DEFAULT_SAMPLE_LIMIT : protectedSampleLimit.value)
const visiblePartitionNum = computed(() => props.canConfigurePartitions ? partitionNum.value : selectedTarget.value?.partitionNum ?? DEFAULT_PARTITION_NUM)
const maxPartitionNum = ref(initial?.maxPartitionNum ?? 64)
const analysis = ref(null)
const registeredTableName = computed(() => analysis.value?.sourceTableName || lockedSource)
const registeredTableComment = computed(() => analysis.value?.sourceTableComment !== undefined
  ? analysis.value.sourceTableComment
  : initial?.tableComment ?? '')
const initialFieldNames = (initial?.fields || []).map(field => field.columnName || field.name)
const fieldChoices = ref(initialFieldNames.length ? initialFieldNames : null)
const resultNames = computed(() => new Set((analysis.value?.resultColumns || []).map(column => column.columnName)))
const selectedNames = computed(() => (fieldChoices.value || []).filter(name => resultNames.value.has(name)))
const removedFields = computed(() => hasPairDraft.value && analysis.value
  ? (fieldChoices.value || []).filter(name => !resultNames.value.has(name)) : [])
const selectedIndexName = ref('')
const selectedKeySnapshot = ref(null)
const keyOptions = computed(() => {
  const options = Array.isArray(analysis.value?.keyOptions) ? analysis.value.keyOptions : []
  return options.filter(option => option && ['PRIMARY_KEY', 'UNIQUE_INDEX'].includes(option.indexType)
    && Array.isArray(option.columnNames) && option.columnNames.length > 0
    && option.columnNames.every(name => resultNames.value.has(name)))
})
const keyNames = computed(() => keyOptions.value.find(option => option.indexName === selectedIndexName.value)?.columnNames || [])
const analyzedInput = ref('')
const analyzedTarget = ref(null)
const analysisCurrent = computed(() => analysis.value && analyzedInput.value === sql.value && analyzedTarget.value === targetSql.value)
const isConvertedDraft = Boolean(initial?.customSqlDraft && !initial.customSql)
const savedKey = initial?.comparisonKey
const hasPhysicalKey = computed(() => isConvertedDraft
  || (hasPairDraft.value && ['PRIMARY_KEY', 'UNIQUE_INDEX'].includes(savedKey?.indexType)))
let restoreSavedKey = Boolean(initial?.customSql || (isConvertedDraft && savedKey))
const analyzing = ref(false)
const analysisError = ref('')
let analysisSequence = 0

watch([sql, targetSql], () => {
  if (!applyingPreparedSql) {
    prepareSequence++
    preparingDraft.value = false
  }
  analysisSequence++
  configurationsSequence++
  if (!applyingPreparedSql) saveTargetId.value = requiresReselection.value ? '' : hasSavedRegistration && !props.createAdditionalConfiguration ? String(initial.id) : 'new'
  configurations.value = []
  configurationsReady.value = false
  configurationsLoading.value = false
  configurationsError.value = ''
  analyzing.value = false
  analysis.value = null
  analyzedInput.value = ''
  analyzedTarget.value = null
  if (!applyingPreparedSql && !hasPairDraft.value) fieldChoices.value = null
  selectedIndexName.value = ''
  if (!hasPairDraft.value && !isConvertedDraft && !applyingPreparedSql) {
    selectedKeySnapshot.value = null
    restoreSavedKey = false
  }
  analysisError.value = ''
  emit('clear-error')
})
const validationMessage = computed(() => {
  if (displayName.value.trim().length > 200) return '配置名称不能超过 200 个字符'
  if (new TextEncoder().encode(sql.value).length > 65535) return 'SQL 的 UTF-8 大小不能超过 65535 字节'
  if (separateTarget.value && !targetSql.value?.trim()) return '请输入目标库 SQL'
  if (separateTarget.value && new TextEncoder().encode(targetSql.value).length > 65535) return '目标库 SQL 的 UTF-8 大小不能超过 65535 字节'
  if (!analysisCurrent.value) return '请先校验并解析 SQL'
  if (!Array.isArray(analysis.value.keyOptions)) return '解析响应缺少来源索引信息，请确认服务版本后重新解析'
  if (!keyOptions.value.length) return '结果字段未覆盖来源表的完整主键或唯一索引，普通索引不支持，请修改 SQL 后重新解析'
  if (!selectedIndexName.value) {
    const previousKey = selectedKeySnapshot.value || (restoreSavedKey && savedKey)
    if (hasPairDraft.value && previousKey?.columnNames?.length) {
      return `此前的结果比对键（${previousKey.columnNames.join('、')}）已失效，请重新选择比对键`
    }
    return '请选择来源比对键'
  }
  if (!selectedNames.value.length) return '请选择参与比对的结果字段'
  if (hasPendingLegacyLimit.value) return separateTarget.value
    ? '请核对两侧 SQL 的范围，然后选择“改用当前 SQL 范围”'
    : '请明确带入历史范围或改用当前 SQL 范围后再保存'
  if (!Number.isInteger(maxPartitionNum.value) || maxPartitionNum.value < 1 || maxPartitionNum.value > 256) return '最大hash分区数必须为 1 至 256 的整数'
  if (props.canConfigurePartitions && sampleLimitMode.value !== 'ALL' && (!Number.isInteger(sampleLimit.value) || sampleLimit.value < 0 || sampleLimit.value > 10000)) return '样本数必须为 0 至 10000 的整数'
  if (props.canConfigurePartitions && (!Number.isInteger(partitionNum.value) || partitionNum.value < 1 || partitionNum.value > 256)) return '读取分区数必须为 1 至 256 的整数'
  return ''
})
const canResolveLegacyLimit = computed(() => !props.saving && !analyzing.value && !preparingDraft.value
  && analysisCurrent.value && keyNames.value.length > 0 && selectedNames.value.length > 0)
const canSave = computed(() => !props.saving && !analyzing.value && !preparingDraft.value && !validationMessage.value
  && configurationsReady.value && !configurationsLoading.value && !configurationsError.value
  && !requiresReselection.value && (saveTargetId.value === 'new' || Boolean(selectedTarget.value)))
const errorMessage = computed(() => analysisError.value || props.saveError?.message || '')

const selectSaveTarget = id => {
  if (props.saving || preparingDraft.value || !configurationsReady.value || configurationsLoading.value || configurationsError.value) return
  if (id !== 'new' && !configurations.value.some(item => String(item.id) === id)) return
  saveTargetId.value = id
  requiresReselection.value = false
  emit('clear-error')
}
const sourceOf = item => item.sourceTableName || item.customSql?.sourceTableName || item.tableName
const schemaOf = item => String(item.schemaName || item.sourceSchemaName || item.sourceSchema || '').trim().toLowerCase()
const reloadConfigurations = async () => {
  if (!analysisCurrent.value || props.saving) return
  const request = ++configurationsSequence
  const requestedSql = sql.value
  const requestedTarget = targetSql.value
  const source = analysis.value.sourceTableName
  const schema = schemaOf(analysis.value)
  configurationsLoading.value = true
  configurationsReady.value = false
  configurationsError.value = ''
  try {
    const result = requestedTarget == null
      ? await props.loadConfigurations(requestedSql)
      : await props.loadConfigurations(requestedSql, requestedTarget)
    if (request !== configurationsSequence || !analysisCurrent.value) return
    if (!Array.isArray(result)) throw new Error('同表配置响应格式不正确，请确认服务版本后重试')
    const items = result.filter(item => item?.id != null && !item.deleted && sourceOf(item) === source
      && (!schema || !schemaOf(item) || schemaOf(item) === schema))
    if (initial?.deleted && !props.createAdditionalConfiguration && sourceOf(initial) === source
      && (!schema || !schemaOf(initial) || schemaOf(initial) === schema)) {
      if (items.some(item => String(item.id) === String(initial.id))) {
        // Someone restored this record after it was opened. Keep only the active
        // snapshot and require an explicit choice before changing that version.
        saveTargetId.value = ''
        requiresReselection.value = true
      } else items.push(initial)
    }
    let baseColumns = []
    let metadataError = ''
    if (items.some(item => !item.customSql)) {
      try {
        baseColumns = await props.loadColumns(source)
        if (!Array.isArray(baseColumns)) throw new Error('来源字段元数据响应格式不正确')
      }
      catch (error) { metadataError = error?.message || '来源字段元数据加载失败' }
    }
    if (request !== configurationsSequence || !analysisCurrent.value) return
    configurations.value = items.map(item => {
      let previewSql = ''
      try {
        if (!item.customSql && hasLegacyWhere(item) && metadataError) throw new Error(metadataError)
        previewSql = (item.customSql || createCustomSqlDraft(item, baseColumns).customSqlDraft).sql
        if (!item.customSql) {
          if (metadataError) throw new Error(metadataError)
          const availableNames = new Set(baseColumns.map(column => column.columnName))
          const missingNames = (item.fields || []).map(field => field.columnName || field.name)
            .filter(name => !availableNames.has(name))
          if (missingNames.length) throw new Error(`来源表中不存在登记字段：${missingNames.join('、')}`)
        }
        return { ...item, previewSql }
      } catch (error) { return { ...item, previewSql, previewError: error?.message || '无法生成 SQL 预览' } }
    })
    configurationsReady.value = true
  } catch (error) {
    if (request === configurationsSequence && analysisCurrent.value) {
      configurations.value = []
      configurationsError.value = error?.message || '同表配置加载失败，请重试'
    }
  } finally {
    if (request === configurationsSequence) configurationsLoading.value = false
  }
}
watch(() => props.saveError, error => {
  if (error?.status !== 409) return
  requiresReselection.value = true
  saveTargetId.value = ''
  configurationsReady.value = false
  configurations.value = []
})

const analyze = async () => {
  const requestedSql = sql.value
  const requestedTarget = targetSql.value
  const request = ++analysisSequence
  const previousKey = selectedKeySnapshot.value
  selectedIndexName.value = ''
  analysisError.value = ''
  analysis.value = null
  configurationsSequence++
  configurationsReady.value = false
  configurations.value = []
  configurationsError.value = ''
  emit('clear-error')
  analyzing.value = true
  try {
    const result = requestedTarget == null
      ? await props.analyzeSql(requestedSql)
      : await props.analyzeSql(requestedSql, requestedTarget)
    if (request !== analysisSequence || sql.value !== requestedSql || targetSql.value !== requestedTarget) return
    if (requestedTarget != null && !result?.targetSql?.trim()) {
      throw new Error('解析响应缺少目标库 SQL，请确认后端版本后重新解析')
    }
    if (lockedSource && result.sourceTableName?.toLocaleLowerCase() !== lockedSource.toLocaleLowerCase()) {
      analysisError.value = `登记表在创建后固定为 ${lockedSource}`
      return
    }
    analysis.value = result
    analyzedInput.value = requestedSql
    analyzedTarget.value = requestedTarget
    if (fieldChoices.value == null || (!hasPairDraft.value && !fieldChoices.value.length)) fieldChoices.value = [...resultNames.value]
    else if (!hasPairDraft.value) fieldChoices.value = selectedNames.value
    const options = keyOptions.value
    let preferredKey = null
    if (previousKey) {
      preferredKey = options.find(option => option.indexName === previousKey.indexName && option.indexType === previousKey.indexType
        && option.columnNames.length === previousKey.columnNames.length
        && option.columnNames.every((name, index) => name === previousKey.columnNames[index]))
    } else if (restoreSavedKey && hasPhysicalKey.value && savedKey) {
      const savedNames = savedKey.columnNames || []
      const matches = options.filter(option => (!savedKey.indexName || option.indexName === savedKey.indexName)
        && (!savedKey.indexType || option.indexType === savedKey.indexType)
        && option.columnNames.length === savedNames.length
        && option.columnNames.every((name, index) => name === savedNames[index]))
      preferredKey = matches.length === 1 ? matches[0] : null
    } else if (restoreSavedKey) {
      const savedNames = initial.comparisonKey?.columnNames || []
      const matches = options.filter(option => option.columnNames.length === savedNames.length
        && option.columnNames.every(name => savedNames.includes(name)))
      preferredKey = matches.find(option => option.indexType === 'PRIMARY_KEY')
        || (matches.length === 1 ? matches[0] : null)
    } else {
      preferredKey = options.length === 1 ? options[0] : null
    }
    if (preferredKey) selectIndex(preferredKey.indexName)
    await reloadConfigurations()
  } catch (error) {
    if (request === analysisSequence) analysisError.value = error?.message || 'SQL 解析失败，请修正后重试'
  } finally {
    if (request === analysisSequence) analyzing.value = false
  }
}
const toggleField = (name, selected) => {
  if (keyNames.value.includes(name)) return
  fieldChoices.value = selected ? [...fieldChoices.value, name] : fieldChoices.value.filter(value => value !== name)
}
const selectIndex = indexName => {
  const option = keyOptions.value.find(key => key.indexName === indexName)
  if (!option) return
  selectedIndexName.value = indexName
  selectedKeySnapshot.value = { indexName, indexType: option.indexType, columnNames: [...option.columnNames] }
  for (const name of keyNames.value) {
    if (!fieldChoices.value.includes(name)) fieldChoices.value.push(name)
  }
}
const moveField = (index, offset) => {
  const name = selectedNames.value[index]
  const destination = fieldChoices.value.indexOf(selectedNames.value[index + offset])
  fieldChoices.value.splice(fieldChoices.value.indexOf(name), 1)
  fieldChoices.value.splice(destination, 0, name)
}
const restoreLegacyLimit = async () => {
  if (separateTarget.value || !canResolveLegacyLimit.value) return
  const request = ++prepareSequence
  const requestedSql = sql.value
  const requestedAnalysis = analysis.value
  preparingDraft.value = true
  legacyLimitError.value = ''
  try {
    const result = await props.prepareDraft({ sql: requestedSql, compareLimit: pendingLegacyLimit.value,
      resultKeyColumns: [...keyNames.value], resultColumns: requestedAnalysis.resultColumns })
    if (request !== prepareSequence || requestedSql !== sql.value || requestedAnalysis !== analysis.value) return
    if (!result?.sql?.trim() || result.sourceTableName?.toLowerCase() !== requestedAnalysis.sourceTableName?.toLowerCase()) {
      throw new Error('历史范围转换响应与来源表不一致，请重试')
    }
    applyingPreparedSql = true
    sql.value = result.sql
    await nextTick()
    applyingPreparedSql = false
    if (request !== prepareSequence) return
    pendingLegacyLimit.value = null
    preparingDraft.value = false
    await analyze()
  } catch (error) {
    if (request === prepareSequence) legacyLimitError.value = error?.message || '历史范围转换失败，请重试'
  } finally {
    if (request === prepareSequence) preparingDraft.value = false
  }
}
const useCurrentSqlRange = () => {
  if (!canResolveLegacyLimit.value) return
  pendingLegacyLimit.value = null
  legacyLimitError.value = ''
}
const close = () => {
  prepareSequence++
  analysisSequence++
  configurationsSequence++
  emit('close')
}
const save = () => {
  if (!canSave.value) return
  emit('save', {
    ...(selectedTarget.value ? { id: selectedTarget.value.id, version: selectedTarget.value.version } : {}),
    displayName: displayName.value.trim() || '默认配置',
    ...(!selectedTarget.value ? { createAdditionalConfiguration: true } : {}),
    sourceTableName: lockedSource || analysis.value.sourceTableName,
    sql: analysis.value.sql || sql.value,
    ...(separateTarget.value ? { targetSql: analysis.value.targetSql }
      : selectedTarget.value?.customSql?.targetSql ? { targetSql: null } : {}),
    fieldNames: [...selectedNames.value],
    resultKeyColumns: [...keyNames.value],
    compareLimit: null,
    maxPartitionNum: maxPartitionNum.value,
    ...(props.canConfigurePartitions ? { sampleLimit: sampleLimitMode.value === 'ALL' ? -1 : sampleLimit.value, partitionNum: partitionNum.value } : {}),
  }, { targetCode: targetCode.value, isReregistering: isReregistering.value })
}
onBeforeUnmount(() => { prepareSequence++; analysisSequence++; configurationsSequence++ })
</script>

<style scoped>
.custom-sql-backdrop { position: fixed; inset: 0; z-index: 1700; display: grid; place-items: center; padding: 20px; background: color-mix(in srgb, var(--text-primary) 35%, transparent); }
.custom-sql-dialog { width: min(1050px, calc(100vw - 40px)); max-height: 92vh; display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); color: var(--text-primary); }
header, footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 18px; border-bottom: 1px solid var(--border); }
footer { border-top: 1px solid var(--border); border-bottom: 0; justify-content: flex-end; }
h3, h4, p { margin: 0; }
header p, .help, small { color: var(--text-muted); font-size: 12px; line-height: 1.6; }
.custom-sql-body { display: grid; gap: 12px; padding: 18px; overflow: auto; }
label { display: grid; gap: 6px; font-size: 13px; }
input, select, textarea, button { padding: 8px 10px; border: 1px solid var(--border); border-radius: 4px; color: var(--text-primary); background: var(--bg-input); font: inherit; }
.target-toggle { display: flex; align-items: center; gap: 8px; justify-self: start; cursor: pointer; }
.target-toggle input { accent-color: var(--text-active); }
textarea { resize: vertical; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
button { cursor: pointer; background: var(--bg-card); }
button:disabled, input:disabled, select:disabled { opacity: .65; cursor: not-allowed; }
.primary { background: var(--text-active); color: var(--btn-primary-text); }
.analyze-button { justify-self: start; }
.source-metadata { display: grid; grid-template-columns: 100px minmax(0, 1fr); gap: 7px 12px; margin: 0; font-size: 13px; }
dd { margin: 0; overflow-wrap: anywhere; }
small { display: block; }
.result-columns { display: grid; gap: 10px; }
.columns-scroll { max-height: 280px; overflow: auto; border: 1px solid var(--border); }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 8px; text-align: left; border-bottom: 1px solid var(--border); }
th { position: sticky; top: 0; background: var(--code-header-bg); }
.output-order { display: grid; gap: 6px; padding-left: 24px; margin: 0; }
.output-order li { display: flex; align-items: center; gap: 8px; }
.output-order span { flex: 1; overflow-wrap: anywhere; }
.output-order b { color: var(--text-muted); font-size: 12px; }
.limits { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.limits input, .limits select { min-width: 0; }
.validation-message, .selection-message { font-size: 12px; color: var(--text-muted); }
.sql-error { padding: 10px; border: 1px solid var(--c-error-code-text); color: var(--c-error-code-text); background: var(--bg-card); }
.legacy-range { display: grid; gap: 8px; padding: 12px; border: 1px solid var(--border); border-radius: 4px; font-size: 13px; line-height: 1.6; }
@media (max-width: 700px) { .limits { grid-template-columns: 1fr; } }
</style>
