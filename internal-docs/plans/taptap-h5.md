# TapTap H5 构建

## Goal

Pixifact 项目可以用标准 Vite mode 构建 TapTap H5 小游戏，并用追星九宫格验证。

## Decisions

TapTap H5 沿用 Web 的 Application、HTML 入口和 PixiJS Assets。微信和抖音继续使用现有原生分包链路。

## Non-Goals

本轮实现范围限于本地构建和浏览器预览。

## Public API / User-Facing Behavior

安装 `@pixifact/platform-taptap`，在 `.env.taptap` 声明 `VITE_PLATFORM=taptap`。`pixifact dev --mode taptap` 提供浏览器预览，`pixifact build --mode taptap` 构建 `dist/taptap/index.html` 及其资源。

## Implementation Scope

Vite 平台入口与资源处理、CLI 和 Three Vite 插件、追星九宫格、发布清单及 tarball 安装检查。

## Test Plan

验证相对资源路径、CLI 入口与包诊断、构建中开发代码剔除、原生小游戏回归、仓库外安装，以及 Chrome 下挂子目录的实际游戏交互。

## Verification

- TapTap H5 构建、CLI 构建环境及入口诊断测试通过。Three 构建测试与 Web、微信、抖音示例构建通过。
- 追星九宫格通过 TapTap dev 预览。生产产物挂载到 Chrome 的 `/preview/taptap/`，脚本、样式和关卡 JSON 正常加载，模拟触屏通关和重玩时无页面错误。
- 七包构建与内容检查通过。TapTap tarball 在仓库外安装，使用 CLI 通过校验和构建。
- Windows 上全量安装流程在模板 Git 路径格式比较处中断。扩展测试遇到 `bun` 可执行文件查找、符号链接权限、临时目录清理和原生配置 watch 断言失败。
- `v0.22.0` 发布 CI 在 Linux 上通过 32 个测试文件 / 471 项测试、七包内容与完整仓库外安装矩阵；`@pixifact/platform-taptap@0.22.0` 已完成首次 npm 发布，正式 tarball 与 CI 摘要一致。

## Progress

TapTap H5 本地构建、示例、文档、发布配置和 npm 首发已完成。

## Resume Protocol

从示例构建与发布检查开始复验，依据本文件的 Decisions 保持平台边界。

## Resume Notes

TapTap 客户端和后台包体验收待实际测试。`0.22.0` 首次 npm 发布已完成；新包的 Trusted Publisher 尚未配置，后续自动发布前需按发布手册授权。
