<template>
  <div class="comparison-editor-backdrop" data-testid="comparison-editor-backdrop">
    <section class="comparison-editor" role="dialog" aria-modal="true" aria-labelledby="comparison-editor-title">
      <header class="editor-header">
        <div>
          <h3 id="comparison-editor-title" data-testid="editor-title">{{ additionalConfiguration ? '新增同表配置' : isReregister ? '重新登记' : isEditing ? '编辑登记' : '新增登记' }}</h3>
          <p>选择 BASE 母库表并配置需要参与回放比对的字段</p>
        </div>
        <button type="button" class="icon-close" aria-label="关闭新增登记" :disabled="saving" @click="emit('close')">×</button>
      </header>

      <div class="editor-body">
        <section class="editor-block table-lookup">
          <div class="block-heading"><strong>1. 检索母库表</strong></div>
          <template v-if="!selectedTable">
            <div class="table-search">
              <input v-model="tableKeywordInput" data-testid="table-search-input" type="search" placeholder="输入至少 2 个字符，自动模糊查询表英文名或中文名" />
            </div>
            <div v-if="tableSearchExecuted" class="table-results">
              <div v-for="table in tableResults" :key="table.tableName" class="table-result-actions">
              <button
                type="button"
                class="table-result"
                data-testid="table-search-result"
                @click="selectTable(table)"
              >
                <span><strong>{{ table.tableName }}</strong><small>{{ table.tableComment }}</small></span>
                <em :class="table.registrationStatus.toLowerCase()">{{ table.registrationStatus === 'ACTIVE' ? '已登记 · 进入编辑' : table.registrationStatus === 'DELETED' ? '已删除 · 重新登记' : '未登记' }}</em>
              </button>
              <button v-if="table.registrationStatus !== 'UNREGISTERED'" type="button" class="text-button" data-testid="new-table-configuration" @click="selectTable(table, true)">新增同表配置</button>
              </div>
              <p v-if="!tableResults.length" class="empty-result">未检索到匹配的母库表</p>
            </div>
          </template>
          <div v-else class="selected-table" data-testid="selected-table">
            <Database :size="18" />
            <span><strong>{{ selectedTable.tableName }}</strong><small>{{ selectedTable.tableComment }}</small></span>
            <em :class="isEditing ? 'active' : 'unregistered'">{{ additionalConfiguration ? '新增独立配置' : isReregister ? '已删除 · 重新登记模式' : isEditing ? '已登记 · 编辑模式' : '未登记 · 新增模式' }}</em>
            <button v-if="!isEditing && !initialRegistration" type="button" class="text-button" :disabled="saving" @click="resetSelectedTable">重新选择表</button>
          </div>
          <label v-if="selectedTable" class="configuration-name-field">配置名称<input v-model="configurationName" data-testid="configuration-name" maxlength="200" :disabled="saving || isTableMissingCleanup" placeholder="默认配置" /></label>
          <p v-if="configurationName.trim().length > 200" class="registration-error" data-testid="configuration-name-error" role="alert">配置名称不能超过 200 个字符</p>
          <p v-if="isEditing || isReregister" class="configuration-code">固定标识：{{ selectedTable.comparisonCode || selectedTable.tableName }}</p>
        </section>

        <section ref="fieldsBlockRef" class="editor-block fields-block" tabindex="-1">
          <div class="block-heading"><strong>2. 选择并排序比对字段</strong><span>{{ isTableMissingCleanup ? '母库表已删除' : `母库 ${allColumns.length} 个` }} · 已选择 {{ selectedColumns.length }} 个</span></div>
          <div v-if="isTableMissingCleanup" class="table-missing-cleanup-warning" data-testid="table-missing-cleanup-warning">
            <strong>母库中已找不到该表</strong>
            <span>当前只能查看历史登记并删除当前配置，不能修改比对字段。</span>
          </div>
          <div v-if="isPrimaryKeyMissing" class="primary-key-missing-warning" data-testid="primary-key-missing-warning">
            <strong>该表没有主键或唯一索引，请联系 DBA 创建可用索引</strong>
            <span>创建完成后请重新打开登记页面。</span>
          </div>
          <label v-if="selectedTable && !isTableMissingCleanup" class="comparison-key-picker">
            <strong>选择索引</strong>
            <select data-testid="comparison-key-select" :value="keySelectionError ? '' : (comparisonKey?.indexName || '')"
              :disabled="saving || metadataLoading || !columnsLoaded || !keyOptions.length" @change="selectComparisonKey($event.target.value)">
              <option v-if="!comparisonKey" value="" disabled>请选择索引</option>
              <option v-if="comparisonKey && keySelectionError" value="" disabled>{{ formatComparisonKey(comparisonKey) }}（已失效）</option>
              <option v-for="key in keyOptions" :key="key.indexName" :value="key.indexName">{{ formatComparisonKey(key) }}</option>
            </select>
          </label>
          <p v-if="keySelectionError" class="registration-error" data-testid="comparison-key-error" role="alert">{{ keySelectionError }}</p>
          <div class="transfer-layout">
            <article class="field-panel">
              <header><strong>母库字段</strong><span>{{ availableColumns.length }} 个可选</span></header>
              <div class="field-tools">
                <input v-model.trim="fieldKeyword" data-testid="available-field-search" type="search" placeholder="单字段模糊搜索；顿号前精确匹配，最后一段模糊搜索" :disabled="isFieldMaintenanceDisabled" />
                <div class="field-filters">
                  <button type="button" data-testid="field-filter-all" :class="{ active: fieldFilter === 'ALL' }" :disabled="isFieldMaintenanceDisabled" @click="fieldFilter = 'ALL'">全部</button>
                  <button type="button" data-testid="field-filter-primary" :class="{ active: fieldFilter === 'PRIMARY_KEY' }" :disabled="isFieldMaintenanceDisabled" @click="fieldFilter = 'PRIMARY_KEY'">主键</button>
                  <button type="button" :class="{ active: fieldFilter === 'NON_PRIMARY_KEY' }" :disabled="isFieldMaintenanceDisabled" @click="fieldFilter = 'NON_PRIMARY_KEY'">非主键</button>
                </div>
              </div>
              <div class="selection-tools">
                <button type="button" data-testid="available-select-all" :disabled="isFieldMaintenanceDisabled" @click="selectAllAvailable">全选</button>
                <button type="button" data-testid="available-invert-selection" :disabled="isFieldMaintenanceDisabled" @click="invertAvailableSelection">反选</button>
                <span>已勾选 {{ availableSelection.length }} 个</span>
              </div>
              <div class="field-list-scroll" data-testid="available-fields">
                <label v-for="column in filteredAvailableColumns" :key="column.columnName" class="available-field-row" data-testid="available-field-row">
                  <input v-model="availableSelection" type="checkbox" :value="column.columnName" :data-testid="`available-field-${column.columnName}`" :disabled="isFieldMaintenanceDisabled" />
                  <span><strong>{{ column.columnName }}</strong><small>{{ column.columnComment || '暂无中文描述' }}</small></span>
                  <em>{{ column.dataType }}</em><b v-if="column.primaryKey" class="primary-key-marker">主键</b>
                </label>
                <div v-if="isTableMissingCleanup" class="field-panel-placeholder compact">母库已找不到该表，无可用字段</div>
                <div v-else-if="selectedTable && !filteredAvailableColumns.length" class="field-panel-placeholder compact">暂无可选字段</div>
                <div v-if="!selectedTable" class="field-panel-placeholder compact">请先选择母库表</div>
              </div>
            </article>
            <div class="transfer-actions"><button type="button" data-testid="move-fields-right" :disabled="isFieldMaintenanceDisabled || !availableSelection.length" @click="moveFieldsRight">添加 →</button><button type="button" data-testid="move-fields-left" :disabled="isFieldMaintenanceDisabled || !selectedSelection.length" @click="moveFieldsLeft">← 移除</button></div>
            <article class="field-panel" data-testid="selected-fields">
              <header><strong>已选比对字段</strong><span>{{ selectedColumns.length }} 个</span></header>
              <div class="field-tools selected-field-tools">
                <input v-model.trim="selectedFieldKeyword" data-testid="selected-field-search" type="search" placeholder="单字段模糊搜索；顿号前精确匹配，最后一段模糊搜索" :disabled="isFieldMaintenanceDisabled" />
                <div class="selection-actions">
                  <button type="button" data-testid="selected-select-all" :disabled="isFieldMaintenanceDisabled" @click="selectAllSelected">全选</button>
                  <button type="button" data-testid="selected-invert-selection" :disabled="isFieldMaintenanceDisabled" @click="invertSelectedSelection">反选</button>
                </div>
              </div>
              <div v-if="!isTableMissingCleanup && hasMissingSelectedColumns" class="missing-fields-warning" data-testid="missing-fields-warning">
                <strong>{{ missingSelectedColumns.length }} 个字段已从母库删除</strong>
                <span>请勾选失效字段并移除后再保存</span>
              </div>
              <div v-if="lastFieldMove" class="field-order-feedback" data-testid="field-order-feedback" aria-live="polite">
                <span>已将 {{ lastFieldMove.columnName }} 从第 {{ lastFieldMove.fromPosition }} 位移至第 {{ lastFieldMove.toPosition }} 位</span>
              </div>
              <TransitionGroup name="field-order" tag="ol" class="selected-preview field-list-scroll" data-testid="selected-fields-scroll">
                <li
                  v-for="entry in filteredSelectedColumns"
                  :key="entry.column.columnName"
                  :draggable="!isFieldMaintenanceDisabled && !entry.column.missingInBase"
                  data-testid="selected-field-row"
                  :data-missing-field="entry.column.missingInBase ? entry.column.columnName : undefined"
                  :class="{
                    'is-missing-in-base': entry.column.missingInBase,
                    'is-recently-moved': recentlyMovedFieldName === entry.column.columnName,
                  }"
                  @click="!isFieldMaintenanceDisabled && toggleSelectedColumn(entry.column.columnName)"
                  @dragstart="startDraggingField(entry)"
                  @dragover.prevent
                  @drop.stop="dropSelectedField(entry.index)"
                >
                  <input v-model="selectedSelection" type="checkbox" :value="entry.column.columnName" :disabled="isFieldMaintenanceDisabled || isProtectedComparisonKey(entry.column)" :title="isProtectedComparisonKey(entry.column) ? (comparisonKey?.indexType === 'UNIQUE_INDEX' ? '唯一索引字段，不可移除' : '母库主键，不可移除') : ''" @click.stop />
                  <i @click.stop>⋮⋮</i><span><strong>{{ entry.index + 1 }}. {{ entry.column.columnName }}</strong><small>{{ entry.column.columnComment }}</small></span>
                  <b v-if="isProtectedComparisonKey(entry.column) || (isTableMissingCleanup && entry.column.primaryKey)" :class="comparisonKey?.indexType === 'UNIQUE_INDEX' ? 'comparison-key-marker' : 'primary-key-marker'">{{ comparisonKey?.indexType === 'UNIQUE_INDEX' ? '唯一索引' : '主键' }}</b>
                  <b v-if="entry.column.missingInBase" class="missing-field-marker">母库已删除</b>
                  <button type="button" :data-testid="`move-selected-up-${entry.column.columnName}`" :disabled="isFieldMaintenanceDisabled || entry.column.missingInBase || entry.index === 0" title="上移" @click.stop="moveSelected(entry.index, -1)">↑</button>
                  <button type="button" :data-testid="`move-selected-down-${entry.column.columnName}`" :disabled="isFieldMaintenanceDisabled || entry.column.missingInBase || entry.index === selectedColumns.length - 1" title="下移" @click.stop="moveSelected(entry.index, 1)">↓</button>
                </li>
              </TransitionGroup>
            </article>
          </div>
        </section>

        <section v-if="selectedTable" class="editor-block scope-block">
          <div class="block-heading">
            <span>需要过滤或限制行数时，使用自定义 SQL。</span>
            <button v-if="!isTableMissingCleanup" type="button" class="custom-sql-filter-button"
              data-testid="use-custom-sql-filter" :disabled="!canConvertToCustomSql" @click="convertToCustomSql">使用自定义 SQL</button>
          </div>
          <div v-if="legacyWhere" class="legacy-where" data-testid="legacy-where-preview">
            <strong>历史过滤条件（只读）</strong>
            <span v-if="!isTableMissingCleanup && !copyRequiresCustomSql">保存时保留原条件。需要修改过滤时，请点击「使用自定义 SQL」。</span>
            <pre>{{ legacyWherePreview }}</pre>
          </div>
          <div v-if="compareLimit != null" class="legacy-where" data-testid="legacy-limit-preview">
            <strong>历史行数范围（只读）</strong>
            <span v-if="!isTableMissingCleanup && !copyRequiresCustomSql">保存时保留原范围。需要修改时，请使用自定义 SQL。</span>
            <pre>{{ legacyLimitPreview }}</pre>
          </div>
          <p v-if="compareLimitError" class="registration-error" role="alert">{{ compareLimitError }}</p>
          <p v-if="legacyWhereError && columnsLoaded" class="registration-error" role="alert">{{ legacyWhereError }}</p>
          <p v-if="scopeBackendErrors.length" class="registration-error" role="alert">
            {{ scopeBackendErrors.join('；') }}
          </p>
          <div v-if="orderingPrimaryKeyWarning" class="missing-fields-warning ordering-primary-key-warning" data-testid="ordering-primary-key-warning">
            <strong>排序主键已变更</strong>
            <span>原顺序：{{ orderingPrimaryKeyWarning.saved.join('、') }}</span>
            <span>当前顺序：{{ orderingPrimaryKeyWarning.current.join('、') }}</span>
            <span>保存后将按当前母库主键顺序刷新。</span>
          </div>
        </section>

        <section v-if="selectedTable" class="editor-block comparison-parameter">
          <label for="editor-sample-mode">样本数</label>
          <select id="editor-sample-mode" :value="effectiveSampleMode" data-testid="editor-sample-mode"
            :disabled="!canConfigureSampleLimit || isFieldMaintenanceDisabled" aria-describedby="editor-sample-help"
            @change="sampleLimitMode = $event.target.value">
            <option value="LIMITED">指定数量</option><option value="ALL">全量</option>
          </select>
          <input v-show="effectiveSampleMode === 'LIMITED'" ref="sampleLimitInputRef" id="editor-sample-limit" data-testid="editor-sample-limit"
            aria-label="指定样本数" :value="effectiveSampleQuantity"
            type="number" min="0" max="10000" step="1"
            :disabled="effectiveSampleMode === 'ALL' || !canConfigureSampleLimit || isFieldMaintenanceDisabled"
            :aria-invalid="Boolean(sampleLimitError)" aria-describedby="editor-sample-help"
            @input="sampleLimit = $event.target.value === '' ? '' : Number($event.target.value)" />
          <span id="editor-sample-help">指定数量为 0–10000 条，默认 100 条；0 表示仅汇总。全量保存比对范围内的全部差异行，字段值展示长度沿用现有限制。{{ samplePermissionHelp }}</span>
          <p v-if="sampleLimitError" class="registration-error" role="alert">{{ sampleLimitError }}</p>
        </section>

        <section v-if="selectedTable" class="editor-block comparison-parameter">
          <label for="editor-max-partition-num">最大hash分区数</label>
          <input ref="maxPartitionNumInputRef" id="editor-max-partition-num" v-model.number="maxPartitionNum" data-testid="editor-max-partition-num"
            type="number" min="1" max="256" step="1" :disabled="isFieldMaintenanceDisabled"
            :aria-invalid="Boolean(maxPartitionNumError)" aria-describedby="editor-max-partition-help" />
          <span id="editor-max-partition-help">1–256 的整数，默认 64；用于控制比对最大hash分区数。</span>
          <p v-if="maxPartitionNumError" class="registration-error" role="alert">{{ maxPartitionNumError }}</p>
        </section>


      </div>

      <p v-if="metadataError" class="registration-error save-error" data-testid="registration-metadata-error" role="alert">
        {{ metadataError }}
        <button type="button" data-testid="retry-registration-metadata" @click="retryMetadata?.()">重试</button>
      </p>
      <p v-if="saveError?.type === 'SAVE_FAILED'" class="registration-error save-error" data-testid="registration-save-error" role="alert">{{ saveError.message }}</p>

      <footer class="editor-footer">
        <div class="editor-save-guidance">
          <span class="editor-current-table">{{ selectedTable ? `当前：${selectedTable.tableName}` : '请先检索并选择母库表' }}</span>
          <div v-if="saveBlockers.length" class="save-blockers" data-testid="registration-save-hint" role="status" aria-live="polite">
            <span>{{ saveHintText }}</span>
            <button type="button" class="save-guidance-button" data-testid="go-to-save-blocker" @click="goToSaveBlocker">{{ saveBlockers[0].required ? '去填写' : '去查看' }}</button>
          </div>
        </div>
        <div class="editor-footer-actions">
          <button type="button" :disabled="saving" @click="emit('close')">取消</button>
          <button type="button" ref="saveButton" data-testid="submit-registration" :class="isDeleteAction ? 'danger' : 'primary'" :disabled="!canSubmit" :title="hasMissingSelectedColumns && !isTableMissingCleanup ? '请先移除母库已删除字段' : ''" @click="submitRegistration">{{ saving ? '保存中…' : isTableMissingCleanup ? '删除当前配置' : isDeleteMode ? '删除登记' : '保存' }}</button>
        </div>
      </footer>
    </section>
    <section v-if="deleteConfirmationVisible" class="delete-confirmation" data-testid="delete-confirmation" role="alertdialog" aria-modal="true">
      <h4>确认删除登记</h4>
      <p>{{ isTableMissingCleanup ? '母库表已删除，继续后将删除当前配置，历史审计仍会保留。' : '当前表的比对字段已全部移除，继续后将删除当前配置，历史记录仍会保留。' }}</p>
      <p v-if="saveError?.type === 'SAVE_FAILED'" class="registration-error" role="alert">{{ saveError.message }}</p>
      <div><button type="button" :disabled="saving" @click="deleteConfirmationVisible = false">返回检查</button><button type="button" class="danger" data-testid="confirm-delete-registration" :disabled="saving" @click="confirmDelete">确认删除</button></div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Database } from 'lucide-vue-next'
import { loadBaseColumns, searchBaseTables, searchTechnologyOwners } from '../../api/replayDatabaseComparison.js'
import { buildScopePreview, validateScopeDraft } from './replayDatabaseComparisonScope.js'
import { hasLegacyCompareLimit, hasLegacyWhere } from './replayDatabaseComparisonSqlDraft.js'

const props = defineProps({
  registrations: { type: Array, default: () => [] },
  initialRegistration: { type: Object, default: null },
  searchUsers: { type: Function, default: searchTechnologyOwners },
  loadColumns: { type: Function, default: loadBaseColumns },
  loadKeys: { type: Function, default: null },
  searchTables: { type: Function, default: keyword => searchBaseTables(keyword, 20) },
  loadRegistration: { type: Function, default: null },
  saveError: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  canConfigureSampleLimit: { type: Boolean, default: false },
  createAdditionalConfiguration: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'save', 'delete', 'edit-custom-sql', 'change-table'])
const saveButton = ref(null)
defineExpose({ focusSave: () => saveButton.value?.focus({ preventScroll: true }) })

const DEFAULT_SAMPLE_LIMIT = 100
const DEFAULT_PARTITION_NUM = 1
const domains = ['存款组', '贷款组', '公共组', '结算组', '平台组']
const tableKeywordInput = ref('')
const tableSearchExecuted = ref(false)
const selectedTable = ref(null)
const additionalConfiguration = ref(props.createAdditionalConfiguration)
const configurationName = ref(props.initialRegistration?.configurationName || '默认配置')
const partitionNum = ref(DEFAULT_PARTITION_NUM)
const allColumns = ref([])
const columnsLoaded = ref(false)
const keyOptions = ref([])
const comparisonKey = ref(null)
const formatComparisonKey = key => `${key.indexType === 'PRIMARY_KEY' ? '主键' : '唯一索引'} · ${key.indexName} · ${key.columnNames.join('、')}`
const sameKey = (left, right) => Boolean(left && right && left.indexName === right.indexName
  && left.indexType === right.indexType && JSON.stringify(left.columnNames) === JSON.stringify(right.columnNames))
const keySelectionError = computed(() => {
  if (!columnsLoaded.value || !comparisonKey.value || isTableMissingCleanup.value) return ''
  const selected = comparisonKey.value
  return keyOptions.value.some(key => sameKey(key, selected))
    && selected.columnNames.every(name => allColumns.value.some(column => column.columnName === name))
    ? '' : `索引 ${selected.indexName} 已删除或发生变化，请重新选择索引。`
})
const metadataLoading = ref(false)
const metadataError = ref('')
const retryMetadata = ref(null)
const selectedColumns = ref([])
const availableSelection = ref([])
const selectedSelection = ref([])
const fieldKeyword = ref('')
const selectedFieldKeyword = ref('')
const fieldFilter = ref('ALL')
const draggedFieldIndex = ref(-1)
const lastFieldMove = ref(null)
const recentlyMovedFieldName = ref('')
const deleteConfirmationVisible = ref(false)
const groupOwnerOptions = ref([])
const groupOwnerError = ref('')
const showRequiredErrors = ref(false)
const domainInputRef = ref(null)
const groupOwnerInputRef = ref(null)
const fieldsBlockRef = ref(null)
const sampleLimitInputRef = ref(null)
const maxPartitionNumInputRef = ref(null)
const reconciledPrimaryKeySignature = ref('')
const legacyWhere = ref(null)
const compareLimit = ref(null)
const orderingPrimaryKeyNames = ref(null)
const sampleLimit = ref(DEFAULT_SAMPLE_LIMIT)
const sampleLimitMode = ref('LIMITED')
const maxPartitionNum = ref(64)
const maxPartitionNumError = computed(() =>
  !Number.isInteger(maxPartitionNum.value) || maxPartitionNum.value < 1 || maxPartitionNum.value > 256
    ? '最大hash分区数必须为 1 至 256 的整数' : '')
const useCopyDefaults = computed(() => additionalConfiguration.value && !props.canConfigureSampleLimit)
const effectiveSampleMode = computed(() => useCopyDefaults.value ? 'LIMITED' : sampleLimitMode.value)
const effectiveSampleQuantity = computed(() => useCopyDefaults.value ? DEFAULT_SAMPLE_LIMIT : sampleLimit.value)
const effectiveSampleLimit = computed(() => effectiveSampleMode.value === 'ALL' ? -1 : effectiveSampleQuantity.value)
const effectivePartitionNum = computed(() => useCopyDefaults.value ? DEFAULT_PARTITION_NUM : partitionNum.value)
const samplePermissionHelp = computed(() => {
  if (props.canConfigureSampleLimit) return ''
  return useCopyDefaults.value ? '此副本使用默认样本数 100 条。' : '仅有配置权限的人员可修改。'
})
const hasInvalidSampleLimit = computed(() => effectiveSampleMode.value !== 'ALL'
  && (!Number.isInteger(effectiveSampleQuantity.value) || effectiveSampleQuantity.value < 0 || effectiveSampleQuantity.value > 10000))
const sampleLimitError = computed(() => props.canConfigureSampleLimit && hasInvalidSampleLimit.value
  ? '样本数必须为 0 至 10000 的整数' : '')
const orderingPrimaryKeyWarning = computed(() => {
  const validation = selectedTable.value?.metadataValidation
  if (!validation?.orderingPrimaryKeyChanged) return null
  return {
    saved: validation.savedOrderingPrimaryKeyNames || [],
    current: validation.currentOrderingPrimaryKeyNames || [],
  }
})
const form = reactive({ domain: '', groupOwnerUsername: '', groupOwnerName: '', groupOwnerDisplay: '' })

const tableResults = ref([])
const isEditing = computed(() => !additionalConfiguration.value && selectedTable.value?.registrationStatus === 'ACTIVE')
const isReregister = computed(() => !additionalConfiguration.value && selectedTable.value?.registrationStatus === 'DELETED')
const isTableMissingCleanup = computed(() => selectedTable.value?.metadataValidation?.status === 'TABLE_MISSING')
const isPrimaryKeyMissing = computed(() => Boolean(
  selectedTable.value
  && columnsLoaded.value
  && !isTableMissingCleanup.value
  && keyOptions.value.length === 0
))
const isFieldMaintenanceDisabled = computed(() => isTableMissingCleanup.value || isPrimaryKeyMissing.value
  || props.saving || metadataLoading.value || !columnsLoaded.value)
const isDeleteMode = computed(() => isEditing.value && columnsLoaded.value && selectedColumns.value.length === 0)
const isDeleteAction = computed(() => isTableMissingCleanup.value || isDeleteMode.value)
const missingSelectedColumns = computed(() => selectedColumns.value.filter(column => column.missingInBase))
const hasMissingSelectedColumns = computed(() => missingSelectedColumns.value.length > 0)
const copyRequiresCustomSql = computed(() => additionalConfiguration.value
  && (Boolean(legacyWhere.value) || hasLegacyCompareLimit({ compareLimit: compareLimit.value })))
const legacyWhereError = computed(() => {
  if (!legacyWhere.value) return ''
  const condition = legacyWhere.value.condition
  if (!Array.isArray(condition?.groups) || !condition.groups.every(group => Array.isArray(group?.conditions))) {
    return '历史过滤条件不完整，请检查登记详情。'
  }
  const errors = validateScopeDraft(condition, null, allColumns.value, { allowBlankText: true })
  return errors.map(error => error.reason).join('；')
})
const legacyWherePreview = computed(() => {
  const { condition, sql } = legacyWhere.value
  if (sql) return sql
  if (!condition) return '未取得原过滤条件'
  return legacyWhereError.value ? JSON.stringify(condition, null, 2) : buildScopePreview(condition, allColumns.value)
})
const compareLimitError = computed(() => validateScopeDraft(null, compareLimit.value)[0]?.reason || '')
const legacyLimitPreview = computed(() => {
  const order = orderingPrimaryKeyNames.value
  return [Array.isArray(order) && order.length ? `ORDER BY ${order.join(', ')}` : '', `LIMIT ${compareLimit.value}`]
    .filter(Boolean).join('\n')
})
const scopeBackendErrors = computed(() => {
  if (props.saveError?.type !== 'SCOPE_INVALID') return []
  return props.saveError.errors?.length ? props.saveError.errors.map(error => error.reason) : [props.saveError.message]
})
const canSubmit = computed(() => {
  if (props.saving || !selectedTable.value || metadataLoading.value) return false
  if (copyRequiresCustomSql.value || (additionalConfiguration.value && isTableMissingCleanup.value)) return false
  if (configurationName.value.trim().length > 200) return false
  if (metadataError.value && !columnsLoaded.value) return false
  if (isTableMissingCleanup.value) return true
  if (!columnsLoaded.value) return false
  if (isPrimaryKeyMissing.value || keySelectionError.value || !comparisonKey.value) return false
  if (isDeleteMode.value) return true
  if (hasMissingSelectedColumns.value) return false
  if (legacyWhereError.value || compareLimitError.value || sampleLimitError.value || maxPartitionNumError.value) return false
  return selectedColumns.value.length > 0
})
const canConvertToCustomSql = computed(() => {
  if (!selectedTable.value || isFieldMaintenanceDisabled.value || metadataError.value || isDeleteAction.value) return false
  if (keySelectionError.value || !comparisonKey.value || hasMissingSelectedColumns.value || !selectedColumns.value.length) return false
  if (configurationName.value.trim().length > 200 || hasInvalidSampleLimit.value || maxPartitionNumError.value) return false
  if (!Number.isInteger(effectivePartitionNum.value) || effectivePartitionNum.value < 1 || effectivePartitionNum.value > 256) return false
  return comparisonKey.value.columnNames.every(name => selectedColumns.value.some(column => column.columnName === name))
})
const saveBlockers = computed(() => {
  if (!selectedTable.value || isTableMissingCleanup.value) return []
  if (isPrimaryKeyMissing.value) return [{ key: 'fields', label: '该表没有主键或唯一索引，请联系 DBA 创建可用索引', standalone: true }]
  if (isDeleteMode.value) return []
  if (keySelectionError.value) return [{ key: 'fields', label: keySelectionError.value, standalone: true }]
  if (copyRequiresCustomSql.value) return [{ key: 'fields', label: '选择比对字段后，使用自定义 SQL 创建同表配置。', standalone: true }]
  const blockers = []
  if (hasMissingSelectedColumns.value) blockers.push({ key: 'fields', label: '移除母库已删除字段' })
  if (!selectedColumns.value.length) blockers.push({ key: 'fields', label: '选择比对字段' })
  if (compareLimitError.value) blockers.push({ key: 'fields', label: '使用自定义 SQL 修正历史行数限制' })
  if (sampleLimitError.value) blockers.push({ key: 'sample', label: '修正样本数' })
  if (maxPartitionNumError.value) blockers.push({ key: 'maxPartition', label: '修正最大hash分区数' })
  return blockers
})
const saveHintText = computed(() => saveBlockers.value[0]?.standalone
  ? saveBlockers.value[0].label
  : `保存前请完成：${saveBlockers.value.map(blocker => blocker.label).join('、')}`)
const goToSaveBlocker = async () => {
  const blocker = saveBlockers.value[0]
  if (!blocker) return
  showRequiredErrors.value = !isFieldMaintenanceDisabled.value
  await nextTick()
  const target = { fields: fieldsBlockRef.value, domain: domainInputRef.value, owner: groupOwnerInputRef.value, sample: sampleLimitInputRef.value, maxPartition: maxPartitionNumInputRef.value }[blocker.key]
  target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  target?.focus?.({ preventScroll: true })
}
const availableColumns = computed(() => {
  const selectedNames = new Set(selectedColumns.value.map(column => column.columnName))
  return allColumns.value.filter(column => !selectedNames.has(column.columnName))
})
const matchesFieldKeyword = (column, keyword) => {
  const normalizedKeyword = keyword.trim().toLocaleLowerCase()
  if (!normalizedKeyword) return true
  if (!keyword.includes('、')) {
    return `${column.columnName} ${column.columnComment}`.toLocaleLowerCase().includes(normalizedKeyword)
  }
  const segments = keyword.split('、')
  const currentSegment = segments.pop().trim().toLocaleLowerCase()
  const exactNames = new Set(segments
    .map(name => name.trim().toLocaleLowerCase())
    .filter(Boolean))
  const normalizedColumnName = column.columnName.toLocaleLowerCase()
  const matchesCurrentSegment = !currentSegment
    || `${column.columnName} ${column.columnComment}`.toLocaleLowerCase().includes(currentSegment)
  return exactNames.has(normalizedColumnName) || matchesCurrentSegment
}
const filteredAvailableColumns = computed(() => {
  return availableColumns.value.filter(column => {
    if (fieldFilter.value === 'PRIMARY_KEY' && !column.primaryKey) return false
    if (fieldFilter.value === 'NON_PRIMARY_KEY' && column.primaryKey) return false
    return matchesFieldKeyword(column, fieldKeyword.value)
  })
})
const filteredSelectedColumns = computed(() => {
  return selectedColumns.value
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => matchesFieldKeyword(column, selectedFieldKeyword.value))
})

let tableSearchTimer
let tableSearchRequestId = 0
let columnLoadRequestId = 0
let recentMoveTimer

watch(tableKeywordInput, value => {
  clearTimeout(tableSearchTimer)
  const keyword = value.trim()
  const requestId = ++tableSearchRequestId
  tableResults.value = []
  if (keyword.length < 2) {
    tableSearchExecuted.value = false
    return
  }
  tableSearchTimer = setTimeout(async () => {
    tableSearchExecuted.value = true
    try {
      const items = await props.searchTables(keyword, props.registrations)
      if (requestId === tableSearchRequestId) tableResults.value = items || []
    } catch {
      if (requestId === tableSearchRequestId) tableResults.value = []
    }
  }, 250)
})

const requestMetadata = (load, apply, requestId, label) => {
  if (requestId !== columnLoadRequestId) return
  metadataLoading.value = true
  metadataError.value = ''
  retryMetadata.value = null
  const fail = cause => {
    if (requestId !== columnLoadRequestId) return
    metadataLoading.value = false
    metadataError.value = `${label}：${cause?.message || cause || '请求失败'}`
    retryMetadata.value = () => requestMetadata(load, apply, requestId, label)
  }
  const complete = result => {
    if (requestId !== columnLoadRequestId) return
    metadataLoading.value = false
    apply(result)
  }
  try {
    const result = load()
    if (result?.then) Promise.resolve(result).then(complete).catch(fail)
    else complete(result)
  } catch (cause) {
    fail(cause)
  }
}

watch(() => props.saveError, saveError => {
  if (!['PRIMARY_KEY_CHANGED', 'PRIMARY_KEY_MISSING', 'COMPARISON_KEY_CHANGED'].includes(saveError?.type) || !selectedTable.value) return
  const requestId = ++columnLoadRequestId
  const tableName = selectedTable.value.tableName
  columnsLoaded.value = false
  requestMetadata(() => loadTableMetadata(tableName), metadata => {
    applyMetadata(metadata)
    if (props.loadKeys) {
      selectedColumns.value = mergeRegisteredFields(selectedColumns.value, allColumns.value)
      includeComparisonKeyColumns()
    } else {
      comparisonKey.value = keyOptions.value[0] || null
      selectedColumns.value = reconcileSelectedColumns(
        selectedColumns.value, allColumns.value, saveError.type === 'PRIMARY_KEY_CHANGED', 'edit',
      )
    }
    reconciledPrimaryKeySignature.value = primaryKeySignature(allColumns.value)
    selectedSelection.value = selectedSelection.value.filter(name => {
      const column = selectedColumns.value.find(candidate => candidate.columnName === name)
      return column && !isProtectedComparisonKey(column)
    })
  }, requestId, '母库字段刷新失败')
})

onBeforeUnmount(() => {
  columnLoadRequestId += 1
  clearTimeout(tableSearchTimer)
  clearTimeout(recentMoveTimer)
})

const mergeRegisteredFields = (registeredFields, currentColumns) => {
  const currentByName = new Map(currentColumns.map(column => [column.columnName, column]))
  return registeredFields.map((field, index) => {
    const fieldName = field.name || field.columnName
    return currentByName.get(fieldName) || {
    columnName: fieldName,
    columnComment: field.comment || '',
    dataType: '',
    primaryKey: Boolean(field.primaryKey),
    ordinalPosition: null,
    comparisonOrder: index + 1,
    missingInBase: true,
    }
  })
}

const isProtectedComparisonKey = column => Boolean(!column.missingInBase && comparisonKey.value?.columnNames
  .some(name => name.toLocaleLowerCase() === column.columnName?.toLocaleLowerCase()))

const currentPrimaryKeys = columns => columns
  .filter(column => column.primaryKey)
  .sort((left, right) => (
    (left.primaryKeyOrder ?? left.ordinalPosition ?? Number.MAX_SAFE_INTEGER)
    - (right.primaryKeyOrder ?? right.ordinalPosition ?? Number.MAX_SAFE_INTEGER)
  ))

// Keep the columns-only prop compatible for callers predating index metadata.
const loadTableMetadata = tableName => {
  if (props.loadKeys) return Promise.all([
    Promise.resolve().then(() => props.loadColumns(tableName)),
    Promise.resolve().then(() => props.loadKeys(tableName)),
  ]).then(([items, keys]) => ({ columns: items || [], keys: keys || [] }))
  const columns = props.loadColumns(tableName)
  const wrap = items => {
    const primaryColumns = currentPrimaryKeys(items || [])
    return { columns: items || [], keys: primaryColumns.length
      ? [{ indexName: 'PRIMARY', indexType: 'PRIMARY_KEY', columnNames: primaryColumns.map(column => column.columnName) }] : [] }
  }
  return columns?.then ? Promise.resolve(columns).then(wrap) : wrap(columns)
}
const applyMetadata = metadata => {
  allColumns.value = metadata.columns
  keyOptions.value = [...metadata.keys].sort((left, right) => (
    Number(right.indexType === 'PRIMARY_KEY') - Number(left.indexType === 'PRIMARY_KEY')
    || (left.indexName < right.indexName ? -1 : left.indexName > right.indexName ? 1 : 0)
  ))
  columnsLoaded.value = true
}
const includeComparisonKeyColumns = () => {
  const selectedNames = new Set(selectedColumns.value.map(column => column.columnName))
  const currentByName = new Map(allColumns.value.map(column => [column.columnName, column]))
  for (const name of comparisonKey.value?.columnNames || []) {
    if (!selectedNames.has(name) && currentByName.has(name)) selectedColumns.value.push(currentByName.get(name))
  }
  selectedSelection.value = selectedSelection.value.filter(name => !comparisonKey.value?.columnNames.includes(name))
  availableSelection.value = availableSelection.value.filter(name => !comparisonKey.value?.columnNames.includes(name))
}
const selectComparisonKey = indexName => {
  const selected = keyOptions.value.find(key => key.indexName === indexName)
  if (!selected) return
  const previousNames = new Set((comparisonKey.value?.columnNames || []).map(name => name.toLocaleLowerCase()))
  const nextNames = new Set(selected.columnNames.map(name => name.toLocaleLowerCase()))
  selectedColumns.value = selectedColumns.value.filter(column => {
    const name = column.columnName.toLocaleLowerCase()
    const isReplacedColumn = previousNames.has(name) || (selected.indexType === 'UNIQUE_INDEX' && column.primaryKey)
    return !isReplacedColumn || nextNames.has(name)
  })
  selectedSelection.value = selectedSelection.value.filter(name => !previousNames.has(name.toLocaleLowerCase()))
  comparisonKey.value = { ...selected, columnNames: [...selected.columnNames] }
  includeComparisonKeyColumns()
}

const primaryKeySignature = columns => currentPrimaryKeys(columns)
  .map(column => column.columnName.toLocaleLowerCase())
  .sort()
  .join('|')

const reconcileSelectedColumns = (registeredFields, currentColumns, primaryKeyChanged, mode) => {
  const restored = mergeRegisteredFields(registeredFields, currentColumns)
  if (mode === 'add' || mode === 'reregister') return currentPrimaryKeys(currentColumns)
  if (!primaryKeyChanged) return restored
  const keys = currentPrimaryKeys(currentColumns)
  const keyNames = new Set(keys.map(column => column.columnName))
  return [...keys, ...restored.filter(column => !keyNames.has(column.columnName))]
}

const mapHistoricalFields = registeredFields => registeredFields.map((field, index) => ({
  columnName: field.name || field.columnName,
  columnComment: field.comment || field.columnComment || '',
  dataType: field.dataType || '',
  primaryKey: Boolean(field.primaryKey),
  ordinalPosition: field.ordinalPosition ?? null,
  comparisonOrder: field.comparisonOrder || index + 1,
  missingInBase: false,
  existsInBase: false,
}))

const resetFieldOrderFeedback = () => {
  lastFieldMove.value = null
  recentlyMovedFieldName.value = ''
  clearTimeout(recentMoveTimer)
}

const selectTable = (table, createAdditional = props.createAdditionalConfiguration) => {
  emit('change-table')
  additionalConfiguration.value = createAdditional
  const requestId = ++columnLoadRequestId
  selectedTable.value = table
  columnsLoaded.value = false
  allColumns.value = []
  selectedColumns.value = []
  keyOptions.value = []
  comparisonKey.value = null
  legacyWhere.value = null
  compareLimit.value = null
  orderingPrimaryKeyNames.value = null
  metadataError.value = ''
  retryMetadata.value = null
  const matchesSelection = registration => registration?.id != null && registration.id === table.registrationId
    && (registration.sourceTableName || registration.customSql?.sourceTableName || registration.tableName)?.toLocaleLowerCase()
      === table.tableName?.toLocaleLowerCase()
  const initialRegistration = props.initialRegistration && matchesSelection(props.initialRegistration)
    ? props.initialRegistration : null
  const localRegistration = initialRegistration || props.registrations.find(matchesSelection)
  const applyRegistration = registration => {
    if (requestId !== columnLoadRequestId) return
    const hasHistoricalFilter = registration && !registration.customSql && hasLegacyWhere(registration)
    const hasHistoricalLimit = registration && !registration.customSql && hasLegacyCompareLimit(registration)
    if (additionalConfiguration.value && (hasHistoricalFilter || hasHistoricalLimit) && registration.fields?.length) {
      emit('edit-custom-sql', registration, true)
      return
    }
    if (registration?.customSql) {
      if (additionalConfiguration.value && !props.initialRegistration) registration = null
      else {
        emit('edit-custom-sql', registration, additionalConfiguration.value)
        return
      }
    }
    const selectedIdentity = {
      ...table,
      schemaName: registration?.schemaName || table.schemaName,
      tableName: registration?.sourceTableName || registration?.tableName || table.tableName,
      tableComment: registration?.tableComment ?? table.tableComment,
      comparisonCode: registration?.comparisonCode || registration?.tableName || table.comparisonCode || table.tableName,
      registrationId: registration ? registration.id : table.registrationId,
      registrationVersion: registration ? registration.version : table.registrationVersion,
      registrationStatus: registration?.deleted === true ? 'DELETED'
        : registration?.deleted === false ? 'ACTIVE' : table.registrationStatus,
      metadataValidation: registration?.metadataValidation || table.metadataValidation,
    }
    selectedTable.value = selectedIdentity
    const savedOrder = registration?.orderingPrimaryKeyNames
    orderingPrimaryKeyNames.value = savedOrder == null || (Array.isArray(savedOrder) && !savedOrder.length)
      ? registration?.comparisonKey?.columnNames ? [...registration.comparisonKey.columnNames] : null
      : Array.isArray(savedOrder) ? [...savedOrder] : savedOrder
    columnsLoaded.value = false
    const applyColumns = metadata => {
      if (requestId !== columnLoadRequestId) return
      applyMetadata(metadata)
      const mode = !registration ? 'add' : selectedIdentity.registrationStatus === 'DELETED'
        ? 'reregister'
        : selectedIdentity.registrationStatus === 'ACTIVE' ? 'edit' : 'add'
      const metadataValidation = selectedIdentity.metadataValidation
      comparisonKey.value = registration?.comparisonKey || keyOptions.value[0] || null
      if (orderingPrimaryKeyNames.value == null && comparisonKey.value?.columnNames) {
        orderingPrimaryKeyNames.value = [...comparisonKey.value.columnNames]
      }
      selectedColumns.value = props.loadKeys
        ? (mode === 'edit' ? mergeRegisteredFields(registration?.fields || [], allColumns.value) : [])
        : reconcileSelectedColumns(registration?.fields || [], allColumns.value, Boolean(metadataValidation?.primaryKeyChanged), mode)
      if (props.loadKeys) includeComparisonKeyColumns()
      reconciledPrimaryKeySignature.value = primaryKeySignature(allColumns.value)
      resetFieldOrderFeedback()
    }
    if (selectedIdentity.metadataValidation?.status === 'TABLE_MISSING') {
      allColumns.value = []
      columnsLoaded.value = false
      selectedColumns.value = mapHistoricalFields(registration?.fields || [])
      resetFieldOrderFeedback()
    } else {
      requestMetadata(() => loadTableMetadata(selectedIdentity.tableName), applyColumns, requestId, '母库字段加载失败')
    }
    form.domain = registration?.domain || ''
    form.groupOwnerUsername = registration?.groupOwnerUsername || registration?.groupOwnerEmpNo || ''
    form.groupOwnerName = registration?.groupOwnerName || registration?.groupOwner || ''
    form.groupOwnerDisplay = registration?.groupOwner || registration?.groupOwnerName || ''
    legacyWhere.value = hasHistoricalFilter
      ? { condition: registration.whereCondition ?? null, sql: registration.whereSql ?? null }
      : null
    compareLimit.value = registration?.compareLimit ?? null
    sampleLimitMode.value = registration?.sampleLimit === -1 ? 'ALL' : 'LIMITED'
    sampleLimit.value = registration?.sampleLimit === -1 ? DEFAULT_SAMPLE_LIMIT : registration?.sampleLimit ?? DEFAULT_SAMPLE_LIMIT
    maxPartitionNum.value = registration?.maxPartitionNum ?? 64
    configurationName.value = registration?.configurationName || '默认配置'
    partitionNum.value = registration?.partitionNum ?? DEFAULT_PARTITION_NUM
    groupOwnerOptions.value = []
    groupOwnerError.value = ''
    showRequiredErrors.value = false
    availableSelection.value = []
    selectedSelection.value = []
    fieldKeyword.value = ''
    selectedFieldKeyword.value = ''
    fieldFilter.value = 'ALL'
  }
  if (!initialRegistration && table.registrationStatus !== 'UNREGISTERED' && props.loadRegistration) {
    requestMetadata(() => props.loadRegistration(table.registrationId), applyRegistration, requestId, '登记信息加载失败')
  } else applyRegistration(localRegistration)
}

const invertSelection = (currentSelection, visibleNames) => {
  const visible = new Set(visibleNames)
  const selected = new Set(currentSelection)
  return [
    ...currentSelection.filter(name => !visible.has(name)),
    ...visibleNames.filter(name => !selected.has(name)),
  ]
}

const selectAllAvailable = () => { availableSelection.value = filteredAvailableColumns.value.map(column => column.columnName) }
const invertAvailableSelection = () => {
  availableSelection.value = invertSelection(availableSelection.value, filteredAvailableColumns.value.map(column => column.columnName))
}
const removableSelectedNames = () => filteredSelectedColumns.value
  .map(({ column }) => column)
  .filter(column => !isProtectedComparisonKey(column))
  .map(column => column.columnName)

const selectAllSelected = () => { selectedSelection.value = removableSelectedNames() }
const invertSelectedSelection = () => {
  selectedSelection.value = invertSelection(selectedSelection.value, removableSelectedNames())
}
const toggleSelectedColumn = columnName => {
  if (isFieldMaintenanceDisabled.value) return
  const column = selectedColumns.value.find(candidate => candidate.columnName === columnName)
  if (column && isProtectedComparisonKey(column)) return
  selectedSelection.value = selectedSelection.value.includes(columnName)
    ? selectedSelection.value.filter(name => name !== columnName)
    : [...selectedSelection.value, columnName]
}

const moveFieldsRight = () => {
  if (isFieldMaintenanceDisabled.value) return
  const selectedNames = new Set(availableSelection.value)
  selectedColumns.value.push(...allColumns.value.filter(column => selectedNames.has(column.columnName)))
  availableSelection.value = []
}

const moveFieldsLeft = () => {
  if (isFieldMaintenanceDisabled.value) return
  const removedNames = new Set(selectedSelection.value)
  selectedColumns.value = selectedColumns.value.filter(column => (
    isProtectedComparisonKey(column) || !removedNames.has(column.columnName)
  ))
  selectedSelection.value = []
}

const markRecentlyMoved = columnName => {
  recentlyMovedFieldName.value = columnName
  clearTimeout(recentMoveTimer)
  recentMoveTimer = setTimeout(() => {
    if (recentlyMovedFieldName.value === columnName) recentlyMovedFieldName.value = ''
  }, 1500)
}

const reorderSelectedField = (fromIndex, toIndex) => {
  if (isFieldMaintenanceDisabled.value) return
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= selectedColumns.value.length || toIndex >= selectedColumns.value.length || fromIndex === toIndex) return
  const beforeColumns = [...selectedColumns.value]
  const nextColumns = [...beforeColumns]
  const [field] = nextColumns.splice(fromIndex, 1)
  nextColumns.splice(toIndex, 0, field)
  selectedColumns.value = nextColumns
  lastFieldMove.value = {
    columnName: field.columnName,
    fromPosition: fromIndex + 1,
    toPosition: toIndex + 1,
  }
  markRecentlyMoved(field.columnName)
}

const moveSelected = (index, offset) => reorderSelectedField(index, index + offset)

const startDraggingField = entry => {
  draggedFieldIndex.value = entry.column.missingInBase ? -1 : entry.index
}

const dropSelectedField = targetIndex => {
  if (draggedFieldIndex.value < 0) return
  reorderSelectedField(draggedFieldIndex.value, targetIndex)
  draggedFieldIndex.value = -1
}

const searchGroupOwners = async () => {
  if (isFieldMaintenanceDisabled.value) return
  form.groupOwnerUsername = ''
  form.groupOwnerName = ''
  groupOwnerError.value = ''
  const keyword = form.groupOwnerDisplay.trim()
  if (!keyword) {
    groupOwnerOptions.value = []
    return
  }
  try {
    groupOwnerOptions.value = (await props.searchUsers(keyword))
      .filter(user => String(user.empNo || '').trim())
  } catch (cause) {
    groupOwnerOptions.value = []
    groupOwnerError.value = `科技负责人检索失败：${cause?.message || cause}`
  }
}

const selectGroupOwner = user => {
  if (!String(user.empNo || '').trim()) return
  form.groupOwnerUsername = user.username
  form.groupOwnerName = user.realName || user.displayName || user.username
  form.groupOwnerDisplay = user.displayName || user.realName || user.username
  groupOwnerOptions.value = []
  groupOwnerError.value = ''
}

const convertToCustomSql = () => {
  if (!canConvertToCustomSql.value) return
  const { schemaName, tableName, tableComment, comparisonCode, registrationId, registrationVersion } = selectedTable.value
  const retainsIdentity = isEditing.value || isReregister.value
  const code = retainsIdentity ? comparisonCode || tableName : tableName
  emit('edit-custom-sql', {
    id: retainsIdentity ? registrationId : null,
    version: retainsIdentity ? registrationVersion : null,
    deleted: isReregister.value,
    schemaName,
    tableName: code,
    comparisonCode: code,
    sourceTableName: tableName,
    tableComment,
    configurationName: configurationName.value.trim() || '默认配置',
    fields: selectedColumns.value.map((column, index) => ({
      ...column,
      name: column.columnName,
      comment: column.columnComment,
      comparisonOrder: index + 1,
    })),
    comparisonKey: { ...comparisonKey.value, columnNames: [...comparisonKey.value.columnNames] },
    whereCondition: legacyWhere.value?.condition ?? null,
    whereConditionConfigured: Boolean(legacyWhere.value),
    whereSql: legacyWhere.value?.sql ?? null,
    compareLimit: compareLimit.value,
    orderingPrimaryKeyNames: Array.isArray(orderingPrimaryKeyNames.value)
      ? [...orderingPrimaryKeyNames.value] : orderingPrimaryKeyNames.value,
    sampleLimit: effectiveSampleLimit.value,
    partitionNum: effectivePartitionNum.value,
    maxPartitionNum: maxPartitionNum.value,
  }, additionalConfiguration.value, allColumns.value)
}

const submitRegistration = () => {
  if (!canSubmit.value) return
  if (isDeleteAction.value) {
    deleteConfirmationVisible.value = true
    return
  }
  const finishSubmit = metadata => {
    applyMetadata(metadata)
    const normalizedLatestColumns = metadata.columns
    if (props.loadKeys && keySelectionError.value) {
      selectedColumns.value = mergeRegisteredFields(selectedColumns.value, allColumns.value)
      return
    }
    if (!props.loadKeys) comparisonKey.value = keyOptions.value[0] || null
    if (keyOptions.value.length === 0) {
      selectedColumns.value = selectedColumns.value.map((column, index) => {
        const latestColumn = normalizedLatestColumns.find(candidate => candidate.columnName === column.columnName)
        return latestColumn || { ...column, comparisonOrder: index + 1, missingInBase: true }
      })
      return
    }
    const latestSignature = primaryKeySignature(normalizedLatestColumns)
    if (!props.loadKeys && latestSignature !== reconciledPrimaryKeySignature.value) {
      selectedColumns.value = reconcileSelectedColumns(selectedColumns.value, normalizedLatestColumns, true, 'edit')
      selectedSelection.value = selectedSelection.value.filter(name => {
        const column = selectedColumns.value.find(candidate => candidate.columnName === name)
        return column && !isProtectedComparisonKey(column)
      })
      reconciledPrimaryKeySignature.value = latestSignature
      return
    }
    selectedColumns.value = selectedColumns.value.map((column, index) => {
    const latestColumn = normalizedLatestColumns.find(candidate => candidate.columnName === column.columnName)
    return latestColumn || { ...column, comparisonOrder: index + 1, missingInBase: true }
    })
    if (hasMissingSelectedColumns.value) return
    emit('save', {
    mode: isReregister.value ? 'reregister' : isEditing.value ? 'edit' : 'add',
    ...(!additionalConfiguration.value ? { id: selectedTable.value.registrationId, version: selectedTable.value.registrationVersion } : {}),
    tableName: isEditing.value || isReregister.value ? selectedTable.value.comparisonCode || selectedTable.value.tableName : selectedTable.value.tableName,
    configurationName: configurationName.value.trim() || '默认配置',
    ...(additionalConfiguration.value ? { createAdditionalConfiguration: true } : {}),
    tableComment: selectedTable.value.tableComment,
    comparisonKeyName: comparisonKey.value.indexName,
    fieldNames: selectedColumns.value.map(column => column.columnName),
    fields: selectedColumns.value.map(column => ({ name: column.columnName, comment: column.columnComment })),
    domain: form.domain,
    groupOwnerUsername: form.groupOwnerUsername,
    groupOwnerName: form.groupOwnerName,
    whereCondition: legacyWhere.value?.condition ?? null,
    compareLimit: compareLimit.value,
    maxPartitionNum: maxPartitionNum.value,
    ...(props.canConfigureSampleLimit ? { sampleLimit: effectiveSampleLimit.value,
      ...(additionalConfiguration.value ? { partitionNum: effectivePartitionNum.value } : {}) } : {}),
    })
  }
  const requestId = ++columnLoadRequestId
  const tableName = selectedTable.value.tableName
  requestMetadata(() => loadTableMetadata(tableName), finishSubmit, requestId, '保存前母库字段校验失败')
}

const confirmDelete = () => emit('delete', {
  id: selectedTable.value.registrationId,
  tableName: selectedTable.value.tableName,
  version: selectedTable.value.registrationVersion,
  deleteWhenNoFields: true,
  reason: isTableMissingCleanup.value ? '母库表已删除，清理登记' : '全部比对字段已移除',
})

const resetSelectedTable = () => {
  emit('change-table')
  columnLoadRequestId += 1
  selectedTable.value = null
  additionalConfiguration.value = false
  configurationName.value = '默认配置'
  metadataLoading.value = false
  metadataError.value = ''
  retryMetadata.value = null
  allColumns.value = []
  columnsLoaded.value = false
  selectedColumns.value = []
  resetFieldOrderFeedback()
  availableSelection.value = []
  selectedSelection.value = []
  selectedFieldKeyword.value = ''
  legacyWhere.value = null
  compareLimit.value = null
  orderingPrimaryKeyNames.value = null
  reconciledPrimaryKeySignature.value = ''
  keyOptions.value = []
  comparisonKey.value = null
  tableSearchExecuted.value = tableKeywordInput.value.trim().length >= 2
  groupOwnerOptions.value = []
  groupOwnerError.value = ''
}

if (props.initialRegistration) {
  selectTable({
    schemaName: props.initialRegistration.schemaName,
    tableName: props.initialRegistration.sourceTableName || props.initialRegistration.tableName,
    comparisonCode: props.initialRegistration.comparisonCode || props.initialRegistration.tableName,
    tableComment: props.initialRegistration.tableComment,
    registrationStatus: 'ACTIVE',
    registrationId: props.initialRegistration.id,
    registrationVersion: props.initialRegistration.version,
    metadataValidation: props.initialRegistration.metadataValidation,
  })
}
</script>

<style scoped>
.table-result-actions { display: flex; align-items: center; gap: 8px; }
.table-result-actions .table-result { flex: 1; min-width: 0; }
.configuration-name-field { display: flex; align-items: center; gap: 12px; margin-top: 12px; font-size: 13px; }
.configuration-name-field input { flex: 1; min-width: 0; padding: 8px; border: 1px solid var(--border); border-radius: 4px; background: var(--bg-input); color: var(--text-primary); }
.configuration-code { margin: 8px 0 0; color: var(--text-muted); font-size: 12px; overflow-wrap: anywhere; }
.comparison-key-picker { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; font-size: 12px; }
.comparison-key-picker select { min-width: 0; flex: 1; padding: 7px 8px; border: 1px solid #cbd6de; border-radius: 4px; background: #fff; }
.comparison-key-marker { padding: 2px 5px; border-radius: 8px; color: #176f74; background: #e3f5f2; font-size: 10px; white-space: nowrap; }
.comparison-parameter { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.comparison-parameter label { font-weight: 600; }
.comparison-parameter input, .comparison-parameter select { width: 110px; padding: 7px 10px; border: 1px solid var(--border-color, #d8e2dd); border-radius: 4px; }
.comparison-parameter input:disabled, .comparison-parameter select:disabled { background: #f2f5f3; color: #64756d; }
.comparison-parameter span, .legacy-where span { color: #64756d; font-size: 12px; }
.custom-sql-filter-button { padding: 6px 10px; border: 1px solid var(--border); border-radius: 4px; color: var(--text-active); background: var(--bg-input); cursor: pointer; }
.custom-sql-filter-button:disabled { opacity: .5; cursor: not-allowed; }
.legacy-where { display: grid; gap: 5px; margin-bottom: 12px; font-size: 13px; }
.legacy-where pre { margin: 0; padding: 8px 10px; border-left: 3px solid var(--text-active); background: var(--bg-domain-hover); overflow-wrap: anywhere; white-space: pre-wrap; }

.comparison-editor-backdrop { position: fixed; inset: 0; z-index: 1800; display: grid; place-items: center; background: rgba(18, 29, 38, .5); }
.comparison-editor { width: 92vw; height: 96vh; max-height: calc(100vh - 16px); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; overflow: hidden; border-radius: 8px; background: #f4f7f9; box-shadow: 0 18px 50px rgba(0, 0, 0, .3); color: #263442; }
.editor-header { display: flex; align-items: center; justify-content: space-between; padding: 15px 20px; color: #fff; background: #176f74; }
.editor-header h3, .editor-header p { margin: 0; }.editor-header h3 { font-size: 18px; }.editor-header p { margin-top: 4px; color: #d7eeee; font-size: 12px; }
.icon-close { border: 0; color: #fff; background: transparent; font-size: 28px; cursor: pointer; }
.editor-body { min-height: 0; display: flex; flex-direction: column; overflow: auto; padding: 14px 18px; }
.editor-block { margin-bottom: 12px; padding: 13px 15px; border: 1px solid #dbe3e8; border-radius: 6px; background: #fff; }
.fields-block { min-height: 0; flex: 0 0 auto; display: flex; flex-direction: column; }
.registration-block { flex: 0 0 auto; margin-bottom: 0; }
.block-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 11px; color: #314454; }.block-heading strong { color: #176f74; }.block-heading span { color: #758392; font-size: 12px; }
.table-search input { width: 100%; height: 34px; padding: 0 10px; border: 1px solid #cbd6de; border-radius: 4px; box-sizing: border-box; }
.primary { border-color: #168478 !important; color: #fff !important; background: #168478 !important; }.table-results { max-height: 170px; margin-top: 8px; overflow: auto; border: 1px solid #dce4e9; border-radius: 4px; }
.table-result { width: 100%; display: flex; align-items: center; gap: 12px; padding: 9px 11px; border: 0; border-bottom: 1px solid #edf1f3; background: #fff; text-align: left; cursor: pointer; }.table-result:hover { background: #edf8f7; }.table-result > span { flex: 1; }.table-result strong, .table-result small, .selected-table strong, .selected-table small { display: block; }.table-result small, .selected-table small { margin-top: 3px; color: #7c8995; }.table-result em, .selected-table em { padding: 3px 8px; border-radius: 10px; font-size: 11px; font-style: normal; }.active { color: #b66000; background: #fff0d2; }.unregistered { color: #0c786e; background: #dff5f1; }
.selected-table { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-left: 4px solid #168478; background: #f0f8f7; }.selected-table > span { flex: 1; }.text-button { border: 0; color: #167e76; background: transparent; cursor: pointer; }
.table-missing-cleanup-warning { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; padding: 9px 11px; border-left: 4px solid #d94a47; color: #a92f2b; background: #fff0ef; font-size: 12px; }.table-missing-cleanup-warning span { color: #b7524e; }
.primary-key-missing-warning { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; padding: 9px 11px; border-left: 4px solid #d94a47; color: #a92f2b; background: #fff0ef; font-size: 12px; }.primary-key-missing-warning span { color: #b7524e; }
.transfer-layout { height: clamp(320px, 48vh, 520px); min-height: 0; flex: 0 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) 92px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 12px; }.field-panel { min-height: 0; display: flex; flex-direction: column; overflow: hidden; border: 1px solid #d9e2e7; border-radius: 5px; background: #f5f8fa; }.field-panel > header { flex: 0 0 auto; display: flex; justify-content: space-between; padding: 9px 11px; color: #fff; background: #237b80; }.field-panel > header span { font-size: 12px; }.field-panel-placeholder { display: grid; min-height: 250px; place-items: center; padding: 20px; color: #8a96a1; text-align: center; }.transfer-actions { display: flex; flex-direction: column; justify-content: center; gap: 10px; }.transfer-actions button { padding: 7px 4px; }.selected-preview { margin: 0; padding: 0; list-style: none; }.selected-preview li { display: grid; grid-template-columns: auto auto minmax(0, 1fr) repeat(4, auto); align-items: center; gap: 7px; min-height: 42px; padding: 5px 8px; border-bottom: 1px solid #dfe7ec; background: #fff; cursor: pointer; }.selected-preview li:hover { background: #eef8f7; }.selected-preview small { display: block; color: #84909a; }.selected-preview li > i { color: #84919c; font-style: normal; cursor: grab; }.selected-preview li > span { min-width: 0; }.selected-preview li button { width: 27px; height: 27px; padding: 0; border: 1px solid #cad5dc; border-radius: 3px; background: #fff; }.selected-preview li button:disabled { opacity: .35; }
.field-order-move { transition: transform 180ms ease; }.selected-preview li.is-recently-moved { position: relative; z-index: 1; border-color: #17a28f; background: #edfbf8; box-shadow: inset 4px 0 #17a28f, 0 0 0 2px rgba(23, 162, 143, .12); }.field-order-feedback { flex: 0 0 auto; padding: 7px 9px; border-bottom: 1px solid #a9ddd6; color: #176f74; background: #e7f7f4; font-size: 11px; }
.field-tools { flex: 0 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 7px; padding: 7px; border-bottom: 1px solid #e2e8ec; background: #fff; }.field-tools input { min-width: 0; padding: 6px 7px; border: 1px solid #ccd7de; border-radius: 3px; }.field-filters, .selection-actions { display: flex; }.field-filters button, .selection-actions button { padding: 4px 7px; border: 1px solid #cad5dc; background: #fff; font-size: 11px; }.field-filters button.active { color: #fff; background: #168478; }.selection-tools { flex: 0 0 auto; display: flex; align-items: center; gap: 6px; padding: 5px 8px; border-bottom: 1px solid #dfe7ec; background: #f6f9fa; }.selection-tools button { padding: 3px 8px; border: 1px solid #c4d0d8; border-radius: 3px; background: #fff; color: #26747a; }.selection-tools span { margin-left: auto; color: #7c8994; font-size: 11px; }.field-list-scroll { flex: 1 1 0; min-height: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-gutter: stable; background: #fff; }.available-field-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 8px; min-height: 42px; padding: 6px 8px; border-bottom: 1px solid #dfe7ec; background: #fff; cursor: pointer; }.available-field-row:hover { background: #eef8f7; }.available-field-row span, .available-field-row strong, .available-field-row small { min-width: 0; }.available-field-row strong, .available-field-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.available-field-row small { margin-top: 2px; color: #7f8b95; }.available-field-row em { color: #687682; font-size: 10px; font-style: normal; }.available-field-row input, .selected-preview input { width: 18px; height: 18px; margin: 0; accent-color: #168478; cursor: pointer; }.primary-key-marker, .missing-field-marker { padding: 2px 5px; border-radius: 8px; color: #d9363e; background: #fff0f0; font-size: 10px; font-weight: 700; white-space: nowrap; }.missing-fields-warning { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; padding: 7px 9px; border-bottom: 1px solid #efb5b3; color: #b52f2b; background: #fff0ef; font-size: 11px; }.selected-preview li.is-missing-in-base { border: 1px solid #e35a56; border-left-width: 4px; background: #fff1f0; }.selected-preview li.is-missing-in-base strong { color: #bc302c; }.selected-preview li.is-missing-in-base small { color: #b05c58; }.field-panel-placeholder.compact { min-height: 240px; }
.registration-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }.registration-form label { display: grid; gap: 5px; color: #52606d; font-size: 12px; }.registration-form input, .registration-form select { box-sizing: border-box; width: 100%; padding: 7px 8px; border: 1px solid #cbd6de; border-radius: 4px; background: #fff; }
.registration-form [aria-invalid="true"] { border-color: #c43f3a; background: #fff7f6; }
.required-field-error { color: #b52f2b; font-size: 12px; }
.save-error { flex-shrink: 0; padding: 8px 20px; }
.group-owner-picker { position: relative; }.group-owner-options { position: absolute; z-index: 3; top: calc(100% + 4px); right: 0; left: 0; max-height: 160px; overflow: auto; border: 1px solid #cbd6de; border-radius: 4px; background: #fff; box-shadow: 0 7px 18px rgba(30, 53, 70, .16); }.group-owner-options button { width: 100%; padding: 8px 10px; border: 0; border-bottom: 1px solid #edf1f3; background: #fff; text-align: left; cursor: pointer; }.group-owner-options button:hover { background: #edf8f7; }.registration-error { margin: 8px 0 0; color: #c43f3a; font-size: 12px; }
.editor-footer { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 9px; padding: 11px 18px; border-top: 1px solid #dbe3e8; background: #fff; }.editor-footer button { min-width: 76px; flex-shrink: 0; padding: 7px 14px; border: 1px solid #cad4dc; border-radius: 4px; background: #fff; cursor: pointer; }.editor-footer button:disabled { opacity: .45; cursor: not-allowed; }
.editor-footer-actions { grid-column: 3; display: flex; justify-content: flex-end; gap: 9px; }
.editor-footer .scroll-down-cue { grid-column: 2; display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 118px; padding: 2px 10px; border-color: #f3b1aa; border-radius: 8px; color: #c5342e; background: #fff4f1; font-size: 12px; font-weight: 600; }
.scroll-down-cue svg { animation: scroll-down-pulse 1.5s ease-in-out infinite; filter: drop-shadow(0 0 4px rgba(220, 65, 55, .35)); }
.scroll-down-cue:focus-visible { outline: 2px solid #c5342e; outline-offset: 2px; }
@keyframes scroll-down-pulse { 0%, 100% { opacity: .45; transform: translateY(-3px); } 50% { opacity: 1; transform: translateY(3px); } }
@media (prefers-reduced-motion: reduce) { .scroll-down-cue svg { animation: none; } }
.editor-save-guidance { min-width: 0; margin-right: auto; display: grid; gap: 4px; }
.editor-current-table { color: #74818e; font-size: 12px; overflow-wrap: anywhere; }
.save-blockers { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; color: #9a5b0a; font-size: 12px; }
.editor-footer .save-guidance-button { min-width: 0; padding: 3px 8px; border-color: #cda55a; color: #87510a; background: #fff8e8; font-size: 12px; }
.danger { border-color: #d9534f !important; color: #fff !important; background: #d9534f !important; }.delete-confirmation { position: fixed; z-index: 1810; width: min(430px, 88vw); padding: 20px; border-radius: 7px; background: #fff; box-shadow: 0 16px 45px rgba(0, 0, 0, .35); }.delete-confirmation h4 { margin: 0 0 10px; color: #b93c38; }.delete-confirmation p { color: #56636f; line-height: 1.65; }.delete-confirmation div { display: flex; justify-content: flex-end; gap: 9px; }.delete-confirmation button { padding: 7px 13px; border: 1px solid #cbd5dc; border-radius: 4px; background: #fff; }
.empty-result { padding: 18px; color: #87939e; text-align: center; }
[data-theme="dark"] .comparison-editor { background: var(--bg-page); color: var(--text-primary); }
[data-theme="dark"] .editor-block, [data-theme="dark"] .table-result, [data-theme="dark"] .field-tools, [data-theme="dark"] .field-list-scroll, [data-theme="dark"] .available-field-row, [data-theme="dark"] .selected-preview li, [data-theme="dark"] .editor-footer { background: var(--bg-card); color: var(--text-primary); border-color: var(--border); }
[data-theme="dark"] .selected-table, [data-theme="dark"] .selection-tools, [data-theme="dark"] .field-panel { background: var(--bg-domain-hover); border-color: var(--border); }
[data-theme="dark"] .table-result:hover, [data-theme="dark"] .available-field-row:hover, [data-theme="dark"] .selected-preview li:hover { background: var(--bg-domain-hover); }
[data-theme="dark"] .block-heading strong, [data-theme="dark"] .text-button { color: var(--text-active); }
[data-theme="dark"] .block-heading, [data-theme="dark"] .block-heading span, [data-theme="dark"] .comparison-parameter span, [data-theme="dark"] .legacy-where span, [data-theme="dark"] .table-result small, [data-theme="dark"] .selected-table small, [data-theme="dark"] .selected-preview small, [data-theme="dark"] .selection-tools span, [data-theme="dark"] .available-field-row small { color: var(--text-muted); }
[data-theme="dark"] input, [data-theme="dark"] select, [data-theme="dark"] .selected-preview li button, [data-theme="dark"] .selection-tools button, [data-theme="dark"] .field-filters button, [data-theme="dark"] .selection-actions button, [data-theme="dark"] .transfer-actions button, [data-theme="dark"] .editor-footer button:not(.primary):not(.danger) { color: var(--text-primary); background: var(--bg-input); border-color: var(--border); }
@media (max-width: 900px) { .comparison-editor { width: 96vw; height: 94vh; }.transfer-layout { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(300px, 45vh) auto minmax(300px, 45vh); }.transfer-actions { flex-direction: row; }.registration-form { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px) { .editor-footer { grid-template-columns: minmax(0, 1fr) auto; }.editor-footer-actions { grid-column: 2; grid-row: 1; }.editor-footer .scroll-down-cue { grid-column: 1 / -1; grid-row: 2; justify-self: center; } }
</style>
