# agy（Antigravity CLI）侧配置

`home/.gemini/` 镜像 `~/.gemini/`，是本仓库的**可选旁支**——与 `home/.pi/agent/` 同仓维护，但规则包含部分本机环境偏好（如工作区目录、WSL2 Docker 网络约定）。不使用 agy 的读者可以直接忽略或整目录删除。

## 文件与落位

| 仓库路径 | 落位路径 | 说明 |
|---|---|---|
| [`home/.gemini/GEMINI.md`](../home/.gemini/GEMINI.md) | `~/.gemini/GEMINI.md` | 全局规则唯一实体。其余三个候选路径（`~/.gemini/AGENTS.md`、`~/.gemini/config/{AGENTS,GEMINI}.md`）不要同时放文件——agy 按解析路径去重，放两份会被重复注入。 |
| [`home/.gemini/config/config.json`](../home/.gemini/config/config.json) | `~/.gemini/config/config.json` | 禁用内置 `swarm` 插件。 |
| ——（不入库） | `~/.gemini/config/skills/` | agy 专属 skills（本机 5 个：两个文风、`code-review-and-quality`、`orca-cli`、`orchestration`），由 `orca skills install --agent antigravity` 或 `npx skills add` 装好后手动搬进来。第三方文本不随仓库分发，因此下面的 `cp` 不覆盖此目录；`~/.agents/skills/` 本机留空，免得 pi 也看到这些 description。 |

**不保留自定义 agent**：Google 订阅下使用自定义 agent 按 4× 倍率计费，原先的 `lean`（仅 frontmatter + 工具白名单，不再入仓）已连同 `~/.gemini/config/agents/` 一并删除；收窄工具面改由 `GEMINI.md` 的「工具边界」规则承担（实测默认 agent 下能压住子代理与 workflow 调用）。

## 部署

```bash
mkdir -p ~/.gemini/config
cp home/.gemini/GEMINI.md ~/.gemini/GEMINI.md
cp -r home/.gemini/config/. ~/.gemini/config/   # 只覆盖 config.json，不含 skills/
```

若希望后续修改仓库规则即时生效，可将 `GEMINI.md` 改为符号链接（代价：仓库移动或删除后会静默断链）：

```bash
ln -sfn "$PWD/home/.gemini/GEMINI.md" ~/.gemini/GEMINI.md
```

## 与 pi 侧的边界

- **共用部分**：各项目根目录的 `AGENTS.md`。`~/.agents/skills/` 是 pi 等多 harness 读的通用 skills 目录，agy 也认，但本机按下方分家留空。
- **skills 分家**：agy 专属 skill 放 `~/.gemini/config/skills/`（上表最后一行），pi 侧只读 `~/.agents/skills/`，两边互不污染。
- **各自独立**：`~/.pi/agent/` 里的扩展、模型覆盖、子代理与观测记忆不往 agy 搬；agy 侧也不接 pi 的自建端点。
- **不入库的运行时文件**：`~/.gemini/antigravity-cli/`（二进制与运行状态）、`~/.gemini/config/mcp_config.json`，以及由 Orca 客户端自动投放维护的 `~/.gemini/config/hooks.json`。
