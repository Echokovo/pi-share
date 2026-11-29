# agy（Antigravity CLI）侧配置

`home/.gemini/` 镜像 `~/.gemini/`，与 `home/.pi/agent/` 一起用 git 维护并随仓库 push（这是当前工作流的一部分）。
它属于 pi 仓库里的可选旁支：规则绑本机路径与 WSL 环境，不用 agy 的读者可以整目录忽略。

| 仓库路径 | 落位 | 说明 |
|---|---|---|
| `GEMINI.md` | `~/.gemini/GEMINI.md` | 全局规则唯一实体；其余三个候选路径（`~/.gemini/AGENTS.md`、`~/.gemini/config/{AGENTS,GEMINI}.md`）不放文件——agy 按解析路径去重，两份会被注入两遍 |
| `config/config.json` | `~/.gemini/config/config.json` | 禁用内置 `swarm` 插件 |
| `config/agents/lean.md` | `~/.gemini/config/agents/lean.md` | Orca 启动时用 `--agent lean`：只有 frontmatter 和 7 个工具白名单，没有正文。不要加 `mainAgent: true`——它会让 lean 变成全局默认 agent，连普通调用也走自定义 agent 计费；1.5.17 起这类调用按 4 倍费率算（见 `../AGENTS.md` §5.2） |

部署：

```bash
cp home/.gemini/GEMINI.md ~/.gemini/GEMINI.md
cp -r home/.gemini/config/. ~/.gemini/config/
```

## 仅本机的实测文档

不随 `home/` 落位，放在仓库根 `docs/`，且 `.gitignore` 排除：

| 文件 | 内容 |
|---|---|
| `../docs/agy-surface.md` | agy 可配置面实测（hooks / MCP / settings / 插件 / skills / 规则 / 子代理）。采集时本机为 1.5.18，§10 为 1.5.19 复测记录；当前用官方最新发布版，自动更新已开启 |
| `../docs/agy-ecosystem.md` | 官方文档事实与插件生态清单（当前不装插件），采集时本机 1.5.18 |

## 不入库的文件

- `~/.gemini/config/hooks.json`：Orca 客户端投放的 `orca-status` hook，随客户端版本更新，不手改。
- `~/.gemini/config/mcp_config.json`：空文件，没有 MCP server。
- `~/.gemini/config/skills/`：5 个 skill 由 `npx skills`（`google-developer-docs`、`microsoft-writing-style`、`code-review-and-quality`）与 `orca skills install`（`orchestration`、`orca-cli`）安装后搬到 `~/.gemini/config/skills/`，见 `../AGENTS.md` §5.1。
- `~/.gemini/antigravity-cli/`：二进制与运行时（日志、brain、内置 skill）。

## agy 升级后要重跑

- **清空内置 skill**：`~/.gemini/antigravity-cli/builtin/skills/` 整个目录清空（`agy-customizations`、`antigravity_guide` 也删），`/skills` 只剩 `~/.gemini/config/skills/` 里自选的 5 个。自动更新升级后会重新解出全部，届时手动跑一次 `agy-prune-builtin` 即可（脚本在仓库 `home/.local/bin/`，符号链接到 `~/.local/bin/`）——本机没有定时清理任务。
- **自动更新保持开启**：不要再设 `AGY_CLI_DISABLE_AUTO_UPDATE`；升级本身不需要人工介入。
- 依据见 `../docs/agy-surface.md` §10；`lean` 与默认 agent 的差异见同文件。

## 额度观测脚本

`home/.local/bin/` 里三个脚本手动调用，不入 PATH 依赖、没有定时任务：

| 脚本 | 作用 |
|---|---|
| `agy-prune-builtin` | 清空 `~/.gemini/antigravity-cli/builtin/skills/`（升级会重新解出全部，升级后跑一次） |
| `agy-usage-sample` | 连读 5 次 `/usage`，记录周额度与 5h 桶的 min/max 到 `~/.local/state/agy-usage/usage.csv` |
| `agy-usage-report` | 把采样与 `brain/*/transcript*.jsonl` 的每步 token 对齐，按区间/按天输出 Δ周额度、Δ5h/4、API 等值成本与 `pp/$`；费率按 Gemini 4 Neon 列表价估算，只用于横向比较 |

记 min/max 是因为服务端会返回两个相差约 0.93pp（周额度）或 0.6–0.7pp（5h 桶）的副本读数，且两副本会独立漂移；单次读数无法判断真实剩余。判读规则：只有 `Δ周额度` 与 `5h/4` 相差 <30% 时该区间读数才可信。

## 与 pi 侧的关系

两侧共用 `~/.agents/skills`（skills）与 `~/ws/*/AGENTS.md`（项目约定），其余各管各的：
`~/.pi/agent/` 是 pi 的扩展、模型、子代理与压缩记忆，不往 agy 搬；agy 侧也不接 pi 的自建端点。
分工与派发流程见仓库根 `AGENTS.md`（本机留档）。
