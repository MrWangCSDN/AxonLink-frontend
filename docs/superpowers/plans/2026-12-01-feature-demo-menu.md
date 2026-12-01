# 功能演示菜单 Implementation Plan

**Goal:** 在“代码提交”同级下方增加“功能演示 / 数据库比对功能演示”，在右侧嵌入最新讲解报告。

**Architecture:** 沿现有侧边栏分区和 currentPage 模式接入 `demo-database-comparison`。独立组件按需挂载同源静态 HTML iframe；嵌入模式将报告自己的左侧章节改为横向导航，保留应用左侧菜单。

**Spec:** /Users/java/obsidian/01 Engineering/axon-link-server/功能演示菜单与数据库比对内嵌讲解-系统设计.md

**Tech Stack:** Vue 3、Vite public、Vitest、Playwright。

## Constraints

- 报告来源为已核验的 7 章节、27 项功能、11 张真实截图版本，图片、脚本和样式保持内嵌。
- URL 使用 BASE_URL 下的 `feature-demos/database-comparison.html?embedded=1`，不依赖本地路径或外部网络。
- iframe 隔离报告与应用样式，报告内部滚动；独立打开无 embedded 参数时保持原报告布局。
- 不新增数据库、API、权限口令、BD 协议或站点路由框架。
- 按既有 hash 启动约定支持 `#demo-database-comparison`；移动抽屉与桌面菜单折叠沿现有布局；缺页面级导航按钮时由 AppHeader 补手机入口。

## Tasks

### 1. 菜单与页面接线（root）

Files: ChainImpactSidebar.vue/spec、TransactionAnalysis.vue/spec、AppHeader.vue/spec。

- [x] 增加失败测试：功能演示与代码提交同层且在其后；展开/选中发新事件；hash 初始加载和按需渲染。
- [x] Sidebar 增加 demo 分区、子菜单、展开/激活状态与 selectDemoPage 事件。
- [x] 父页按 key 挂载 DatabaseComparisonDemoPage，接入移动导航与遮罩，离开演示页销毁 iframe。
- [x] 运行相关测试，检查旧导航不回归。

### 2. 报告容器与静态资产（embed_demo_page agent）

Files: 新 DatabaseComparisonDemoPage.vue/spec、public/feature-demos/database-comparison.html。

- [x] 先测试正常加载、错误/SPA fallback、重试、移动导航事件。
- [x] 实现可访问标题、加载反馈、失败重试及充满右区的 iframe。
- [x] 拷贝固定报告，加 query 条件嵌入布局；横向章节导航、报告快捷键/图片/打印继续有效。
- [x] 检查静态页面无外部资源，并运行组件测试。

### 3. 生产嵌入响应头（demo_frame_headers agent）

Files: 两个 SecurityFilterChain、新 FeatureDemoFrameOptionsHeaderWriter 及真实安全链集成测试。

- [x] 复现 Spring Security 默认 DENY 阻断 iframe。
- [x] 仅 exact 报告路径使用 SAMEORIGIN，其它路径继续 DENY，不改认证授权或 CSRF。
- [x] 真实链测试 enabled=true/false/缺省、query/context、相似路径和登录授权差异；security 目录 27 项（2 既有 AD 跳过）通过。

### 4. 集成验证与交付

- [x] 独立复核导航、iframe、嵌入/独立模式和静态构建产物。
- [x] 前端全套测试、生产构建，通过后验证 HTML 复制到 backend static 输出。
- [x] 真实 Vue 检查桌面左右布局、菜单切换、章节/图片/演示及移动抽屉，截图留证。
- [x] 仅提交本次前端改动，沿已授权 GitHub main 发布；内网部署由用户执行。

## Review Focus

- 嵌入模式不得覆盖 presentation 和 print 的隐藏规则。
- 弹窗图片滚动与快捷键不能作用到父应用，父页面不要产生第二个纵向滚动条。
- 缺失资产或 SPA fallback 应显示可重试错误，不显示空白或另一个应用首页。
- public HTML 必须进入实际构建输出；不能仅开发服务器可用。
- 手机导航能打开、点遮罩关闭、选其他菜单后关闭。

## Review rulings

- 两个 Spring 安全链默认 DENY，开发服务器不会暴露这一问题，因此补精确路径 SAMEORIGIN 配套配置。
- 报告校验使用 data-axon-demo=database-comparison 与原图片标识两项，防止错误报告或 SPA fallback 误识别。
- 手机默认首页需要可达入口，复用现有 AppHeader 和抽屉；保留手机交易搜索功能。

## Final verification

整合远程 main 慢 SQL 更新后，前端 44 文件、971 测试通过，生产构建通过，报告资源与 backend static 输出逐字节一致。两链安全测试 27 项（25 通过、2 既有 AD 跳过）通过；静态报告浏览器 22 项、真实整页浏览器 33 项通过。独立审查的响应头、手机入口、专用标识及 768px 返回导航发现均已修复复核。远端下线旧巡检触发弹窗后，轮询测试改用现有过滤/环境入口，原串行合并与过期响应断言保留。
