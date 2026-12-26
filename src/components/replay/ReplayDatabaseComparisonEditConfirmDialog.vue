<template>
  <div class="edit-confirm-backdrop" @click.self="emit('cancel')">
    <section
      class="edit-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-modal="true"
      aria-labelledby="tss-edit-title"
      aria-describedby="tss-edit-code tss-edit-message"
      data-testid="tss-edit-confirmation"
      @keydown.esc.stop.prevent="emit('cancel')"
      @keydown.tab.prevent="cycleFocus"
    >
      <h3 id="tss-edit-title"><TriangleAlert :size="21" aria-hidden="true" />确认保存修改</h3>
      <p id="tss-edit-code">配置标识 <code>{{ code }}</code></p>
      <p id="tss-edit-message">孤岛 TSS 系统的 SQL 会回补到智能中心，<strong>可能会覆盖你编辑的 SQL。</strong>请确认本次修改是否会受影响。</p>
      <footer>
        <button ref="cancelButton" type="button" data-testid="cancel-tss-edit" @click="emit('cancel')">取消</button>
        <button ref="confirmButton" type="button" class="confirm" data-testid="confirm-tss-edit" @click="emit('confirm')">确定并保存</button>
      </footer>
    </section>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { TriangleAlert } from 'lucide-vue-next'

defineProps({ code: { type: String, required: true } })
const emit = defineEmits(['cancel', 'confirm'])
const cancelButton = ref(null)
const confirmButton = ref(null)
const cycleFocus = () => {
  const next = document.activeElement === cancelButton.value ? confirmButton : cancelButton
  next.value.focus()
}
onMounted(() => cancelButton.value.focus())
</script>

<style scoped>
.edit-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1900;
  display: grid;
  place-items: center;
  background: rgb(12 22 41 / 42%);
}
.edit-confirm {
  box-sizing: border-box;
  width: min(440px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  overflow: auto;
  overscroll-behavior: contain;
  padding: 22px 24px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 18px 52px rgb(12 22 41 / 22%);
}
h3, footer { display: flex; align-items: center; gap: 10px; }
h3 { margin: 0; font-size: 17px; font-weight: 600; }
h3 svg { color: var(--c-rating-poor); }
p { margin: 12px 0 0; color: var(--text-secondary); font-size: 14px; line-height: 1.75; }
#tss-edit-code { color: var(--text-muted); font-size: 13px; }
code { margin-left: 4px; color: var(--text-primary); overflow-wrap: anywhere; }
strong { display: inline-block; color: var(--text-primary); font-weight: 600; }
footer { margin-top: 22px; justify-content: flex-end; }
button {
  min-height: 34px;
  padding: 6px 16px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--bg-action-btn);
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
}
button:hover { border-color: var(--text-active); color: var(--text-active); }
button:focus-visible { outline: 2px solid var(--text-active); outline-offset: 2px; }
.confirm { border-color: var(--text-active); background: var(--text-active); color: var(--btn-primary-text); }
.confirm:hover { color: var(--btn-primary-text); filter: brightness(0.94); }
</style>
