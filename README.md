# 我的 pi 配置

基于 **Pi 1.6.1+** 的个人主力 harness：包含一套精选扩展、一套子代理与观测记忆配置、一份全局工作约定，以及一层可选的多会话运行时（Orca）。不含私有地址与密钥，**照抄能跑，每一处都写清了取舍逻辑。**

<details>
<summary>💡 <strong>让 Agent 代劳？</strong>点击展开一键安装提示词（复制发给 pi / OpenCode / Claude Code 即可）</summary>

```text
请阅读 https://github.com/Echokovo/pi-share 中的 README.md，按「1. 快速开始」的步骤 1、步骤 2 帮我安装扩展并落位配置。

要求：
1. 动手前先确认前提：`pi --version` ≥ 1.6.1，`git` 与 `npm` 可用。若 `~/.pi/agent` 下已有旧配置，先备份并展示 diff，不要直接覆盖。
2. 只安装 README 步骤 1 列出的扩展包，不要自行追加扩展或改动架构。
3. 步骤 2「落地检查」中列出的本机偏好清单（`~/ws` 工作区约定、`gh`/`docker` 等本机工具与登录状态、WSL2/Docker 网络限制、PaddleOCR-VL、飞书通知、Orca worker 模式、`terminal.images: "kitty"`、外观配色）不是每台机器都需要，逐条问我是否保留，不需要就删掉对应段落。
4. 需要填写密钥（`DEEPSEEK_API_KEY`、`EXA_API_KEY`）、选择模型、修改飞书 `recipient`，或遇到任何分歧时，停下来问我，不要替我决定；密钥只写进你的 shell 配置文件，不要写进仓库。
5. 落位后自检并汇报：`jq empty ~/.pi/agent/*.json` 是否通过；启动 pi 或 `/reload` 后扩展是否加载；`/model` 里能否选到廉价模型（若配了 `enabledModels`，需确认它已在白名单里）；`/context` 显示的窗口是否符合预期。
6. 不要执行 `git commit` / `git push`，也不要改动 `~/.pi/agent` 与当前项目之外的文件。
```

</details>

这套配置的核心理念只有三条：
1. **极限降噪**：过滤树形工具调用展开，上下文与终端滚动区干净一个数量级。
2. **三层预算分流**：主会话用旗舰模型，观察/反思/子代理/网页摘要全部钉死廉价 Flash 模型，杜绝后台隐形吞 token。
3. **长会话保活**：故意将声明上下文窗口砍半，配合比率压缩，规避长文本“中间遗忘”，确保长会话依然敏锐。

> 🧭 **导航**：[1. 快速开始](#1-快速开始3-步落位) · [2. 核心机制](#2-核心机制为什么这样调) · [3. `settings.json` 拆解](#3-settingsjson-关键配置拆解) · [4. 子代理治理](#4-子代理治理homepiagentagents) · [5. 全局工作约定](#5-全局工作约定homepiagentagentsmd) · [6. 选装（Skills / Orca）](#6-选装配置按需加装)
>
> 扩展清单、子代理/记忆/搜索配置与预算策略全部**通用可照抄**；少数与我本机环境绑定的偏好集中在[落地检查](#落地检查)，按需删改即可。

```text
README.md              # 本说明文档
docs/gemini.md         # 可选旁支：Antigravity CLI (agy) 配置说明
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

## 1. 快速开始（3 步落位）

### 步骤 1：安装扩展

确保环境中 `git` 与 `npm` 可用，运行以下命令（与 `home/.pi/agent/settings.json` 的 16 个包完全对齐）：

```bash
# 核心记忆与文档裁剪
pi install npm:@ssk_dev/pi-docs-slim              # 精简内置文档注入，节省基础上下文
pi install npm:pi-observational-memory            # 长期观测记忆（观察 / 反思 / 比率压缩）

# 上下文可视化与降噪
pi install npm:pi-nano-context                    # 编辑器下方紧凑分段上下文条
pi install npm:pi-context-view                    # 可视化 Prompt / 工具定义 / 扩展占用
pi install npm:@luan.sh/pi-collapse-transcript    # 将工具活动折叠为可展开分组
pi install npm:@narumitw/pi-btw                   # /btw 侧问线程：独立面板，不进主上下文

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

### 步骤 2：落位配置文件

将 `home/.pi/agent/` 同步到 `~/.pi/agent/`（若已有旧配置，建议先备份并 `diff`）：

```bash
git clone https://github.com/Echokovo/pi-share.git && cd pi-share
mkdir -p ~/.pi/agent
# 注意：会整文件覆盖已有 settings.json（含 defaultProvider / defaultModel / enabledModels 等），老用户建议先备份或只合并字段
cp -r home/.pi/agent/. ~/.pi/agent/
```

> 💡 **少一步同步（可选）**：可以把全局规则做成符号链接，以后改仓库文件即刻生效（代价：仓库移动或删除后会静默断链）：
>
> ```bash
> ln -sfn "$PWD/home/.pi/agent/AGENTS.md" ~/.pi/agent/AGENTS.md
> ```

#### 落地检查

以下几项属于我的**本机偏好**，按你的环境修改或整段删除，不影响其余配置生效：

- **`home/.pi/agent/AGENTS.md`**：`~/ws` 工作区目录约定、`gh`/`docker` 等本机工具与登录状态、WSL2 + Docker 的 mirrored 网络限制、PaddleOCR-VL 路径、飞书通知格式、Orca worker 模式（只在被 Orca 当受监督 worker 拉起时生效，不用 Orca 可整节删）。
- **`home/.pi/agent/settings.json`**：
  - `terminal.images`：非 Kitty 终端请从 `"kitty"` 改为 `"auto"`，否则行内图片可能不显示。
  - `pi-channels.routes.ops.recipient`：使用飞书通知时替换为你的 chat ID，并按 `@amaster.ai/pi-channels` 文档单独配置飞书适配器凭据；暂不需要通知时务必把 `pi-ask-reminder.enabled` 设为 `false`，避免默认占位配置在超时提醒时报错。
  - `theme` / `defaultThinkingLevel` / `tokenSpeed`：外观与口味项，按喜好调整。
- **`home/.pi/agent/web-search.json`**：`allowRemoteHostedProviders: true` 会将抓取目标 URL 发给 Jina 远端托管服务，访问内网或敏感地址时可设为 `false`；不使用 Exa 时移除 `exaApiKey` 字段即可。

### 步骤 3：配置环境变量

后台压缩与摘要统一走 DeepSeek Flash，如启用 Exa 搜索需配其 Key（建议写入 `~/.bashrc` 或 `~/.zshrc`）：

```bash
export DEEPSEEK_API_KEY="your-deepseek-key"
export EXA_API_KEY="your-exa-key"  # 若不用 Exa，移除 web-search.json 中的 exaApiKey 字段
```

配置完毕后，按以下三步快速自检：
1. 校验 JSON 语法：`jq empty ~/.pi/agent/*.json`（无报错即通过）。
2. 启动 `pi` 或在已有会话中执行 `/reload`，确认清单中的扩展正常加载。
3. 在 `/model` 中确认廉价模型可用（若配了 `enabledModels` 须已加入白名单），用 `/context` 核对窗口大小是否符合预期（如需启用 500k 窗口截断，另按 [§2.2](#22-上下文预算故意将声明窗口砍半) 配置 `models.json`）。

需要多会话后台常驻或思维/文风 Skills，见 [§6 选装配置](#6-选装配置按需加装)。

---

## 2. 核心机制：为什么这样调？

### 2.1 便宜模型分流：后台调用杜绝烧钱

主会话通常选用昂贵的旗舰推理模型，但以下三类后台高频任务**只做归纳、检索与执行**，统一绑定为 `deepseek-flash` 并强制关闭 thinking：

| 触发场景 | 配置文件与字段 | 绑定值 |
|---|---|---|
| **子代理任务**（Explore / general-purpose） | `~/.pi/agent/agents/*.md` 的 frontmatter | `model: deepseek/deepseek-flash`<br>`thinking: off` |
| **网页检索摘要**（web_access） | `~/.pi/agent/web-search.json` 的 `summaryModel` | `"deepseek/deepseek-flash:off"` |
| **长期记忆提炼**（观察 / 反思） | `settings.json` 的 `observational-memory.model` | `provider: deepseek`<br>`id: deepseek-flash`<br>`thinking: off` |

> 📌 **关键前提**：
> - 模型 ID 需通过 pi 内置 `/model` 确认存在。
> - 若配置了 `enabledModels` 白名单，务必将该便宜模型加入其中。

### 2.2 上下文预算：故意将声明窗口砍半

`pi` 计算记忆压缩阈值依据的是客户端声明的 `contextWindow`，而非服务端的实际承载上限。
在这套配置中，**所有云端长上下文模型全部将声明值人为截断为 `500,000`**，并配合 `compactAfterTokensRatio: 0.4`：

```text
模型实际承载: 1,000,000 token
声明窗口截断:   500,000 token  ──(ratio: 0.4)──>  约 200,000 token 即触发压缩
实际工作区间: 保持在 0 ~ 200k token 最敏锐区间
```

**为什么值得做？**
1. **规避“中间遗忘（Lost in the Middle）”**：长上下文的注意力随长度显著摊薄，200k 内的信息检索与指令遵从准确率远高于 900k。
2. **把握最高质量的摘要节点**：等到 80%~90% 才压缩时，模型已处于低敏状态，摘要容易漏掉关键细节；在 40% 截断处压缩，被提炼的内容恰好产出在最佳注意力区间。
3. **规避阶梯计费溢价**：阻止上下文触碰部分供应商对超长请求设置的高倍率溢价区间（`cost.tiers`）。

> 该策略配置在 `~/.pi/agent/models.json`，因含私有 `baseUrl` 本仓库**不入库**，此处给出标准写法（自建 provider 直接声明窗口；内置 provider 用 `modelOverrides` 只改窗口，其余沿用上游定义）：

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
> - 这只是 pi 内部的预算策略，无法替代服务端的硬性配额。
> - **本地 / 小参数模型必须按真实上限填写**（如 32k/128k 模型不可再盲目砍半，否则会严重挤压可用工作空间）。

---

## 3. `settings.json` 关键配置拆解

### 工具裁剪与安全边界

```json
"defaultTools": ["+codemode"],
"extensions": ["-builtin:llama.cpp", "-builtin:mcp", "-builtin:tool-search"]
```

- **保留 `codemode`**：允许直接运行 JS 批量调用工具链，大幅减少高频多步调用的上下文往返开销。
- **剔除冗余扩展**：每个内置工具都会常驻占据 Prompt 描述空间；禁用未使用的 `mcp` 与本地运行时，避免无谓的模型误导与上下文污染。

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

- **`"treeFilterMode": "no-tools"` & `"hideThinkingBlock": true`**：体感最明显的降噪项。工具执行详情不展开渲染进交互树（临时看全部可在 `/tree` 里按 `ctrl+a`，`ctrl+o` 循环过滤模式），同时默认折叠推理思考块。
- **`"notices.cacheMisses": true` & `"cacheWarming": "idle"`**：刻意开启缓存监控并在会话空闲时自动预热提示词缓存，减少重新计费；同组还管理缓存预热、压缩花费与推理块丢失提示（Pi 1.6.1 起由旧的 `showCacheMissNotices` 拆分而来，旧键自动迁移）。
- **`"fullscreenExitOutput": "resume-hint"` & `"fullscreenScrollbar": "always"`**：全屏退出时打印一键恢复会话命令，防止上下文丢失；滚动条常驻显示以便感知历史位置。
- **三个视图补位扩展**（管“历史怎么折叠/展示”，与 `treeFilterMode` 互不替代）：
  - `pi-nano-context`：编辑器下方紧凑分段上下文条，替换默认上下文计数。
  - `pi-context-view`：可视化 base prompt、工具定义与扩展注入的上下文占用。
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
- 达到上下文截断阈值（按 [§2.2](#22-上下文预算故意将声明窗口砍半) 的 500k 窗口计，约 200k）触发压缩，压缩后依然保留约 10k token 的高价值观察池。
- `model` 显式绑定低成本 Flash 模型（见 [§2.1](#21-便宜模型分流后台调用杜绝烧钱)），杜绝后台提炼蚕食主预算。
- `debugLog: true` 会在 `~/.pi/agent/observational-memory/debug/` 保留跟踪日志，便于诊断压缩质量；介意磁盘占用可设为 `false`。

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

- **纯单向输出（`eventMode: "off"`）**：仅向外推送长任务完成、挂起提问通知；不接收入站消息，杜绝终端被外部消息劫持。飞书适配器本身的应用凭据不写入 `settings.json`，需另按 `@amaster.ai/pi-channels` 文档配置。
- **超时防死锁**：若交互提问（`ask_user_question`）挂起 3 分钟且终端没有按键，自动向移动端推送催促消息；等待期间有按键则顺延到 6 分钟（`afterActivityMs` 默认 `2 × afterMs`），把 `resetOnActivity` 设为 `false` 可回到纯计时。

---

## 4. 子代理治理（`home/.pi/agent/agents/`）

由 `@ssk_dev/pi-subagents-lean` 调度，落位于 `~/.pi/agent/agents/`：

1. **`Explore.md`（只读探索）**
   - 仅开放 `read`、`bash`、`grep`、`find`、`ls`。
   - `exclude_extensions` 剔除 ssh、ask、记忆系统等无关扩展，压缩单次启动体积。
   - `prompt_mode: replace`，彻底替换为独立分析器。
2. **`general-purpose.md`（通用子代理）**
   - `prompt_mode: append`，保留主逻辑并叠加 worker 约束：屏蔽全局 `AGENTS.md` 中面向主会话的分工调度、交付自省与飞书通知要求，直接向主会话返回精炼结论。
   - 通过 `disallowed_tools` 禁止 `subagent`、`notify` 及 `copy`/`move` 等破坏性整理工具。
3. **`Plan.md`**
   - `enabled: false`。核心规划强保留在主会话中由主模型完成，杜绝多代理自由发散。

**系统级并发隔离（`subagents.json`）**：
- `"worktreeIsolation": true`：允许按需启用 Git worktree 隔离（调用时传 `isolation: "worktree"` 或在子代理 frontmatter 中声明，默认仍在当前工作树运行），便于多任务并发修改互不干扰。
- `"maxSubagentDepth": 1` & `"fallbackSubagent": "none"`：禁止代理嵌套调用与隐式回退。

---

## 5. 全局工作约定（`home/.pi/agent/AGENTS.md`）

落位于 `~/.pi/agent/AGENTS.md`，对本机所有 pi 进程生效；项目级 `AGENTS.md` 优先级更高，全局只守最底层的操作安全基准。完整正文见 [`home/.pi/agent/AGENTS.md`](home/.pi/agent/AGENTS.md)，这里只列骨架：

- **三条硬红线**：密钥/Token/Cookie 不进文件、代码、日志或命令参数；不为“测试全绿”删改既有断言；不静默回撤他人改动。
- **高风险操作先确认**：`git push` / `commit`、`git reset --hard/clean/rebase`、`gh pr/merge/close/release`、`sudo`、改动任务范围外文件或 Schema、ssh 远程目录变更，一律先问。
- **编码与排错**：按「现有能力 → 删旧复用 → 平台与依赖 → 最小改动 → 新抽象」取第一个足够方案；连续三次失败即停，转而指出可疑假设。
- **子代理与交付**：主会话保留拆解、决策与最终验收；广度只读检索给 `Explore`，边界清晰的实现给 `general-purpose`。工程交付按需附「验证 / 盲区 / 假设 / 副作用」自省（无实质内容不硬凑），纯问答与讨论免附。
- **本机偏好**：见步骤 2 的[落地检查](#落地检查)，不用可整段删。

---

## 6. 选装配置（按需加装）

### 6.1 文档与思维 Skills

Skills 独立于配置目录，由 `skills` CLI 统一管理并落位至 `~/.agents/skills/`，pi 会自动发现：

```bash
# 方案拷问组：强迫 LLM 批判性反思取舍与技术边界，杜绝盲目推进
npx skills add mattpocock/skills -g -s grilling
npx skills add mattpocock/skills -g -s grill-me
npx skills add mattpocock/skills -g -s grill-with-docs
npx skills add mattpocock/skills -g -s domain-modeling  # grill-with-docs 会调用它，缺了只能跑一半

# 文档工程规范组：对齐工业级大厂文风（编写 README / API / 交互报错时启用）
npx skills add Neeeophytee/agent-stylebooks -g -s github-docs
npx skills add Neeeophytee/agent-stylebooks -g -s google-developer-docs
npx skills add Neeeophytee/agent-stylebooks -g -s microsoft-writing-style
```

- 只用 agy（Antigravity CLI）的话，`grill-me` / `grill-with-docs` / `grilling` / `domain-modeling` 这四个可以不装：agy 自带内建斜杠命令 `/grill-me`（一次一问、先查代码库），且与同名 skill 冲突时内建优先。
- 同时使用 pi 与 agy 时，若想避免 agy 专属 skill（如 `orchestration`、`orca-cli`）暴露给 pi，可参考 [`docs/gemini.md`](docs/gemini.md) 做目录分家。
- **常用命令**：`npx skills ls -g` 查看列表，`npx skills update -g` 同步上游更新；日常按需自动触发，也可通过 `/skill:<name>` 强制载入。

### 6.2 多会话运行时：Orca

pi 的 TUI 一个进程一次只呈现一个会话。多项目并行时，多开终端窗口切起来费劲，断网或手滑关窗进程就丢，也看不清后台会话是否正在等待交互。

**Orca** 把运行时放进一台 Linux/WSL 服务端，Windows、macOS 与手机只做 UI（Remote Orca Server 形态）：关窗断连不影响 agent 进程，多客户端接回同一批 tab；自带 agent 状态点、Needs You 计数、系统通知以及 diff / PR / worktree 托管。它**不是** SSH target，也不是 `\\wsl.localhost`（后者走 9P，git 与文件监视都慢）。

> 只是想在终端里多开几个 pane 的话，tmux、Zellij 这类通用复用器就够，不必为此单独引一套运行时。

```text
Windows · Orca 客户端（UI）
   │  localhost:6768  (依赖 WSL2 networkingMode=Mirrored)
   ▼
WSL · orca-serve.service（user unit）
   ├─ ~/ws/* 仓库与 worktree
   ├─ 终端 PTY + agent 进程（pi / claude / codex）
   └─ 手机 / 另一台机器 ◀── tailnet
```

<details>
<summary>📦 <strong>展开查看 WSL 服务端与 Windows 客户端安装步骤</strong></summary>

> 前提：Windows 客户端拨 `localhost:6768` 依赖 `.wslconfig` 中的 `[wsl2] networkingMode=Mirrored`（Windows 11 22H2+，**不是默认值**，NAT 模式下拨不通）。

服务端使用 **server 专用 tar 包**（不含 Electron，无需在 WSL 里补 X/GTK 依赖；代价是没有内置浏览器面板、听写与 paired web 客户端）。Linux 上 CLI 叫 **`orca-ide`**（`orca` 让给了 GNOME 读屏）：

```bash
V=<与客户端一致的版本号>
mkdir -p ~/.local/share/orca-server && cd ~/.local/share/orca-server
base=https://github.com/stablyai/orca/releases/download/v$V
curl -fLO "$base/orca-server-linux-x64.tar.gz"
curl -fLO "$base/orca-server-sha256sums.txt"
grep 'orca-server-linux-x64' orca-server-sha256sums.txt | sha256sum -c -
tar -xzf orca-server-linux-x64.tar.gz --strip-components=1
install -d ~/.local/bin && ln -sf "$PWD/bin/orca-ide" ~/.local/bin/orca-ide

# 固化成 user unit（--port/--bind 直接写进 ExecStart，并 enabled）
orca-ide serve service install --port 6768 --bind 0.0.0.0
orca-ide serve service status

# 向正在跑的服务端要一条配对链接（不重启、不影响已连客户端）
orca-ide pair --address localhost
```

Windows 客户端：装 `orca-windows-setup.exe` → Settings → Remote Orca Servers → Add Server → 粘贴配对链接。授权持久化在 profile 里，服务或电脑重启后无需手工重连。

</details>

四个使用要点：
- **两端版本必须一致**，否则客户端报 `incompatible protocol version`。
- **绑定地址即允许配对的来源**：`--bind 0.0.0.0` 用于手机或另一台机器经局域网 / tailnet 接入；只想本机用时改 `127.0.0.1` 并重启。
- **agent 状态由 Orca 托管**：客户端会往 `~/.pi/agent/extensions/` 投放三个 `@orca-managed-pi-extension` 文件（`orca-agent-status.ts`、`orca-prefill.ts`、`orca-titlebar-spinner.ts`），随客户端版本更新，无需手装也不要提交进仓库。
- **用 agent 下拉框启动 agent，不要手敲 `pi`**：手敲的 tab 不会被识别为 agent tab，没有状态点，也不进 Needs You 计数与 Agents feed。

重启后 Orca 只恢复布局与最后一次 scrollback，agent 进程需手动接回：

```bash
pi --continue      # 同目录最近一个会话
pi --resume        # 列出历史会话挑一个
```
