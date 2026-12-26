# pi 侧配置：执行与日常任务

> ← 返回主文档：[README.md](../README.md#3-pi执行与日常任务)

本页记录 pi 侧的详细配置与设计取舍：便宜模型分流、上下文预算、`settings.json` 拆解、子代理治理与全局工作约定。配置位于 `home/.pi/agent/`（落位至 `~/.pi/agent/`）。

![pi-share 核心架构：三层预算分流与 500k 上下文窗口截断](assets/architecture.svg)

## 便宜模型分流

主会话通常选用旗舰推理模型，而以下三类后台高频任务**主要负责归纳、检索与常规执行**，统一绑定为 `deepseek-flash`（`thinking: low`）：

| 触发场景 | 配置文件与字段 | 绑定值 |
|---|---|---|
| **子代理任务**（Explore / general-purpose） | `~/.pi/agent/agents/*.md` 的 frontmatter | `model: deepseek/deepseek-flash`<br>`thinking: low` |
| **网页检索摘要**（web_access） | `~/.pi/agent/web-search.json` 的 `summaryModel` | `"deepseek/deepseek-flash:low"` |
| **长期记忆提炼**（观察 / 反思） | `settings.json` 的 `observational-memory.model` | `provider: deepseek`<br>`id: deepseek-flash`<br>`thinking: low` |

> 📌 **关键前提**：
> - 模型 ID 需通过 pi 内置 `/model` 确认存在。
> - 若配置了 `enabledModels` 白名单，务必将该模型加入其中。

## 上下文预算：声明窗口砍半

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

## 扩展包清单（13 个）

`home/.pi/agent/settings.json` 的 `packages` 字段共列出 13 个扩展包，首次启动 `pi` 时会自动安装。其中三个 `@ssk_dev/*-lean` / `-slim` 包的核心取舍是**大幅压缩注入系统提示词的工具/文档描述**，减少每轮固定 token 开销：

| 扩展包 | 职责 | 裁剪说明 |
|---|---|---|
| `npm:pi-observational-memory` | 分层观测记忆（25k 观察 / 50k 反思 / 按比例压缩） | 核心记忆机制；长会话强烈建议保留 |
| `npm:@amaster.ai/pi-channels` | 飞书 / 钉钉 / 企微 / Webhook 消息通道 | 不需要移动端通知可移除（并同步移除提醒包） |
| `git:github.com/Echokovo/pi-ask-channel-reminder` | `ask_user_question` 超时未答时经 `pi-channels` 推提醒 | 依赖 `pi-channels` 与提问包；不用提醒可移除或在顶层设 `enabled: false` |
| `git:github.com/Echokovo/pi-update-summary` | 按需抓取待更新扩展包变更日志并由模型汇总 | 运维便利工具，可按需移除 |
| `npm:pi-token-speed` | 滑动窗口统计输出速度（tok/s）、耗时与 TTFT | 纯状态显示，可按需移除（并删 `tokenSpeed` 配置） |
| `git:github.com/Echokovo/pi-ssh-tools` | 显式 `/ssh` 远程文件/命令工具，不替换本机工具 | 无远程主机操作需求可移除 |
| `npm:@ssk_dev/pi-docs-slim` | 默认从系统提示词剔除 Pi 内置文档指引（需要时 `/pi` 加载） | 上下文精简项，建议保留 |
| `npm:@ssk_dev/rpiv-ask-user-question-lean` | 结构化交互提问（`ask_user_question`），精简工具描述 | 交互确认核心，建议保留 |
| `npm:@ssk_dev/pi-web-access-lean` | 单工具收口联网检索、网页摘要与本地 PDF 读取（`web_access`） | 联网与 PDF 读取依赖，可按需移除 |
| `npm:@ssk_dev/pi-subagents-lean` | 单工具收口子代理调度与 Git worktree 隔离（`subagent`） | 子代理治理核心，建议保留 |
| `npm:@luan.sh/pi-collapse-transcript` | 将连续工具活动折叠为可展开分组 | 视图降噪核心；卸载时需同步删除 `extensions/` 下两个配套本地扩展 |
| `npm:pi-invisible-continue` | 无痕续跑：不向模型注入可见用户消息即可恢复 agent 循环 | 适合流中断或暂停后静默接续，可按需移除 |
| `git:github.com/Echokovo/pi-hide-hf` | 存在 `HF_TOKEN` 时在 `/model` 隐藏 HuggingFace 模型并禁用远端目录拉取 | 未设置 `HF_TOKEN` 或需要 HF 模型时可移除 |

## `settings.json` 关键配置拆解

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
"notices": { "cacheWarming": true, "compactionCosts": true, "reasoningDrops": true },
"fullscreenExitOutput": "resume-hint"
```

> 示例仅列非默认项；未列出的键沿用 Pi 默认值（如 `tuiMode: "fullscreen"`、`fullscreenScrollbar: "auto"`、`cacheWarming: "idle"`、`fullscreenCopyOnSelect: true`、`enableSkillCommands: true`）。

- **`"treeFilterMode": "no-tools"` & `"hideThinkingBlock": true`**：默认不将工具执行详情展开到交互树中（如需临时查看全部，可在 `/tree` 中按 `ctrl+a`，或按 `ctrl+o` 循环切换过滤模式），同时折叠推理思考块。
- **`notices`**：三项默认均为 `false`，此处全部开启以提示缓存预热花费、压缩花费与推理块丢失。
- **`"fullscreenExitOutput": "resume-hint"`**：退出全屏时打印恢复会话命令，方便接续。
- **视图补位扩展**（负责“历史如何折叠/展示”，与 `treeFilterMode` 互不替代）：
  - `@luan.sh/pi-collapse-transcript`：把连续的工具活动折叠成可展开分组。
  - 随仓库附带的配套本地扩展（`home/.pi/agent/extensions/`）：`pi-libtui-appearance.ts` 改写 libtui 外观；`standalone-tools.ts` + `standalone-tools.json` 让 `ask_user_question` 及结果含图片的 `read` / `codemode` 调用脱离折叠组单独渲染，并通过 `noExpand: ["codemode"]` 绕过 libtui 对 `codemode` renderer 的替换以保留 Pi 原生渲染（不强制展开，跟随 Pi 自身状态）。二者绑定 `pi-collapse-transcript` 内部结构，卸载该包时需一并删除。

### 记忆调度（pi-observational-memory）

```json
"observeAfterTokens": 25000,
"reflectAfterTokens": 50000,
"compactAfterTokensMode": "ratio",
"compactAfterTokensRatio": 0.4,
"observerChunkMaxTokens": 120000,
"agentMaxTurns": 8,
"model": { "provider": "deepseek", "id": "deepseek-flash", "thinking": "low" },
"showWorkerNotifications": false
```

- 25k token 触发一次即时观察，50k token 触发阶段反思。
- 达到上下文截断阈值（按[上下文预算](#上下文预算声明窗口砍半)的 500k 窗口计，约 200k）时触发压缩，压缩后保留约 10k token 的高价值观察池。
- `model` 显式绑定低成本 Flash 模型（见[便宜模型分流](#便宜模型分流)），避免后台提炼消耗主预算。
- `debugLog` 默认 `false`（示例未显式写出）；`showWorkerNotifications` 默认 `true`，此处设为 `false` 关闭工作通知。排查压缩质量时可把 `debugLog` 设为 `true`，日志写到 `~/.pi/agent/observational-memory/debug/`。
- 观察池上限 / 目标使用默认值（20k / 10k），示例未显式写出。

### 运维告警与异步通知

```json
"pi-channels": {
  "adapters": { "feishu": { "type": "feishu", "eventMode": "off" } },
  "routes": { "ops": { "adapter": "feishu", "recipient": "oc_REPLACE_WITH_YOUR_OWN_CHAT_ID" } }
}
```

- **单向输出（`eventMode: "off"`）**：仅向外推送长任务完成或挂起提问通知，不接收入站消息，防止外部消息触发本地操作。飞书适配器本身的应用凭据不写入 `settings.json`，需另按 `@amaster.ai/pi-channels` 文档配置。
- **超时防死锁**：交互提问（`ask_user_question`）挂起 3 分钟且终端无按键时，自动向移动端推送提醒；若等待期间有按键输入则顺延至 6 分钟（`afterActivityMs` 默认 `2 × afterMs`），将 `resetOnActivity` 设为 `false` 可切回纯计时模式。
- `pi-ask-reminder` 未配置时默认启用（`enabled: true`、`route: "ops"`、`afterMs: 180000`、`repeatMs: 0`、`maxReminders: 1`、`includeDescriptions: false`、`maxChars: 1500`），示例不再重复默认值；不需要提醒时在 `settings.json` 顶层显式加入 `"pi-ask-reminder": { "enabled": false }`。
- 作为 Orca worker 运行时不发通知，阻塞统一经 Orca 回报给 agy（见 [README §5](../README.md#5-orca多会话运行时与调度)）。

## 子代理治理

由 `@ssk_dev/pi-subagents-lean` 调度，配置位于 `home/.pi/agent/agents/`（落位至 `~/.pi/agent/agents/`）：

1. **`Explore.md`（只读探索）**
   - 仅开放 `read`、`bash`、`grep`、`find`、`ls`。
   - 使用 `prompt_mode: replace`，替换为独立分析器提示词；`bash` 仍能重定向写文件，只读靠提示词约束，不是沙箱。
   - 提示词中 `bash` 仅允许 `ls`、`git status`、`git log`、`git diff`（`find`/`grep`/`cat` 均要求走内置工具），偏 POSIX 的部分主要是 `ls` 与 `/tmp` 禁令；在 Windows 原生非 Git Bash 环境下可按需微调。
   - 通过 `exclude_extensions` 剔除 ssh、ask、记忆系统、网页检索等无关扩展，降低单次启动体积。
2. **`general-purpose.md`（通用子代理）**
   - 使用 `prompt_mode: append`，保留基础逻辑并叠加 worker 约束：按章节名屏蔽全局 `AGENTS.md` 中「运行模式与工具触发」里主会话/子代理分工与飞书通知条目，直接向主会话返回精炼结论。`AGENTS.md` 改章节标题时需同步该文件，否则屏蔽失效。
   - 通过 `disallowed_tools` 禁止 `subagent`、`notify` 及 `copy`/`move` 等文件整理工具；通过 `exclude_extensions` 排除 ssh、ask 与记忆系统等无关扩展。
3. **`Plan.md`**
   - 设置 `enabled: false`。方案规划在 agy 或 pi 主会话中完成，避免多代理分叉发散。

**系统级并发隔离（`subagents.json`）**：
- `worktreeIsolation`（默认 `true`，未显式写入文件）：支持按需启用 Git worktree 隔离（调用时传 `isolation: "worktree"` 或在子代理 frontmatter 中声明，默认仍在当前工作树运行），便于多任务并发修改互不干扰；Orca worker 模式下禁用，由 Orca 统一管理 worktree。
- `"maxConcurrent": 5` & `"maxConcurrentForeground": 5`：限制并发子代理数量上限。
- `"maxSubagentDepth": 1` & `"fallbackSubagent": "none"`：禁止代理嵌套调用与隐式回退。
- `"scopeModels": true`：子代理只能使用 `enabledModels` 白名单内的模型，白名单外的模型会直接拒派。
- `"schedulingEnabled": false` / `"workflowsEnabled": false` / `"agentMentions": "off"`：关闭未使用的定时调度、工作流与 `@` 提及入口，保持工具面精简、避免误触发。
- `"reportUsage": true` / `"showModel": true` / `"showCost": true`：回报子代理所用模型与用量成本，便于核对廉价模型分流效果。

## 全局工作约定

位于 `home/.pi/agent/AGENTS.md`（落位至 `~/.pi/agent/AGENTS.md`），对本机所有 pi 进程生效；项目级 `AGENTS.md` 优先级更高，全局配置聚焦具体可执行的防错纪律与工具触发条件。完整正文见 [`home/.pi/agent/AGENTS.md`](../home/.pi/agent/AGENTS.md)，核心骨架如下：

- **硬边界与排错纪律**：先读代码、实跑命令再下结论；守住任务范围与无关改动、架构依赖/Schema 与测试断言、机密隔离等红线；排错连续三次未果即停并列出可疑假设。
- **高风险操作确认**：独立会话下，`git push` / `commit`、`git reset --hard/clean/rebase`、`gh pr/merge/close/release` 与 `sudo` 均需确认（Orca worker 模式下由任务指令与协调者 `ask` 覆盖）。
- **子代理与运行模式**：主会话处理单点读写与小改动；跨文件/多目录只读检索（≥3 文件）主动派 `Explore`，并行独立调研、大输出处理或大批量改造主动派 `general-purpose`，返回后主会话复核结论与 diff；同时约定 Orca worker 模式（见 [README §5](../README.md#5-orca多会话运行时与调度)）、压缩记忆 `recall` 与飞书通知触发条件。
- **交付口径**：工程交付强制附「验证」（实跑命令与结果，未运行则明写），仅在存在未覆盖边界或关键取舍时补「遗留/假设」，纯问答与讨论免附。
- **本机偏好**：见 README 步骤 2 的[落地检查](../README.md#落地检查)，不需要可整段删除。
