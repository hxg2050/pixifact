# create-pixifact

## 0.22.2

No changes in this release.

## 0.22.1

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.1

### Patch Changes

- 修复 Windows 下 game / minimal 模板运行 `bun dev` 时本地命令包装器报告 `bun is not installed in %PATH%` 的问题。dev、build、compile、editor 和 validate 脚本统一使用 `bun run --bun pixifact ...` 显式执行本地 CLI，并补充两套模板的 Bun 运行时、中文空格路径与参数传递回归测试。

## 0.21.0

### Minor Changes

- 直接迁移到 TypeScript 7.1 官方 API，Editor 使用 Vue content mapper 检查模板和组件 props；固定 TypeScript 7.1.0-beta 与 @vue/content-mapper 4.0.0-alpha.3。Scene 脚本契约提取和内置契约读取改为 Promise，调用方需要 await。

  构建配置迁移到 Vite 8.3.6 的 rolldownOptions 与 Rolldown 类型，代码分包保留静态 import()、变量作用域和原始 sourcemap 行列。同步升级 Vue、Pinia、Reka、Playwright、测试和发布工具，仓库与 CI 使用 Bun 1.4.4 / Node.js 24，脚手架和示例依赖一并更新。

  渲染依赖升级到 PixiJS 8.22.0 和 Three r187；@pixifact/three 要求 three >=0.187.0 <0.188.0、pixi.js >=8.22.0 <9 与 vite >=8.3.6 <9。目标小游戏 JavaScript 引擎需原生支持 WeakRef 和 FinalizationRegistry；保留共享 WebGL2 合成、普通 glTF/GLB、资源和代码分包能力。

## 0.20.1

## 0.20.0

## 0.19.0

### Minor Changes

- 新增 `--template game`，创建包含基础游戏流程和 UI 组件展台的独立项目。提供大中小按钮、轻微按压回弹、面板、弹窗和进度条，采用 1080 × 1920 设计分辨率与 `fixedWidth` 适配。

  提供一套可直接替换同名 PNG 的基础 UI；每张九宫格素材由独立 Scene 集中维护图片路径和切片参数。随项目安装的 Pixifact skill 补充九宫格 Scene 封装、排列容器中单个元素偏移、Editor 上下文与静态截图工作流。

## 0.18.0

### Minor Changes

- `pixifact dev` 默认启用 Bun Inspector，脚手架项目继续通过 `bun run dev` 启动。Web 预览和 Inspector 均默认支持局域网访问，启动结果提供本机与局域网游戏地址；保留显式 Vite `server.host` 和 Bun 调试参数。

## 0.17.0

## 0.16.0

### Minor Changes

- 新项目默认初始化 Git 仓库并生成 `.gitignore`，随脚手架安装项目级 Pixifact skill 和完整离线参考；补齐 Scene 编译、编辑器启动脚本，并在创建完成后列出 Web 启动、构建、编译、编辑器和校验命令。

## 0.15.0

## 0.14.0

## 0.13.0

## 0.12.0

### Minor Changes

- 新建 Web 项目默认接入开发期 Agent Runtime，并在模板菜单中示范向 Agent 暴露可验证的业务状态。

## 0.11.2

## 0.11.1

## 0.11.0

## 0.10.0

## 0.9.0

## 0.8.0

## 0.7.0

### Minor Changes

- d4e052a: 统一 Web、微信和抖音的 Vite 构建链、单入口、mode/env 与 PixiJS Assets 资源加载，并将微信和抖音 Runtime 拆为按需安装的平台包。

## 0.6.1

## 0.6.0

## 0.5.0

### Minor Changes

- 发布 AI-first Scene authoring 闭环：浏览器 Editor、Scene Binding、Label / BitmapLabel、只读 Editor context、外部文件同步、画布与层级编辑，以及真实 npm tarball 的下游项目发布验收。

## 0.4.0

### Minor Changes

- 00ca569: 新增微信小游戏一等构建目标、平台 runtime、Scene 跨平台资源 manifest、资源分包与远程 delivery、目标校验、开发监听、文档和完整示例项目；Scene 运行时 API 迁移到 `pixifact/scene`。微信构建兼容缺少 `Intl`、`navigator`、`TextEncoder` 和 `TextDecoder` 的真机运行时，并支持拖动所需的全局 pointer move 事件。

## 0.3.0

## 0.2.2

### Patch Changes

- 修复 minimal 模板运行时屏幕适配，按项目 `resolution` / `viewport` resize Pixi renderer 并应用 Pixifact viewport layout。

## 0.2.1

### Patch Changes

- 更新 AI-first CLI 主路径、Scene authoring 文档和 Pixifact skill 离线参考。

## 0.2.0

### Minor Changes

- 发布 runtime 布局与资源节点更新：新增 Rect、Image、NineImage、TileImage、ScrollContainer、GridContainer 和栈布局容器，补充 viewport 适配能力，改进 Scene 尺寸、节点移动/缩放和示例项目体验。

## 0.1.5

### Patch Changes

- 修复 Editor 预览使用裸 Group 作为根节点导致 Scene action 找不到脚本方法的问题，并修复层级面板右键添加节点子菜单 hover 空隙。

## 0.1.4

### Patch Changes

- 2820b52: 简化 monorepo 发布流程，并让 create-pixifact 生成的 Scene 默认继承 Group。
