# npm Publishing

Pixifact 的发布清单包含七个 npm 包。

- `pixifact`
- `@pixifact/platform-wechat`
- `@pixifact/platform-douyin`
- `@pixifact/platform-taptap`
- `@pixifact/three`
- `pixifact-cli`
- `create-pixifact`

发布顺序是 `pixifact` -> 三个平台包 -> `@pixifact/three` -> `pixifact-cli` -> `create-pixifact`。仓库使用 Changesets 管版本和 changelog，使用 GitHub Actions Trusted Publishing 发布 npm 包。`@pixifact/three` 已随 `0.20.0` 完成首次公开发布。

## 当前发布状态

当前已发布版本为 `0.22.2`：

- npm packages: 七包 `0.22.2`，`latest` 均为 `0.22.2`
- git tag: `v0.22.2`，release commit `81652ad`
- changelog sources: [`pixifact`](../../packages/pixifact/CHANGELOG.md)、[`pixifact-cli`](../../packages/pixifact-cli/CHANGELOG.md)、[`create-pixifact`](../../packages/create-pixifact/CHANGELOG.md)、[`@pixifact/three`](../../packages/three/CHANGELOG.md)、[`@pixifact/platform-taptap`](../../packages/platform-taptap/CHANGELOG.md)

本次 [GitHub Release v0.22.2](https://github.com/hxg2050/pixifact/releases/tag/v0.22.2) 为文档补丁版本：npm 主包 README 推荐通过 `bun create pixifact my-game --template game` 创建项目，补充启动步骤、基础游戏模板说明和 Git 环境要求。[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/49455609622) 首次运行成功，通过 32 个测试文件 / 476 项测试、Editor 类型检查、全部构建、七包内容检查和仓库外安装矩阵，七包均通过 Trusted Publishing 发布。官方 registry 已确认七包目标版本与 `latest` 均为 `0.22.2`；正式 tarball 的 SHA-1、SHA-512 和 SRI 均匹配，SHA-1 与 CI 发布日志一致，包内版本均为 `0.22.2`，metadata 的 `gitHead` 均为 `81652ad`。主包 tarball 和 registry README 均已包含推荐创建命令。发布后部分 metadata 曾短暂返回旧版本；已等待缓存更新，七包普通查询均返回新版本，正式 tarball 均可下载。

上一版本 [GitHub Release v0.22.1](https://github.com/hxg2050/pixifact/releases/tag/v0.22.1) 新增 Editor 节点列表常驻显示／隐藏按钮和隐藏行弱化样式；只切换点击节点自身的 `visible`，保持选区、展开和搜索，支持撤销／重做与既有保存流程。隐藏状态保存到 `.scene` 并影响正式游戏运行。[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/49341794202) 的第二次运行成功，通过 32 个测试文件 / 476 项测试、Editor 类型检查、全部构建、七包内容和仓库外安装矩阵。首次运行在既有 Vite 文件监听测试中未读到配置变更后的分包；本地单独复测与同一 tag 重跑均通过，本次未改动该测试或构建逻辑。七包全部通过 Trusted Publishing 发布，包含 TapTap 首次 OIDC 发布。官方 registry 已确认七包目标版本与 `latest` 均为 `0.22.1`；正式 tarball 的 SHA-1、SHA-512、SRI 和 provenance subject digest 均匹配，来源指向 `3e2faa6`、`v0.22.1` 和本次 workflow，下载产物的 SHA-1 与 CI 发布日志一致。正式 `pixifact-cli` tarball 已确认包含眼睛按钮、切换事件和隐藏行样式。发布后 metadata 和部分 tarball 曾短暂返回旧版本或 404；已等待缓存更新，七包普通下载地址均返回 200。

上一版本 [GitHub Release v0.22.0](https://github.com/hxg2050/pixifact/releases/tag/v0.22.0) 新增 TapTap H5 构建目标、可选平台包与 NineImage 可视化切片编辑，并修复生产构建意外包含开发调试代码的问题。[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/49318594684) 的第二次运行成功，通过 32 个测试文件 / 471 项测试、Editor 类型检查、全部构建、七包内容和仓库外安装矩阵。官方 registry 已确认七包目标版本与 `latest` 均为 `0.22.0`；七个正式 tarball 的 SHA-1、SHA-512 与 SRI 均匹配，原有六包的 provenance subject digest 和来源已核对，指向 `2509d08`、`v0.22.0` 和本次 workflow。部分 npm 产物曾短暂返回 404，已等待至七包均可正常下载。

TapTap `0.22.0` 首发由用户完成 npm 网页登录和单独发布验证，正式 tarball SHA-1 为 `4dbc552f6cbc02a82168fea35e1d8a285e38eb4e`，与 CI 完全一致。原有六包使用 Trusted Publishing，TapTap 首发没有 provenance；`0.22.1` 已完成 TapTap 的 Trusted Publishing 和 provenance 来源验证。TapTap 客户端和后台包体验收尚未进行。

上一版本 [GitHub Release v0.21.1](https://github.com/hxg2050/pixifact/releases/tag/v0.21.1) 修复 Windows 下模板本地命令包装器报告 `bun is not installed in %PATH%` 的问题；game / minimal 的 dev、build、compile、editor 和 validate 脚本改为 `bun run --bun pixifact ...`。已有项目需修改原有 `package.json` 脚本，更新依赖不会自动改写。尚未完成 Windows 实机复测。

[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/44102664890) 已通过 32 个测试文件 / 454 项测试、Editor 类型检查、全部构建、六包内容，以及仓库外 minimal/game 模板和 Web / 微信 / 抖音的 2D / Three 安装矩阵。六包均通过 Trusted Publishing 发布；官方 registry 已确认目标版本与 `latest` 均为 `0.21.1`，正式 tarball 的 SHA-1 / SHA-512、SRI 和 provenance subject digest 一致，来源均指向 `e14c606`、`v0.21.1` 和本次 workflow。正式 create-pixifact tarball 中的两套模板脚本、内部依赖和缓存排除已确认。npm 发布后曾短暂返回旧版本，已等待至六包均公开可用。

上一版本 [GitHub Release v0.21.0](https://github.com/hxg2050/pixifact/releases/tag/v0.21.0) 直接迁移 TypeScript 7.1 官方 API 与 Vue content mapper，契约提取改为 Promise，构建配置改用 Rolldown API，并升级 PixiJS 8.22、Three r187 与相关第三方库。[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/42334914317) 已通过 32 个测试文件 / 452 项测试、Editor 类型检查、全部构建、六包内容，以及仓库外安装矩阵。六包 `0.21.0` 均通过 Trusted Publishing 发布，正式 tarball 摘要与来源已核对。

上一版本 [GitHub Release v0.20.1](https://github.com/hxg2050/pixifact/releases/tag/v0.20.1) 支持 Editor 图片资源双击系统打开，并完成 Three 首次 OIDC 自动发布验证。[对应发布工作流](https://github.com/hxg2050/pixifact/actions/runs/42260513202) 通过 32 个测试文件 / 451 项测试、全部构建、六包内容与仓库外安装验收，六包 `0.20.1` 均通过 Trusted Publishing 发布。

上一版本 [GitHub Release v0.20.0](https://github.com/hxg2050/pixifact/releases/tag/v0.20.0) 包含可选 Three.js 插件、微信和抖音小游戏代码分包、Scene 与代码分包组合构建修复，以及 Editor 按 Scene 依赖缓存和标签切换优化。该版本[发布工作流](https://github.com/hxg2050/pixifact/actions/runs/42186682425) 通过 32 个测试文件 / 443 项测试、全部构建、六包内容和仓库外安装验收。新包 `@pixifact/three@0.20.0` 使用 npm 网页认证完成首次手动发布，tarball shasum 与 CI 一致（`946ecfcf138b999de6075fa7eca60e4bf3606391`）；原有五包通过 Trusted Publishing 发布，同一 workflow 重跑成功。
上一版本发布记录见 [GitHub Release v0.19.0](https://github.com/hxg2050/pixifact/releases/tag/v0.19.0)、[GitHub Release v0.18.0](https://github.com/hxg2050/pixifact/releases/tag/v0.18.0)、[GitHub Release v0.17.0](https://github.com/hxg2050/pixifact/releases/tag/v0.17.0)、[GitHub Release v0.16.0](https://github.com/hxg2050/pixifact/releases/tag/v0.16.0)、[GitHub Release v0.15.0](https://github.com/hxg2050/pixifact/releases/tag/v0.15.0)、[`v0.14.0.md`](./v0.14.0.md)、[`v0.13.0.md`](./v0.13.0.md)。
历史发布记录见 [`v0.12.0.md`](./v0.12.0.md)、[`v0.11.2.md`](./v0.11.2.md)、[`v0.11.1.md`](./v0.11.1.md)、[`v0.11.0.md`](./v0.11.0.md)。
首个 npm 发布记录见 [`v0.1.3.md`](./v0.1.3.md)。

七包均已完成 npm Trusted Publisher 的 OIDC 发布验证。`@pixifact/three` 在用户安全密钥验证后保存的 GitHub Actions 连接为：`hxg2050/pixifact`、`publish.yml`、Environment 留空，允许 `npm publish`。`0.20.1` 的 CI 完成 Three 首次 OIDC 发布；`0.22.1` 的 CI 完成 TapTap 首次 OIDC 发布，七包官方 registry 返回的 attestations 已核对来源和下载包摘要。

## 新包首次发布

npm Trusted Publishing 只能配置已经存在的包。首次发布新的公开包时，先执行 `release:version` 生成正式版本并推送 tag，由 `publish.yml` 完成发布前检查；然后使用有对应发布权限的 npm 账号手动发布该包。发布成功后立即在该包的 npm Settings 中配置 GitHub Actions Trusted Publisher：repository 为 `hxg2050/pixifact`，workflow filename 为 `publish.yml`，允许 `npm publish`。

等待新包在 npm registry 可查询后，重跑同一 tag 的失败 workflow；不要再次运行会创建同名 tag 的 `release:publish`。workflow 会跳过已经存在的版本，并通过 Trusted Publishing 发布其余包。

npm 新建的 Trusted Publisher 配置必须在 2 天内完成首次成功发布，否则会过期。首次手动发布后，本次 workflow 会跳过该版本，因此不能据此认定新包的 OIDC 配置已经验证；下一次通过 CI 发布前应检查配置，过期时重新添加。规则见 [npm Trusted publishing 文档](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry)。

## 日常变更

有需要进入 npm 版本的改动时，创建 changeset：

```bash
bun run changeset
```

按提示选择包和 semver 类型。发布清单中的七个包在 `.changeset/config.json` 中配置为 fixed group，会保持同版本发布。

## 准备发布

生成版本改动：

```bash
bun run release:version
```

这个命令会：

- 执行 `changeset version`
- 更新七个发布包版本
- 更新 `CHANGELOG.md`
- 删除已消费的 changeset 文件
- 同步 `packages/create-pixifact/templates/minimal/package.json` 和 `templates/game/package.json` 中的 `pixifact` / `pixifact-cli` 版本
- 更新 `bun.lock`

检查生成结果：

```bash
git diff
```

提交 release commit：

```bash
git add <本次发布相关文件>
git commit -m "Release vX.Y.Z"
```

不要使用 `git add .`，避免把工作区中无关改动带入 release commit。

## 快速发布流程

日常 patch / minor / major 发布使用以下快速路径：

1. 创建 changeset。
2. 运行 `bun run release:version` 生成版本和 changelog。
3. 审阅 `git diff`，只暂存本次发布相关文件并提交 release commit。
4. 确认工作区干净后运行 `bun run release:publish`。
5. 等待 `publish.yml` 对 tag 执行完整验证和 Trusted Publishing。
6. 发布完成后核对 GitHub Actions、npm registry 和 GitHub Release。

本地不再运行完整发布检查，也不执行 `npm publish`。本地只负责生成版本、提交变更和推送 `main` / `vX.Y.Z` tag。工作区中已有的无关改动必须留在发布提交之外；`release:publish` 要求工作区干净。

## 发布前检查（GitHub Actions）

推送 `vX.Y.Z` tag 后，`.github/workflows/publish.yml` 自动运行：

- `bun run test`
- `bun run editor:typecheck`
- `bun run build`
- `bun run editor:frontend:build`
- `packages/create-pixifact` build
- 七个发布包的 `npm pack --dry-run --json`
- 当前 `create-pixifact` tarball 在仓库外生成 Git 仓库和完整项目 skill；`pixifact` / `pixifact-cli` tarball 的安装、CLI、构建和 Editor 启动冒烟
- Three 示例从 tarball 安装并构建 Web / 微信 / 抖音，追星九宫格示例从 tarball 安装并构建 TapTap H5
- 七个包的 npm Trusted Publishing（新包首次发布需先配置）

## 触发发布

确保工作区干净后：

```bash
bun run release:publish
```

脚本会读取七个发布包版本，确认版本一致，然后：

- 创建 `vX.Y.Z` tag
- 向当前 `main` 分支配置的 upstream remote push `main`
- 向同一 remote push tag

`.github/workflows/publish.yml` 会在 tag push 后自动验证、构建并通过 Trusted Publishing 发布 npm 包。如果某个包版本已经发布，workflow 会跳过该包，方便重跑。

## 发布后验证

等待 GitHub Actions 成功后，确认 npm registry 看到新版本：

```bash
npm view pixifact version --registry https://registry.npmjs.org/
npm view @pixifact/platform-wechat version --registry https://registry.npmjs.org/
npm view @pixifact/platform-douyin version --registry https://registry.npmjs.org/
npm view @pixifact/platform-taptap version --registry https://registry.npmjs.org/
npm view @pixifact/three version --registry https://registry.npmjs.org/
npm view pixifact-cli version --registry https://registry.npmjs.org/
npm view create-pixifact version --registry https://registry.npmjs.org/
```

不再要求本地执行 npm registry 安装冒烟；发布 workflow 已完成发布包 tarball 的仓库外安装、CLI、构建和 Editor 启动冒烟。

创建 GitHub Release：

```bash
gh release create vX.Y.Z --title "Pixifact vX.Y.Z" --notes-file packages/pixifact/CHANGELOG.md
```

如果需要更精简的 notes，可以从 Changesets 生成的 changelog 中复制本次版本段落到 `internal-docs/releases/vX.Y.Z.md`，再用该文件创建 release。

## 手动发布应急

只有 Trusted Publishing 或 GitHub Actions 出故障时才本地手动发布。

先确认 npm 登录：

```bash
npm whoami --registry https://registry.npmjs.org/
```

如果 npm 要求 2FA，而没有 authenticator app，可以创建 granular publish token，开启 2FA bypass，并只授予需要的包发布权限。不要把 token 写入仓库或聊天记录。

手动发布顺序：

```bash
cd packages/pixifact
npm publish --registry https://registry.npmjs.org/

cd ../platform-wechat
npm publish --registry https://registry.npmjs.org/

cd ../platform-douyin
npm publish --registry https://registry.npmjs.org/

cd ../pixifact-cli
npm publish --registry https://registry.npmjs.org/

cd ../create-pixifact
npm publish --registry https://registry.npmjs.org/
```

如果 npm 返回 2FA 错误，使用当前 6 位 OTP：

```bash
npm publish --registry https://registry.npmjs.org/ --otp <code>
```
