# Release v0.22.0

## Goal

发布七个公开 npm 包的 `0.22.0`，包含 `@pixifact/platform-taptap` 首次发布和 NineImage 可视化切片编辑。

## Decisions

- 使用已有 minor Changeset，七包按 fixed group 同版发布。
- 沿用快速发布流程：本地生成并检查版本、依赖和 changelog，tag 触发 GitHub Actions 完整验证。
- TapTap 新包首次发布按发布手册使用 npm 账号认证；其余包使用现有 Trusted Publishing。首次发布成功后重跑同一 workflow，不重建 tag。
- 发布后核对七包目标版本、latest 和 GitHub Release。

## Non-Goals

不新增功能，不改变现有 Scene 数据，不重复运行本地完整发布检查。

## Public API / User-Facing Behavior

- 安装 `@pixifact/platform-taptap` 后通过 `VITE_PLATFORM=taptap` 构建 `dist/taptap/`。
- Inspector 可编辑 NineImage 切片、拖动预览尺寸，应用一次提交，取消无修改。

## Implementation Scope

Changeset、七包 manifest/changelog、模板依赖、lockfile、发布记录与 GitHub/npm 发布操作。

## Test Plan

本地检查版本一致性、依赖和 diff；tag workflow 执行全量测试、Editor 类型检查、构建、七包内容和仓库外安装检查；发布后核对 npm registry。

## Verification

- 2026-12-14：工作区干净；Changesets 确认七包目标版本为 `0.22.0`。
- 官方 npm registry 当前 `pixifact` 为 `0.21.1`，TapTap 包返回 404；本地 npm 认证返回 401。
- 七包版本和 peer 范围、CLI 和模板内部依赖均已更新；`bun install --frozen-lockfile --dry-run` 通过。
- Git 使用系统代理可访问 GitHub，远端 main 为 `c4b20fa`，尚无 `v0.22.0` tag。

## Progress

- [x] 核对当前版本和待发布功能。
- [x] 生成并审阅版本改动。
- [ ] 提交并推送 tag，确认 CI 检查。
- [ ] 完成 TapTap 首发与七包发布。
- [ ] 创建 GitHub Release，更新发布记录。

## Resume Protocol

先读项目规则、本计划和发布手册；查询远端 tag、workflow 和 registry；从 Next 继续，避免重复升版或重建 tag。

## Resume Notes

Last updated: 2026-12-14

Done:
- 发布内容和 `0.22.0` 目标已确认。
- 七包版本、依赖、changelog 和 lockfile 已生成并审阅。

Current State:
- 版本准备完成，使用系统代理连接 GitHub；已有 Git 凭据可用于 GitHub API，未安装 gh。

Next:
1. 提交并推送 main/tag。
2. 跟进 CI 和 npm 首发认证。
