# Editor Panels

浏览器 Editor 当前按固定三栏组织核心区域：

- `HierarchyPanel.vue`：左栏当前 Scene 节点树，负责添加、复制、删除、同级排序和更换父节点。
- `AssetsPanel.vue`：左栏项目内已有 Scene 与图片索引。
- `SceneCanvas.vue`：中央长驻 Pixi Application / Canvas 与运行时节点增量更新。
- `InspectorPanel.vue`：右栏 schema-driven 属性编辑，输入 preview，失焦或 Enter 提交。
- `EditorApp.vue`：顶层文档绑定、Scene 打开、Undo / Redo、保存和同步状态。

项目数据以 compiler `.scene` 文件为 source of truth，Pinia 只保存轻量 UI 状态。
层级操作直接提交 Compiler Scene Command 并进入 Undo / Redo；默认手动保存，左侧栏设置可开启自动保存。节点通过整行 Pointer Events 拖动，不依赖浏览器原生 Drag and Drop。结构变化由预览层替换 Scene root，不重建 Pixi Application 或 Canvas。

节点行眼睛按钮通过 setNodeProp 切换该行自身的 visible，保持选择并复用现有画布增量更新；隐藏行弱化名称、类型图标和类型文字，不给子树设置透明度。父节点切换不改写后代属性，Prop 绑定的 visible 禁用快捷切换。保存后的设置影响游戏运行。
