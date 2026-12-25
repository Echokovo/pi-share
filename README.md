# pi-share：Orca + agy + pi 的 AI 编码工作流配置

**简体中文** | [English](README.en.md)

作者日常使用的 AI 编码工作流配置：**Orca** 作为多会话运行时与调度底座，**agy**（Antigravity CLI）负责方案讨论与任务调度，**pi** 负责执行——既直接承接较小的日常任务，也作为 Orca worker 接受 agy 派发。仓库不含私有地址与密钥，**pi 配置开箱可用，并附有每项调优的设计取舍**；agy 与 Orca 可按需接入。

pi 配置基于 **Pi 1.10.0**（所列配置项自 1.6.1 起可用）。

> 🧭 **导航**：[1. 工作流全景](#1-工作流全景) · [2. 快速开始](#2-快速开始) · [3. pi](#3-pi执行与日常任务) · [4. agy](#4-agy方案讨论与调度) · [5. Orca](#5-orca多会话运行时与调度) · [6. 共享层](#6-共享层skills-与规则) · [仓库结构](#仓库结构)
>
> 扩展清单、子代理、记忆调度与预算策略均**通用可复用**；少数与作者本机环境绑定的偏好集中在[落地检查](#落地检查)，按需删改即可。

---

## 1. 工作流全景

| 组件 | 角色 | 使用方式 | 仓库配置 | 详细文档 |
|---|---|---|---|---|
| **Orca** | 运行时与调度底座 | 单机可直接用官方桌面端；也可部署 Linux/WSL 无头服务端并用浏览器接入。提供多会话常驻、任务派发与 ask/reply 通道 | 独立安装，无入库配置 | [§5](#5-orca多会话运行时与调度) · [`docs/orca.md`](docs/orca.md) |
| **agy** | 方案讨论 + 调度者 | 讨论方案、拆分任务，经 Orca 派发 pi worker 并验收结果 | `home/.gemini/` | [§4](#4-agy方案讨论与调度) · [`docs/agy.md`](docs/agy.md) |
| **pi** | 执行者 | 直接对话处理工作量较小的任务；作为 Orca worker 接受 agy 派发 | `home/.pi/agent/` | [§3](#3-pi执行与日常任务) · [`docs/pi.md`](docs/pi.md) |

![pi-share 工作流：Orca 托管运行，agy 讨论方案与调度，pi 执行小任务并接受派发](docs/assets/workflow.svg)

**组件可独立使用**：pi 单独落位即可完整运行；agy 与 pi 的规则互不依赖；Orca 只在需要多会话常驻与跨 agent 调度时接入（仅需终端多开 pane 时，tmux / Zellij 即可替代）。

### 跨平台兼容性速查

| 组件 | Linux / WSL2 | macOS | Windows 原生 | 注意事项 |
|---|---|---|---|---|
| **pi** | ✅ 开箱可用 | ✅ 开箱可用 | ✅ 开箱可用 | `home/.pi/agent/` 对应 `%USERPROFILE%\.pi\agent\`；`Explore.md` 的只读命令示例偏 POSIX，Windows 非 Git Bash 环境可按需微调 |
| **agy** | ✅ 开箱可用 | ✅ 开箱可用 | ✅ 开箱可用 | `home/.gemini/` 对应 `%USERPROFILE%\.gemini\`；`agy-fast`、`agy-powerline` 基于 Node.js 跨平台 |
| **Orca（桌面端）** | ✅ 官方桌面端 | ✅ 官方桌面端 | ✅ 官方桌面端 | **全套 Windows / macOS / 桌面 Linux 用户优先选此项**，免无头配置 |
| **Orca（无头服务端 + Web）** | ✅ 原生支持 | ⚠️ 建议改用桌面端 | ⚠️ 服务端需 Linux/WSL，浏览器可跑在 Windows | 仅 WSL2 + Windows 访问 `127.0.0.1` 需 `.wslconfig` 的 `networkingMode=Mirrored` |

---

## 2. 快速开始

以下步骤落位 pi 配置（工作流的执行层，可单独使用）；agy 与 Orca 的部署见[步骤 4](#步骤-4按需接入-agy-与-orca)。

> 🌐 **环境说明**：正文默认命令以 bash（Linux / WSL2 / macOS）为例，步骤 2、步骤 3 均折叠附带 **Windows 原生（PowerShell）** 等效命令。`home/` 下的 JSON / Markdown 配置本身跨平台；其中 `AGENTS.md` 与 `GEMINI.md` 是作者本机真实使用的规则文件，含少量 WSL2 / 本机工具约定，见[落地检查](#落地检查)按需删改即可。

<details>
<summary>💡 <strong>让 Agent 代劳？</strong>点击展开一键安装提示词（复制发给 pi / agy / OpenCode / Claude Code 即可）</summary>

```text
请先阅读 https://github.com/Echokovo/pi-share 的 README.md（必要时再按我选定的组件读 docs/agy.md、docs/orca.md），帮我规划并落位合适的工作流配置。

请严格按以下三步执行：
1. 只读探测环境（此阶段不要修改任何文件或安装软件）：
   - 探测当前操作系统（Linux / WSL2 / macOS / 原生 Windows）、shell、终端，以及已有工具与版本（`pi`、`agy`、`orca`/`orca-ide`、`git`、`npm`、`node`、`docker`、`gh` 等）和现有配置目录（`~/.pi/agent`、`~/.gemini`）。
2. 给出建议并询问安装范围（等我确认后再动手）：
   - 结合探测结果，用简明清单说明当前环境现状与推荐方案（例如：单机 Windows/macOS/桌面 Linux 接入 Orca 优先推荐官方桌面端，仅 WSL2/远端 Linux 才考虑无头服务端），并询问我要安装「全套（Orca + agy + pi）」还是「部分组件（如仅 pi / pi + agy）」。
3. 按我确认的范围执行落位与自检：
   - 仅处理我选定的组件，未选组件不要安装或改动；若目标配置目录已有旧文件，先备份并展示 diff 再覆盖。
   - 若选 pi：确认 `pi --version` ≥ 1.10.0，只安装 `home/.pi/agent/settings.json` 中列出的 13 个扩展包，落位后跑步骤 3 的三步自检。
   - 若选 agy：按 `docs/agy.md` 落位 `home/.gemini/`，提醒 `agy-fast` 插件与第三方 skills 需单独安装，并核对 `GEMINI.md` 里的作者本机特有项（含私有模型名）。
   - 若选 Orca：按上述环境建议引导桌面端或 `docs/orca.md` 无头部署，不擅自修改系统级配置（如 `.wslconfig`）。
   - 通用红线：凡涉及作者本机特有约定（`~/ws`、`/tmp/*`、`sudo`、`gh`/`docker`、PaddleOCR、Chrome/Playwright、WSL2 mirrored 网络等）、API Key（`DEEPSEEK_API_KEY`、`EXA_API_KEY`）、模型选择、飞书 `recipient` 或任何不确定项，一律停下来问我；不适用于本机的偏好直接删除或替换，不为此额外安装未要求的工具；密钥只写进 shell 配置或 Windows 用户环境变量，不写入仓库；不执行 `git commit` / `git push`。
```

</details>

### 步骤 1：准备依赖与扩展清单

先确认已安装 **Pi ≥ 1.10.0**（`pi --version`），并确保环境中 `git` 与 `npm` 可用。扩展清单已写入 `home/.pi/agent/settings.json` 的 `packages` 字段（13 个包），无需逐条 `pi install`：步骤 2 落位后首次启动 `pi` 时会自动联网安装缺失包；若安装失败，启动时仅提示并跳过，可重启重试或按提示单独 `pi install <source>`。

其中 4 个由作者维护的扩展均提供独立说明文档与实机预览：

| 扩展仓库 | 作用 |
|---|---|
| [pi-ssh-tools](https://github.com/Echokovo/pi-ssh-tools) | 显式 `/ssh` 远程文件/命令工具集，不替换本机工具 |
| [pi-ask-channel-reminder](https://github.com/Echokovo/pi-ask-channel-reminder) | `ask_user_question` 超时未答时通过 `pi-channels` 推送提醒 |
| [pi-update-summary](https://github.com/Echokovo/pi-update-summary) | 按需抓取待更新包的变更日志并由模型汇总 |
| [pi-hide-hf](https://github.com/Echokovo/pi-hide-hf) | 存在 `HF_TOKEN` 时隐藏 HuggingFace 模型并禁用目录自动拉取 |

### 步骤 2：落位配置文件

克隆仓库并将 `home/.pi/agent/` 同步到 `~/.pi/agent/`（若已有旧配置，建议先备份并 `diff`）：

```bash
git clone https://github.com/Echokovo/pi-share.git && cd pi-share
mkdir -p ~/.pi/agent
# 注意：会整文件覆盖已有 settings.json（扩展清单、TUI 外观与插件参数等；不含 defaultProvider / defaultModel 等主会话模型配置），老用户建议先备份或只合并字段
cp -r home/.pi/agent/. ~/.pi/agent/
```

<details>
<summary>🪟 <strong>Windows 原生（PowerShell）等效命令</strong></summary>

在 Windows 上，`~/.pi/agent/` 对应 `%USERPROFILE%\.pi\agent\`（PowerShell 中为 `$HOME\.pi\agent\`）：

```powershell
git clone https://github.com/Echokovo/pi-share.git
Set-Location pi-share
New-Item -ItemType Directory -Force "$HOME\.pi\agent" | Out-Null
# 注意：会覆盖已有 settings.json，老用户请先备份或手动合并字段
Copy-Item -Recurse -Force home\.pi\agent\* "$HOME\.pi\agent\"
```

> Windows 未开启「开发者模式」时创建符号链接需要管理员权限，直接复制即可，无需执行下方的 `ln -sfn`。

</details>

> 💡 **可选符号链接（Linux / macOS / WSL2）**：若希望修改仓库规则后即时生效，可将 `AGENTS.md` 改为符号链接（代价：仓库目录移动或删除后会静默断链）：
>
> ```bash
> ln -sfn "$PWD/home/.pi/agent/AGENTS.md" ~/.pi/agent/AGENTS.md
> ```

#### 落地检查

落位后建议按以下两类检查调整：

**1. 影响正常运行的必核对项**
- **`settings.json` → `pi-channels` / `pi-ask-reminder`**：使用飞书通知时，将 `recipient` 替换为你的 chat ID，并按 `@amaster.ai/pi-channels` 文档单独配置飞书适配器凭据；**暂不需要通知时务必关闭超时提醒**——由于 `settings.json` 省略了默认启用的 `pi-ask-reminder` 字段，请在顶层显式加入 `"pi-ask-reminder": { "enabled": false }`，避免默认占位配置在超时提醒时报错。
- **`web-search.json`**：`allowRemoteHostedProviders: true` 会将抓取目标 URL 发给 Jina 远端托管服务，访问内网或敏感地址时可设为 `false`；不使用 Exa 时移除 `exaApiKey` 字段即可。

**2. 作者本机特有约定与外观偏好（按需删改，不影响其余配置生效）**

> [`home/.pi/agent/AGENTS.md`](home/.pi/agent/AGENTS.md) 是作者本机真实使用的规则文件，包含若干仅适用于作者 WSL2 环境的条目；**全套 Windows、macOS、纯 Linux 或未装对应工具的机器，请将下列不适用条目整条删除或替换为本机等效约定**。

- **`home/.pi/agent/AGENTS.md`**：
  - `~/ws` 与 `/tmp/pi/` 目录约定（Windows 原生无 `/tmp/` 习惯路径）；
  - `gh`（已登录 `Echokovo`）、`docker` / `docker compose`、PaddleOCR-VL（`~/PaddleOCR`）、系统 Chrome `/usr/bin/google-chrome` 与全局 Playwright CLI 路径；
  - **WSL2 Docker `networkingMode=Mirrored` 限制**（强制 `--network host`；**纯 Linux / macOS / Windows Docker Desktop 用户请务必删除**，否则会影响容器网络）；
  - `sudo` 未开 `NOPASSWD` 说明（Windows 原生无 `sudo`）；
  - 飞书通知格式与 Orca worker 模式（worker 模式仅在被 Orca 拉起时生效，不用 Orca 可整节删除）。
- **`home/.pi/agent/settings.json`**：`theme`、`defaultThinkingLevel`、`tokenSpeed`、`terminal.images`（默认已设为跨平台的 `"auto"`，使用支持 Kitty 图片协议的终端可按需改为 `"kitty"`）等外观与交互偏好。

### 步骤 3：配置模型与环境变量

仓库中的 `settings.json` 不含主会话模型配置（`defaultProvider` / `defaultModel`）；若为首次使用 `pi`，请在步骤 2 落位并启动后通过 `/login` 或对应 Provider 的环境变量配置主会话模型。

后台压缩、子代理与摘要默认使用 DeepSeek Flash，启用 Exa 搜索需额外配置其 Key（Linux / macOS / WSL2 建议写入 `~/.bashrc` 或 `~/.zshrc`）：

```bash
export DEEPSEEK_API_KEY="your-deepseek-key"
export EXA_API_KEY="your-exa-key"  # 若不用 Exa，移除 web-search.json 中的 exaApiKey 字段
```

<details>
<summary>🪟 <strong>Windows 原生（PowerShell）环境变量持久化</strong></summary>

```powershell
[Environment]::SetEnvironmentVariable("DEEPSEEK_API_KEY", "your-deepseek-key", "User")
[Environment]::SetEnvironmentVariable("EXA_API_KEY", "your-exa-key", "User") # 若不用 Exa 可跳过
```

设置后重新打开终端生效（当前终端可先 `$env:DEEPSEEK_API_KEY = "your-deepseek-key"` 临时赋值）。

</details>

配置完毕后，按以下三步快速自检：
1. **校验 JSON 语法**（使用前置已装的 Node.js，全平台通用，无报错即通过；Linux/macOS 也可用 `jq empty ~/.pi/agent/*.json`）：
   ```bash
   node -e 'const fs=require("fs"),os=require("os"),p=require("path"),d=p.join(os.homedir(),".pi","agent");for(const f of fs.readdirSync(d).filter(x=>x.endsWith(".json")))JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log("JSON OK")'
   ```
2. 启动 `pi`（首次启动会自动联网安装缺失扩展）或在已有会话中执行 `/reload`，确认清单中的扩展正常加载。
3. 在 `/model` 中确认廉价模型可用（若配了 `enabledModels` 须已加入白名单），用 `/session` 核对窗口大小（如需启用 500k 窗口截断，另按 [`docs/pi.md` 的上下文预算](docs/pi.md#上下文预算声明窗口砍半) 配置 `models.json`）。

### 步骤 4：按需接入 agy 与 Orca

- **agy**：按 [`docs/agy.md`](docs/agy.md) 落位 `home/.gemini/` 并安装 `agy-fast` 插件与所需 skills。
- **Orca**：单机用户优先安装官方桌面端，无头服务端 + Web 瘦客户端部署见 [`docs/orca.md`](docs/orca.md)；pi 侧无需额外配置，`AGENTS.md` 已内置 worker 模式约定。
- **Skills**：见 [§6.1](#61-skills)。

---

## 3. pi：执行与日常任务

pi 在工作流中有两种入口：**我直接对话**处理工作量较小的任务（单点修改、排错、检索）；**作为 Orca worker** 接受 agy 派发的任务，按全局 `AGENTS.md` 的 worker 模式执行并回报（见 [§5](#5-orca多会话运行时与调度)）。

pi 配置的核心设计目标有三条：
1. **精简视图**：默认折叠工具调用与推理过程，终端滚动区只保留对话与关键结果。
2. **三层预算分流**：主会话使用旗舰模型，观察记忆、子代理与网页摘要统一固定为低价 Flash 模型，避免后台任务消耗高价额度。
3. **长会话保活**：将声明上下文窗口人为截断为 500k 并配合比率压缩，减少长文本下的注意力衰减（“中间遗忘”），保持多轮对话准确度。

![pi-share 核心架构：三层预算分流与 500k 上下文窗口截断](docs/assets/architecture.svg)

详细配置与设计取舍（便宜模型分流、500k 上下文预算、`settings.json` 拆解、子代理治理与全局工作约定）见 [`docs/pi.md`](docs/pi.md)。

---

## 4. agy：方案讨论与调度

agy 在工作流中负责**方案讨论与任务调度**：先在 agy 中讨论方案、拆分任务，再通过 Orca 派发 pi worker 执行，最后由 agy 汇总与验收。配置位于 `home/.gemini/`（落位至 `~/.gemini/`），完整说明见 [`docs/agy.md`](docs/agy.md)。

- **全局规则（`GEMINI.md`）**：与 pi 的 `AGENTS.md` 共享硬红线与操作确认底线，但整体更轻量（按需简报、验收 worker 优先看摘要/`diff --stat` 或审核 worker，控制主上下文增长）；另约定方案讨论先给判断与推荐项，以及经用户显式同意后再调用 Orca 派发（默认 `--agent pi`，作者实时 `GEMINI.md` 附带的 `--model` 为本机私有模型名，使用前请替换或移除；需要审核时另派审核 worker 并优先复用实现者 worktree；Pi 的 `--model` 需使用 `provider/id` 形式）。
- **调度能力（skills）**：`orca-cli` 与 `orchestration` 常驻，对话中提到 Orca 即可触发派发、监控与 ask/reply；skill 本体不入库，需单独安装（见 [§6.1](#61-skills)）。
- **上下文精简**：`config.json` 启用 `agy-fast` 插件、禁用内置 `swarm`；可选 `agents/lean.md` 工具白名单，通过 `agy --agent lean` 启用。

---

## 5. Orca：多会话运行时与调度

pi 与 agy 的 TUI 一个进程一次只呈现一个会话。多项目并行时，多个终端窗口切换不便，断连或误关窗口会导致进程丢失，也不易察觉后台会话是否正在等待交互，更无法让一个 agent 调度另一个 agent。

**两种部署形态（按环境选其一）**：
- **单机桌面端（推荐全套 Windows / macOS / 桌面 Linux 用户）**：直接安装 Orca 官方桌面客户端，开箱即得所有多会话托管、Needs You 计数、worktree 隔离、跨 agent 编排以及原生通知/本地编辑器能力，无需配置无头服务端或浏览器配对。
- **无头服务端 + Web 瘦客户端（作者在 WSL2 + Windows 宿主机下的方案）**：把运行时放到 Linux/WSL 服务端，客户端仅用浏览器窗口加载服务端下发的 `web-index.html`——无需 Electron 桌面端、关窗不断连、可经 Tailscale 多端接入，也避免了 WSL `\\wsl.localhost`（9P 协议）下 git 与文件监视缓慢的问题：

```text
客户端 · 浏览器（加载服务端下发的 web-index.html）
   │  http://127.0.0.1:6768  (WSL2 需 networkingMode=Mirrored；Linux/macOS 直连本机端口)
   ▼
Linux / WSL · orca-serve.service（user unit，自动附带 --web-client-root）
   ├─ 仓库与 worktree
   ├─ 终端 PTY + agent 进程（agy 调度者 / pi 独立会话与 worker）
   └─ 手机 / 另一台机器 ◀── tailnet
```

> 上图仅展示作者的无头服务端 + Web 客户端拓扑；全套 Windows / macOS / 桌面 Linux 单机用户直接装官方桌面端即可，详见 [`docs/orca.md`](docs/orca.md#部署形态选择)。

**调度闭环**：

1. 在 agy 中讨论定稿后，agy 经 `orchestration` skill 调用 Orca CLI 派发任务，默认拉起 pi worker（可复用实现者 worktree）。
2. pi 收到含 `You are a dispatched worker` 及 Task / Dispatch ID 的前导，进入 `AGENTS.md` 的 worker 模式：授权范围内直接执行，阻塞或范围外决策通过前导列出的 `ask` 命令询问 agy，不调用 `notify` / `ask_user_question`，子代理禁用 worktree 隔离。
3. 完成后 pi 回报结果，agy 汇总验收；需要审核时再派审核 worker。

> 仅需终端内多开几个 pane 时，使用 tmux 或 Zellij 这类通用复用器即可；但跨 agent 调度依赖 Orca。

可选扩展 **Bots**：Orca 还可托管常驻值守 bot——以定时自动化、编排派发（`orchestration send --to bot:`）或飞书 / Lark 消息为入口，详见 [`docs/orca.md`](docs/orca.md#bots可选定时值守与消息入口)。

服务端安装、Web bundle 落位、配对、浏览器客户端与已知限制见 [`docs/orca.md`](docs/orca.md)。

---

## 6. 共享层：Skills 与规则

### 6.1 Skills

Skills 不随仓库分发，按可见范围分两处存放，避免把仅用于 agy 的 skill description 注入 pi 上下文：

| 目录 | 可见范围 | 分层原则 |
|---|---|---|
| `~/.agents/skills/` | pi 与 agy 共用 | 仅放两方共用 skill；作者环境保持留空（方案拷问直接用 agy 内建 `/grill-me`） |
| `~/.gemini/config/skills/` | 仅 agy | 放 agy 专属 skills（如 `orca-cli`、`orchestration`、文风与按需手动触发的 skill） |

- **触发方式**：常驻 skill 由模型按 description 自动触发；只需按需使用的 skill 在其 `SKILL.md` frontmatter 中加 `disable-model-invocation: true`，改为通过 `/<skill-name>` 手动调用。
- **完整清单与安装命令**：作者当前安装的 agy 专属 skills 清单、来源、安装/更新命令（含桌面端 `orca` 与 Linux server 包 `orca-ide` 差异）及升级后目录回迁处理，统一见 [`docs/agy.md#skills-清单与安装`](docs/agy.md#skills-清单与安装)。

### 6.2 规则分层

| 层级 | pi | agy | 说明 |
|---|---|---|---|
| 项目规则 | 项目根 `AGENTS.md` | 项目根 `AGENTS.md` | 两者共用，优先级高于全局 |
| 全局规则 | `~/.pi/agent/AGENTS.md` | `~/.gemini/GEMINI.md` | 硬红线与操作确认一致，本机环境各自补充；pi 侧偏严格执行（含 worker 模式、子代理与通知），agy 侧更轻量（偏方案讨论、摘要验收与显式授权的 Orca 派发） |
| 扩展与模型 | `~/.pi/agent/` | `~/.gemini/config/` | 各自独立，不互相迁移 |

---

## 仓库结构

```text
README.md              # 中文说明文档（默认入口）
README.en.md           # English documentation
LICENSE                # MIT + NO CLAUDE License (MITNC-1.0)
docs/
├── assets/            # 架构图与工作流图
├── pi.md              # pi 组件：模型分流、上下文预算、settings 拆解与子代理治理
├── agy.md             # agy 组件：配置、部署与上下文精简
└── orca.md            # Orca 组件：服务端部署、Web 客户端与已知限制
home/                  # 镜像 home 布局，落位即 cp 到 ~；不要在仓库根直接放 .pi/
├── .pi/agent/         # 对应 ~/.pi/agent/（只入库配置类文件，不含凭据与缓存）
│   ├── settings.json  # 主配置：扩展清单 + 工具裁剪 + TUI + 插件参数
│   ├── subagents.json # 子代理隔离与并发策略（worktree 隔离、禁止套娃）
│   ├── web-search.json # web_access 路由与摘要模型配置
│   ├── AGENTS.md      # 全局工作约定（每次会话默认注入上下文）
│   ├── extensions/    # 两个与 pi-collapse-transcript 配套的本地扩展
│   └── agents/        # 自定义子代理（Explore / general-purpose / Plan）
└── .gemini/           # agy 规则与配置，对应 ~/.gemini/（详见 docs/agy.md）
    ├── GEMINI.md      # 全局规则
    └── config/        # config.json（禁 swarm、启用 agy-fast）、agents/lean.md
```

---

## 许可证

本仓库采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)，允许任何人（Anthropic 及其关联方除外）按 MIT 风格条款使用、修改与再分发。它是 source-available 许可证而非 OSI 开源许可证，完整条款与适用范围以 [`LICENSE`](LICENSE) 为准。
