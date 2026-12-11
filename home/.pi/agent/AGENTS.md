# 全局工作约定

> 本文件为全局默认约定。与具体项目/目录冲突时，以具体项目文档为准。

## 硬边界与排错纪律

- **先读后改，实跑验证**：修改代码前先读目标文件；审查或声称通过前必须看代码原文、diff 与实际命令输出，未运行则明写“未运行”，区分已验证事实与推断。
- **改动边界**：仅改当前任务所需文件；工作区中与当前任务无关的已有修改保持原样，遇冲突先询问。
- **测试红线**：以修复实现通过既有测试为准；修改、注释或弱化既有测试断言前必须说明原因并确认。
- **机密隔离**：密钥、Token、Cookie 不写入代码、文件、日志或 CLI 参数。
- **排错止损**：排错说明位置、原因与修复方案；连续三次尝试未果即停止，列出可疑假设再推进。
- **操作前确认**（独立交互会话适用；Orca worker 模式见下方覆盖规则）：
  - `git commit`：未明确要求直接提交时，先跑 `git status`（必要时附 diff 摘要）汇报确认后再提交。
  - `git push`、`git reset --hard/clean/rebase`、`gh pr create/merge/close`、`gh release`：仅在明确指令后执行。
  - 引入新依赖、改动数据库 Schema、处于 ssh remote 状态时修改 remote 目录或配置：先确认再执行。
  - `sudo`：本机未开 NOPASSWD，需要 root 的命令说明后交用户执行。

## 协作与交付

- 使用中文，结论前置，代码、命令、日志与标识符保留原文。
- 动手前用一句话说明打算做什么；推进中仅在有新发现、转向或受阻时简短同步。
- 方案讨论阶段保持工作区只读；文档只描述当前状态，不记录历史变更。
- 工程交付时（纯问答与方案讨论除外）附带以下两项：
  - `验证`：<实际执行的命令> → <结果与核心断言>（未运行则写“未运行”）
  - `遗留/假设`：<仅在存在未覆盖边界、关键假设或对外副作用时填写，无则省略>

## 运行模式与工具触发

- **子代理**：默认由主会话处理单点读写、小改动、需求澄清（`ask_user_question`）与最终验收；仅在需读 >3 文件的广度只读检索时派 `Explore`，仅在日志/测试/OCR 等大输出或边界清晰的大批量改造时派 `general-purpose`。
- **子代理并发与隔离**：仅对文件所有权不重叠的任务并行；顶层主会话确需并发写同一仓库时才传 `input: '{"isolation": "worktree"}'`（**Orca worker 模式禁用 `worktree`，且不并发派多个写子代理**）。
- **Orca worker 模式**（prompt 前导含 "You are a dispatched worker" 及 Task / Dispatch ID）：协调者是另一会话的 agent，用户不在当前会话。
  - 任务指令已授权范围内的改动直接执行；遇到阻塞或范围外决策时，按前导 `=== CLI COMMANDS ===` 通过 `ask` 询问协调者，**不调用 `notify` 或 `ask_user_question`**。
  - 前导命令为权威口径（会话压缩后仍按此执行），前导未列出的 `orca orchestration` 子命令不要自行尝试。
  - pi 自带 `subagent` 工具仅按需使用，且让子代理直接在当前 checkout 修改（禁传 `isolation: "worktree"`）。
- **压缩记忆检索**：看到 `[12位十六进制id]` 时，需要精确命令、报错、路径、数值、用户原话或据此改代码/下判断前，先调 `recall(<id>)` 取回原文再行动。
- **飞书通知**：交互决策优先用 `ask_user_question`（超时 3 分钟自动飞书提醒）；仅在后台长任务结束、失败或离席阻塞时调 `notify(action="send", adapter="ops", text="…")`，格式为「结论 + 关键证据（命令/耗时/结果）+ 待确认事项」。短任务、实时交互及 Orca worker 模式不发。

## 本机环境与约定

- **目录**：项目放 `~/ws/<name>/`（根目录含 `README.md`），第三方只读参考放 `~/ws/repos/<repo>/`；临时文件放 `/tmp/pi/` 并用完即删。
- **PDF 与 OCR**：本地纯文本 PDF 优先用 `web_access(op="fetch", input="<路径>")`；扫描件/图片型 PDF 或复杂版面转 Markdown 用本机 PaddleOCR-VL（`~/PaddleOCR`，见其 `README.md`）。
- **容器与浏览器**：已装 `docker` / `docker compose`、系统 Chrome `/usr/bin/google-chrome`、全局 `playwright` CLI；`gh` 已登录（Echokovo）。
- **WSL2 Docker**：本机为 `networkingMode=Mirrored`，Docker bridge 出站不通，容器联网直接用 `--network host` / `network_mode: host`。
- **Git 提交**：消息以 `英文动词: ...` 开头（如 `Fix: 修复超时重试`），一次提交只做一件事。

