# Pixifact

Pixifact is a Scene, UI, lightweight scene, and project asset management layer for AI-assisted full game development. PixiJS is the rendering implementation underneath; Pixifact provides `.scene` source files, validation, compilation, preview, and runtime loading.

Codex, Claude Code, and similar external coding agents are the primary AI entry points. Pixifact CLI is the tool layer those agents use to understand, edit, validate, and compile Scenes; the browser Editor lives in `apps/editor/` and provides preview, asset browsing, an Inspector, and manual refinement.

Pixifact focuses on one capability: AI-operable Scene authoring. Agent orchestration, Git branches / commits / reverts, task management, CI, PRs, and long-term project management belong to specialized external tools.

[中文](./README.md)

## Start Here

- [Docs](./docs/en/index.md): public English documentation entry.
- [Layout](./docs/en/layout.md): design resolution, viewport adaptation, frame layout, and editor layout controls.
- [Scene Objects](./docs/en/scene-objects.md): official `.scene` object tags, props, use cases, and examples.
- [Agent Scene Authoring](./docs/en/agent-scene-authoring.md): how external agents edit `.scene` source.
- [Agent Runtime](./docs/en/runtime-agent.md): how external agents observe and operate a running Vite Web game.
- [WeChat Mini Game Builds](./docs/en/wechat-minigame.md): Vite modes, optional platform package, resource delivery, and build output.
- [Douyin Mini Game Builds](./docs/en/douyin-minigame.md): Vite modes, optional platform package, resource delivery, and build output.
- [Three.js Plugin](./docs/en/three.md): optional 3D world and Pixifact UI on one WebGL2 canvas, with the existing three-platform build flow.
- [Internal Docs](./internal-docs/index.md): repository maintenance, testing, release, plans, and historical specs.

## npm Quick Start

The current Pixifact npm packages are:

- `pixifact`: runtime extensions, project config, and compiler APIs.
- `@pixifact/platform-wechat`: optional WeChat Mini Game PixiJS adapter.
- `@pixifact/platform-douyin`: optional Douyin Mini Game PixiJS adapter.
- `@pixifact/platform-taptap`: optional TapTap H5 build entry. [Setup](./packages/platform-taptap/README.md).
- `@pixifact/three`: optional Three.js world and Pixifact UI composition plugin.
- `pixifact-cli`: Bun-first Scene automation CLI.
- `create-pixifact`: Bun-first project scaffold.

Create a new project:

```bash
bun create pixifact my-game
cd my-game
bun install
bun run build
```

Use runtime and compiler APIs in an existing Bun project:

```bash
bun add pixifact pixi.js
bun add -d pixifact-cli vite
```

Common installed CLI commands:

```bash
pixifact scene create src/scenes/Hud.scene
pixifact scene validate --all
pixifact compile-scenes
pixifact editor
```

Build a WeChat Mini Game:

```bash
bun add @pixifact/platform-wechat
pixifact validate --mode wechat
pixifact build --mode wechat
pixifact dev --mode wechat
```

Build a Douyin Mini Game:

```bash
bun add @pixifact/platform-douyin
pixifact validate --mode douyin
pixifact build --mode douyin
pixifact dev --mode douyin
```

The standard Vite mode env file selects the platform through `VITE_PLATFORM`; Mini Game AppIDs come from `VITE_APP_ID`. Web, WeChat, and Douyin share `src/main.ts` and load resources through PixiJS `Assets`.

`pixifact-cli` and `create-pixifact` are Bun-first tools in this release, so Bun must be installed locally.

The source tree and scaffolds pin TypeScript `7.1.0-beta`. Editor type checking uses Vue content mapper `4.0.0-alpha.3` directly, with Vue runtime staying on 3.5. Both tools are prereleases; see the [testing guide](./internal-docs/testing/TESTING.md) for the development environment and checks.

## Core Model

Pixifact uses a Godot-style unified `Scene` asset model. It does not use a Unity-style split between Scene resources and Prefab resources.

The current primary agent authoring path is compiler `.scene`:

```txt
Codex / Claude Code -> inspect .scene -> edit .scene -> scene validate -> optional scene screenshot -> compile-scenes
```

Editor is an enhancer: it provides the currently opened Scene, selected node, preview, and asset context. Without Editor, agents can still develop fully through file editing and the CLI.

`pixifact scene screenshot --scene src/scenes/Menu.scene --output /tmp/menu.png` captures any validated Scene at design size without opening Editor. It uses the static Authoring Preview, requires locally installed Google Chrome, and does not execute project game scripts.

Pixifact's default loop uses `scene validate`, optional `scene screenshot`, `compile-scenes`, and optional read-only Editor context. Git diff, commits, reverts, PRs, CI, and task orchestration belong to external tools, not Pixifact built-ins.

## Repository Layout

```txt
packages/pixifact/              core Pixifact package, published as pixifact
packages/platform-wechat/       optional WeChat Mini Game platform package
packages/platform-douyin/       optional Douyin Mini Game platform package
packages/pixifact/src/runtime/  Pixifact runtime extensions such as Group
packages/pixifact/src/scene/    Scene runtime public entry point
packages/pixifact/src/platform/ Web and shared Mini Game runtimes
packages/pixifact/src/project/  pixifact.project.json parsing and project summaries
packages/pixifact/src/compiler/ compiler .scene parsing, validation, generation
packages/pixifact-cli/          Pixifact CLI and local browser Editor service
apps/editor/                    Pixifact browser Editor Vue / Vite frontend
tests/                          unit, editor, and CLI tests
skills/                         repository-owned Codex skills
```

## Run

Run the Editor from the target project root:

```bash
pixifact editor
```

When maintaining this repository, run `bun run editor`; it builds the Vue frontend, starts a local Bun service bound to `127.0.0.1`, and opens the system browser. The hierarchy can add, duplicate, delete, reorder, and reparent nodes by dragging the node row, with Undo / Redo support. Structural changes replace only the Scene preview root while the Pixi Application and Canvas remain alive. Inspector input updates runtime nodes immediately; blur or Enter commits the edit in memory. Save the versioned `.scene` file with the top bar Save button or Ctrl/Cmd+S. Automatic saving is off by default and can be enabled from Settings at the bottom of the left sidebar. The setting is stored in the current project's Editor UI state. Unsaved changes block Scene navigation and refresh, and closing the page prompts before discarding them.

Use the eye button on a hierarchy row to toggle that node's visibility while keeping the current selection. Hidden rows use an eye-off icon and muted text. Each toggle is undoable; saving writes the visible property and affects the game at runtime. Hiding a parent preserves its children's own settings. Nodes with a bound visible property must first be unbound in the Inspector.

Select one NineImage and open the slice editor from the Inspector to drag four guides over the original image and preview stretching. Resize the preview with its frame handles or width and height inputs. Apply commits all changed borders as one undoable edit; Cancel leaves the Scene unchanged.

## CLI

The CLI is the primary entry point for external agents operating on Pixifact projects. Pixifact does not treat built-in chat or a built-in model service as the main AI path.

Common commands:

```bash
pixifact summary
pixifact scene create src/scenes/Button.scene
pixifact scene inspect --scene src/scenes/Button.scene
pixifact scene validate --scene src/scenes/Button.scene
pixifact scene validate --all
pixifact compile-scenes
```

The default project root is the current working directory. Add `--project-root <path>` only when running outside the project root. Use `scene validate --all` after broad edits or when multiple `.scene` files may have changed.

When Editor is running and its Scene is synchronized, external agents can read the current Scene and selection:

```bash
pixifact editor context
```

This command only returns the project, Scene revision, sync state, and current selection. It does not modify project files. Agents still edit `.scene` directly and run the file validation commands. The retired `live ...` commands and fixed-port bridge remain removed.

## Agent Runtime

A Vite Web game can opt into the development Runtime so an external agent can read the real PixiJS tree, explicit business state, and logs and can operate the game through renderer coordinates or keyboard input without browser tooling:

```bash
pixifact runtime list
pixifact runtime tree --output .pixifact/runtime/tree.json
pixifact runtime screenshot
pixifact runtime state
pixifact runtime logs --after 42
pixifact runtime input click --x 640 --y 360
```

Add `pixifactRuntimePlugin` to the Vite config and call `registerPixiRuntime(app, { getState? })` once after development startup. Runtime traverses `app.stage` directly, maintains no Scene Instance tree, exposes no eval or state mutation, and never registers Editor Authoring Preview. `runtime screenshot` saves the current Pixi Canvas to `.pixifact/runtime/frame.png` under the project root by default; use `--output <png-path>` to override it. The screenshot excludes browser UI and HTML/CSS. See [Agent Runtime](./docs/en/runtime-agent.md) for setup and boundaries.

## Project Asset Boundary

Pixifact Editor provides project asset browsing, lightweight previews, resource references, and validation. It does not edit source assets.

- `.scene` files open, preview, and receive lightweight edits inside the Editor.
- Images, audio, fonts, data files, and similar assets can have lightweight previews for content and path checks.
- Double-clicking a concrete asset opens it with the system default application.
- Script files are not edited inside the Editor; opening a script delegates to an external code editor.
- Codex / Claude Code still owns full game code development. Pixifact owns the visual Scene, UI, lightweight scene, and resource-reference layer.

## Package Entry Points

```ts
import { Group } from 'pixifact/runtime';
import { registerPixiRuntime } from 'pixifact/runtime-dev';
import { prepareSceneClass, scene } from 'pixifact/scene';
import { createSceneRevision, parseSceneTemplate } from 'pixifact/compiler';
import { pixifact } from 'pixifact/compiler-node';
import { createApplication } from 'pixifact:platform';
import manifest from 'pixifact:assets';
import { parsePixifactProjectConfig } from 'pixifact';
```

The root `pixifact` entry exports project config helpers, runtime extensions, and common CLI error hints. Scene decorators, events, slots, and async preparation come from `pixifact/scene`; compiler APIs come from `pixifact/compiler`. Vite config uses `pixifact()`, while game code gets the current Application and Pixi manifest from `pixifact:platform` and `pixifact:assets`.

## Verification

Repository development uses Bun 1.4.4 and Node.js 24, matching release CI. Configure Vite builds through `build.rolldownOptions`.

Run the smallest relevant check first.

```bash
bun run test
```

Editor changes:

```bash
bun run editor:typecheck
bun run editor:frontend:build
```

Runtime or export API changes:

```bash
bun run build
```

## Codex Skills

The repository-owned Codex skill lives at:

```txt
skills/pixifact
```

Install from the source checkout:

```bash
bun run skills:install
```

`bun create pixifact my-game` initializes a Git repository and installs the Pixifact skill with all offline references into the new project's `.agents/skills/pixifact/`. The skill ships with the scaffold package, so no separate download is needed.

## License

MIT
