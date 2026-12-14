# Release v0.22.0

Status: Complete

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
- 发布前，官方 npm registry 的 `pixifact` 为 `0.21.1`，TapTap 包返回 404；本地 npm 认证返回 401。
- 七包版本和 peer 范围、CLI 和模板内部依赖均已更新；`bun install --frozen-lockfile --dry-run` 通过。
- Git 使用系统代理可访问 GitHub；发布前远端 main 为 `c4b20fa`，尚无 `v0.22.0` tag。
- 发布提交 `2509d08` 和 `v0.22.0` 已推送；workflow `49318594684` 的 32 个测试文件 / 471 项测试、类型检查、全部构建、七包内容和仓库外安装矩阵全部通过。
- CI 首次运行发布 `pixifact`、微信与抖音三个包的 `0.22.0`，随后 TapTap 首发因 `ENEEDAUTH` 中断；Three、CLI、脚手架转由同一 workflow 重跑发布。
- TapTap 首发 tarball 已准备于 `.pixifact/release-v0.22.0/pixifact-platform-taptap-0.22.0.tgz`，SHA-1 `4dbc552f6cbc02a82168fea35e1d8a285e38eb4e` 与 CI 完全一致。
- 用户完成网页登录后，`npm whoami` 确认为 `hxg2050`；TapTap tarball 发布命令随后要求单独的发布验证。
- 用户完成单独发布验证后，npm 返回 `+ @pixifact/platform-taptap@0.22.0`；等待后台处理后，registry 可见新包。中文 GitHub Release 由草稿 `481864495` 公开。
- workflow `49318594684` 的第二次运行成功：32 个测试文件 / 471 项测试及全部发布检查通过，跳过已发布四包，完成 Three、CLI 和脚手架的 Trusted Publishing。
- 官方 registry 已确认七包目标版本与 `latest` 均为 `0.22.0`；七个正式 tarball 的 SHA-1、SHA-512 与 SRI 均匹配。原有六包 provenance 的 subject digest、仓库、commit、tag 和 workflow 已核对；TapTap 首发使用账号认证，没有 provenance。
- [GitHub Release v0.22.0](https://github.com/hxg2050/pixifact/releases/tag/v0.22.0) 已公开，中英文 README、平台计划和发布记录已更新。部分正式 tarball 发布后短暂返回 404，已等待至全部可下载。

## Progress

- [x] 核对当前版本和待发布功能。
- [x] 生成并审阅版本改动。
- [x] 提交并推送 tag，确认 CI 检查。
- [x] 完成 TapTap 首发与七包发布。
- [x] 创建 GitHub Release，更新发布记录。

## Resume Protocol

先读项目规则、本计划和发布手册；查询远端 tag、workflow 和 registry；从 Next 继续，避免重复升版或重建 tag。

## Resume Notes

Last updated: 2026-12-14

Done:
- 发布内容和 `0.22.0` 目标已确认。
- 七包版本、依赖、changelog 和 lockfile 已生成并审阅。
- 已推送 tag，CI 完整验证通过；三个已有包发布成功，TapTap 首发 tarball 与 CI 摘要一致。
- 用户完成 npm 登录与发布验证，TapTap 首发完成；同一 CI 第二次运行成功发布剩余三包。
- 七包版本与 latest、正式 tarball 和六包 provenance 均验证完成；中文 GitHub Release 已公开，发布记录已更新。

Current State:
- `0.22.0` 七包发布完成。TapTap Trusted Publisher 尚未配置；这是新增持续发布权限，需用户确认后再设置。本次首发不代表新包 OIDC 已验证。

Next:
- 本次发布无剩余操作，不要重建 tag 或重复发布。
- 后续自动发布前，在用户确认后配置 TapTap Trusted Publisher：GitHub Actions、`hxg2050/pixifact`、`publish.yml`、Environment 留空、允许 `npm publish`，并完成首次 OIDC 验证。
