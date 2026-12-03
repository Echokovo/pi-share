# agy（Antigravity CLI）侧配置

> ← 返回主文档：[README.md](../README.md)

`home/.gemini/` 镜像 `~/.gemini/`，是本仓库的**可选旁支**——与 `home/.pi/agent/` 同仓维护，但规则包含部分本机环境偏好（如工作区目录、WSL2 Docker 网络约定）。不使用 agy 的读者可以直接忽略或整目录删除。

## 文件与落位

| 仓库路径 | 落位路径 | 说明 |
|---|---|---|
| [`home/.gemini/GEMINI.md`](../home/.gemini/GEMINI.md) | `~/.gemini/GEMINI.md` | 全局规则唯一实体。其余三个候选路径（`~/.gemini/AGENTS.md`、`~/.gemini/config/{AGENTS,GEMINI}.md`）不要同时放文件——agy 按解析路径去重，放两份会被重复注入。 |
| [`home/.gemini/config/config.json`](../home/.gemini/config/config.json) | `~/.gemini/config/config.json` | 禁用内置 `swarm` 插件。 |
| [`home/.gemini/config/agents/lean.md`](../home/.gemini/config/agents/lean.md) | `~/.gemini/config/agents/lean.md` | 精简主 agent：仅 frontmatter + 7 个基础工具白名单，无 swarm / workflow / 子代理 / 浏览器等工具；通过 `agy --agent lean` 按需启用，不影响默认 `agy`。 |
| ——（不入库） | `~/.gemini/config/skills/` | agy 专属 skills（例如 `orchestration`、`orca-cli` 及文风类 skill），由 `orca skills install --agent antigravity` 或 `npx skills add` 装好后手动搬进来。第三方文本不随仓库分发，因此下面的 `cp` 不覆盖此目录；若同时使用 pi，可将 `~/.agents/skills/` 仅留通用 skill 或留空，免得 pi 看到 agy 专属 description。 |

## 上下文精简策略

为了让 agy 默认上下文尽量干净，本配置组合使用了三层精简手段：

1. **工具白名单硬裁剪（`agents/lean.md`）**：仅保留 `read_file`、`write_file`、`edit_file`、`run_command`、`manage_task`、`ask_question`、`search_web` 7 个工具，其余工具定义不进入模型上下文；启动时传 `--agent lean` 生效。
   - **内置 skills 零注入**：agy 的内置 skills（`~/.gemini/antigravity-cli/builtin/skills/`）由 agent 配置按名挂载，并非扫描目录自动加载。`lean` 未挂载任何内置 skill，因此日常使用 `--agent lean` 时无需关闭 `agy` 自动更新，也不必在升级后手动清理 `builtin/skills/`（仅在回退默认 `agy` 时才会出现内置 skills）。
   - **计费备忘**：agy 1.5.17 曾对自定义 `--agent` 收取 4× 溢价，该限制已于 2026-11-30 在服务端撤回（issue #1890）。若后续溢价复现，停用 `--agent lean`（或删除 `~/.gemini/config/agents/lean.md`）即可回退默认 agent。
2. **禁用冗余插件（`config.json`）**：显式关闭内置 `swarm` 插件，避免相关工具与提示词注入。
3. **Skills 分家与按需隐藏**：仅在 agy 使用的 skills 放 `~/.gemini/config/skills/`；对只需手动触发的 skill（例如 `orca-cli`），在其 `SKILL.md` 的 frontmatter 中加入 `disable-model-invocation: true`，使其从默认注入的 `<skills>` 列表隐藏，需要时通过 `/<skill-name>` 手动调用。

## 部署

在仓库根目录执行（未克隆可先 `git clone https://github.com/Echokovo/pi-share.git && cd pi-share`）：

```bash
mkdir -p ~/.gemini/config
cp home/.gemini/GEMINI.md ~/.gemini/GEMINI.md
cp -r home/.gemini/config/. ~/.gemini/config/   # 覆盖 config.json 与 agents/lean.md，不含 skills/
```

若希望后续修改仓库规则即时生效，可将 `GEMINI.md` 改为符号链接（代价：仓库移动或删除后会静默断链）：

```bash
ln -sfn "$PWD/home/.gemini/GEMINI.md" ~/.gemini/GEMINI.md
```

### 落地检查

[`home/.gemini/GEMINI.md`](../home/.gemini/GEMINI.md) 末尾「本机环境与约定」包含以下本机偏好，按你的环境修改或整段删除即可：

- `~/ws` 项目目录与 `/tmp/agy/` 临时目录约定。
- WSL2 Docker 的 `networkingMode=Mirrored` 网络限制（默认改走 `--network host`）。
- Orca 派发 worker 未指定 agent 时默认 `--agent pi`（不用 Orca 可删）。

## 选装状态栏：`agy-powerline`

使用 [`agy-powerline`](https://github.com/wassim-azi/agy-powerline) 为 agy 提供状态栏，实时显示当前模型、上下文窗口占用、配额与重置倒计时、token/缓存命中及 Git 状态（需 Node.js 20+）：

```bash
npx agy-powerline init       # 交互式初始化（会自动备份并更新 agy 设置）
npx agy-powerline configure  # 后续随时打开 TUI 调整主题与显示项
```

## 与 pi 侧的边界

- **共用部分**：各项目根目录的 `AGENTS.md`。`~/.agents/skills/` 是 pi 等多 harness 读的通用 skills 目录，agy 也认，但本机按下方分家留空。
- **skills 分家**：agy 专属 skill 放 `~/.gemini/config/skills/`（上表最后一行），pi 侧只读 `~/.agents/skills/`，避免 agy 专属 skill 污染 pi 上下文（若要彻底双向隔离，保持 `~/.agents/skills/` 留空即可）。
- **各自独立**：`~/.pi/agent/` 里的扩展、模型覆盖、子代理与观测记忆不往 agy 搬；agy 侧也不接 pi 的自建端点。
- **不入库的运行时文件**：`~/.gemini/antigravity-cli/`（二进制与运行状态）、`~/.gemini/config/mcp_config.json`，以及由 Orca 客户端自动投放维护的 `~/.gemini/config/hooks.json`。
