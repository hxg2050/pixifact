# 节点列表快捷隐藏与显示

## Goal

在节点列表直接切换 visible，并通过闭眼图标和弱化文字区分隐藏节点；修改进入既有撤销与保存流程。

## Decisions

- 普通节点和子 Scene 实例提供常驻 Eye / EyeOff 按钮；Scene 根行和 Slot Outlet 不提供。
- 只切换点击行，保持选择、展开和搜索状态。父节点切换不改写后代属性。
- 样式和眼睛表示节点自身的 visible；省略按 true 处理，Prop 绑定禁用并提示原因。
- 隐藏行的名称、类型图标和类型文字弱化，不对 li 或子树设置透明度；保留选中背景和焦点。
- 眼睛与节点选择按钮并列，使用原生按钮键盘行为，不触发选择、拖动或打开子 Scene。
- 使用现有 setNodeProp 与 SceneDocument.commitCommand；一次点击一次历史，沿用手动保存、自动保存、错误与冲突处理。

## Non-Goals

- 不新增批量切换、独显、快捷键、依赖或临时编辑器可见性状态。
- 不修改 runtime、compiler、公共导出和 .scene 格式。

## Public API / User-Facing Behavior

无公开 API 变化。隐藏状态保存到 .scene 并影响正式游戏运行。隐藏节点仍保留在列表中，可选择、展开、拖动与恢复显示。

## Implementation Scope

- HierarchyNode、HierarchyPanel 和既有主题样式。
- Vue UI 测试、Editor 使用说明及计划索引。

## Test Plan

- [x] 默认值、隐藏行样式、恢复显示、子 Scene、Slot 与绑定禁用。
- [x] 保持多选、展开和搜索，不触发拖动或打开 Scene；父子属性互不改写。
- [x] 一次撤销恢复原属性，重做、外部命令和替换文档刷新状态。
- [x] 手动保存、自动保存失败与冲突、重试保存不新增命令。
- [x] 浏览器检查明暗主题、窄面板、键盘、选中隐藏节点与画布同步。

## Verification

- bunx --no-install vitest run tests/editor-vue-ui.test.ts tests/editor-scene-document.test.ts tests/editor-scene-canvas.test.ts：3 个文件、120 项测试通过，新增 5 项可见性测试。
- bun run editor:typecheck：通过。
- bun run editor:frontend:build：通过。
- 独立浏览器项目 .pixifact/hierarchy-visibility-check：确认多选保持、父节点隐藏后子属性不变、Enter / 空格切换、Tab 焦点、Undo / Redo、Inspector 与画布同步、实际保存。明暗主题与 190px 窄层级面板均已检查，浏览器无 console error。
- 临时验收服务已停止，用户此前的 NineImage 服务和测试 Scene 保留。
- 未运行全量测试；本次未改动 runtime、compiler 或包导出。

## Progress

- [x] 确认交互、数据流与边界。
- [x] 完成测试与实现。
- [x] 完成验证、说明和提交。

## Resume Protocol

读取 AGENTS.md、CODEX.md、本计划和工作区状态，运行相关 Vue / 文档测试，再从 Next 继续。

## Resume Notes

Last updated: 2026-12-15

Done:
- 用户确认写入 visible、单行切换、保持多选及隐藏行差异样式。
- 常驻眼睛、绑定禁用和当前行弱化样式已接入。
- Vue / 文档 / 画布测试 120 项、类型检查、前端构建与真实浏览器验收通过。
- 中英文 README、面板说明和计划索引已同步。

Current State:
- 已完成；临时资源位于忽略的 .pixifact 目录，不纳入提交。

Next:
1. 无待办；后续需求按新任务处理。
