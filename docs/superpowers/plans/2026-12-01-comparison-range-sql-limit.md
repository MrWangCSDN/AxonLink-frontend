# 比对条数统一 SQL Implementation Plan

**Goal:** 移除普通和 SQL 新增/编辑的独立比对条数，用 SQL LIMIT 定义行数范围，保留样本和分区配置。

**Spec:** /Users/java/obsidian/01 Engineering/axon-link-server/回放数据库比对字段登记-条数范围统一SQL-系统设计.md

**Architecture:** 普通旧配置继续兼容独立 compareLimit；转 SQL 时将旧排序/限制折入 SQL 并清独立值。SQL 解析允许外层整数 LIMIT。旧自定义 SQL 使用只读 AST prepare-draft 转草稿，失败保留待迁移范围并阻止静默扩大。

## Constraints

- 样本数、最大 hash 分区和读取分区的 UI、默认值及权限保留。
- 只允许外层 LIMIT 1–10000000；OFFSET/FETCH、EXISTS 内 LIMIT 等原禁止语法继续拒绝。
- 保留完整主键/唯一索引校验、固定代码、乐观锁和同页新增/覆盖规则。
- 不改写历史版本/批次/冻结脚本；Generator 的旧独立限制分支继续保留。
- prepare-draft 不连接 BASE、不执行查询、不写入登记；真实 columnLabel 排序保持旧范围。
- 转换失败 pendingLegacyLimit 在本地草稿保留，成功重带入并重新解析或用户明确“改用当前SQL范围”前不可保存。

## Tasks

### 1. Backend（sql_limit_compat）

- [x] Analyzer 允许外层正整数 LIMIT，负数/小数/ALL/占位符/分页组合与内层继续拒绝。
- [x] 新只读 prepare-draft DTO/service/controller，AST 替换旧外层排序并带 LIMIT；处理大小写标签、联合键和冲突。
- [x] 新 SQL LIMIT 与独立 compareLimit 同传时报错；保留旧生成/版本兼容。
- [x] TDD 及相关 Analyzer/service/controller/generator/version 回归。

### 2. 普通 Editor / draft helper（remove_compare_limit_ui）

- [x] 移除参数标题、条数控件和无效 focus blocker，保留 SQL 入口及旧范围只读提示。
- [x] 旧普通保存保留范围；旧条数副本走 SQL。
- [x] 普通转换带原 WHERE、排序快照、LIMIT，清本地独立值；非法范围可识别错误交给 pending 流程。
- [x] TDD，样本/hash/完整键和身份回归。

### 3. SQL Editor / Page / API（root）

- [x] 增加 prepare API 与失败测试，旧 SQL 打开先安全转换，失败仍能编辑并保留待处理范围。
- [x] SQL 编辑移除条数控件，新 SQL 保存独立值为 null。
- [x] pending 范围可显式重带入并重新解析，或在校验后明确改用当前 SQL 范围；异步过期/取消不覆盖草稿。
- [x] 转换保留当前名称、字段顺序、键和目标，不绕过 409 重选。
- [x] Page 集成、完整前端测试及构建（Page 107、完整前端 1007 已通过；Vite 构建到后端 static 成功）。

### 4. Review / guide / delivery

- [x] 独立审查前后端与 BD 原样 SQL 兼容，无阻塞发现；现场数据库执行仍待用户部署验收。
- [x] 用真实界面更新演示 HTML 的独立条数教学及截图，说明 SQL LIMIT/样本区别；62 项离线及 22 项嵌入检查通过。
- [x] 实际 Vue 浏览器冒烟：新增/编辑无独立条数，SQL LIMIT、旧范围准备/失败阻断/明确选择/取消均通过，参数保留。
- [x] 前后端已按授权提交 GitHub main；前端已打入后端，JDK 17 Maven package 成功；新版源码包 axon-link-server-source-20261201-sql-limit.zip 已生成，旧包保留。

## Verification

- 前端：44 文件、1007 测试，0 失败。
- 后端：193 类、1877 测试，0 失败/错误，9 跳过。
- 独立审查：无阻塞发现；BD JDBC/HASH 原样 SQL 兼容，无需本轮生产改动。
- 真实页面使用演示 API 验证；现场数据库 SQL 执行与部署由用户验收。
- 本轮无新增数据库迁移，前后端需配套更新；未执行内网部署。
