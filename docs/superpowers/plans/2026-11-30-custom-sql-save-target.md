# SQL 解析后选择保存目标 Implementation Plan

> **For agentic workers:** Use subagent-driven-development or executing-plans to implement the tasks with tests and review.

**Goal:** 解析 SQL 后展示完整同表配置，默认新增，可在当前页面单选覆盖且保留 SQL 草稿。

**Architecture:** 后端通过 SQL 分析得到真实 schema/source 并查询全部活动配置。编辑器独立维护当前草稿与保存目标，列表组件展示 SQL 和单选目标，Page 继续按目标 ID/version 调用现有 PUT。

**Tech Stack:** Vue 3, Vitest, Spring Boot, JDBC/H2, Playwright。

**Spec:** /Users/java/obsidian/01 Engineering/axon-link-server/回放数据库比对字段登记-SQL解析后选择保存目标-系统设计.md

## Global Constraints

- 新建/复制默认新增；显式编辑/普通转 SQL 预选原配置。所有覆盖仅单选一个目标。
- 覆盖保留目标固定 code，使用查询时的 id/version；SQL、字段和有权编辑的参数始终来自当前草稿。
- 无参数权限：新增显示并使用样本 100、读取分区 1；覆盖显示目标实际参数，请求省略这两项。
- 键规则继续是完整主键优先、完整唯一索引可选、普通索引禁止。
- 不改历史数据、版本、批次或 BD 协议，不依赖分页缓存列出同表配置。

## Review Focus

- 查询失败或过期响应不得造成目标串表或不完整列表；失败可重试，未加载完整前禁存。
- 原地覆盖不能加载目标 SQL 替换当前草稿；普通配置预览异常仍列出。
- 乐观锁冲突保留草稿，刷新目标后要求重新选择，不静默使用新版本。
- active 原配置从列表消失不得静默新建；显式 deleted 原配置重新登记继续可用。
- 切换新增/覆盖时无权限参数的展示必须与后端实际保存一致。

### Task 1: 精确查询同表配置（backend agent）

**Files:** 对应 ReplayDbCompare Controller/Service/DAO 与现有测试。

**Interfaces:** POST /custom-sql/configurations，body `{sql}`，返回完整 Registration 数组。

- [x] 先写并运行失败测试：真实 schema/source、活动记录、完整字段、无分页截断、鉴权。
- [x] 使用现有 analyzer 识别真实来源；DAO 两次查询加载活动主记录与全部字段。
- [x] 验证目标覆盖原有 code/version/schema 约束及 deleted 显式重新登记兼容。
- [x] 运行相关后端测试和模块检查，记录结果。

### Task 2: 保存目标选择（editor agent）

**Files:** CustomSqlEditor.vue/spec，新保存目标展示组件。

**Interfaces:** `loadConfigurations(sql): Promise<Registration[]>`，默认新 API；emit save 使用目标 id/version。

- [x] 先写失败交互测试覆盖默认新增、多目标单选、最新版本、保留草稿、权限、加载错误、过期响应、409。
- [x] 移除顶部勾选框；解析完成显示新增选项和同表配置 SQL，可展开及复制原文。
- [x] 普通配置用现有 draft helper；旧 WHERE 时仅加载一次完整列元数据，预览失败仍可覆盖。
- [x] 保存目标独立于草稿；刷新冲突后明确重新选择；保留显式 deleted 重新登记。
- [x] 运行 editor 全套测试。

### Task 3: API/Page 集成（root）

**Files:** src/api/replayDatabaseComparison.js/spec，ReplayDatabaseComparisonPage.vue/spec。

- [x] 先增加新 API 和当前页覆盖的失败测试，移除旧跳转流程断言，保留直接重新登记覆盖。
- [x] 新 API 请求 `{sql}`；去掉旧 open-existing 事件和跳转处理。
- [x] 证明当前页 PUT 使用选中目标 id/version，并保留当前草稿，无额外详情跳转；新增始终允许同表配置。
- [x] 运行前端全套 `npm test` 和 `npm run build`。

### Task 4: 复核与交付

- [x] 独立 review 前后端差异并修复发现。
- [x] 使用真实 Vue + 演示接口验证完整流程并截图，同步讲解 HTML/ZIP 的相关说明。
- [x] 检查 diff、提交范围及实际发布状态；只报告已核验结果。

## Decisions

- 用户已明确要求开发此交互，沿用授权持续实施，不增加设计审批步骤。
- 精确列表以查询时快照提供版本；保存时版本冲突由现有事务锁处理。

## Verification

前端 41 文件、952 测试和生产构建通过。后端初次全套 1831 项（7 跳过）通过；审查修复后 87 项专项（含真实 MySQL）通过。真实 Vue 保存流程 7 项、讲解页 47 项离线检查通过；独立审查六项发现均已修复复核。
