<template>
  <main class="database-comparison-demo" data-testid="database-comparison-demo" aria-labelledby="database-comparison-demo-title">
    <header class="demo-heading">
      <button class="demo-navigation-toggle" data-testid="demo-navigation-toggle" type="button" aria-label="打开导航" @click="emit('toggleNavigation')">☰</button>
      <div>
        <p>功能演示</p>
        <h2 id="database-comparison-demo-title">数据库比对功能演示</h2>
      </div>
    </header>
    <div class="demo-frame-shell" :aria-busy="loadState === 'loading'">
      <iframe
        :key="attempt"
        ref="frame"
        class="demo-frame"
        data-testid="demo-frame"
        :srcdoc="frameDocument"
        title="数据库比对功能演示"
        :aria-hidden="loadState !== 'ready'"
        :tabindex="loadState === 'ready' ? 0 : -1"
        @load="onFrameLoad"
        @error="onFrameError"
      />
      <div v-if="loadState === 'loading'" class="demo-state" role="status">正在加载数据库比对功能演示…</div>
      <div v-else-if="loadState === 'error'" class="demo-state" role="alert">
        <p>演示页面未能加载，请重试。</p>
        <button data-testid="demo-retry" type="button" @click="retry">重新加载</button>
      </div>
    </div>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import reportHtml from '../../../public/feature-demos/database-comparison.html?raw'

const emit = defineEmits(['toggleNavigation'])
const frame = ref(null)
const attempt = ref(0)
const loadState = ref('loading')
// Keep the report in this lazy-loaded module: intranet document requests may require
// a different session or receive DENY headers even when the application loads.
// The base also keeps fragment links inside the report instead of navigating the SPA.
const frameDocument = reportHtml
  .replace(/<html\b/i, '<html data-embedded="true"')
  .replace(/<head\b[^>]*>/i, '$&<base href="about:srcdoc">')

const onFrameLoad = event => {
  if (event.target !== frame.value) return
  try {
    const identity = event.target.contentDocument?.body?.dataset
    loadState.value = identity?.guideImages === 'real-frontend' && identity?.axonDemo === 'database-comparison' ? 'ready' : 'error'
  } catch {
    loadState.value = 'error'
  }
}
const onFrameError = event => {
  if (event.target === frame.value) loadState.value = 'error'
}
const retry = () => {
  loadState.value = 'loading'
  attempt.value++
}
</script>

<style scoped>
.database-comparison-demo { display: flex; flex-direction: column; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; background: var(--bg-page, #f5f6f1); }
.demo-heading { display: flex; align-items: center; gap: 12px; flex-shrink: 0; padding: 13px 24px; border-bottom: 1px solid var(--border, #d9e3dd); color: var(--text-primary, #172f30); background: var(--bg-card, #fff); }
.demo-heading p, .demo-heading h2 { margin: 0; }
.demo-heading p { margin-bottom: 3px; font-size: 11px; line-height: 1.4; color: var(--text-muted, #637573); }
.demo-heading h2 { font-size: 17px; line-height: 1.5; font-weight: 650; }
.demo-navigation-toggle { display: none; padding: 6px 9px; border: 1px solid var(--border, #d9e3dd); border-radius: 6px; font: inherit; color: var(--text-primary, #172f30); background: var(--bg-card, #fff); cursor: pointer; }
.demo-frame-shell { position: relative; flex: 1; min-height: 0; overflow: hidden; }
.demo-frame { display: block; width: 100%; height: 100%; border: 0; background: #f5f6f1; }
.demo-state { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 16px; padding: 24px; font-size: 14px; text-align: center; color: var(--text-secondary, #637573); background: var(--bg-page, #f5f6f1); }
.demo-state p { margin: 0; }
.demo-state button { padding: 8px 16px; border: 1px solid var(--border, #d9e3dd); border-radius: 6px; font: inherit; color: var(--text-primary, #172f30); background: var(--bg-card, #fff); cursor: pointer; }
.demo-state button:hover, .demo-navigation-toggle:hover { border-color: #0b70db; }
@media (max-width: 768px) { .demo-heading { padding: 12px 16px; } .demo-navigation-toggle { display: block; } .demo-heading h2 { font-size: 16px; } }
</style>
