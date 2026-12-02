# 样本数筛选实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 字段登记的样本数列支持服务端多选筛选，并与现有筛选、分页和清空操作一致。

**Architecture:** 复用现有表头筛选组件和候选接口。前端提交 `sampleLimits: number[]`，后端当前登记及历史快照查询、候选和计数统一使用样本数条件。

**Tech Stack:** Vue 3、Vitest、Spring Boot、JdbcTemplate、JUnit/H2。

**Spec:** `/Users/java/obsidian/01 Engineering/axon-link-server/回放数据库比对字段登记-系统设计.md`、同目录数据模型/API接口；《样本数列多选筛选（2026-12-02）》。

## Global Constraints

- 复用现有页面交互，不新增历史版本弹窗的样本数筛选UI。
- `sampleLimits` 为可选整数数组，范围 -1..10000；空集合不限制，-1 显示“全量”，0 保留。
- NULL 兼容为100，既存1000保留；无需DDL或数据回填。
- 候选排除本列条件并保留其它列，版本查询必须使用冻结快照。
- 不修改样本含义、权限、报表或BD；保持旧构造器兼容。

## Review Focus

- 0不能因布尔判断而丢失。
- “全量”标签必须提交数字-1并可搜索。
- 当前/历史的NULL展示、筛选、候选计数必须一致。
- 元数据筛选重建查询时不能丢sampleLimits。
- 清空样本列必须保留其它列，翻页及调整页大小必须保留样本条件。

### Task 1: 前端筛选入口及请求

**Files:** `src/components/replay/ReplayDatabaseComparisonPage.vue`、同名 `.spec.js`。

**Interfaces:** 候选 `targetColumn: 'sampleLimit'`；搜索 `sampleLimits: number[]`。

- [x] 增加测试：全量/0/100/1000多选、领域联合、分页及页大小保留、清空本列及重置、全量搜索。
- [x] 运行Page专项并观察缺少样本筛选按钮的RED。
- [x] 移除样本表头按钮排除条件，增加filterKeyMap与criteria样本映射。
- [x] Page专项和完整前端测试通过后提交。

### Task 2: 后端条件及候选

**Files:** 三个ReplayDbCompare查询DTO；当前/版本DAO；Service查询重建点及对应契约/DAO测试。

**Interfaces:** 四个原POST search/header-filter-options接口可选 `sampleLimits`；保留旧构造器。

- [x] 先写DTO整数边界、当前/历史多选及分页计数、自排除、其它列联动、元数据透传测试并观察RED。
- [x] 用既有反序列化器校验数组，透传条件并使用 `COALESCE(sample_limit,100)`；读取NULL回退100。
- [x] 运行针对性和相关回放数据库比对测试并提交。

### Task 3: 联动验证与交付

- [x] 独立审查前后端差异，验证真实页面筛选操作。
- [x] 运行前端构建及后端相关检查；检查diff无空白错误。
- [x] 按用户既有授权提交并推送两个仓库main；确认远端包含本轮提交。

## 执行记录

- 基线：前端Page 107/107；后端DAO/版本DAO/最大分区契约38/38。
- canonical设计gate已完成；后端由sample_filter_backend并行实施，前端由root实施。
- Task 1完成：RED新增2项均因无sampleLimit筛选入口失败；GREEN Page 109/109，完整前端44文件1015/1015，日志 `/tmp/axon-sample-filter-fe-{red,green,full}.log`。
- Task 2完成：后端新增9项先RED；最终dbcompare 41类554项，551通过、3项既有专用MySQL环境门禁跳过（ConfigurationsMysqlTest两项，CodeAllocatorMysqlTest一项），无失败/错误。日志 `/tmp/axon-sample-filter-{red,dbcompare}.log`。
- Task 3完成：独立审查无生产缺陷；前端构建通过；真实Vue UI验证多选、联合筛选、分页、清空和重置，控制台错误0（API使用演示数据）。证据 `output/playwright/sample-limit-filter.{png,txt}`。
- 已推送main：前端功能提交 `17fe024`，后端提交 `53d3e4c`；未执行内网部署。
