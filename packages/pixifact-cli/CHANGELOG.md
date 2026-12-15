# pixifact-cli

## 0.22.2

### Patch Changes

- Updated dependencies
  - pixifact@0.22.2

## 0.22.1

### Patch Changes

- Editor 节点列表新增常驻显示／隐藏按钮，隐藏节点的名称和类型使用弱化颜色。每次仅切换点击节点自身的 visible，保持选区、展开和搜索状态；支持撤销／重做，并沿用现有保存流程。Scene 根行和 Slot Outlet 不提供按钮，visible 存在 Prop 绑定时禁用并说明原因。
- pixifact@0.22.1

## 0.22.0

### Minor Changes

- 59a992f: 新增 TapTap H5 构建目标与可选平台包。通过 `VITE_PLATFORM=taptap` 选择平台，复用 Web 入口和资源，产出可从子目录加载的 H5 页面。修复 CLI 构建意外包含开发调试代码的问题。

  Editor 新增 NineImage 可视化切片编辑：原图支持切线拖拽、数值输入、缩放和平移；拉伸预览支持八方向尺寸手柄和宽高输入。应用时一次提交切片参数并支持撤销，取消不修改 Scene，预览尺寸不改变节点尺寸。

### Patch Changes

- Updated dependencies [59a992f]
  - pixifact@0.22.0

## 0.21.1

### Patch Changes

- pixifact@0.21.1

## 0.21.0

### Minor Changes

- 直接迁移到 TypeScript 7.1 官方 API，Editor 使用 Vue content mapper 检查模板和组件 props；固定 TypeScript 7.1.0-beta 与 @vue/content-mapper 4.0.0-alpha.3。Scene 脚本契约提取和内置契约读取改为 Promise，调用方需要 await。

  构建配置迁移到 Vite 8.3.6 的 rolldownOptions 与 Rolldown 类型，代码分包保留静态 import()、变量作用域和原始 sourcemap 行列。同步升级 Vue、Pinia、Reka、Playwright、测试和发布工具，仓库与 CI 使用 Bun 1.4.4 / Node.js 24，脚手架和示例依赖一并更新。

  渲染依赖升级到 PixiJS 8.22.0 和 Three r187；@pixifact/three 要求 three >=0.187.0 <0.188.0、pixi.js >=8.22.0 <9 与 vite >=8.3.6 <9。目标小游戏 JavaScript 引擎需原生支持 WeakRef 和 FinalizationRegistry；保留共享 WebGL2 合成、普通 glTF/GLB、资源和代码分包能力。

### Patch Changes

- Updated dependencies
  - pixifact@0.21.0

## 0.20.1

### Patch Changes

- Editor 资产面板支持双击图片，通过系统默认程序打开原始资源文件；保留单击预览、图片拖拽和 Scene 双击编辑。打开失败会显示原因，当前 Scene 文档和选区保持不变。
  - pixifact@0.20.1

## 0.20.0

### Patch Changes

- 3c5dcd0: 新增可选 Three.js 插件，支持共享 WebGL2 的 3D 世界与 Pixifact UI 合成、UI 优先输入、普通 glTF/GLB 资源、完整 Runtime 截图，以及现有 Web / 微信 / 抖音构建和代码分包。

  支持微信和抖音小游戏代码分包，并修复 Scene 资源与代码分包的组合构建，使游戏逻辑和 Three 引擎可以按需加载。

  优化 Editor Scene 预览：按当前 Scene 依赖加载与缓存模板、脚本契约和纹理，取消过期预览等待，恢复标签时只构建当前 Scene，并缓存服务端项目索引；文件变化会精确失效，手动刷新会重新扫描资源。

- Updated dependencies [3c5dcd0]
  - pixifact@0.20.0

## 0.19.0

### Patch Changes

- pixifact@0.19.0

## 0.18.0

### Minor Changes

- `pixifact dev` 默认启用 Bun Inspector，脚手架项目继续通过 `bun run dev` 启动。Web 预览和 Inspector 均默认支持局域网访问，启动结果提供本机与局域网游戏地址；保留显式 Vite `server.host` 和 Bun 调试参数。

### Patch Changes

- Updated dependencies
  - pixifact@0.18.0

## 0.17.0

### Minor Changes

- Editor 标签支持右键关闭当前、其它、左边和右边标签；批量关闭逐个保护未保存修改，取消、保存失败或冲突会停止后续关闭。新增标签拖动排序、插入位置提示、边缘自动滚动与顺序持久化，保留当前 Scene、草稿和 Undo / Redo。横向滚动条缩小并适配明暗主题。

### Patch Changes

- pixifact@0.17.0

## 0.16.0

### Minor Changes

- Editor 检查器新增可视化布局约束控件，支持按轴设置贴边、居中和拉伸，并以紧凑面板展示约束；画布拖动与 Scene 属性写回保持布局语义一致。

### Patch Changes

- pixifact@0.16.0

## 0.15.0

### Minor Changes

- 支持在 Scene 根节点编辑 Group 属性、公开 Prop 默认值和原生事件绑定；默认值支持实例、Scene 和脚本三层优先级及结构化字段合并。Editor 新增右键拖动画布，并修复根属性重复提交影响撤销与重做、部分字符串默认值保存后无法重新解析的问题。

### Patch Changes

- Updated dependencies
  - pixifact@0.15.0

## 0.14.0

### Minor Changes

- 改进浏览器 Editor：加入 macOS 风格主题与外观切换、层级多选和批量操作、十二种快捷布局、图片资产预览，以及层级节点拖动时的边缘自动滚动。

### Patch Changes

- pixifact@0.14.0

## 0.13.0

### Minor Changes

- 浏览器 Editor 新增画布平移、移动节点与调整大小工具；默认手动保存并提供自动保存设置；支持多 Scene 标签、独立草稿与外部文件冲突处理。

### Patch Changes

- pixifact@0.13.0

## 0.12.0

### Minor Changes

- 新增 `pixifact scene screenshot`，使用本机 Google Chrome 截取磁盘上任意 `.scene` 的静态预览，无需启动 Editor；Runtime tree/node 现在能显示编译节点的 `.scene` 来源。

### Patch Changes

- Updated dependencies
  - pixifact@0.12.0

## 0.11.2

### Patch Changes

- 修复 Editor 画布中被覆盖层遮挡的 Scene 子节点无法拖拽的问题。
  - pixifact@0.11.2

## 0.11.1

### Patch Changes

- 修复 Editor 中布局节点属性编辑和画布拖拽交互的问题。
  - pixifact@0.11.1

## 0.11.0

### Minor Changes

- 增强浏览器 Editor 的素材定位与预览节点选择交互：点击 Inspector 中的素材地址可定位资产，预览节点通过 click 选中并改善拖动体验。

### Patch Changes

- pixifact@0.11.0

## 0.10.0

### Minor Changes

- c656adc: 支持在 Editor Inspector 的“节点”区域修改 Scene 节点 `id`，并提供重复与空值校验、选区迁移以及 Undo / Redo。

### Patch Changes

- pixifact@0.10.0

## 0.9.0

### Minor Changes

- `pixifact scene create <scene-path>` 直接由文件路径 basename 推导 Scene 类名，并移除冗余的 `--scene`、`--name` 参数。
- 浏览器 Editor 的资产树默认收起目录，并在重开 Editor 后恢复用户此前的目录展开状态。

### Patch Changes

- pixifact@0.9.0

## 0.8.0

### Minor Changes

- 新增 `pixifact runtime screenshot`，可捕获已注册 PixiJS Application 的 Canvas PNG；省略 `--output` 时默认写入项目根下 `.pixifact/runtime/frame.png`。

### Patch Changes

- Updated dependencies
  - pixifact@0.8.0

## 0.7.0

### Minor Changes

- d4e052a: 统一 Web、微信和抖音的 Vite 构建链、单入口、mode/env 与 PixiJS Assets 资源加载，并将微信和抖音 Runtime 拆为按需安装的平台包。

### Patch Changes

- Updated dependencies [d4e052a]
  - pixifact@0.7.0

## 0.6.1

### Patch Changes

- 8e06992: 修复浏览器 Editor 在颜色选择器关闭后把十六进制颜色草稿写成数字、进而产生错误颜色和重复提交的问题。
- 0dccb73: 修复浏览器 Editor Inspector 漏掉 `left`、`right`、`top`、`bottom`、`horizontal` 和 `vertical` 可选布局属性的问题。
- c28a27a: 调整浏览器 Editor Inspector 的字段布局，按语义分区展示属性，将 `x/y` 等相关数值字段合并到同一行，并让字段名与输入控件保持横向排列。
  - pixifact@0.6.1

## 0.6.0

### Minor Changes

- 3bc36d6: 新增 `pixifact editor screenshot --output <png-path>`，通过当前活动浏览器的 Authoring Preview 输出设计尺寸 PNG；新增 Agent Runtime 观测、标准输入和 `runtime tree --output <json-path>` 节点树快照；同时明确 Compiler locator 来源并精简 `scene validate --all` 的成功输出。

### Patch Changes

- Updated dependencies [3bc36d6]
  - pixifact@0.6.0

## 0.5.0

### Minor Changes

- 发布 AI-first Scene authoring 闭环：浏览器 Editor、Scene Binding、Label / BitmapLabel、只读 Editor context、外部文件同步、画布与层级编辑，以及真实 npm tarball 的下游项目发布验收。

### Patch Changes

- Updated dependencies
  - pixifact@0.5.0

## 0.4.0

### Minor Changes

- 00ca569: 新增微信小游戏一等构建目标、平台 runtime、Scene 跨平台资源 manifest、资源分包与远程 delivery、目标校验、开发监听、文档和完整示例项目；Scene 运行时 API 迁移到 `pixifact/scene`。微信构建兼容缺少 `Intl`、`navigator`、`TextEncoder` 和 `TextDecoder` 的真机运行时，并支持拖动所需的全局 pointer move 事件。

### Patch Changes

- Updated dependencies [00ca569]
  - pixifact@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [e21b1b9]
  - pixifact@0.3.0

## 0.2.2

### Patch Changes

- pixifact@0.2.2

## 0.2.1

### Patch Changes

- 更新 AI-first CLI 主路径、Scene authoring 文档和 Pixifact skill 离线参考。
- Updated dependencies
  - pixifact@0.2.1

## 0.2.0

### Minor Changes

- 发布 runtime 布局与资源节点更新：新增 Rect、Image、NineImage、TileImage、ScrollContainer、GridContainer 和栈布局容器，补充 viewport 适配能力，改进 Scene 尺寸、节点移动/缩放和示例项目体验。

### Patch Changes

- Updated dependencies
  - pixifact@0.2.0

## 0.1.5

### Patch Changes

- 修复 Editor 预览使用裸 Group 作为根节点导致 Scene action 找不到脚本方法的问题，并修复层级面板右键添加节点子菜单 hover 空隙。
- Updated dependencies
  - pixifact@0.1.5

## 0.1.4

### Patch Changes

- 2820b52: 简化 monorepo 发布流程，并让 create-pixifact 生成的 Scene 默认继承 Group。
- Updated dependencies [2820b52]
  - pixifact@0.1.4
