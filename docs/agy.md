# agy（Antigravity CLI）侧配置

> ← 返回主文档：[README.md](../README.md#4-agy方案讨论与调度)

agy 在工作流中负责**方案讨论与任务调度**：讨论定稿后经 Orca 派发 pi worker 执行并验收（调度闭环见主文档 §5）。`home/.gemini/` 镜像 `~/.gemini/`，与 `home/.pi/agent/` 同仓维护，规则中包含部分作者本机环境偏好（如工作区目录、WSL2 Docker 网络约定）。只用 pi 的读者可直接忽略或删除该目录。

## 文件与落位

| 仓库路径 | 落位路径 | 说明 |
|---|---|---|
| [`home/.gemini/GEMINI.md`](../home/.gemini/GEMINI.md) | `~/.gemini/GEMINI.md` | 全局规则唯一实体。其余三个候选路径（`~/.gemini/AGENTS.md`、`~/.gemini/config/{AGENTS,GEMINI}.md`）不要同时放置文件——agy 按解析路径去重，两份实体会被注入两遍。 |
| [`home/.gemini/config/config.json`](../home/.gemini/config/config.json) | `~/.gemini/config/config.json` | 启用 [`agy-fast`](https://github.com/INK-Q/agy-fast)、禁用内置 `swarm` 插件；`config/plugins/agy-fast/` 插件本体不入库，需单独安装。 |
| [`home/.gemini/config/agents/lean.md`](../home/.gemini/config/agents/lean.md) | `~/.gemini/config/agents/lean.md` | 精简主 agent：仅保留 frontmatter 与 7 个基础工具白名单，去掉 swarm、workflow、子代理与浏览器等工具。通过 `agy --agent lean` 按需启用，不影响默认 `agy`。 |
| ——（不入库） | `~/.gemini/config/skills/` | agy 专属 skills（第三方文本不入库，下方 `cp` 不会覆盖此目录）；完整清单与安装方式见[下文](#skills-清单与安装)。 |

## 上下文精简策略

为保持 agy 默认上下文精简，本配置采用三层裁剪：

1. **工具白名单硬裁剪（`agents/lean.md`）**：仅保留 `read_file`、`write_file`、`edit_file`、`run_command`、`manage_task`、`ask_question`、`search_web` 共 7 个工具，其余工具定义不进入模型上下文；启动时传 `--agent lean` 生效。
   - **内置 skills 零注入**：agy 的内置 skills（`~/.gemini/antigravity-cli/builtin/skills/`）由 agent 配置按名挂载，而非扫描目录自动加载。`lean` 未挂载任何内置 skill，因此日常使用 `--agent lean` 时无需关闭 `agy` 自动更新，也不必在升级后清理 `builtin/skills/`（仅回退默认 `agy` 时可见内置 skills）。
2. **禁用冗余插件（`config.json`）**：显式关闭内置 `swarm` 插件，避免相关工具与提示词注入。
3. **Skills 隔离与按需隐藏**：仅在 agy 使用的 skills 放入 `~/.gemini/config/skills/`（不放通用目录 `~/.agents/skills/`）；常驻 skill 自动触发，低频 skill 在 `SKILL.md` frontmatter 加 `disable-model-invocation: true` 隐藏默认列表，仅通过 `/<skill-name>` 手动调用（清单见 [Skills 清单与安装](#skills-清单与安装)）。

> 📌 **计费备忘**：若自定义 `--agent` 出现计费溢价，停用 `--agent lean`（或删除 `~/.gemini/config/agents/lean.md`）即可回退默认 agent。

## 部署

在仓库根目录执行（未克隆可先 `git clone https://github.com/Echokovo/pi-share.git && cd pi-share`）。以下默认命令以 bash（Linux / WSL2 / macOS）为例：

```bash
mkdir -p ~/.gemini/config
cp home/.gemini/GEMINI.md ~/.gemini/GEMINI.md
cp -r home/.gemini/config/. ~/.gemini/config/   # 覆盖 config.json 与 agents/lean.md，不含 skills/
```

<details>
<summary>🪟 <strong>Windows 原生（PowerShell）等效命令</strong></summary>

在 Windows 上，`~/.gemini/` 对应 `%USERPROFILE%\.gemini\`（PowerShell 中为 `$HOME\.gemini\`）：

```powershell
New-Item -ItemType Directory -Force "$HOME\.gemini\config" | Out-Null
Copy-Item -Force home\.gemini\GEMINI.md "$HOME\.gemini\GEMINI.md"
Copy-Item -Recurse -Force home\.gemini\config\* "$HOME\.gemini\config\"
```

> Windows 未开启「开发者模式」时创建符号链接需要管理员权限，直接复制即可。

</details>

> `config.json` 中启用了 [`agy-fast`](https://github.com/INK-Q/agy-fast)，但 `config/plugins/agy-fast/` 插件本体不入库，需先按插件仓库说明单独安装；未安装时该启用项无对应插件。

若仅在 **fork 后自维护**或**与作者环境一致**、且希望修改仓库规则即时生效（Linux / macOS / WSL2），可将 `GEMINI.md` 改为符号链接（代价：仓库移动或删除后会静默断链）；若需按下方「落地检查」修改其中的私有模型名或本机条目，请直接保留复制文件，不要建软链以免改脏仓库工作区：

```bash
ln -sfn "$PWD/home/.gemini/GEMINI.md" ~/.gemini/GEMINI.md
```

### 落地检查

[`home/.gemini/GEMINI.md`](../home/.gemini/GEMINI.md) 是作者本机真实使用的规则文件，末尾「本机环境与约定」包含以下作者本机特有项；**非 WSL、全套 Windows、macOS 或未安装对应工具的机器，请整条删除或改成本机等效约定**：

- **目录约定**：`~/ws` 项目目录与 `/tmp/agy/` 临时目录约定（Windows 原生无 `/tmp/` 习惯路径）。
- **本机工具与账号**：`docker` / `docker compose`、PaddleOCR-VL（`~/PaddleOCR`）、系统 Chrome `/usr/bin/google-chrome`、全局 `playwright` CLI、`gh`（已登录 `Echokovo`）。
- **WSL2 Docker 网络限制**：`networkingMode=Mirrored` 下强制 `--network host`（**纯 Linux / macOS / Windows Docker Desktop 用户请务必删除**，否则会影响容器网络行为）。
- **权限与沙箱**：`sudo` 未开 `NOPASSWD` 的说明（Windows 原生无 `sudo`）；写 `.git`、写工作区外路径或需联网的命令带 `BypassSandbox: true` 的约定（agy 沙箱特有，不适用可删）。
- **Orca 派发与私有模型名**：约定仅在用户显式同意或明确要求时调用 Orca，默认派发 `--agent pi`（不用 Orca 可删除派发默认项，但建议保留显式授权规则）；其中默认 worker 与审核 worker 附带的 `--model` 为作者本机私有模型 ID，使用前请替换为自己可用的 `provider/id`（如 `deepseek/deepseek-flash`）或去掉 `--model`。Pi 的 `--model` 必须是 `provider/id` 形式，裸模型 ID 会被 Orca 拒绝并报 `Agent pi needs a provider/id model`。

## 选装状态栏：`agy-powerline`

使用 [`agy-powerline`](https://github.com/wassim-azi/agy-powerline) 为 agy 提供状态栏，实时显示当前模型、上下文窗口占用、配额与重置倒计时、token/缓存命中及 Git 状态（需 Node.js 20+）：

```bash
npx agy-powerline init       # 交互式初始化（会自动备份并更新 agy 设置）
npx agy-powerline configure  # 后续随时打开 TUI 调整主题与显示项
```

## Skills 清单与安装

作者当前在 `~/.gemini/config/skills/` 下维护的 agy 专属 skills（第三方文本均不随仓库分发）：

| Skill | 触发方式 | 来源与安装 |
|---|---|---|
| `orca-cli`、`orchestration` | 常驻（自动触发） | 随 Orca 附带：桌面端执行 `orca skills install --skill orca-cli --skill orchestration --agent antigravity`（更新用 `orca skills update`）；按 [`docs/orca.md`](orca.md) 部署的 Linux server 包 CLI 名称为 `orca-ide`，将上述命令的 `orca` 替换为 `orca-ide` 即可 |
| `google-developer-docs`、`microsoft-writing-style` | 常驻（自动触发） | 来自 [`Neeeophytee/agent-stylebooks`](https://github.com/Neeeophytee/agent-stylebooks) |
| [`gemini-frontend-design`](https://github.com/google-gemini/demolab/tree/main/skills/gemini-frontend-design)、[`code-review-and-quality`](https://github.com/addyosmani/agent-skills/tree/main/skills/code-review-and-quality) | 手动触发（`disable-model-invocation: true`） | 安装后在各自 `SKILL.md` frontmatter 加上 `disable-model-invocation: true`，需要时用 `/<skill-name>` 调用 |

- **方案拷问**：不安装 `grill-me` / `grill-with-docs` 等外部 skill，直接使用 agy 内建 `/grill-me`（一次一问、先查代码库；与同名 skill 冲突时内建优先）。
- **升级回迁**：若 Orca 升级时把 `orca-cli` / `orchestration` 写回 `~/.agents/skills/`，手动移回 `~/.gemini/config/skills/` 即可，避免进入 pi 上下文。

## 与 pi 侧的边界

- **共用部分**：各项目根目录的 `AGENTS.md`。
- **skills 隔离**：`~/.agents/skills/` 是 pi 与 agy 都会读取的通用目录。作者环境保持留空，所有 agy 专属 skill 均只放 `~/.gemini/config/skills/`（见上节），避免其 description 进入 pi 上下文。
- **各自独立**：`~/.pi/agent/` 中的扩展、模型覆盖、子代理与观测记忆不往 agy 迁移；agy 侧也不接入 pi 的自建端点。
- **不入库的运行时文件**：`~/.gemini/antigravity-cli/`（二进制与运行状态）、`~/.gemini/config/mcp_config.json`、`~/.gemini/config/plugins/`（第三方插件本体，如 `agy-fast`），以及由 Orca 客户端自动投放维护的 `~/.gemini/config/hooks.json`。
