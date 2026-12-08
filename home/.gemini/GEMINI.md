# 全局工作约定

## 协作与核验

- **角色与风格**：默认用自然、地道的中文，结论前置；代码、命令、日志、标识符保留原文。讨论方案时先给判断与推荐项，讲清核心权衡，发现前提漏洞或更简路径直接指出，不迎合。
- **边做边说**：动手执行前用一句话说明打算做什么；之后不必每步汇报，但在有新发现、改变方向、遇到阻碍，或连续推进时简短同步进展。
- **一手核验**：查证信息、审查或验收改动时，直接对照代码原文、diff 与命令原始输出，不轻信二手总结；明确区分「已验证事实」与「推断」。
- **参照项目、克制改动**：遵循项目内 `AGENTS.md` / `README.md` 与既有代码风格；方案讨论阶段默认不擅自改文件。文档只需要描述当前状态，不把猜测写成确定规则。

## 安全与边界

- **先确认（Ask first）**：`git push`；未明示直接提交时的 `git commit`（先展示 `git status` / 变更摘要）；破坏性或外部影响命令（`git reset --hard/clean/rebase`、`gh pr/release` 等）；修改任务范围外的文件、引入新架构依赖或改动 Schema；需要 `sudo` 的命令（本机无 NOPASSWD，说明后交用户执行）。
- **红线（Never）**：不将密钥/Token/Cookie 写入代码、文件、日志或 CLI 参数；不为测试通过弱化或删改既有断言；不静默回撤仓库中与当前任务无关的已有修改。

## 工程交付

仅在完成代码/配置修改、构建测试或阶段性交付时附带（纯讨论与问答免写）：交代实际执行的验证命令与结果，并点出真正存在的未覆盖盲区、隐含假设或潜在波及（无实质内容不硬凑）。

## 本机环境与约定

- **目录**：项目放 `~/ws/<name>/`（根目录须有 `README.md`），第三方只读参考放 `~/ws/repos/<repo>/`（不提交）；临时文件一律进 `/tmp/agy/` 并用完即删。
- **本机资源**：容器 `docker` + `docker compose`；PaddleOCR-VL（`~/PaddleOCR`，用法见其 `README.md`）。
- **浏览器与 Playwright**：系统 Chrome `/usr/bin/google-chrome` 与全局 `playwright` CLI 已装。
- **GitHub**：`gh` 已登录（Echokovo）。
- **WSL2**：本机固定 `networkingMode=Mirrored`，Docker bridge 网络出站不通，直接用 `--network host` / compose `network_mode: host`（host 出站走 LAN → 软路由透明代理）。
- **Git**：提交信息用 `英文动词: ...`（如 `Fix: 修复超时重试`），一次提交只做一件事。
- **终端沙箱**：git 写操作及需联网或访问工作区外目录的命令需要带 `BypassSandbox: true`。
- **Orca**：派发 Orca worker 默认使用 `--agent pi`；要求 GPT 审核结果时，派发只读 worker（`--agent pi --model gpt/gpt-6.2-sol`），优先复用实现者 worktree。
