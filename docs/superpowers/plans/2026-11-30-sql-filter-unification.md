# 单表过滤统一自定义 SQL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 普通登记不再新增或编辑结构化 WHERE；需要过滤时从当前草稿转为自定义 SQL，保留原配置身份与参数。

**Architecture:** 保留既有普通登记 API、历史条件数据和历史版本生成器。普通编辑器只提供字段、键、通用参数与只读历史条件，向页面发出转 SQL 草稿事件；独立转换助手生成 SELECT/WHERE，SQL 编辑器继续调用既有解析和保存链路。

**Tech Stack:** Vue 3、Vitest、既有 Axon SQL 解析 API、现有 BD SQL 配置协议。

**Spec:** /Users/java/obsidian/01 Engineering/axon-link-server/回放数据库比对字段登记-过滤范围统一自定义SQL-系统设计.md

## Global Constraints

- 保留上一轮主键优先、唯一索引可选、普通索引排除及重试保留选择的修改。
- 原地转换保留 id、version、comparisonCode、字段名和顺序、所选完整键、名称、compareLimit、sampleLimit、partitionNum、maxPartitionNum。
- 用户 SQL 正文不添加 ORDER BY/LIMIT；compareLimit 继续由脚本生成器按结果键处理。
- 旧条件不能静默清空；历史生成器和后端 WHERE 兼容分支不删除；不批量转换数据库数据。
- BD 格式无需改变；SQL 转换后须生成新登记版本供新批次绑定，旧版本保持原内容。

## Review Focus

- WHERE 字段未包含在 SELECT 内，仍需加载完整元数据按原字段类型生成条件。
- 字符串引号、数值、布尔、日期、AND/OR 分组须保持语义；不能因转换错误退化成全表。
- 转换来自尚未保存的普通草稿、现有配置或同表复制时，身份与新增标志不能串用。
- 元数据或详情异步失败、快速切表与关闭弹窗时，不能打开过期草稿或落任何部分修改。
- 已存唯一键和字段顺序在 SQL 解析后可恢复；无有效键仍需报错并阻止保存。

### Task 1: 普通编辑器收敛入口

Files: `src/components/replay/ReplayDatabaseComparisonEditor.vue` 与对应 spec。

- [x] 先补无条件组 UI、compareLimit 边界、只读旧条件保留及转 SQL 草稿携带当前选择/参数的失败用例。
- [x] 删除 ScopeEditor 的可编辑条件入口，独立保留比对条数；旧 WHERE 只读且保存仍带原条件。
- [x] 新增“使用自定义 SQL 过滤”入口，沿用 `edit-custom-sql` 事件：`(registrationDraft, createAdditional, columns)`。
- [x] 草稿 fields 使用完整字段对象与 comparisonOrder；包含原 id/version、物理来源表、固定 code、键和参数；仅元数据与当前字段合法时可转换。
- [x] 运行编辑器 spec 并检查相关保存、删除、元数据漂移用例。

### Task 2: SQL 草稿和页面衔接

Files: 新增 `src/components/replay/replayDatabaseComparisonSqlDraft.js` 与 spec；修改 Page/CustomSqlEditor 及对应 spec。

- [x] 为 SELECT 字段顺序、旧 WHERE 类型与转义、无 LIMIT、同表身份、错误和异步隔离先补失败用例。
- [x] 实现转换助手；普通配置转入 SQL 编辑器时预填草稿，已有 customSql 原文保留。
- [x] Page 的行入口、普通编辑器事件、复制和进入原登记都统一准备草稿；有历史条件但无可编译元数据时显式失败，绝不生成无条件 SQL。
- [x] SQL 编辑器识别 `customSqlDraft` 草稿，区分新建/编辑标题，保留原普通键作为解析后的首选兼容选择，仍须重新解析后保存。
- [x] 旧带过滤配置的复制进入 SQL 新配置；不新增普通 WHERE 表单或重复条件持久化。
- [x] 运行 helper、Page、CustomSqlEditor 相关 spec。

### Task 3: 整体验证、讲解和交付

- [x] 运行全套 `npm test`、`npm run build`、`git diff --check`，完成独立代码复核。
- [x] 用真实前端和演示 API 验证新建、旧配置保留、转 SQL、同表复制、取消和字段键参数保留；重新截图普通登记及参数界面。
- [x] 更新离线讲解页，把结构化 WHERE 说明改为 SQL 过滤操作，保留样本/通用参数说明；复核功能数量、演示和离线图片。
- [x] 更新 HTML、README、ZIP 和验证记录，校验预览与压缩包内容一致。
- [x] 更新单一来源设计文档，独立干净 Wiki 工作区完成提交与推送，不覆盖原 Wiki 未知修改。

## Verification result

2026-11-30: all 41 frontend test files passed (935 tests); production build passed; diff check passed. Independent review rechecked all five reported compatibility findings as addressed, including 24 targeted regressions. Real Vue/demo-data smoke verified no editable WHERE, preserved SQL projection/filter/key/parameters, parse-before-save and cancellation. Offline guide passed 45 browser checks. Wiki design is published in https://github.com/MrWangCSDN/obsidian-vault/pull/20; no backend migration or BD protocol changes.

The final deleted-record copy regression also passes: an empty-field deleted ordinary record with historical WHERE first reloads metadata for field selection, then creates an additional SQL configuration with a fresh identity. It cannot create a new ordinary WHERE copy. Independent scoped review and both re-registration regressions pass.
