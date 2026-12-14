# Plans

状态：活跃
权威范围：实现计划、历史决策和续作记录的目录入口
上游文档：[../index.md](../index.md)
下游文档：本目录内计划文件
更新规则：新增计划、完成计划或计划状态变化时更新

## 当前计划

| 文档 | 负责什么 |
| --- | --- |
| [editor-canvas-tools.md](./editor-canvas-tools.md) | Editor 画布平移、移动节点和调整大小三工具交互 |
| [release-v0.12.0.md](./release-v0.12.0.md) | Web Agent Runtime、Scene 来源定位和任意 Scene 截图的五包 `0.12.0` 发布 |
| [playable-sample-agent-eval.md](./playable-sample-agent-eval.md) | Web 可玩样板游戏与固定 Agent 任务评测；首轮完成，统计复测待开展 |
| [release-v0.11.2.md](./release-v0.11.2.md) | Editor 覆盖层拖拽修复的五包 `0.11.2` 发布 |
| [release-v0.11.1.md](./release-v0.11.1.md) | Editor 布局节点编辑和画布拖拽修复的五包 `0.11.1` 发布 |
| [taptap-h5.md](./taptap-h5.md) | TapTap H5 构建目标与已发布平台包；客户端验收待完成 |
| [unified-vite-platform-build.md](./unified-vite-platform-build.md) | Web、微信、抖音统一 Vite 构建、资源链路与代码分包扩展 |
| [runtime-observation-v1.md](./runtime-observation-v1.md) | 真实 Vite Web 游戏的 Runtime 观测闭环、局域网开发预览和 Inspector |
| [editor-vnext.md](./editor-vnext.md) | 浏览器 Editor vNext；TypeScript / Vue mapper 和依赖升级已完成，六包 0.21.0 已发布 |
| [scene-binding.md](./scene-binding.md) | Scene 静态 Prop、Variant、声明式绑定、Runtime 构造与 Editor Authoring 预览 |
| [release-v0.9.0.md](./release-v0.9.0.md) | 简化 Scene 创建命令和资产树展开状态持久化的五包 `0.9.0` 发布 |
| [release-v0.8.0.md](./release-v0.8.0.md) | Runtime Canvas 截图与 Vite 8 路径修复的五包 `0.8.0` 发布 |

继续 Editor vNext 时，先读取对应计划的 `Resume Notes`，不要从旧 Tauri Editor 或归档工作台方案重新推导产品边界。

## 已完成计划

| 文档 | 负责什么 |
| --- | --- |
| [hierarchy-visibility.md](./hierarchy-visibility.md) | 节点列表单行显示／隐藏、隐藏行差异样式与撤销保存；测试与浏览器验收通过 |
| [release-v0.22.0.md](./release-v0.22.0.md) | TapTap H5 新包与 NineImage 可视化切片编辑的七包 `0.22.0` 发布；CI、npm 与 GitHub Release 已核验 |
| [editor-nineimage-slices.md](./editor-nineimage-slices.md) | NineImage 原图切片编辑、可拖拽尺寸的拉伸预览与一次应用；测试与浏览器验收完成 |
| [three-plugin.md](./three-plugin.md) | 可选 Three.js 插件、共享 WebGL2 渲染、输入、资源与三端出包 |
| [game-starter-template.md](./game-starter-template.md) | 独立基础游戏模板、完整游戏流程与可直接替换 PNG 的基础 UI；Windows 命令启动修复已随六包 0.21.1 发布 |
| [release-v0.19.0.md](./release-v0.19.0.md) | 基础游戏模板、可替换 PNG 的基础 UI 和项目 skill 最佳实践的五包 `0.19.0` 发布 |
| [editor-multi-scene-tabs.md](./editor-multi-scene-tabs.md) | 多 Scene 标签、排序、批量关闭与按依赖预览、缓存和切换性能验证 |
| [release-v0.14.0.md](./release-v0.14.0.md) | Editor 主题、多选、快捷布局、资产预览和层级拖动改进的五包 `0.14.0` 发布 |
| [release-v0.13.0.md](./release-v0.13.0.md) | Editor 画布工具、手动保存和多 Scene 标签的五包 `0.13.0` 发布 |
| [editor-manual-save.md](./editor-manual-save.md) | Editor 默认手动保存、自动保存设置与未保存保护 |
| [release-v0.11.0.md](./release-v0.11.0.md) | Editor 素材定位与预览节点选择改进的五包 `0.11.0` 发布 |
| [release-v0.7.0.md](./release-v0.7.0.md) | `0.7.0` 五个公开 npm 包的发布准备与验证 |
| [douyin-image-loading.md](./douyin-image-loading.md) | 抖音小游戏冷启动图片解码时序与 PixiJS Assets loader 修复 |
| [release-install-smoke.md](./release-install-smoke.md) | 真实 npm tarball 的仓库外安装、CLI、构建和 Editor 验收；脚手架默认 Git / skill 及 `0.16.0` 发布 |
| [adventure-ui-demo.md](./adventure-ui-demo.md) | 示例项目计划 |
| [viewport-adaptation-v1.md](./viewport-adaptation-v1.md) | 视口适配第一版 |
| [scroll-container-runtime.md](./scroll-container-runtime.md) | ScrollContainer runtime |
| [grid-container-runtime.md](./grid-container-runtime.md) | GridContainer runtime |
| [image-runtime-nodes.md](./image-runtime-nodes.md) | Image / NineImage / TileImage runtime |
| [rect-runtime-node.md](./rect-runtime-node.md) | Rect runtime |
| [label-runtime-node.md](./label-runtime-node.md) | Label / BitmapLabel 文本盒、排版语义、compiler 与 Editor 接入 |
| [runtime-behavior-activation.md](./runtime-behavior-activation.md) | Runtime 节点视觉构造、游戏行为激活与 Editor Authoring Preview 安全边界 |
| [documentation-split.md](./documentation-split.md) | 对外文档和内部文档分层迁移 |
| [documentation-foundation.md](./documentation-foundation.md) | README、文档入口和 Layout 文档整理 |
| [public-docs-i18n.md](./public-docs-i18n.md) | 对外文档中英文目录拆分 |

## 使用规则

计划文件记录任务级决策、验证方式和续作入口。实现完成后，当前行为应沉淀到活跃文档，例如 [../../docs/zh/layout.md](../../docs/zh/layout.md) 或 [../../docs/zh/agent-scene-authoring.md](../../docs/zh/agent-scene-authoring.md)。
