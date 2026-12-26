# Orca 侧部署（含无头服务端 + Web 瘦客户端实践）

> ← 返回主文档：[README.md](../README.md#5-orca多会话运行时与调度)

## 部署形态选择

Orca 并非只能按无头服务端运行，请按自己的实际环境选择其一：

| 形态 | 适用人群 | 接入方式 |
|---|---|---|
| **官方桌面端（推荐单机用户）** | **全套 Windows 原生 / macOS / 桌面 Linux** | 直接从 [Orca Releases](https://github.com/stablyai/orca/releases) 安装官方桌面客户端即可开箱使用（含原生通知、打开本地编辑器、内置浏览器等能力），**无需阅读下文无头服务端部署章节**（下节可选的 [Bots](#bots可选定时值守与消息入口) 桌面端同样适用） |
| **无头服务端 + Web 瘦客户端（作者方案）** | **WSL2 + Windows 宿主机**、远程 Linux 服务器，或希望多端轻量访问且不装 Electron 桌面端 | 按下文在 Linux / WSL2 部署 `orca-server` 并通过浏览器接入 |

> 若仅需单机终端多开 pane、不需要跨 agent 调度，直接使用 tmux / Zellij 即可，不必部署 Orca。

## Bots（可选）：定时值守与消息入口

bot 是 Orca 内的常驻 agent 身份：每个 bot 有自己的工作目录（`SOUL.md` 人格、`MEMORY.md` 记忆、`skills/` 技能）、绑定一个具体 agent（如 `pi`、`antigravity`），可被三类入口唤醒（命令示例用 Linux 服务端 CLI 名 `orca-ide`，桌面端为 `orca`）：

| 入口 | 配置方式 | 典型场景 |
|---|---|---|
| 定时自动化 | `orca-ide automations create --bot <name> --trigger <cron> --results-to ...` | 周期巡检、每周上下文采集 |
| 编排派发 | `orca-ide orchestration send --to bot:<name> --type handoff` 或 `--type question` | agy / pi 主会话把任务交给 bot 或向它提问 |
| 聊天消息 | 飞书 / Lark、Slack 等连接器 | 私聊或群内 @bot 直接派活 |

bot 被唤醒后用 `orca-ide bot reply` 在唤醒它的会话里回帖（支持文本、文件附件、按钮与交互卡片）；常用管理命令还有 `bot list`、`bot create`、`bot set`、`bot chats` 等。

**作者本机两个脱敏示例**（bot 工作目录与全部状态数据属本机私有，不随仓库分发）：

- **定时总结**（绑定 `antigravity`）：每周五下午由自动化只读采集多个研究仓库的本周提交事实，打包投递到主会话；主人确认后由主会话定稿周报、导出 Word 并本地提交。
- **微信文件助手**（绑定 `pi`）：作为文件中转入口，接收手机侧微信账号转发到本机的文件，再按指令整理或投递。

---

以下章节记录作者在 **WSL2 服务端 + Windows 浏览器** 下的无头部署实践；服务端命令基于 Linux（WSL2 与原生 Linux 通用），客户端使用任意 Chromium 内核浏览器的 Web 客户端。在工作流中的角色与拓扑见主文档 §5。

## 环境假设（仅无头服务端方案）

- 命令以 bash / Linux 为例；全套 Windows 原生或 macOS 单机用户建议直接使用上表中的官方桌面端。
- 纯 Linux 或 macOS 若采用本地服务端 + 浏览器模式，无需 WSL 与 Windows 专属步骤：直接用本机浏览器打开 `http://127.0.0.1:6768/web-index.html`，跳过 `.wslconfig` mirrored 与本文 Windows 客户端示例；macOS 无 systemd 时可改用 `launchd`、`tmux` 或前台启动。
- `.deb` 提取 Web bundle 的步骤仅适用于 Debian/Ubuntu 系；其他发行版或平台按 Orca 发布包结构取同版本 `out/renderer`。
- 手机或其他机器经 Tailscale 接入为可选项，不做远程访问可跳过。

## 服务端安装与 Web bundle 落位

> 前提（仅 WSL2 + Windows 场景）：Windows 侧访问 `127.0.0.1:6768` 依赖 `.wslconfig` 中的 `[wsl2] networkingMode=Mirrored`（Windows 11 22H2+，**非默认值**，NAT 模式下无法直接连通）；原生 Linux / macOS 直接使用回环地址即可。

服务端使用 **server 专用 tar 包**（不含 Electron，无需补装 X/GTK 依赖）。Linux 上 CLI 名称为 **`orca-ide`**（`orca` 让给了 GNOME 读屏）：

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
dpkg-deb -x orca-ide_${V}_amd64.deb /tmp/orca-deb
rm -rf ~/.local/share/orca-server/out/renderer
cp -a /tmp/orca-deb/opt/Orca/resources/app.asar.unpacked/out/renderer \
      ~/.local/share/orca-server/out/renderer
rm -rf /tmp/orca-deb
```

## 服务固化与配对

```bash
# 固化成 user unit（--port/--bind 写进 ExecStart，并 enabled）
orca-ide serve service install --port 6768 --bind 0.0.0.0
orca-ide serve service status

# 验证：进程参数里应出现 --web-client-root，入口返回 200
ps -eo args | grep orcad-server.js | grep -v grep
curl -sI http://127.0.0.1:6768/web-index.html | head -n 1

# 取一条 Web 客户端配对链接（不重启服务，已连客户端不受影响；未装 jq 可去掉管道直接看 JSON 输出）
orca-ide pair --address 127.0.0.1 --json | jq -r .result.webClientUrl
```

`webClientUrl` 形如 `http://127.0.0.1:6768/web-index.html#<offer>`。首次用它打开页面即完成配对，凭据落在浏览器 profile 的 localStorage，之后直接用不带 `#` 的固定地址即可。

## 浏览器客户端（Windows 示例）

任意 Chromium 内核浏览器均可，Linux / macOS 直接用本机浏览器打开地址固定为 `http://127.0.0.1:6768/web-index.html` 的页面即可。Windows 上最省事的是用系统 Chrome / Edge 的**日常 profile 开普通标签页**。代价是与日常浏览数据共用同一个 profile：清「Cookie 及其他网站数据」会把配对凭据一起带走，需要重新配对，`Ctrl+W`/`Ctrl+T` 也可能被浏览器自身接管。

若希望页面更像独立应用，可另开一个独立 profile 并以 `--app=` 启动（隐藏地址栏与标签页，同时把配对凭据与日常浏览隔离开）：

```bat
"C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --user-data-dir="%LOCALAPPDATA%\OrcaWebProfile" ^
  --app="http://127.0.0.1:6768/web-index.html" ^
  --start-maximized
```

Edge 把 `chrome.exe` 换成 `msedge.exe`、路径改成 Edge 的安装目录即可。命令可保存为快捷方式或 `.cmd`；如需开机自启，在计划任务中配置「登录时触发 + 延迟 30 秒」执行同一命令。

## 使用要点与已知限制

- **绑定地址与配对地址是两件事**：`--bind` 决定服务端监听范围（需手机或其他机器接入时设为 `0.0.0.0`）；配对链接中的目标 host 由 `orca-ide pair --address <host>` 决定，手机端另加 `--mobile`。
- **跨机访问卡在 Secure Context，而不是网络**：renderer 只在 `window.isSecureContext` 为真时签发 E2EE 设备密钥（Ed25519），即 `https` 或回环地址；`http://<tailnet-ip>:6768` 这类明文源会退回旧版 token 或只存「可复用配对码」，页面挂安全提示，**不是**硬拒绝。远程访问可用 `tailscale serve --bg --https=443 http://127.0.0.1:6768` 反代到回环（首次需在 Tailscale 管理台 DNS 页启用 HTTPS Certificates，否则 `tailscale cert` 报 `does not support getting TLS certs`），再以 `orca-ide pair --address <host>.ts.net` 取配对链接、远程端用 `https://<host>.ts.net` 打开，即可拿到设备密钥；也可用 SSH 端口转发映射到本机回环。

- **没有桌面端能力**：无系统原生通知与提示音（可由手机端 Orca 或 pi 的飞书通知补足）、无法从界面唤起本地编辑器或资源管理器、无内置浏览器面板。
- **agent 状态由服务端托管**：`orcad` 会向 `~/.pi/agent/extensions/` 投放三个 `@orca-managed-pi-extension` 文件（`orca-agent-status.ts`、`orca-prefill.ts`、`orca-titlebar-spinner.ts`），随服务端版本自动更新，无需手动安装也不要提交进仓库。
- **Pi 模型 ID 必须带 provider 前缀**：`orca agent launch --agent pi --model` 要求 `provider/id`（如 `deepseek/deepseek-flash`）；传入裸模型 ID 会失败并返回 `Agent pi needs a provider/id model, such as anthropic/claude-sonnet-4-5; got <id>`。
