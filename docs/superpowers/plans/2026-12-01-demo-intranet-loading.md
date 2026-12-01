# 内网功能演示加载修复 Implementation Plan

**Goal:** 内网独立 HTML 请求被 401 或 DENY 拦截时，功能演示仍可在现有右侧区域加载。

**Spec:** /Users/java/obsidian/01 Engineering/axon-link-server/功能演示菜单与数据库比对内嵌讲解-系统设计.md

**Architecture:** Vite 从现有可信报告 HTML raw 导入；演示组件懒加载，通过 iframe.srcdoc 呈现。仅内嵌副本添加 data-embedded 和 about:srcdoc base，独立离线报告保持不变。后端鉴权及响应头不调整。

## Tasks

- [x] 核对截图 401、DENY 与现有安全链；精确报告在当前后端应 SAMEORIGIN，现场 DENY 来源尚未确认。
- [x] 测试先行：组件必须直接嵌入报告，不再设置 src 请求，保留双 marker；已观察两项预期失败。
- [x] 修改 DatabaseComparisonDemoPage.vue，raw 导入固定 HTML，添加仅内嵌根属性/base，沿用加载/错误/重试与过期事件保护。
- [x] TransactionAnalysis.vue 改为 defineAsyncComponent，仅进入演示菜单后加载大报告模块。
- [x] 组件/页面专项 20 项、完整前端 44 文件/1007 项通过；生产构建确认 raw 导入与独立 1631KB 懒加载 chunk。
- [ ] 真实浏览器先复现 401+DENY，再验证父页面 DENY、报告请求被拒时仍 ready、无独立报告请求、章节锚点/图片/演示/打印/移动与菜单往返。
- [ ] 独立审查、提交 main、拉取 main 后构建到后端并生成独立新版源码 ZIP 与升级说明。

## Review Focus

- srcdoc 内锚点不能继承父应用 URL 导航进 SPA。
- 原 HTML 与嵌入副本不可重复维护两份内容。
- 大报告不能进入普通应用首屏 eager 模块。
- 双 marker 不满足时仍应显示错误；过期 iframe load 不能完成新请求。
- 只嵌入仓库固定内容，不开放用户提供的 HTML 或放宽全站鉴权/frame 响应头。
