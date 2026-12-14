# NineImage 可视化切片编辑

## Goal

从 Inspector 打开原图与拉伸预览并排的弹窗，拖动四条切线或输入四边参数，应用时一次提交，取消无副作用。

## Decisions

- 仅支持单选 NineImage；图片未设置或 texture / 切片参数含 Prop 绑定时禁用入口。
- 原图支持棋盘背景、适应窗口、100%、鼠标中心滚轮缩放与左键平移；切片使用纹理逻辑坐标。
- 四边非负且不交叉；拖动取整，输入允许小数。非法输入明确提示，不自动改写。
- 右侧使用 runtime NineImage，预览尺寸初始 320 × 180，不写入节点。
- 共用 CompilerScenePreviewCache 纹理租约；使用原生模态 dialog，隔离背景快捷键。
- 草稿只在弹窗内；Inspector 用一个 batch 命令提交变化的参数，保持一次 Undo / Redo。
- 目标数据、选择、文档或图片文件变化时取消；关闭与异步加载完成均正确释放资源。
- 遵循现有手动 / 自动保存及冲突语义；保存失败不重复提交命令。

## Non-Goals

- 不修改 runtime、compiler、Scene 格式或公共导出，不引入依赖。
- 不增加自动切片、对称联动、批量编辑或素材 Scene 封装。

## Public API / User-Facing Behavior

Inspector 新增“编辑九宫格”入口；弹窗提供四边切片、原图缩放平移、预览宽高、应用与取消。

## Implementation Scope

- Inspector 入口、草稿上下文失效与 batch 提交。
- 专用 Vue 弹窗：共享纹理、原图与 NineImage 预览、交互、校验、焦点和清理。
- EditorApp 传入项目树、缓存与文件变更通知。
- 现有 Vue 测试补行为覆盖；更新中英文 Scene 对象说明与 README。

## Test Plan

- [x] 入口限制、四边联动、缩放 / 平移坐标、右 / 下方向。
- [x] 零边距、切线重合、小数、非法输入和资源加载失败。
- [x] 草稿无文档副作用，应用一次撤销，取消无变化，保存失败可撤销。
- [x] 目标失效关闭、加载期间关闭、重复开关与共享纹理生命周期。
- [x] 真实浏览器：透明图、大小图、明暗主题、键盘、反复开关。

## Verification

```bash
bunx --no-install vitest run tests/editor-vue-ui.test.ts tests/editor-scene-document.test.ts tests/project-file-tree.test.ts
bun run editor:typecheck
bun run editor:frontend:build
```

2026-12-14 验证结果：

- 上述三个测试文件共 109 条测试通过；覆盖纹理加载和渲染器初始化期间关闭、小数相邻边距下的整数拖动限制，以及多选 / 文档切换。
- Editor 类型检查和前端构建通过，`git diff --check` 通过。
- 真实浏览器验收通过：透明 PNG、16 × 16 小图、1024 × 1024 大图、缩放平移、切线拖拽和小数输入、预览宽高、明暗主题、640 × 900 窄屏上下布局、Escape / Ctrl+S 隔离与焦点恢复。
- 取消后 Scene 保持已同步；应用后显示未保存，一次撤销恢复全部切片；连续开关四次无控制台错误或警告。
- 未运行全仓测试；未增加自动切片、对称联动或批量编辑。

## Progress

- [x] 完成只读调研与交互决策。
- [x] 两条现有 NineImage / Inspector 基线测试通过。
- [x] 补充失败测试并实现。
- [x] 验证并更新中英文使用说明。
- [x] 完成本任务改动与提交准备；本记录随功能一并提交。

## Resume Protocol

阅读项目规则与本计划，检查工作区，运行最小相关测试，从 Resume Notes 的 Next 继续。

## Resume Notes

Last updated: 2026-12-14

Done:
- Inspector 入口、专用弹窗、共享纹理、局部草稿和单次 batch 提交已实现。
- 交互、边界、资源释放和保存失败测试通过；真实浏览器验收完成。
- README 与 Scene 对象说明已更新。

Current State:
- 功能完成，相关 109 条测试、类型检查与前端构建通过。

Currently Failing:
- 无。

Next:
- 无后续实施步骤；自动切片、对称联动和批量编辑不在本轮范围内。
