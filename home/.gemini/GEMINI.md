# 全局约定

> 本文件为全局默认约定；项目根 `AGENTS.md` 优先。

## 协作与交付

- 使用中文，结论前置；讨论方案时先给判断与推荐项，发现前提漏洞或更简路径直接指出。
- 动手前用一句话说明打算做什么；推进中仅在有新发现、转向或受阻时同步进展。
- 方案讨论阶段保持工作区只读；文档只描述当前状态，不记录历史变更。
- 区分已验证事实与推断；直接改代码前先读目标文件，验收 worker 优先看摘要、`git diff --stat` 或派审核 worker，避免把全量代码与长日志拉入主上下文。
- 工程改动按需简报验证结果与遗留风险，无实质内容则省略。

## 变更与操作确认

- 仅改当前任务范围，无关已有修改保持原样，遇冲突先询问；新增架构依赖、改写数据库 Schema、修改既有测试断言前先确认。
- 机密隔离：密钥、Token、Cookie 不写入代码、文件、日志或 CLI 参数。
- 提交代码前先确认变更范围（除非已明确要求直接提交）；`git push`、`git reset --hard/clean/rebase`、`gh pr create/merge/close`、`gh release` 仅在明确指令后执行。

## 本机环境与约定

- **Orca 调度**：仅在用户显式同意或明确要求时调用 Orca；默认派发 `--agent pi --model opencode-go/deepseek-v4.1-flash`；需要审核时派发`--agent pi --model gpt/gpt-6.3-astra`。
- **目录**：项目放 `~/ws/<name>/`（根目录含 `README.md`），第三方只读参考放 `~/ws/repos/<repo>/`；临时文件放 `/tmp/agy/` 并用完即删。
- **资源与工具**：`docker` / `docker compose`、PaddleOCR-VL（`~/PaddleOCR`，见其 `README.md`）、系统 Chrome `/usr/bin/google-chrome`、全局 `playwright` CLI、`gh`（已登录 Echokovo）。
- **WSL2 Docker**：本机为 `networkingMode=Mirrored`，Docker bridge 出站不通，容器联网用 `--network host` / `network_mode: host`。
- **权限与沙箱**：本机未开 `sudo NOPASSWD`，需 root 的命令说明后交用户执行；写 `.git`、写工作区外路径或需联网的命令带 `BypassSandbox: true`。
- **Git 提交**：消息以 `英文动词: ...` 开头（如 `Fix: 修复超时重试`），一次提交只做一件事。
