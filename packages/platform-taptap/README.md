# @pixifact/platform-taptap

Pixifact 的 TapTap H5 小游戏构建入口。沿用 Web 的 `src/main.ts`、`index.html`、Scene 和 PixiJS `Assets`。应用继续从 `pixifact:platform` 导入 `createApplication`。

在已配置 Vite `pixifact()` 插件的项目中安装平台包，并在项目根目录创建 `.env.taptap`。

```bash
bun add @pixifact/platform-taptap
```

```dotenv
VITE_PLATFORM=taptap
```

```bash
bun run --bun pixifact validate --mode taptap
bun run --bun pixifact dev --mode taptap
bun run --bun pixifact build --mode taptap
```

`dev` 启动浏览器预览。构建默认输出到 `dist/taptap/`，入口脚本和本地资源使用相对路径。上传用的 ZIP 根目录应直接包含 `index.html` 及其资源目录。
