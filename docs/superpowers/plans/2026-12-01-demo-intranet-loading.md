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
- [x] 真实浏览器先复现 401+DENY，再验证父页面 DENY、报告请求被拒时仍 ready、无独立报告请求、章节锚点/图片/演示/打印/移动与菜单往返。
- [x] 独立审查无发现；前后端已提交 main 并分别 pull --ff-only 确认最新；构建到后端并生成独立新版源码 ZIP 与升级说明，237 个 static 文件与 ZIP 逐文件 SHA256 一致。

## Review Focus

- srcdoc 内锚点不能继承父应用 URL 导航进 SPA。
- 原 HTML 与嵌入副本不可重复维护两份内容。
- 大报告不能进入普通应用首屏 eager 模块。
- 双 marker 不满足时仍应显示错误；过期 iframe load 不能完成新请求。
- 只嵌入仓库固定内容，不开放用户提供的 HTML 或放宽全站鉴权/frame 响应头。

## Verification

- 前端组件/菜单专项 20 项，完整 44 文件/1007 项均通过；生产构建与 JDK17 Maven package 成功。
- 未改后端生产代码；既有安全链专项 9 项通过。
- 主动模拟报告 401+DENY、同源其它响应 DENY：旧版失败，新版 ready 且无独立报告请求。
- about:srcdoc 章节跳转、11 张图解码、SVG、图片放大、演示翻页退出、打印调用及媒体样式、390px 布局、菜单离开卸载均通过。
- 现场截图不足以证明 401 与 DENY 来自同一响应；内网实际代理/旧实例等来源未直接访问确认，部署验收由用户执行。
- 新包 axon-link-server-source-20261201-demo-intranet.zip 与此前包分别保留，包含本次修复和此前 SQL LIMIT 功能；无新增 DDL/BD 升级。
