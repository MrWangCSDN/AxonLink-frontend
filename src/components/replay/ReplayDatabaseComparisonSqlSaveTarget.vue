<template>
  <section class="save-options" data-testid="sql-save-options" aria-labelledby="sql-save-options-title">
    <div class="options-heading"><h4 id="sql-save-options-title">保存方式</h4><button type="button" data-testid="reload-sql-configurations" :disabled="disabled || loading" @click="emit('reload')">{{ loading ? '加载中…' : error ? '重试加载同表配置' : '刷新同表配置' }}</button></div>
    <p class="help">默认新增一条配置；也可选择下方一条同表配置，用当前 SQL 和结果字段直接覆盖。选择目标不会替换当前草稿。</p>
    <p v-if="loading" data-testid="sql-configurations-loading" role="status">正在加载同表配置…</p>
    <p v-if="error" class="error" data-testid="sql-configurations-error" role="alert">{{ error }}</p>
    <label class="target-option new-option" :class="{ selected: modelValue === 'new' }">
      <input type="radio" name="sql-save-target" data-testid="sql-save-target-new" :checked="modelValue === 'new'" :disabled="disabled || selectionDisabled || loading || !!error" @change="emit('update:modelValue', 'new')" />
      <span><strong>新增一条配置</strong><small>保留已有配置，保存时分配新的固定标识。</small></span>
    </label>
    <p v-if="!loading && !error && !items.length" class="help">当前来源表还没有已登记配置。</p>
    <article v-for="item in items" :key="item.id" class="existing-option" :class="{ selected: modelValue === String(item.id) }" :data-testid="`sql-configuration-${item.id}`">
      <label class="target-option">
        <input type="radio" name="sql-save-target" :data-testid="`sql-save-target-${item.id}`" :checked="modelValue === String(item.id)" :disabled="disabled || selectionDisabled || loading || !!error" @change="emit('update:modelValue', String(item.id))" />
        <span><strong>{{ item.deleted ? '重新登记' : '覆盖' }} {{ item.comparisonCode || item.tableName }}</strong><span class="configuration-name">{{ item.configurationName || item.displayName || '默认配置' }}</span><small>{{ item.customSql?.targetSql ? '双 SQL' : item.customSql ? '自定义 SQL' : '普通登记' }} · 版本 {{ item.version }} · {{ item.fields?.length || 0 }} 个比对字段</small><small>样本数：{{ item.sampleLimit === -1 ? '全量' : item.sampleLimit ?? 100 }} · 最大hash分区数：{{ item.maxPartitionNum ?? 64 }} · 读取分区数：{{ item.partitionNum ?? 1 }}</small><small v-if="item.customSql && item.compareLimit != null">历史范围：按已保存结果键排序后 LIMIT {{ item.compareLimit }}</small></span>
      </label>
      <div class="sql-preview">
        <p v-if="item.previewError" class="preview-error">{{ item.previewError }}。仍可选择此配置，用当前已校验 SQL 覆盖修复。</p>
        <template v-if="item.previewSql">
          <p v-if="item.previewError" class="help">以下为历史登记 SQL 预览，请结合上方错误核对。</p>
          <small v-if="item.customSql?.targetSql">源库 SQL</small>
          <pre :class="{ expanded: expanded[item.id] }" :data-testid="`sql-preview-${item.id}`"><code>{{ item.previewSql }}</code></pre>
          <template v-if="item.customSql?.targetSql">
            <small>目标库 SQL</small>
            <pre :class="{ expanded: expanded[item.id] }"><code>{{ item.customSql.targetSql }}</code></pre>
          </template>
          <div class="preview-actions">
            <button type="button" :data-testid="`expand-sql-${item.id}`" :aria-expanded="!!expanded[item.id]" @click="expanded[item.id] = !expanded[item.id]">{{ expanded[item.id] ? '收起 SQL' : '展开完整 SQL' }}</button>
            <button type="button" :data-testid="`copy-sql-${item.id}`" @click="copySql(item.id, item.previewSql)">{{ item.customSql?.targetSql ? '复制源库 SQL' : '复制 SQL' }}</button>
            <button v-if="item.customSql?.targetSql" type="button" :data-testid="`copy-target-sql-${item.id}`" @click="copySql(item.id, item.customSql.targetSql)">复制目标库 SQL</button>
            <span role="status">{{ copyStatus[item.id] || '' }}</span>
          </div>
        </template>
      </div>
    </article>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { copyText } from '../../utils/clipboard.js'

defineProps({
  items: { type: Array, default: () => [] },
  modelValue: { type: String, default: 'new' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  selectionDisabled: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue', 'reload'])
const expanded = ref({})
const copyStatus = ref({})
const copySql = async (id, sql) => {
  copyStatus.value[id] = await copyText(sql) ? '已复制完整 SQL' : '复制失败，请选择 SQL 文本复制'
}
</script>

<style scoped>
.save-options { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: 6px; }
.options-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
h4, p { margin: 0; }
.help, small, .preview-actions span { color: var(--text-muted); font-size: 12px; line-height: 1.6; }
.target-option { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; cursor: pointer; font-size: 13px; }
.target-option input { margin-top: 3px; accent-color: var(--text-active); }
.target-option span { min-width: 0; overflow-wrap: anywhere; }
.target-option strong { font-weight: 600; }
.configuration-name { margin-left: 12px; }
small { display: block; margin-top: 3px; }
.new-option, .existing-option { border: 1px solid var(--border); border-radius: 5px; overflow: hidden; }
.selected { border-color: var(--text-active); background: var(--bg-hover); }
.sql-preview { padding: 0 12px 12px 35px; }
pre { max-height: 90px; overflow: auto; margin: 0; padding: 10px 12px; border-radius: 4px; background: var(--code-bg, var(--bg-input)); white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; font-size: 12px; line-height: 1.65; }
pre.expanded { max-height: 440px; }
code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
.preview-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 7px; }
button { padding: 5px 8px; border: 1px solid var(--border); border-radius: 4px; background: var(--bg-card); color: var(--text-primary); font: inherit; font-size: 12px; cursor: pointer; }
button:disabled, input:disabled { cursor: not-allowed; opacity: .65; }
.error, .preview-error { color: var(--c-error-code-text); font-size: 12px; line-height: 1.6; }
@media (max-width: 600px) { .configuration-name { display: block; margin: 4px 0 0; } .sql-preview { padding-left: 12px; } }
</style>
