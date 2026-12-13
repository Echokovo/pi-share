# pi-share：轻量、低成本的 Pi 配置方案

**简体中文** | [English](README.en.md)

基于 **Pi 1.10.0** 的主力配置方案（所列配置项自 1.6.1 起可用），包含精选扩展清单、子代理与观测记忆配置、全局工作约定，以及可选的多会话运行时（Orca）。仓库不含私有地址与密钥，**开箱可用，并附有每项调优的设计取舍**。

![pi-share 核心架构：三层预算分流与 500k 上下文窗口截断](docs/assets/architecture.svg)

核心设计目标有三条：
1. **精简视图**：默认折叠工具调用与推理过程，终端滚动区只保留对话与关键结果。
2. **三层预算分流**：主会话使用旗舰模型，观察记忆、子代理与网页摘要统一固定为低价 Flash 模型，避免后台任务消耗高价额度。
3. **长会话保活**：将声明上下文窗口人为截断为 500k 并配合比率压缩，减少长文本下的注意力衰减（“中间遗忘”），保持多轮对话准确度。

![Pi 全屏 TUI、两档模型与 500k 上下文窗口页脚示例](docs/assets/tui-overview.png)

> 🧭 **导航**：[1. 快速开始](#1-快速开始) · [2. 核心机制](#2-核心机制) · [3. `settings.json` 拆解](#3-settingsjson-关键配置拆解) · [4. 子代理治理](#4-子代理治理) · [5. 全局工作约定](#5-全局工作约定) · [6. 选装配置](#6-选装配置) · [仓库结构](#仓库结构)
>
> 扩展清单、子代理、记忆调度与预算策略均**通用可复用**；少数与作者本机环境绑定的偏好集中在[落地检查](#落地检查)，按需删改即可。

---

## 1. 快速开始

<details>
<summary>💡 <strong>让 Agent 代劳？</strong>点击展开一键安装提示词（复制发给 pi / OpenCode / Claude Code 即可）</summary>

```text
请阅读 https://github.com/Echokovo/pi-share 中的 README.md，按「1. 快速开始」的步骤 1、步骤 2 帮我安装扩展并落位配置。

要求：
1. 动手前先确认前提：`pi --version` ≥ 1.10.0，`git` 与 `npm` 可用。若 `~/.pi/agent` 下已有旧配置，先备份并展示 diff，不要直接覆盖。
2. 只安装 README 步骤 1 列出的扩展包，不要自行追加扩展或改动架构。
3. 步骤 2「落地检查」中列出的「作者本机偏好」（`~/ws` 工作区约定、`gh`/`docker` 等本机工具与登录状态、WSL2/Docker 网络限制、PaddleOCR-VL、Chrome/Playwright 路径、飞书通知、Orca worker 模式、`terminal.images: "kitty"`、外观配色）不是每台机器都需要，逐条问我是否保留，不需要就删掉对应段落。
4. 需要填写密钥（`DEEPSEEK_API_KEY`、`EXA_API_KEY`）、选择模型、修改飞书 `recipient`，或遇到任何分歧时，停下来问我，不要替我决定；密钥只写进你的 shell 配置文件，不要写进仓库。
5. 落位后自检并汇报：`jq empty ~/.pi/agent/*.json` 是否通过；启动 pi 或 `/reload` 后扩展是否加载；`/model` 里能否选到廉价模型（若配了 `enabledModels`，需确认它已在白名单里）；`/session` 显示的窗口是否符合预期（未配置 `models.json` 时按模型默认窗口即可）。
6. 不要执行 `git commit` / `git push`，也不要改动 `~/.pi/agent` 与当前项目之外的文件。
```

</details>

### 步骤 1：安装扩展

确保环境中 `git` 与 `npm` 可用，运行以下命令（与 `home/.pi/agent/settings.json` 的 13 个包对齐）：

```bash
# 核心记忆与文档裁剪
pi install npm:@ssk_dev/pi-docs-slim              # 精简内置文档注入，节省基础上下文
pi install npm:pi-observational-memory            # 长期观测记忆（观察 / 反思 / 比率压缩）

# 上下文可视化与降噪
pi install npm:@luan.sh/pi-collapse-transcript    # 将工具活动折叠为可展开分组

# 交互、通知与运维
pi install npm:@amaster.ai/pi-channels            # 单向消息推送通道（飞书等）
pi install git:github.com/Echokovo/pi-ask-channel-reminder  # 提问超时未响应时推送提醒
pi install npm:@ssk_dev/rpiv-ask-user-question-lean         # 精简版结构化交互提问
pi install npm:pi-invisible-continue              # 用不可见提示续接 agentic loop
pi install git:github.com/Echokovo/pi-hide-hf     # 有 HF_TOKEN 时隐藏 HuggingFace 模型
pi install git:github.com/Echokovo/pi-ssh-tools   # 远程 SSH 文件与命令工具
pi install npm:pi-token-speed                     # 状态栏显示生成速度与耗时
pi install git:github.com/Echokovo/pi-update-summary        # 升级时汇总变更摘要

# 工具与子代理增强
pi install npm:@ssk_dev/pi-subagents-lean         # 轻量多代理调度与 worktree 隔离
pi install npm:@ssk_dev/pi-web-access-lean        # 网页检索与摘要工具
```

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
# 注意：会整文件覆盖已有 settings.json（含 defaultProvider / defaultModel / enabledModels 等），老用户建议先备份或只合并字段
cp -r home/.pi/agent/. ~/.pi/agent/
```

> 💡 **可选符号链接**：若希望修改仓库规则后即时生效，可将 `AGENTS.md` 改为符号链接（代价：仓库目录移动或删除后会静默断链）：
>
> ```bash
> ln -sfn "$PWD/home/.pi/agent/AGENTS.md" ~/.pi/agent/AGENTS.md
> ```

#### 落地检查

落位后建议按以下两类检查调整：

**1. 影响正常运行的必核对项**
- **`settings.json` → `pi-channels` / `pi-ask-reminder`**：使用飞书通知时，将 `recipient` 替换为你的 chat ID，并按 `@amaster.ai/pi-channels` 文档单独配置飞书适配器凭据；**暂不需要通知时务必将 `pi-ask-reminder.enabled` 设为 `false`**，避免默认占位配置在超时提醒时报错。
- **`settings.json` → `terminal.images`**：非 Kitty 终端请从 `"kitty"` 改为 `"auto"`，否则行内图片可能无法正常显示。
- **`web-search.json`**：`allowRemoteHostedProviders: true` 会将抓取目标 URL 发给 Jina 远端托管服务，访问内网或敏感地址时可设为 `false`；不使用 Exa 时移除 `exaApiKey` 字段即可。

**2. 作者本机偏好（按需删改，不影响其余配置生效）**
- **`home/.pi/agent/AGENTS.md`**：`~/ws` 工作区目录约定、`gh`/`docker` 等本机工具与登录状态、WSL2 + Docker 的 mirrored 网络限制、PaddleOCR-VL 与系统 Chrome / 全局 Playwright CLI 路径、飞书通知格式、Orca worker 模式（仅在被 Orca 当受监督 worker 拉起时生效，不用 Orca 可整节删除）。
- **`home/.pi/agent/settings.json`**：`theme`、`defaultThinkingLevel`、`tokenSpeed` 等外观与交互口味项。

### 步骤 3：配置环境变量

后台压缩与摘要默认使用 DeepSeek Flash，启用 Exa 搜索需额外配置其 Key（建议写入 `~/.bashrc` 或 `~/.zshrc`）：

```bash
export DEEPSEEK_API_KEY="your-deepseek-key"
export EXA_API_KEY="your-exa-key"  # 若不用 Exa，移除 web-search.json 中的 exaApiKey 字段
```

配置完毕后，按以下三步快速自检：
1. 校验 JSON 语法：`jq empty ~/.pi/agent/*.json`（无报错即通过）。
2. 启动 `pi` 或在已有会话中执行 `/reload`，确认清单中的扩展正常加载。
3. 在 `/model` 中确认廉价模型可用（若配了 `enabledModels` 须已加入白名单），用 `/session` 核对窗口大小（如需启用 500k 窗口截断，另按 [§2.2](#22-上下文预算声明窗口砍半) 配置 `models.json`）。

需要多会话后台常驻或思维/文风 Skills，见 [§6 选装配置](#6-选装配置)。

### 仓库结构

```text
README.md              # 中文说明文档（默认入口）
README.en.md           # English documentation
docs/
├── assets/            # 架构图与 TUI 预览图
└── gemini.md          # 可选旁支：Antigravity CLI (agy) 配置说明
home/                  # 镜像 home 布局，落位即 cp 到 ~；不要在仓库根直接放 .pi/
├── .pi/agent/         # 对应 ~/.pi/agent/（只入库配置类文件，不含凭据与缓存）
│   ├── settings.json  # 主配置：扩展清单 + 工具裁剪 + TUI + 插件参数
│   ├── subagents.json # 子代理隔离与并发策略（worktree 隔离、禁止套娃）
│   ├── web-search.json # web_access 路由与摘要模型配置
│   ├── AGENTS.md      # 全局工作约定（每次会话默认注入上下文）
│   └── agents/        # 自定义子代理（Explore / general-purpose / Plan）
└── .gemini/           # 可选旁支：agy 规则与配置，对应 ~/.gemini/；不用可整目录删（详见 docs/gemini.md）
    ├── GEMINI.md      # 全局规则
    └── config/        # config.json（禁 swarm）、agents/lean.md
```

---

## 2. 核心机制

### 2.1 便宜模型分流

主会话通常选用旗舰推理模型，而以下三类后台高频任务**主要负责归纳、检索与常规执行**，统一绑定为 `deepseek-flash` 并关闭 thinking：

| 触发场景 | 配置文件与字段 | 绑定值 |
|---|---|---|
| **子代理任务**（Explore / general-purpose） | `~/.pi/agent/agents/*.md` 的 frontmatter | `model: deepseek/deepseek-flash`<br>`thinking: off` |
| **网页检索摘要**（web_access） | `~/.pi/agent/web-search.json` 的 `summaryModel` | `"deepseek/deepseek-flash:off"` |
| **长期记忆提炼**（观察 / 反思） | `settings.json` 的 `observational-memory.model` | `provider: deepseek`<br>`id: deepseek-flash`<br>`thinking: off` |

> 📌 **关键前提**：
> - 模型 ID 需通过 pi 内置 `/model` 确认存在。
> - 若配置了 `enabledModels` 白名单，务必将该模型加入其中。

### 2.2 上下文预算：声明窗口砍半

`pi` 计算记忆压缩阈值依据的是客户端声明的 `contextWindow`，而非服务端的实际承载上限。在本配置中，**云端长上下文模型将声明值截断为 `500,000`**，配合 `compactAfterTokensRatio: 0.4`：

```text
模型实际承载: 1,000,000 token
声明窗口截断:   500,000 token  ──(ratio: 0.4)──>  约 200,000 token 即触发压缩
实际工作区间: 保持在 0 ~ 200k token 区间
```

**设计依据**：
1. **减少“中间遗忘（Lost in the Middle）”**：长上下文下注意力会随长度摊薄，200k 内的信息检索与指令遵从准确率明显高于接近上限的区间。
2. **保证摘要质量**：等到 80%~90% 才压缩时，模型已处于长上下文低敏区，摘要容易遗漏细节；在 40% 截断处提前压缩，提炼效果更稳定。
3. **规避阶梯计费溢价**：避免上下文长度触及部分供应商针对超长请求的高倍率计费区间（`cost.tiers`）。

> 该策略配置在 `~/.pi/agent/models.json`，因含私有 `baseUrl` 本仓库**不入库**。以下为标准写法（自建 provider 直接声明窗口；内置 provider 用 `modelOverrides` 仅覆盖窗口，其余沿用上游定义）：

```json
{
  "providers": {
    "acme": {
      "baseUrl": "https://api.acme.example/v1",
      "apiKey": "$ACME_API_KEY",
      "models": [
        { "id": "acme-big", "contextWindow": 500000, "maxTokens": 64000 }
      ]
    },
    "deepseek": {
      "modelOverrides": {
        "deepseek-flash": { "contextWindow": 500000 }
      }
    }
  }
}
```

> ⚠️ **边界原则**：
> - 这仅是 pi 客户端的预算策略，无法替代服务端的硬性配额。
> - **本地或小参数模型需按真实上限填写**（如 32k/128k 模型不可再盲目砍半，否则会过度压缩可用空间）。

---

## 3. `settings.json` 关键配置拆解

### 工具裁剪与安全边界

```json
"defaultTools": ["+codemode"],
"extensions": ["-builtin:llama.cpp", "-builtin:mcp", "-builtin:tool-search"]
```

- **保留 `codemode`**：允许直接运行 JS 批量调用工具链，减少高频多步操作带来的上下文往返开销。
- **剔除冗余扩展**：内置工具会常驻占用 Prompt 描述空间；禁用未使用的 `mcp` 与本地运行时，减少不必要的上下文占用与模型误选。

### 视图降噪与 TUI

```json
"treeFilterMode": "no-tools",
"hideThinkingBlock": true,
"collapseChangelog": true,
"quietStartup": "header",
"cacheWarming": "idle",
"notices": { "cacheMisses": true, "cacheWarming": true, "compactionCosts": true, "reasoningDrops": true },
"tuiMode": "fullscreen",
"fullscreenExitOutput": "resume-hint",
"fullscreenScrollbar": "always"
```

- **`"treeFilterMode": "no-tools"` & `"hideThinkingBlock": true`**：默认不将工具执行详情展开到交互树中（如需临时查看全部，可在 `/tree` 中按 `ctrl+a`，或按 `ctrl+o` 循环切换过滤模式），同时折叠推理思考块。
- **`"notices.cacheMisses": true` & `"cacheWarming": "idle"`**：开启缓存未命中提示（`cacheWarming` 自 Pi 1.6.1 起默认即 `idle`，此处显式写出便于对照），会话空闲时自动预热提示词缓存，降低重复计费；同组一并管理缓存预热、压缩花费与推理块丢失提示（Pi 1.6.1 起由旧的 `showCacheMissNotices` 拆分而来，旧键会自动迁移）。
- **`"fullscreenExitOutput": "resume-hint"` & `"fullscreenScrollbar": "always"`**：退出全屏时打印恢复会话命令，方便接续；滚动条常驻显示以便感知当前历史位置。
- **视图补位扩展**（负责“历史如何折叠/展示”，与 `treeFilterMode` 互不替代）：
  - `@luan.sh/pi-collapse-transcript`：把连续的工具活动折叠成可展开分组。

### 记忆调度（pi-observational-memory）

```json
"observeAfterTokens": 25000,
"reflectAfterTokens": 50000,
"compactAfterTokensMode": "ratio",
"compactAfterTokensRatio": 0.4,
"observationsPoolMaxTokens": 20000,
"observationsPoolTargetTokens": 10000,
"observerChunkMaxTokens": 120000,
"agentMaxTurns": 8,
"model": { "provider": "deepseek", "id": "deepseek-flash", "thinking": "off" },
"debugLog": true
```

- 25k token 触发一次即时观察，50k token 触发阶段反思。
- 达到上下文截断阈值（按 [§2.2](#22-上下文预算声明窗口砍半) 的 500k 窗口计，约 200k）时触发压缩，压缩后保留约 10k token 的高价值观察池。
- `model` 显式绑定低成本 Flash 模型（见 [§2.1](#21-便宜模型分流)），避免后台提炼消耗主预算。
- `debugLog: true` 会在 `~/.pi/agent/observational-memory/debug/` 保留跟踪日志以便排查压缩质量；若介意磁盘占用可设为 `false`。

### 运维告警与异步通知

```json
"pi-channels": {
  "adapters": { "feishu": { "type": "feishu", "eventMode": "off" } },
  "routes": { "ops": { "adapter": "feishu", "recipient": "oc_REPLACE_WITH_YOUR_OWN_CHAT_ID" } },
  "bridge": { "enabled": false }
},
"pi-ask-reminder": {
  "enabled": true,
  "route": "ops",
  "afterMs": 180000,
  "afterActivityMs": 360000,
  "resetOnActivity": true,
  "maxReminders": 1
}
```

- **单向输出（`eventMode: "off"`）**：仅向外推送长任务完成或挂起提问通知，不接收入站消息，防止外部消息触发本地操作。飞书适配器本身的应用凭据不写入 `settings.json`，需另按 `@amaster.ai/pi-channels` 文档配置。
- **超时防死锁**：交互提问（`ask_user_question`）挂起 3 分钟且终端无按键时，自动向移动端推送提醒；若等待期间有按键输入则顺延至 6 分钟（`afterActivityMs` 默认 `2 × afterMs`），将 `resetOnActivity` 设为 `false` 可切回纯计时模式。

---

## 4. 子代理治理

由 `@ssk_dev/pi-subagents-lean` 调度，配置位于 `home/.pi/agent/agents/`（落位至 `~/.pi/agent/agents/`）：

1. **`Explore.md`（只读探索）**
   - 仅开放 `read`、`bash`、`grep`、`find`、`ls`。
   - `bash` 仍能重定向写文件：只读靠 `prompt_mode: replace` 的提示词约束，不是沙箱。
   - 通过 `exclude_extensions` 剔除 ssh、ask、记忆系统等无关扩展，降低单次启动体积。
   - 使用 `prompt_mode: replace`，替换为独立分析器提示词。
2. **`general-purpose.md`（通用子代理）**
   - 使用 `prompt_mode: append`，保留基础逻辑并叠加 worker 约束：按章节名屏蔽全局 `AGENTS.md` 中「运行模式与工具触发」里主会话/子代理分工与飞书通知条目，直接向主会话返回精炼结论。`AGENTS.md` 改章节标题时需同步该文件，否则屏蔽失效。
   - 通过 `disallowed_tools` 禁止 `subagent`、`notify` 及 `copy`/`move` 等文件整理工具。
3. **`Plan.md`**
   - 设置 `enabled: false`。核心规划保留在主会话中由主模型完成，避免多代理分叉发散。

**系统级并发隔离（`subagents.json`）**：
- `"worktreeIsolation": true`：支持按需启用 Git worktree 隔离（调用时传 `isolation: "worktree"` 或在子代理 frontmatter 中声明，默认仍在当前工作树运行），便于多任务并发修改互不干扰。
- `"maxSubagentDepth": 1` & `"fallbackSubagent": "none"`：禁止代理嵌套调用与隐式回退。
- `"scopeModels": true`：子代理只能使用 `enabledModels` 白名单内的模型，白名单外的模型会直接拒派。

---

## 5. 全局工作约定

位于 `home/.pi/agent/AGENTS.md`（落位至 `~/.pi/agent/AGENTS.md`），对本机所有 pi 进程生效；项目级 `AGENTS.md` 优先级更高，全局配置聚焦具体可执行的防错纪律与工具触发条件。完整正文见 [`home/.pi/agent/AGENTS.md`](home/.pi/agent/AGENTS.md)，核心骨架如下：

- **硬边界与排错纪律**：先读代码、实跑命令再下结论；守住任务范围与无关改动、测试断言、机密隔离三条红线；排错连续三次未果即停并列出可疑假设。
- **高风险操作确认**：独立会话下，`git push` / `commit`、`git reset --hard/clean/rebase`、`gh pr/merge/close/release` 与 `sudo` 均需确认（Orca worker 模式下由任务指令与协调者 `ask` 覆盖）。
- **子代理与运行模式**：主会话处理单点读写与小改动，仅广度只读检索（>3 文件）派 `Explore`、大输出或大批量改造派 `general-purpose`；同时约定 Orca worker 模式、压缩记忆 `recall` 与飞书通知触发条件。
- **交付口径**：工程交付强制附「验证」（实跑命令与结果，未运行则明写），仅在存在未覆盖边界或关键取舍时补「遗留/假设」，纯问答与讨论免附。
- **本机偏好**：见步骤 2 的[落地检查](#落地检查)，不需要可整段删除。

---

## 6. 选装配置

### 6.1 文档与思维 Skills

Skills 独立于配置目录，由 `skills` CLI 统一管理并落位至 `~/.agents/skills/`，pi 会自动发现：

```bash
# 方案拷问组：在推进实现前系统性审视取舍与技术边界
npx skills add mattpocock/skills -g -s grilling
npx skills add mattpocock/skills -g -s grill-me
npx skills add mattpocock/skills -g -s grill-with-docs
npx skills add mattpocock/skills -g -s domain-modeling  # grill-with-docs 会同时调用 grilling 与它，缺任一都只能跑一半

# 文档工程规范组：对齐主流技术文档风格（编写 README / API / 交互报错时启用）
npx skills add Neeeophytee/agent-stylebooks -g -s github-docs
npx skills add Neeeophytee/agent-stylebooks -g -s google-developer-docs
npx skills add Neeeophytee/agent-stylebooks -g -s microsoft-writing-style
```

- 仅使用 agy（Antigravity CLI）时，`grill-me` / `grill-with-docs` / `grilling` / `domain-modeling` 这四个可以不装：agy 内建 `/grill-me` 斜杠命令（一次一问、先查代码库），且与同名 skill 冲突时内建优先。
- 同时使用 pi 与 agy 时，若需避免 agy 专属 skill（如 `orchestration`、`orca-cli`）暴露给 pi，可参考 [`docs/gemini.md`](docs/gemini.md) 做目录隔离。
- **常用命令**：`npx skills ls -g` 查看列表，`npx skills update -g` 同步上游更新；日常按需自动触发，也可通过 `/skill:<name>` 强制载入。

### 6.2 多会话运行时：Orca（无头服务端 + Web 瘦客户端）

pi 的 TUI 一个进程一次只呈现一个会话。多项目并行时，多个终端窗口切换不便，断连或误关窗口会导致进程丢失，也不易察觉后台会话是否正在等待交互。

**Orca** 将运行时放到一台 Linux/WSL 服务端，客户端仅保留一层轻量 UI（Remote Orca Server 形态）：关窗断连不影响 agent 进程，多客户端可接回同一批 tab，并内置 agent 状态指示、Needs You 计数以及 diff / PR / worktree 托管。这里用**官方 Web 客户端**充当 UI 层：服务端直接对外提供 `web-index.html`，Windows 侧只需一个浏览器窗口加载它——无需安装 Electron 桌面端，也没有本地 daemon 与后台常驻进程。它**不是** SSH target，也不同于 `\\wsl.localhost`（后者经由 9P 协议，git 与文件监视较慢）。

> 若仅需在终端内多开几个 pane，使用 tmux 或 Zellij 这类通用复用器即可，不必单独引入一套运行时。

```text
Windows · Chrome / Edge 窗口（加载服务端下发的 web-index.html）
   │  http://127.0.0.1:6768  (依赖 WSL2 networkingMode=Mirrored)
   ▼
WSL · orca-serve.service（user unit，自动附带 --web-client-root）
   ├─ ~/ws/* 仓库与 worktree
   ├─ 终端 PTY + agent 进程（pi / claude / codex）
   └─ 手机 / 另一台机器 ◀── tailnet
```

<details>
<summary>📦 <strong>展开查看服务端安装、Web bundle 落位与配对</strong></summary>

> 前提：Windows 侧访问 `127.0.0.1:6768` 依赖 `.wslconfig` 中的 `[wsl2] networkingMode=Mirrored`（Windows 11 22H2+，**非默认值**，NAT 模式下无法直接连通）。

服务端使用 **server 专用 tar 包**（不含 Electron，无需在 WSL 中补装 X/GTK 依赖）。Linux 上 CLI 名称为 **`orca-ide`**（`orca` 让给了 GNOME 读屏）：

```bash
V=<版本号，server 包与下方 .deb 须同版本>
mkdir -p ~/.local/share/orca-server && cd ~/.local/share/orca-server
base=https://github.com/stablyai/orca/releases/download/v$V
curl -fLO "$base/orca-server-linux-x64.tar.gz"
curl -fLO "$base/orca-server-sha256sums.txt"
grep 'orca-server-linux-x64' orca-server-sha256sums.txt | sha256sum -c -
tar -xzf orca-server-linux-x64.tar.gz --strip-components=1
install -d ~/.local/bin && ln -sf "$PWD/bin/orca-ide" ~/.local/bin/orca-ide
```

server 专用包**不含 Web bundle**。`orca-ide serve` 启动时会扫描 `~/.local/share/orca-server/out/renderer/`（需同时包含 `web-index.html` 与 `.orca-web-client-files.json`），命中后自动向 `orcad-server.js` 传入 `--web-client-root`，因此需从同版本 Linux `.deb` 包中提取 `renderer`：

```bash
curl -fLO "$base/orca-ide_${V}_amd64.deb"
dpkg-deb -x orca-ide_${V}_amd64.deb /tmp/pi/orca-deb
rm -rf ~/.local/share/orca-server/out/renderer
cp -a /tmp/pi/orca-deb/opt/Orca/resources/app.asar.unpacked/out/renderer \
      ~/.local/share/orca-server/out/renderer
rm -rf /tmp/pi/orca-deb
```

```bash
# 固化成 user unit（--port/--bind 写进 ExecStart，并 enabled）
orca-ide serve service install --port 6768 --bind 0.0.0.0
orca-ide serve service status

# 验证：进程参数里应出现 --web-client-root，入口返回 200
ps -eo args | grep orcad-server.js | grep -v grep
curl -sI http://127.0.0.1:6768/web-index.html | head -n 1

# 取一条 Web 客户端配对链接（不重启服务，已连客户端不受影响）
orca-ide pair --address 127.0.0.1 --json | jq -r .result.webClientUrl
```

`webClientUrl` 形如 `http://127.0.0.1:6768/web-index.html#<offer>`。首次用它打开页面即完成配对，凭据落在浏览器 profile 的 localStorage，之后直接用不带 `#` 的固定地址即可。

</details>

**Windows 侧**：任意 Chromium 内核浏览器均可。最省事的是用系统 Chrome / Edge 的**日常 profile 开普通标签页**，地址固定为 `http://127.0.0.1:6768/web-index.html`（首次用带 `#` 的配对链接打开一次即完成配对，之后用不带 `#` 的地址即可）。代价是与日常浏览数据共用同一个 profile：清「Cookie 及其他网站数据」会把配对凭据一起带走，需要重新配对，`Ctrl+W`/`Ctrl+T` 也可能被浏览器自身接管。

若希望页面更像独立应用，可另开一个独立 profile 并以 `--app=` 启动（隐藏地址栏与标签页，同时把配对凭据与日常浏览隔离开）：

```bat
"C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --user-data-dir="%LOCALAPPDATA%\OrcaWebProfile" ^
  --app="http://127.0.0.1:6768/web-index.html" ^
  --start-maximized
```

Edge 把 `chrome.exe` 换成 `msedge.exe`、路径改成 Edge 的安装目录即可。命令可保存为快捷方式或 `.cmd`；如需开机自启，在计划任务中配置「登录时触发 + 延迟 30 秒」执行同一命令。

**使用要点与已知限制**：
- **版本必须对齐**：server tar 包（`~/.local/share/orca-server/VERSION`）与提取 `out/renderer` 的 `.deb` 须同版本；若搭配手机或桌面客户端，两端版本也须一致，否则会报 `incompatible protocol version`。
- **绑定地址与配对地址是两件事**：`--bind` 决定服务端监听范围（需手机或其他机器接入时设为 `0.0.0.0`）；配对链接中的目标 host 由 `orca-ide pair --address <host>` 决定，手机端另加 `--mobile`。
- **跨机访问卡在 Secure Context，而不是网络**：renderer 只在 `window.isSecureContext` 为真时签发 E2EE 设备密钥（Ed25519），即 `https` 或回环地址；`http://<tailnet-ip>:6768` 这类明文源会退回旧版 token 或只存「可复用配对码」，页面挂安全提示，**不是**硬拒绝。远程访问可用 `tailscale serve --bg --https=443 http://127.0.0.1:6768` 反代到回环（首次需在 Tailscale 管理台 DNS 页启用 HTTPS Certificates，否则 `tailscale cert` 报 `does not support getting TLS certs`），再以 `orca-ide pair --address <host>.ts.net` 取配对链接、远程端用 `https://<host>.ts.net` 打开，即可拿到设备密钥；也可用 SSH 端口转发映射到本机回环。
- **Web 端设置只存在浏览器里**：主题、字体、快捷键等保存在该 profile 的 localStorage（`orca.web.settings.v1`），仅少量 feature 开关经 RPC 同步到服务端，不与服务端 profile 或其他设备互通；更换 profile 或设备需重配外观。
- **没有桌面端能力**：无系统原生通知与提示音（可由手机端 Orca 或前文飞书通知补足）、无法从界面唤起本地编辑器或资源管理器、无内置浏览器面板。
- **agent 状态由服务端托管**：`orcad` 会向 `~/.pi/agent/extensions/` 投放三个 `@orca-managed-pi-extension` 文件（`orca-agent-status.ts`、`orca-prefill.ts`、`orca-titlebar-spinner.ts`），随服务端版本自动更新，无需手动安装也不要提交进仓库。
- **通过 agent 下拉框启动，不要手敲 `pi`**：手敲启动的 tab 不会被识别为 agent tab，没有状态指示点，也不会计入 Needs You 与 Agents feed。
- **窗口尺寸由浏览器记忆**：同一 profile 已有进程运行时，再次点击快捷方式只会复用该进程新开窗口，`--start-maximized` 仅在冷启动时生效；如需确保最大化，先关闭旧窗口再启动。

系统重启后，Orca 仅恢复布局与最后一次 scrollback，agent 进程需手动接回：

```bash
pi --continue      # 接回同目录最近一个会话
pi --resume        # 列出历史会话供选择
```
