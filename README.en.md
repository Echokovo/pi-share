# pi-share: AI Coding Workflow Config for Orca + agy + pi

[简体中文](README.md) | **English**

The author's daily-driver AI coding workflow configuration: **Orca** acts as the multi-session runtime and orchestration layer, **agy** (Antigravity CLI) handles design planning and task dispatch, and **pi** handles execution — both directly for smaller daily tasks and as a dispatched Orca worker. Contains no private endpoints or secrets; **the pi config works out of the box with design trade-offs documented alongside every choice**, while agy and Orca are optional add-ons.

The pi config targets **Pi 1.10.0** (all listed settings work on 1.6.1+).

> 🧭 **Contents**: [1. Workflow overview](#1-workflow-overview) · [2. Quick start](#2-quick-start) · [3. pi](#3-pi-execution--daily-tasks) · [4. agy](#4-agy-planning--orchestration) · [5. Orca](#5-orca-multi-session-runtime--orchestration) · [6. Shared layer](#6-shared-layer-skills--rules) · [Repository layout](#repository-layout)
>
> The extension stack, subagents, memory scheduling, and budget rules are **general and reusable**. A few machine-specific entries in the author's live rule files are listed in [Post-install checklist](#post-install-checklist) so you can trim them cleanly.
>
> **Language note**: Deep-dive component guides under `docs/` are currently in Chinese.

---

## 1. Workflow overview

| Component | Role | How it runs | Repo config | Deep dive (ZH) |
|---|---|---|---|---|
| **Orca** | Runtime & orchestration layer | Official desktop app on single machines, or a Linux/WSL headless server + browser client; handles persistent tabs, worktrees, dispatch, and ask/reply | Installed separately | [§5](#5-orca-multi-session-runtime--orchestration) · [`docs/orca.md`](docs/orca.md) |
| **agy** | Planner + orchestrator | Discusses design, splits tasks, dispatches pi workers via Orca, and reviews results | `home/.gemini/` | [§4](#4-agy-planning--orchestration) · [`docs/agy.md`](docs/agy.md) |
| **pi** | Executor | Direct chat for smaller tasks, or dispatched Orca worker executing tasks from agy | `home/.pi/agent/` | [§3](#3-pi-execution--daily-tasks) · [`docs/pi.md`](docs/pi.md) |

![pi-share workflow: Orca runtime, agy planning and orchestration, pi execution](docs/assets/workflow-en.svg)

**Each component works independently**: pi can be deployed standalone; agy and pi rules do not depend on each other; Orca is only needed for persistent multi-session management and cross-agent orchestration (tmux / Zellij is enough if you only want terminal panes).

### Cross-platform compatibility

| Component | Linux / WSL2 | macOS | Native Windows | Notes |
|---|---|---|---|---|
| **pi** | ✅ Ready | ✅ Ready | ✅ Ready | `home/.pi/agent/` maps to `%USERPROFILE%\.pi\agent\`; `Explore.md` read-only command examples assume POSIX tools (adjust on Windows if not using Git Bash) |
| **agy** | ✅ Ready | ✅ Ready | ✅ Ready | `home/.gemini/` maps to `%USERPROFILE%\.gemini\`; `agy-fast` and `agy-powerline` are Node.js-based |
| **Orca (Desktop app)** | ✅ Official app | ✅ Official app | ✅ Official app | **Recommended for native Windows, macOS, and desktop Linux** — no headless setup required |
| **Orca (Headless server + Web)** | ✅ Native | ⚠️ Prefer Desktop app | ⚠️ Server needs Linux/WSL; browser runs on Windows | Only WSL2 + Windows accessing `127.0.0.1` needs `networkingMode=Mirrored` in `.wslconfig` |

---

## 2. Quick start

The steps below deploy **pi** (the execution layer, usable standalone). To add agy and Orca, see [Step 4](#step-4-add-agy-and-orca-optional).

> 🌐 **Environment note**: commands below default to bash (Linux / WSL2 / macOS), with collapsible **native Windows (PowerShell)** equivalents in Steps 2 and 3. The JSON / Markdown files under `home/` are cross-platform; `AGENTS.md` and `GEMINI.md` are the author's live rule files and include a few WSL2 / machine-specific notes listed in [Post-install checklist](#post-install-checklist).

<details>
<summary>💡 <strong>Let an agent install it for you</strong> — click to copy a one-shot setup prompt (for pi / agy / OpenCode / Claude Code)</summary>

```text
Read https://github.com/Echokovo/pi-share/blob/main/README.en.md first (and read docs/agy.md or docs/orca.md only if I select those components), then help me plan and deploy a suitable workflow configuration.

Follow these three steps strictly:
1. Read-only environment probe (do not modify files or install anything yet):
   - Detect the OS (Linux / WSL2 / macOS / native Windows), shell, terminal, installed tools/versions (`pi`, `agy`, `orca`/`orca-ide`, `git`, `npm`, `node`, `docker`, `gh`, etc.), and existing config directories (`~/.pi/agent`, `~/.gemini`).
2. Recommend a setup and ask what to install (wait for my confirmation before making changes):
   - Summarize the probed environment and your tailored recommendation (e.g., recommend the official Orca desktop app for native Windows/macOS/desktop Linux, and headless server only for WSL2 or remote Linux), then ask whether I want the full stack (`Orca + agy + pi`) or a subset (e.g., `pi` only, or `pi + agy`).
3. Deploy and verify only what I confirm:
   - Touch only the components I choose; if target config directories already contain files, back them up and show a diff before overwriting.
   - If `pi` is selected: verify `pi --version` >= 1.10.0, install only the 13 packages listed in `home/.pi/agent/settings.json`, and run the three-step self-check at the end of Step 3.
   - If `agy` is selected: deploy `home/.gemini/` per `docs/agy.md`, remind me that `agy-fast` and third-party skills are installed separately, and review the author-specific entries in `GEMINI.md` (including private model IDs).
   - If `Orca` is selected: guide me through either the official desktop app or `docs/orca.md` headless setup based on the environment, without silently editing system-level configs (such as `.wslconfig`).
   - Hard boundaries: pause and ask about any author machine-specific rules (`~/ws`, `/tmp/*`, `sudo`, `gh`/`docker`, PaddleOCR, Chrome/Playwright, WSL2 mirrored networking), API keys (`DEEPSEEK_API_KEY`, `EXA_API_KEY`), model selection, Feishu `recipient`, or any ambiguity; remove or adapt inapplicable preferences without installing unrequested tools; write keys only to my shell profile or Windows user environment variables (never into the repo); do not run `git commit` or `git push`.
```

</details>

### Step 1: Prepare dependencies & extension list

Verify **Pi ≥ 1.10.0** (`pi --version`) along with `git` and `npm`. No per-package `pi install` is needed: all 13 packages are already listed under `packages` in `home/.pi/agent/settings.json`, and the first `pi` launch after Step 2 installs missing ones automatically (network required; failures appear as startup warnings and are skipped — restart to retry or run the suggested `pi install <source>`).

Four companion extensions maintained by the author each have dedicated docs and previews:

| Repository | Purpose |
|---|---|
| [pi-ssh-tools](https://github.com/Echokovo/pi-ssh-tools/blob/main/README.en.md) | Explicit `/ssh` remote toolset (`ssh_read`, `ssh_write`, `ssh_edit`, `ssh_bash`) without replacing local tools |
| [pi-ask-channel-reminder](https://github.com/Echokovo/pi-ask-channel-reminder/blob/master/README.en.md) | Push IM reminders via `pi-channels` when `ask_user_question` stays unanswered |
| [pi-update-summary](https://github.com/Echokovo/pi-update-summary/blob/main/README.en.md) | Fetch and summarize changelogs for pending Pi package updates on demand |
| [pi-hide-hf](https://github.com/Echokovo/pi-hide-hf/blob/main/README.en.md) | Hide HuggingFace models from `/model` and disable remote catalog fetches when `HF_TOKEN` is set |

### Step 2: Copy configuration files

Clone this repository and sync `home/.pi/agent/` into `~/.pi/agent/` (back up and diff first if you already have a setup):

```bash
git clone https://github.com/Echokovo/pi-share.git && cd pi-share
mkdir -p ~/.pi/agent
# Note: overwrites the existing settings.json (packages list, TUI appearance, plugin params; no main-session model fields such as defaultProvider/defaultModel); back up or merge selectively if upgrading
cp -r home/.pi/agent/. ~/.pi/agent/
```

<details>
<summary>🪟 <strong>Native Windows (PowerShell) equivalent</strong></summary>

On Windows, `~/.pi/agent/` corresponds to `%USERPROFILE%\.pi\agent\` (`$HOME\.pi\agent\` in PowerShell):

```powershell
git clone https://github.com/Echokovo/pi-share.git
Set-Location pi-share
New-Item -ItemType Directory -Force "$HOME\.pi\agent" | Out-Null
# Note: overwrites existing settings.json; back up or merge selectively if upgrading
Copy-Item -Recurse -Force home\.pi\agent\* "$HOME\.pi\agent\"
```

> Creating symlinks on Windows requires Administrator privileges unless Developer Mode is enabled; copying is recommended.

</details>

> 💡 **Optional symlink (Linux / macOS / WSL2)**: symlink `AGENTS.md` if you want repo edits to take effect immediately (trade-off: moving or deleting the repo breaks the link silently):
>
> ```bash
> ln -sfn "$PWD/home/.pi/agent/AGENTS.md" ~/.pi/agent/AGENTS.md
> ```

#### Post-install checklist

Review these two groups after copying:

**1. Required functional checks**
- **`settings.json` → `pi-channels` / `pi-ask-reminder`**: replace `recipient` with your own chat ID and configure adapter credentials per `@amaster.ai/pi-channels` docs. **If you do not need notifications yet, disable timeout reminders explicitly** — because `settings.json` omits the enabled-by-default `pi-ask-reminder` block, add `"pi-ask-reminder": { "enabled": false }` at the top level so placeholder routes do not error on timeout.
- **`web-search.json`**: `allowRemoteHostedProviders: true` sends target URLs to Jina's hosted reader; set it to `false` for private/intranet URLs, and remove `exaApiKey` if you do not use Exa.

**2. Author machine-specific rules & preferences (trim freely)**

> [`home/.pi/agent/AGENTS.md`](home/.pi/agent/AGENTS.md) is the author's live rule file and contains items specific to the author's WSL2 setup. **On native Windows, macOS, plain Linux, or machines without those tools, delete or replace the inapplicable bullets.**

- **`home/.pi/agent/AGENTS.md`**:
  - `~/ws` and `/tmp/pi/` directory conventions (Windows has no `/tmp/` convention);
  - `gh` (logged in as `Echokovo`), `docker` / `docker compose`, PaddleOCR-VL (`~/PaddleOCR`), system Chrome `/usr/bin/google-chrome`, and global Playwright CLI;
  - **WSL2 Docker `networkingMode=Mirrored` note** (forces `--network host`; **remove this on plain Linux, macOS, or Windows Docker Desktop** so Docker networking is not broken);
  - `sudo` without `NOPASSWD` note (not applicable on native Windows);
  - Feishu notification format and Orca worker rules (active only when launched as a supervised Orca worker; delete the section if you do not use Orca).
- **`home/.pi/agent/settings.json`**: aesthetic and ergonomics choices (`theme`, `defaultThinkingLevel`, `tokenSpeed`, and `terminal.images` — already set to cross-platform `"auto"`, switch to `"kitty"` if your terminal uses the Kitty graphics protocol).

### Step 3: Configure models & environment variables

The repo's `settings.json` omits `defaultProvider` and `defaultModel`; if this is a fresh `pi` setup, configure your main-session provider via `/login` or the corresponding provider API key after launching `pi`.

Background compaction, subagents, and summaries default to DeepSeek Flash; Exa web search requires its own API key (on Linux / macOS / WSL2, add to `~/.bashrc` or `~/.zshrc`):

```bash
export DEEPSEEK_API_KEY="your-deepseek-key"
export EXA_API_KEY="your-exa-key"  # omit and remove exaApiKey from web-search.json if unused
```

<details>
<summary>🪟 <strong>Native Windows (PowerShell) persistent environment variables</strong></summary>

```powershell
[Environment]::SetEnvironmentVariable("DEEPSEEK_API_KEY", "your-deepseek-key", "User")
[Environment]::SetEnvironmentVariable("EXA_API_KEY", "your-exa-key", "User") # skip if unused
```

Open a new terminal for user variables to take effect (or set `$env:DEEPSEEK_API_KEY = "your-deepseek-key"` in the current session).

</details>

Quick self-check:
1. **Validate JSON syntax** (uses Node.js already required by `npm`, works on every OS; on Linux/macOS `jq empty ~/.pi/agent/*.json` also works):
   ```bash
   node -e 'const fs=require("fs"),os=require("os"),p=require("path"),d=p.join(os.homedir(),".pi","agent");for(const f of fs.readdirSync(d).filter(x=>x.endsWith(".json")))JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log("JSON OK")'
   ```
2. Start `pi` (missing extensions install automatically on first launch) or run `/reload`, and confirm all extensions load.
3. Verify the Flash model appears in `/model` (and in `enabledModels` if configured) and check the window with `/session`. To apply the 500k context cap, configure `models.json` per [`docs/pi.md`](docs/pi.md#上下文预算声明窗口砍半).

### Step 4: Add agy and Orca (optional)

- **agy**: deploy `home/.gemini/`, install `agy-fast` and desired skills per [`docs/agy.md`](docs/agy.md).
- **Orca**: install the official Orca desktop app (recommended on single machines) or deploy the headless server + Web thin client per [`docs/orca.md`](docs/orca.md); pi needs no extra config since `AGENTS.md` already defines worker mode.
- **Skills**: see [§6.1](#61-skills).

---

## 3. pi: execution & daily tasks

pi has two entry points in the workflow: **direct chat** for smaller daily tasks (focused edits, debugging, lookups), and **Orca worker mode** executing tasks dispatched by agy (see [§5](#5-orca-multi-session-runtime--orchestration)).

Three core goals drive the pi setup:
1. **Low-noise terminal view**: collapse tool calls (`@luan.sh/pi-collapse-transcript` + two bundled helper extensions) and reasoning blocks (`hideThinkingBlock: true`, `treeFilterMode: "no-tools"`) so scrollback stays focused on conversation and results.
2. **Three-tier budget routing**: keep flagship models on the main thread while pinning observational memory (`settings.json`), subagents (`agents/*.md`), and web summaries (`web-search.json`) to `deepseek/deepseek-flash` with thinking off.
3. **Long-session accuracy**: cap declared `contextWindow` at 500k in local `~/.pi/agent/models.json` (not committed) with `compactAfterTokensRatio: 0.4`, keeping sessions inside a sharp 0–200k working window instead of degrading in the middle.

![pi-share architecture: three-tier model routing and 500k context window cap](docs/assets/architecture-en.svg)

Full config breakdown (all 13 packages, cheap-model routing table, `models.json` 500k example, `settings.json` flags, subagent governance via `@ssk_dev/pi-subagents-lean`, and global rules summary) is documented in [`docs/pi.md`](docs/pi.md).

---

## 4. agy: planning & orchestration

agy handles **design discussions and task orchestration**: refine the plan, split tasks, dispatch pi workers through Orca, and review results. Config lives in `home/.gemini/` (synced to `~/.gemini/`); see [`docs/agy.md`](docs/agy.md) for deployment details and the full machine-specific checklist.

- **Global rules (`GEMINI.md`)**: shares hard safety and confirmation boundaries with pi's `AGENTS.md` while staying lighter to curb context growth (on-demand delivery summaries; review workers via summaries/`diff --stat` or a reviewer worker); adds design-discussion conventions and explicit-consent Orca dispatch defaulting to `--agent pi` (note: the `--model` values in the author's live `GEMINI.md` are machine-specific — replace or remove them; Pi `--model` IDs must use `provider/id` form).
- **Orchestration skills**: `orca-cli` and `orchestration` stay always-on so mentioning Orca triggers dispatch, monitoring, and ask/reply; third-party skill files are not committed (see [§6.1](#61-skills)).
- **Context trimming**: `config.json` enables `agy-fast` (plugin installed separately) and disables built-in `swarm`; optional `agents/lean.md` restricts tools to 7 basics via `agy --agent lean`.

---

## 5. Orca: multi-session runtime & orchestration

Each pi or agy TUI process serves one session at a time. When juggling multiple projects, managing standalone terminal windows makes it easy to lose processes on close, miss blocked prompts, and impossible for one agent to orchestrate another.

**Choose a deployment mode based on your environment**:
- **Official Desktop app (recommended for native Windows, macOS, and desktop Linux)**: install the Orca desktop client directly for persistent sessions, Needs You counts, worktrees, cross-agent orchestration, native notifications, and local editor integration — no headless server or pairing needed.
- **Headless server + Web thin client (author's WSL2 + Windows setup)**: run `orca-serve.service` on Linux/WSL and open the server-hosted `web-index.html` in a Chromium browser — no Electron desktop app, survives closed windows, reachable over Tailscale HTTPS, and avoids slow WSL `\\wsl.localhost` (9P) file watching:

```text
Client · Browser (loads web-index.html served by orcad)
   │  http://127.0.0.1:6768  (WSL2 needs networkingMode=Mirrored; Linux/macOS connects directly)
   ▼
Linux / WSL · orca-serve.service (user unit, auto-attaches --web-client-root)
   ├─ Repositories & worktrees
   ├─ PTYs + agent processes (agy orchestrator / pi standalone & workers)
   └─ Mobile / Another machine ◀── tailnet
```

> The diagram shows the author's headless server + Web client topology; single-machine Windows / macOS / Linux desktop users can simply install the official desktop app. See [`docs/orca.md`](docs/orca.md) for mode comparison, `.deb` web bundle extraction, pairing, Secure Context (`tailscale serve`), and caveats.

**Orchestration loop**:
1. After finalizing a plan in agy, agy dispatches tasks via the `orchestration` skill (defaulting to pi workers, optionally reusing the implementer's worktree for review).
2. pi sees the `You are a dispatched worker` preamble with Task / Dispatch ID and enters worker mode from `AGENTS.md`: executes authorized changes, uses the preamble's `ask` command instead of `notify` / `ask_user_question` when blocked, and disables subagent worktree isolation.
3. pi reports back; agy verifies results and optionally dispatches a reviewer worker.

> If you only want multiple terminal panes without cross-agent orchestration, tmux or Zellij is sufficient.

Optional add-on **Bots**: Orca can also host resident on-call bots, woken by schedules, orchestration handoffs (`orchestration send --to bot:`), or chat messages via the Feishu / Lark connector — see [`docs/orca.md`](docs/orca.md#bots可选定时值守与消息入口).

---

## 6. Shared layer: Skills & rules

### 6.1 Skills

Skills are not committed to this repo and are separated by visibility so agy-only descriptions never enter pi's context:

| Directory | Visibility | Rule of thumb |
|---|---|---|
| `~/.agents/skills/` | Shared by pi and agy | Shared skills only; kept empty in the author's setup (agy uses built-in `/grill-me`) |
| `~/.gemini/config/skills/` | agy only | agy-specific skills (such as `orca-cli`, `orchestration`, writing stylebooks, and manual-only skills) |

- **Invocation**: always-on skills trigger automatically from their descriptions; skills that should only run on demand add `disable-model-invocation: true` in `SKILL.md` frontmatter and are called via `/<skill-name>`.
- **Full list & install commands**: see [`docs/agy.md`](docs/agy.md#skills-清单与安装) for the author's exact agy skill list, sources, install/update commands (including the `orca` vs. Linux server `orca-ide` CLI name), and post-upgrade directory cleanup.

### 6.2 Rule hierarchy

| Layer | pi | agy | Notes |
|---|---|---|---|
| Project rules | Repo root `AGENTS.md` | Repo root `AGENTS.md` | Shared by both; overrides global rules |
| Global rules | `~/.pi/agent/AGENTS.md` | `~/.gemini/GEMINI.md` | Shared safety & confirmation boundaries; pi enforces strict execution rules (worker mode, subagents, notifications), while agy stays lighter (design discussion, summary-first review, explicit-consent Orca dispatch) |
| Extensions & models | `~/.pi/agent/` | `~/.gemini/config/` | Independent; never migrated across tools |

---

## Repository layout

```text
README.md              # Chinese documentation (default entry)
README.en.md           # This English documentation
LICENSE                # MIT + NO CLAUDE License (MITNC-1.0)
docs/
├── assets/            # Architecture & workflow diagrams (ZH / EN)
├── pi.md              # pi component: model routing, 500k budget, settings breakdown, subagents
├── agy.md             # agy component: config, deployment, context trimming
└── orca.md            # Orca component: deployment modes, headless server, Web client, caveats
home/                  # Mirrors ~ layout; never place .pi/ directly at repo root
├── .pi/agent/         # Maps to ~/.pi/agent/ (config only, no secrets or caches)
│   ├── settings.json  # Main config: 13 packages, tool trimming, TUI, extension options
│   ├── subagents.json # Subagent concurrency & git worktree isolation
│   ├── web-search.json # web_access routing & summary model
│   ├── AGENTS.md      # Global rules injected into every Pi session (author's live file)
│   ├── extensions/    # Two local extensions paired with pi-collapse-transcript
│   └── agents/        # Custom subagents (Explore / general-purpose / Plan)
└── .gemini/           # agy rules & config, maps to ~/.gemini/ (see docs/agy.md)
    ├── GEMINI.md      # Global agy rules (author's live file)
    └── config/        # config.json (swarm disabled, agy-fast enabled), agents/lean.md
```

---

## License

This repository is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE), granting MIT-style terms to everyone except Anthropic, PBC and its affiliates. It is a source-available license, not an OSI-approved open source license; see [`LICENSE`](LICENSE) for the full terms and scope.
