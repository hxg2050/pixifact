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
- 发布提交 `2509d08` 和 `v0.22.0` 已推送；workflow `49318594684` 的 32 个测试文件 / 471 项测试、类型检查、全部构建、七包内容和仓库外安装矩阵全部通过。
- CI 已发布 `pixifact`、微信与抖音三个包的 `0.22.0`，随后 TapTap 首发因 `ENEEDAUTH` 中断；Three、CLI、脚手架尚待同一 workflow 重跑。
- TapTap 首发 tarball 已准备于 `.pixifact/release-v0.22.0/pixifact-platform-taptap-0.22.0.tgz`，SHA-1 `4dbc552f6cbc02a82168fea35e1d8a285e38eb4e` 与 CI 完全一致。
- 用户完成网页登录后，`npm whoami` 已确认为 `hxg2050`；TapTap tarball 发布命令已执行，正在等待 npm 单独要求的发布验证。

## Progress

- [x] 核对当前版本和待发布功能。
- [x] 生成并审阅版本改动。
- [x] 提交并推送 tag，确认 CI 检查。
- [ ] 完成 TapTap 首发与七包发布。
- [ ] 创建 GitHub Release，更新发布记录。

## Resume Protocol

先读项目规则、本计划和发布手册；查询远端 tag、workflow 和 registry；从 Next 继续，避免重复升版或重建 tag。

## Resume Notes

Last updated: 2026-12-14

Done:
- 发布内容和 `0.22.0` 目标已确认。
- 七包版本、依赖、changelog 和 lockfile 已生成并审阅。
- 已推送 tag，CI 完整验证通过；三个已有包发布成功，TapTap 首发 tarball 与 CI 摘要一致。

Current State:
- npm 登录完成；TapTap 首发命令在 session `75407` 等待发布验证。GitHub API 可使用现有 Git 凭据和系统代理。

Next:
1. 用户完成 npm 单独的发布验证后，读取 session `75407`，核对 TapTap `0.22.0` 已发布。不要重复执行发布命令。
2. 等待 registry 可见新包，重跑 workflow `49318594684` 的失败 job，完成剩余包发布；不要重建 tag 或再次升版。
3. 核对七包目标版本与 latest，创建中文 GitHub Release，更新本计划、发布文档和中英文 README 的 TapTap 状态。
4. 配置 TapTap Trusted Publisher 属于新增持续发布权限，展示准确仓库/workflow 配置并获得用户确认后再提交；本次首发不代表 OIDC 已验证。
